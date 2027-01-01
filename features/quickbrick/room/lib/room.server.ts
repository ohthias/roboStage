import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { robotRooms, teamMembers, users, type RobotRoomRow } from "@/db/schema";
import { requireAccountCapability } from "@/features/account/lib/capabilities.server";
import { requireAuthenticatedUser } from "@/features/stagebook/lib/scope";
import { isTeamRole, STAFF_ROLES, type TeamRole } from "@/features/stagebook/lib/team-permissions";
import { requireUuid, ValidationError } from "@/features/stagebook/lib/validation";
import { ROOM_PARTS, sanitizePart, SEAT_MS, type RoomData, type RoomPart, type RoomState, type Seat } from "./room";

export interface RoomAccess {
  userId: string;
  role: TeamRole;
  room: RobotRoomRow;
}

/** Sala + cargo de quem pede. Sala de outra equipe responde como se não existisse. */
export async function requireRoom(id: unknown): Promise<RoomAccess> {
  const roomId = requireUuid(id, "sala");
  const userId = await requireAuthenticatedUser();
  await requireAccountCapability(userId, "quickbrick");
  const [row] = await db
    .select({ room: robotRooms, role: teamMembers.role })
    .from(robotRooms)
    .innerJoin(teamMembers, and(eq(teamMembers.teamId, robotRooms.teamId), eq(teamMembers.userId, userId)))
    .where(eq(robotRooms.id, roomId))
    .limit(1);
  if (!row) throw new ValidationError("Sala não encontrada.");
  return { userId, role: isTeamRole(row.role) ? row.role : "colaborador", room: row.room };
}

/** colaborador acompanha; quem compete ou orienta edita */
export const canEditRoom = (role: TeamRole) => role !== "colaborador";
export const canDeleteRoom = (a: RoomAccess) => STAFF_ROLES.includes(a.role) || a.room.createdBy === a.userId;

const REV = { robot: robotRooms.robotRev, program: robotRooms.programRev, arena: robotRooms.arenaRev } as const;
const revOf = (r: RobotRoomRow, p: RoomPart) => ({ robot: r.robotRev, program: r.programRev, arena: r.arenaRev })[p];

/** o que a tela precisa agora: lugares e as partes mais novas que as dela */
export async function roomState({ userId, role, room }: RoomAccess, known: Partial<Record<RoomPart, number>> = {}): Promise<RoomState> {
  const now = Date.now();
  const live = ROOM_PARTS.flatMap((p) => {
    const s = room.seats[p];
    return s && now - s.at < SEAT_MS ? [{ part: p, user: s.user }] : [];
  });
  const ids = [...new Set(live.map((s) => s.user))];
  const names = new Map(ids.length ? (await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids))).map((u) => [u.id, u.name]) : []);
  const seats = Object.fromEntries(ROOM_PARTS.map((p) => [p, null])) as Record<RoomPart, Seat | null>;
  for (const s of live) seats[s.part] = { name: names.get(s.user)?.trim() || "Alguém da equipe", mine: s.user === userId };
  const data: Partial<RoomData> = {};
  for (const p of ROOM_PARTS) if (revOf(room, p) > (known[p] ?? 0)) Object.assign(data, { [p]: sanitizePart(p, room[p]) });
  return { id: room.id, name: room.name, canEdit: canEditRoom(role), revs: Object.fromEntries(ROOM_PARTS.map((p) => [p, revOf(room, p)])) as Record<RoomPart, number>, seats, data };
}

const seatPath = (p: RoomPart) => sql`${robotRooms.seats}->${p}`;

/** Senta no lugar se ele estiver livre, vencido ou já for da pessoa. Uma instrução só: dois pedidos juntos não sentam os dois. */
export async function takeSeat(roomId: string, part: RoomPart, userId: string): Promise<boolean> {
  const now = Date.now();
  const done = await db
    .update(robotRooms)
    .set({ seats: sql`jsonb_set(${robotRooms.seats}, ${`{${part}}`}::text[], ${JSON.stringify({ user: userId, at: now })}::jsonb, true)` })
    .where(and(eq(robotRooms.id, roomId), sql`(${seatPath(part)} is null or ${seatPath(part)}->>'user' = ${userId} or (${seatPath(part)}->>'at')::bigint < ${now - SEAT_MS})`))
    .returning({ id: robotRooms.id });
  return done.length > 0;
}

export async function leaveSeat(roomId: string, part: RoomPart, userId: string): Promise<void> {
  await db
    .update(robotRooms)
    .set({ seats: sql`${robotRooms.seats} - ${part}::text` })
    .where(and(eq(robotRooms.id, roomId), sql`${seatPath(part)}->>'user' = ${userId}`));
}

/** Grava a parte; só vale para quem está no lugar e partiu da versão mais nova. Devolve a versão nova. */
export async function writePart(roomId: string, part: RoomPart, userId: string, base: number, value: object): Promise<number | null> {
  const now = Date.now();
  const json = sql`${JSON.stringify(value)}::jsonb`;
  const next = sql`${REV[part]} + 1`;
  const set = { robot: { robot: json, robotRev: next }, program: { program: json, programRev: next }, arena: { arena: json, arenaRev: next } }[part];
  const [row] = await db
    .update(robotRooms)
    .set({ ...set, seats: sql`jsonb_set(${robotRooms.seats}, ${`{${part},at}`}::text[], ${String(now)}::jsonb)`, updatedAt: new Date(now) })
    .where(and(eq(robotRooms.id, roomId), sql`${seatPath(part)}->>'user' = ${userId}`, sql`(${seatPath(part)}->>'at')::bigint >= ${now - SEAT_MS}`, eq(REV[part], base)))
    .returning({ rev: REV[part] });
  return row?.rev ?? null;
}

"use server";

import { revalidatePath } from "next/cache";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { robotRooms, teamMembers, teams } from "@/db/schema";
import { requireAccountCapability } from "@/features/account/lib/capabilities.server";
import { requireAuthenticatedUser, requireTeamAccess, StagebookAuthError } from "@/features/stagebook/lib/scope";
import { isTeamRole, STAFF_ROLES, type TeamRole } from "@/features/stagebook/lib/team-permissions";
import { requireText, ValidationError } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { limitAction } from "@/lib/security/limits";
import { isRoomPart, MAX_PART, MAX_ROOMS, PART_LABEL, sanitizePart, type RoomPart } from "./lib/room";
import { canDeleteRoom, canEditRoom, leaveSeat, requireRoom, takeSeat, writePart } from "./lib/room.server";

const PAGE = "/dashboard/quickbrick/salas";

export interface RoomTeam {
  id: string;
  name: string;
  canCreate: boolean;
  rooms: { id: string; name: string; updatedAt: string; canDelete: boolean }[];
}

/** As equipes de quem pede, cada uma com as salas dela. */
export async function listRoomTeams(): Promise<RoomTeam[]> {
  const userId = await requireAuthenticatedUser();
  await requireAccountCapability(userId, "quickbrick");
  const rows = await db
    .select({ teamId: teams.id, team: teams.name, role: teamMembers.role, id: robotRooms.id, name: robotRooms.name, updatedAt: robotRooms.updatedAt, createdBy: robotRooms.createdBy })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .leftJoin(robotRooms, eq(robotRooms.teamId, teams.id))
    .where(eq(teamMembers.userId, userId))
    .orderBy(teams.name, desc(robotRooms.updatedAt));
  const out = new Map<string, RoomTeam>();
  for (const r of rows) {
    const role: TeamRole = isTeamRole(r.role) ? r.role : "colaborador";
    const team = out.get(r.teamId) ?? { id: r.teamId, name: r.team, canCreate: canEditRoom(role), rooms: [] };
    if (r.id && r.name && r.updatedAt) team.rooms.push({ id: r.id, name: r.name, updatedAt: r.updatedAt.toISOString(), canDelete: STAFF_ROLES.includes(role) || r.createdBy === userId });
    out.set(r.teamId, team);
  }
  return [...out.values()];
}

export async function createRoom(teamId: string, name: string): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await requireTeamAccess(teamId);
    await requireAccountCapability(scope.userId, "quickbrick");
    if (!canEditRoom(scope.role)) throw new StagebookAuthError("Colaboradores acompanham as salas, mas não criam.");
    await limitAction("createRoom", scope.userId);
    const title = requireText(name, "o nome da sala", { maxLength: 60 });
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(robotRooms).where(eq(robotRooms.teamId, scope.teamId));
    if (n >= MAX_ROOMS) throw new ValidationError(`São no máximo ${MAX_ROOMS} salas por equipe. Exclua uma para criar outra.`);
    const [row] = await db.insert(robotRooms).values({ teamId: scope.teamId, name: title, createdBy: scope.userId }).returning({ id: robotRooms.id });
    revalidatePath(PAGE);
    return row;
  });
}

export async function deleteRoom(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const access = await requireRoom(id);
    if (!canDeleteRoom(access)) throw new StagebookAuthError("Só quem criou a sala, o técnico ou o mentor pode excluir.");
    await db.delete(robotRooms).where(and(eq(robotRooms.id, access.room.id), eq(robotRooms.teamId, access.room.teamId)));
    revalidatePath(PAGE);
  });
}

function requirePart(part: unknown): RoomPart {
  if (!isRoomPart(part)) throw new ValidationError("Parte da sala inválida.");
  return part;
}

/** Senta no lugar ou renova o sinal de quem já está nele. */
export async function claimSeat(id: string, part: RoomPart): Promise<ActionResult> {
  return runAction(async () => {
    const access = await requireRoom(id);
    const p = requirePart(part);
    if (!canEditRoom(access.role)) throw new StagebookAuthError("Seu cargo na equipe só acompanha a sala.");
    if (!(await takeSeat(access.room.id, p, access.userId))) throw new ValidationError(`Outra pessoa está em ${PART_LABEL[p]}. Peça para ela liberar o lugar.`);
  });
}

export async function releaseSeat(id: string, part: RoomPart): Promise<ActionResult> {
  return runAction(async () => {
    const access = await requireRoom(id);
    await leaveSeat(access.room.id, requirePart(part), access.userId);
  });
}

/** `json` em texto: o tamanho é conferido antes de abrir. */
export async function saveRoomPart(id: string, part: RoomPart, base: number, json: string): Promise<ActionResult<{ rev: number }>> {
  return runAction(async () => {
    const access = await requireRoom(id);
    const p = requirePart(part);
    if (!canEditRoom(access.role)) throw new StagebookAuthError("Seu cargo na equipe só acompanha a sala.");
    if (typeof json !== "string" || json.length > MAX_PART) throw new ValidationError("Grande demais para a sala. Tire peças ou blocos que não usa.");
    let raw: unknown;
    try {
      raw = JSON.parse(json);
    } catch {
      throw new ValidationError("Não foi possível ler o que mudou.");
    }
    const value = sanitizePart(p, raw);
    if (!value) throw new ValidationError("Não foi possível ler o que mudou.");
    const rev = await writePart(access.room.id, p, access.userId, Number.isInteger(base) ? base : -1, value);
    if (rev === null) throw new ValidationError(`O lugar de ${PART_LABEL[p]} não está mais com você. A versão da sala foi mantida.`);
    return { rev };
  });
}

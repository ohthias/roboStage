import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { GET } from "@/app/api/quickbrick/sala/[id]/route";
import { db } from "@/db/client";
import { robotRooms } from "@/db/schema";
import { claimSeat, createRoom, deleteRoom, listRoomTeams, releaseSeat, saveRoomPart } from "@/features/quickbrick/room/actions";
import { MAX_PART, MAX_ROOMS, roomIdFrom, sanitizePart, SEAT_MS, type RoomState } from "@/features/quickbrick/room/lib/room";
import { defaultRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { eraseUser } from "@/features/stagebook/lib/account-erasure";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

let n = 0;
let [ana, bia, cid, out] = ["", "", "", ""];
let team = "";
let room = "";
const poll = async (known = "") => {
  const res = await GET(new Request(`http://x/api/quickbrick/sala/${room}?${known}`), { params: Promise.resolve({ id: room }) });
  return { status: res.status, body: (await res.json()) as RoomState & { error?: string } };
};
const robot = (name: string) => JSON.stringify(defaultRobot(name));

beforeAll(applySchema);
beforeEach(async () => {
  n++;
  [ana, bia, cid, out] = ["ana", "bia", "cid", "fora"].map((x) => `sala_${x}${n}`);
  await createUser(out);
  team = await createTeam(`Equipe ${n}`, [
    { userId: ana, role: "competidor" },
    { userId: bia, role: "owner" },
    { userId: cid, role: "colaborador" },
  ]);
  actAs(ana);
  room = (await call(createRoom(team, "Robô da regional"))).id;
});

describe("sala da equipe", () => {
  it("quem é de fora não vê, não senta, não salva e não exclui", async () => {
    actAs(out);
    expect((await poll()).status).toBe(404);
    await expect(call(claimSeat(room, "robot"))).rejects.toThrow("não encontrada");
    await expect(call(saveRoomPart(room, "robot", 0, robot("x")))).rejects.toThrow("não encontrada");
    await expect(call(deleteRoom(room))).rejects.toThrow("não encontrada");
    await expect(call(createRoom(team, "x"))).rejects.toThrow();
    expect(await listRoomTeams()).toEqual([]);
    actAs(null);
    expect((await poll()).status).toBe(404);
  });

  it("um lugar por parte: a segunda pessoa espera, e o lugar vencido fica livre", async () => {
    await call(claimSeat(room, "robot"));
    actAs(bia);
    await expect(call(claimSeat(room, "robot"))).rejects.toThrow("Outra pessoa");
    await call(claimSeat(room, "program"));
    const { body } = await poll();
    expect(body.seats).toMatchObject({ robot: { mine: false }, program: { mine: true }, arena: null });
    await db.update(robotRooms).set({ seats: sql`jsonb_set(seats, '{robot,at}', ${String(Date.now() - SEAT_MS - 1)}::jsonb)` }).where(eq(robotRooms.id, room));
    expect((await poll()).body.seats.robot).toBeNull();
    await call(claimSeat(room, "robot"));
  });

  it("duas pessoas pedindo ao mesmo tempo: só uma senta", async () => {
    actAs(ana);
    const a = claimSeat(room, "arena");
    const results = [await a];
    actAs(bia);
    results.push(await claimSeat(room, "arena"));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("só quem está no lugar salva, e só sobre a versão mais nova", async () => {
    await expect(call(saveRoomPart(room, "robot", 0, robot("sem lugar")))).rejects.toThrow("não está mais com você");
    await call(claimSeat(room, "robot"));
    expect(await call(saveRoomPart(room, "robot", 0, robot("v1")))).toEqual({ rev: 1 });
    await expect(call(saveRoomPart(room, "robot", 0, robot("velha")))).rejects.toThrow();
    actAs(bia);
    const first = await poll();
    expect(first.body.data.robot?.name).toBe("v1");
    expect(first.body.revs).toEqual({ robot: 1, program: 0, arena: 0 });
    // com a versão já conhecida, nada é mandado de novo
    expect((await poll("robot=1")).body.data).toEqual({});
  });

  it("recusa conteúdo estranho ou grande demais e limpa o resto", async () => {
    await call(claimSeat(room, "robot"));
    await expect(call(saveRoomPart(room, "robot", 0, "{"))).rejects.toThrow("ler");
    await expect(call(saveRoomPart(room, "robot", 0, '{"format":"outro"}'))).rejects.toThrow("ler");
    await expect(call(saveRoomPart(room, "robot", 0, "x".repeat(MAX_PART + 1)))).rejects.toThrow("Grande demais");
    await expect(call(claimSeat(room, "seats" as never))).rejects.toThrow("inválida");
    expect(sanitizePart("program", { mode: "x", cpp: 3, blocks: [], extra: 1 })).toEqual({ mode: "blocks", cpp: null, cpp2: null, blocks: null, blocks2: null });
    expect(roomIdFrom("?sala=../x")).toBeNull();
  });

  it("colaborador só acompanha; liberar o lugar vale só para quem está nele", async () => {
    await call(claimSeat(room, "robot"));
    actAs(cid);
    expect((await poll()).body.canEdit).toBe(false);
    await expect(call(claimSeat(room, "arena"))).rejects.toThrow("só acompanha");
    await call(releaseSeat(room, "robot"));
    expect((await poll()).body.seats.robot).not.toBeNull();
    actAs(ana);
    await call(releaseSeat(room, "robot"));
    expect((await poll()).body.seats.robot).toBeNull();
  });

  it("tem limite por equipe, e quem não criou só exclui se for técnico ou mentor", async () => {
    for (let i = 1; i < MAX_ROOMS; i++) await call(createRoom(team, `Sala ${i}`));
    await expect(call(createRoom(team, "a mais"))).rejects.toThrow("no máximo");
    actAs(cid);
    await expect(call(deleteRoom(room))).rejects.toThrow("Só quem criou");
    actAs(bia);
    await call(deleteRoom(room));
    expect((await listRoomTeams())[0].rooms).toHaveLength(MAX_ROOMS - 1);
  });

  it("excluir a conta tira a pessoa dos lugares e da autoria", async () => {
    await call(claimSeat(room, "robot"));
    await eraseUser(ana);
    const [row] = await db.select().from(robotRooms).where(eq(robotRooms.id, room));
    expect(JSON.stringify(row)).not.toContain(ana);
  });
});

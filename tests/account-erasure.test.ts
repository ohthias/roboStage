import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, getTableColumns, getTableName, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { readFileSync } from "node:fs";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import {
  boards,
  documents,
  eetReflections,
  eetStories,
  engrenaAssets,
  engrenaComments,
  engrenaDecisions,
  journalEntries,
  notifications,
  teamActivity,
  teamMembers,
  teams,
  testExecutions,
  tests,
  trainingSessions,
  users,
} from "@/db/schema";
import { eraseTeam, eraseUser, pickHeir, previewTeamsAfterErasure } from "@/features/stagebook/lib/account-erasure";
import { DELETED_USER_ID } from "@/features/stagebook/lib/deleted-user";
import { AUTHOR_COLUMNS, CHILD_CREATOR_COLUMNS, CREATOR_COLUMNS, OWNED_COLUMNS } from "@/features/stagebook/lib/person-columns";
import { exportUserData } from "@/features/account/lib/export.server";
import { applySchema, createUser } from "./helpers/db";

const removed: string[] = [];
let storageFails = false;
vi.mock("@/lib/r2", () => ({
  isR2Configured: () => true,
  presignDownload: async (key: string) => `https://r2.test/${key}`,
  deleteObjectsStrict: async (keys: string[]) => {
    if (storageFails) throw new Error("R2 fora do ar");
    removed.push(...keys);
  },
}));

const day = (n: number) => new Date(Date.UTC(2026, 0, n));
let seq = 0;
const uid = (name: string) => `user_${name}${++seq}`;

async function team(name: string, creator: string, members: [id: string, role: "owner" | "mentor" | "competidor", joined: number][]) {
  const [row] = await db.insert(teams).values({ name, createdBy: creator }).returning();
  await db.insert(teamMembers).values(members.map(([userId, role, d]) => ({ teamId: row.id, userId, role, joinedAt: day(d) })));
  return row.id;
}
const roleOf = async (teamId: string, userId: string) =>
  (await db.select().from(teamMembers).where(sql`${teamMembers.teamId} = ${teamId} and ${teamMembers.userId} = ${userId}`))[0]?.role;

beforeAll(applySchema);
beforeEach(() => {
  removed.length = 0;
  storageFails = false;
});

describe("mapa de colunas com pessoas", () => {
  it("cobre toda coluna do schema que guarda o id de alguém", () => {
    const known = new Set([...AUTHOR_COLUMNS, ...CREATOR_COLUMNS, ...CHILD_CREATOR_COLUMNS, ...OWNED_COLUMNS].map((c) => `${getTableName(c.table)}.${c.column.name}`));
    const person = /(^user_id$|_by$|^(author|actor|reviewer|requester|assignee|owner|operator|member|participant)_id$)/;
    const missing: string[] = [];
    for (const table of Object.values(schema)) {
      if (!is(table, PgTable)) continue;
      for (const column of Object.values(getTableColumns(table))) {
        const key = `${getTableName(table)}.${column.name}`;
        if (column.getSQLType() === "text" && person.test(column.name) && !known.has(key)) missing.push(key);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("quem assume a equipe", () => {
  it("é o membro mais antigo, só quando não sobra outro técnico", () => {
    expect(pickHeir([{ role: "competidor", n: 1 }, { role: "mentor", n: 2 }])).toMatchObject({ n: 1 });
    expect(pickHeir([{ role: "competidor" }, { role: "owner" }])).toBeNull();
    expect(pickHeir([])).toBeNull();
  });
});

describe("eraseUser", () => {
  it("passa a equipe ao mais antigo, mantém o conteúdo como Desconhecido e apaga o resto", async () => {
    const [ana, bia, caio] = [uid("ana"), uid("bia"), uid("caio")];
    await createUser(ana);
    await db.update(users).set({ name: "Ana Souza" }).where(eq(users.id, ana));
    await createUser(bia);
    await createUser(caio);
    const t = await team("Faísca", ana, [[ana, "owner", 1], [caio, "competidor", 9], [bia, "competidor", 5]]);
    const other = await team("Outra", caio, [[caio, "owner", 1], [ana, "competidor", 2]]);

    const [doc] = await db.insert(documents).values({ teamId: t, title: "Estratégia", createdBy: ana, updatedBy: ana }).returning();
    await db.insert(documents).values({ userId: ana, title: "Meu caderno", createdBy: ana });
    const [test] = await db.insert(tests).values({ userId: ana, teamId: t, name: "Garra" }).returning();
    await db.insert(testExecutions).values({ testId: test.id, executionNumber: 1, createdBy: ana });
    await db.insert(tests).values({ userId: ana, name: "Pessoal" });
    await db.insert(trainingSessions).values({ teamId: other, title: "Treino", createdBy: ana });
    await db.insert(journalEntries).values({ teamId: t, authorId: ana, entryDate: "2026-02-01" });
    await db.insert(engrenaDecisions).values({ teamId: t, title: "Rodas", createdBy: bia, participants: [ana, bia] });
    await db.insert(engrenaComments).values({ teamId: t, resourceKind: "document", resourceId: doc.id, body: "Oi", createdBy: ana, mentions: [] });
    await db.insert(teamActivity).values({ teamId: t, actorId: ana, verb: "member.joined", data: { name: "Ana Souza", role: "owner" } });
    await db.insert(notifications).values({ userId: bia, type: "comment", title: "Ana Souza comentou em Estratégia", message: "Anasouzada fica" });
    await db.insert(engrenaAssets).values({ userId: ana, objectKey: `p/${ana}`, fileName: "foto.png", contentType: "image/png", size: 1, createdBy: ana });
    await db.insert(engrenaAssets).values({ teamId: t, objectKey: "t/time", fileName: "time.png", contentType: "image/png", size: 1, createdBy: ana });
    await db.insert(eetStories).values({ authorId: ana, title: "Relato", coverKey: `eet/${ana}` });
    await db.insert(eetReflections).values({ userId: ana, body: "só minha" });

    expect(await previewTeamsAfterErasure(ana)).toEqual([
      { id: t, name: "Faísca", fate: "transfer", heirName: bia },
      { id: other, name: "Outra", fate: "keep", heirName: null },
    ]);

    await eraseUser(ana);

    expect(await db.select().from(users).where(eq(users.id, ana))).toHaveLength(0);
    // Bia entrou no dia 5 e Caio no dia 9.
    expect(await roleOf(t, bia)).toBe("owner");
    expect(await roleOf(t, caio)).toBe("competidor");
    expect(await roleOf(other, caio)).toBe("owner");

    // O que era da equipe ficou, sem autoria.
    const [kept] = await db.select({ by: documents.createdBy, up: documents.updatedBy, name: users.name, email: users.email, avatar: users.avatarUrl })
      .from(documents).innerJoin(users, eq(users.id, documents.createdBy)).where(eq(documents.id, doc.id));
    expect(kept).toEqual({ by: DELETED_USER_ID, up: DELETED_USER_ID, name: "Desconhecido", email: "", avatar: null });
    expect((await db.select().from(tests).where(eq(tests.teamId, t)))[0].userId).toBe(DELETED_USER_ID);
    expect(await db.select().from(testExecutions).where(eq(testExecutions.testId, test.id))).toHaveLength(1);
    expect((await db.select().from(trainingSessions).where(eq(trainingSessions.teamId, other)))[0].createdBy).toBe(DELETED_USER_ID);
    expect((await db.select().from(journalEntries).where(eq(journalEntries.teamId, t)))[0].authorId).toBe(DELETED_USER_ID);
    expect((await db.select().from(engrenaDecisions).where(eq(engrenaDecisions.teamId, t)))[0].participants).toEqual([DELETED_USER_ID, bia]);

    // Nome e id não sobram em nenhuma tabela.
    const [note] = await db.select().from(notifications).where(sql`${notifications.userId} = ${bia} and ${notifications.type} = 'comment'`);
    expect(note).toMatchObject({ title: "Desconhecido comentou em Estratégia", message: "Anasouzada fica" });
    for (const table of Object.values(schema)) {
      if (!is(table, PgTable)) continue;
      const { rows } = (await db.execute(sql`select count(*)::int as n from ${table} t where strpos(t::text, ${ana}) > 0 or strpos(t::text, 'Ana Souza') > 0`)) as unknown as { rows: { n: number }[] };
      expect(`${getTableName(table)}: ${rows[0].n}`).toBe(`${getTableName(table)}: 0`);
    }

    // Arquivos: só os pessoais.
    expect(removed.sort()).toEqual([`eet/${ana}`, `p/${ana}`]);
    // Quem assumiu foi avisado.
    expect(await db.select().from(notifications).where(sql`${notifications.userId} = ${bia} and ${notifications.type} = 'team_owner'`)).toHaveLength(1);
  });

  it("apaga a equipe em que a pessoa estava sozinha, com os arquivos", async () => {
    const solo = await createUser(uid("solo"));
    const t = await team("Só eu", solo, [[solo, "owner", 1]]);
    await db.insert(engrenaAssets).values({ teamId: t, objectKey: `t/${solo}`, fileName: "a", contentType: "b", size: 1, createdBy: solo });
    await eraseUser(solo);
    expect(await db.select().from(teams).where(eq(teams.id, t))).toHaveLength(0);
    expect(removed).toEqual([`t/${solo}`]);
  });

  it("não mexe em nada se o armazenamento falhar, e dá para tentar de novo", async () => {
    const p = await createUser(uid("falha"));
    const q = await createUser(uid("colega"));
    const t = await team("Segura", p, [[p, "owner", 1], [q, "competidor", 2]]);
    await db.insert(engrenaAssets).values({ userId: p, objectKey: `p/${p}`, fileName: "a", contentType: "b", size: 1, createdBy: p });
    storageFails = true;
    await expect(eraseUser(p)).rejects.toThrow("R2");
    expect(await roleOf(t, p)).toBe("owner");
    expect(await db.select().from(engrenaAssets).where(eq(engrenaAssets.userId, p))).toHaveLength(1);
    storageFails = false;
    await eraseUser(p);
    await eraseUser(p);
    expect(await roleOf(t, q)).toBe("owner");
  });

  it("apagar a pessoa direto no banco não leva a equipe junto", async () => {
    const p = await createUser(uid("sql"));
    const q = await createUser(uid("fica"));
    const t = await team("Protegida", p, [[p, "owner", 1], [q, "competidor", 2]]);
    await db.insert(boards).values({ teamId: t, name: "Quadro", createdBy: q });
    await db.insert(trainingSessions).values({ teamId: t, title: "Treino", createdBy: p });
    await db.delete(users).where(eq(users.id, p));
    expect((await db.select().from(teams).where(eq(teams.id, t)))[0].createdBy).toBe(DELETED_USER_ID);
    expect(await db.select().from(boards).where(eq(boards.teamId, t))).toHaveLength(1);
  });

  it("nunca apaga o registro Desconhecido, e apagar a equipe leva os testes sem dono", async () => {
    await eraseUser(DELETED_USER_ID);
    expect(await db.select().from(users).where(eq(users.id, DELETED_USER_ID))).toHaveLength(1);
    const p = await createUser(uid("x"));
    const t = await team("Fim", p, [[p, "owner", 1]]);
    await db.insert(tests).values({ userId: DELETED_USER_ID, teamId: t, name: "Sem dono" });
    await db.insert(tests).values({ userId: p, teamId: t, name: "Volta para p" });
    await eraseTeam(t);
    expect(await db.select().from(tests).where(eq(tests.name, "Sem dono"))).toHaveLength(0);
    expect(await db.select().from(tests).where(eq(tests.name, "Volta para p"))).toHaveLength(1);
  });
});

describe("exportUserData", () => {
  it("leva o que é da pessoa e não o conteúdo dos colegas", async () => {
    const p = await createUser(uid("exp"));
    const q = await createUser(uid("col"));
    const t = await team("Exporta", p, [[p, "owner", 1], [q, "competidor", 2]]);
    await db.insert(documents).values({ userId: p, title: "Pessoal", createdBy: p });
    await db.insert(documents).values({ teamId: t, title: "Da equipe", createdBy: p, content: { segredo: "texto da equipe" } });
    await db.insert(documents).values({ teamId: t, title: "Do colega", createdBy: q });
    await db.insert(eetStories).values({ authorId: p, title: "R", moderatorNote: "nota interna" });
    const text = JSON.stringify(await exportUserData(p));
    expect(text).toContain("Pessoal");
    expect(text).toContain("Da equipe");
    for (const hidden of ["texto da equipe", "Do colega", "nota interna", `${q}@example.com`]) expect(text).not.toContain(hidden);
  });
});

it("nenhuma ação usa db.transaction, que o driver neon-http recusa", () => {
  expect(readFileSync("features/stagebook/actions/account.ts", "utf8")).not.toMatch(/await db\.transaction\(/);
});

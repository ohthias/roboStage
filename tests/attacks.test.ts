import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as client from "@/db/client";
import { boardColumns, boards, calendarEvents, documents, quickscoutRateLimits, tags, users } from "@/db/schema";
import { postComment, setNotificationsRead } from "@/features/engrena/collaboration/actions";
import { searchLinkable } from "@/features/engrena/connections/actions";
import { searchEngrena } from "@/features/engrena/shared/actions";
import { hit, resetMemoryLimiter } from "@/features/quickscout/lib/server/rate-limit";
import { eraseUser } from "@/features/stagebook/lib/account-erasure";
import { canCurrentUserCreateTeam, createTeam as newTeam } from "@/features/stagebook/actions/teams";
import { getResourcesTags } from "@/features/stagebook/actions/tags";
import { listEventsInRange } from "@/features/stagebook/calendar/actions";
import { reorderColumns } from "@/features/stagebook/kanban/actions/board";
import { requireUuidList, uniqueKinds } from "@/features/stagebook/lib/validation";
import { ACTION_LIMITS, GENERAL_PER_MINUTE, limitAction, limitRequest, ruleFor } from "@/lib/security/limits";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const { db } = client;
const { pglite } = client as never as { pglite: { exec(s: string): Promise<unknown>; query(s: string): Promise<{ rows: unknown[] }> } };
const migration = readFileSync("drizzle/0020_banco_protegido.sql", "utf8");

beforeAll(async () => {
  await applySchema();
  await createUser("ana");
  await createUser("bia");
  await db.insert(users).values({ id: "deleted_user", email: "", name: "Desconhecido" }).onConflictDoNothing();
  // Duas vezes: a migração pode ser repetida.
  await pglite.exec(migration);
  await pglite.exec(migration);
});
beforeEach(async () => {
  await db.delete(quickscoutRateLimits);
  resetMemoryLimiter();
});

const ID = "11111111-1111-4111-8111-111111111111";

/* ------------------------------------------------------------------ injeção */

describe("injeção e listas do navegador", () => {
  const BAD = ["' OR 1=1 --", "'; DROP TABLE users; --", "%' OR '1'='1", "\\", "$1", "x'||(select email from users limit 1)||'"];
  it("busca trata ataque como texto", async () => {
    await db.insert(documents).values({ userId: "bia", title: "Segredo da Bia", createdBy: "bia" } as never);
    await db.insert(documents).values({ userId: "ana", title: "Página da Ana", createdBy: "ana" } as never);
    actAs("ana");
    for (const q of BAD) {
      expect(await call(searchEngrena(q))).toEqual([]);
      expect(await call(searchLinkable(q))).toEqual([]);
    }
    expect((await db.select().from(users)).length).toBeGreaterThan(2);
  });
  it("id que não é id é recusado antes do banco", async () => {
    actAs("ana");
    for (const q of BAD) {
      expect((await setNotificationsRead([q], true)).ok).toBe(false);
      await expect(getResourcesTags("document", [q])).rejects.toThrow(/inválido/);
    }
  });
  it("lista de ids: sem repetição, com teto, e só lista", () => {
    expect(requireUuidList(Array(900).fill(ID))).toEqual([ID]);
    expect(() => requireUuidList(Array(5000).fill(ID))).toThrow(/até 500/);
    expect(() => requireUuidList("x")).toThrow(/lista/);
    expect(() => requireUuidList([ID, null])).toThrow();
    const isK = (v: unknown): v is "a" | "b" => v === "a" || v === "b";
    expect(uniqueKinds(["a", "a", "z", "b", 3], isK)).toEqual(["a", "b"]);
    expect(uniqueKinds("a", isK)).toEqual([]);
  });
  it("repetir tipos não multiplica consultas", async () => {
    actAs("ana");
    const spy = vi.spyOn(db, "select");
    await call(searchEngrena("Página", ["document"]));
    const once = spy.mock.calls.length;
    spy.mockClear();
    await call(searchEngrena("Página", Array(150).fill("document")));
    expect(spy.mock.calls.length).toBe(once);
    spy.mockRestore();
  });
  it("reordenar colunas com lista enorme é recusado; a normal funciona", async () => {
    actAs("ana");
    const [b] = await db.insert(boards).values({ userId: "ana", name: "Q", createdBy: "ana" }).returning();
    const cols = await db.insert(boardColumns).values([{ boardId: b.id, name: "A" }, { boardId: b.id, name: "B" }]).returning();
    expect((await reorderColumns(b.id, Array(5000).fill(cols[0].id))).ok).toBe(false);
    await call(reorderColumns(b.id, [cols[1].id, cols[0].id]));
    expect((await db.select().from(boardColumns).orderBy(boardColumns.position)).map((c) => c.name)).toEqual(["B", "A"]);
  });
  it("período de séculos no calendário é recusado", async () => {
    actAs("ana");
    await db.insert(calendarEvents).values({ userId: "ana", title: "Todo dia", startAt: new Date("2026-01-01"), recurrence: { freq: "daily", interval: 1 }, createdBy: "ana" } as never);
    await expect(listEventsInRange(new Date("1900-01-01"), new Date("2900-01-01"))).rejects.toThrow(/um ano/);
    expect((await listEventsInRange(new Date("2026-02-01"), new Date("2026-03-14"))).length).toBeGreaterThan(30);
  });
  it("tags de outra conta não aparecem", async () => {
    await db.insert(tags).values({ userId: "bia", name: "privada" } as never);
    const [d] = await db.select().from(documents).where(eq(documents.userId, "bia"));
    actAs("ana");
    expect(await getResourcesTags("document", [d.id])).toEqual({});
  });
  it("ninguém monta SQL com texto solto", () => {
    const bad: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name) && /\bsql\.raw\(|\.unsafe\(/.test(readFileSync(p, "utf8"))) bad.push(p);
      }
    };
    ["app", "features", "lib", "db"].forEach(walk);
    expect(bad).toEqual([]);
  });
});

/* ------------------------------------------------------------------- limites */

describe("limite geral", () => {
  const req = (p: string, method = "POST", ip = "1.2.3.4") => new Request(`https://x${p}`, { method, headers: { "x-forwarded-for": ip } });
  const visitor = "v";
  it("cada tipo de acesso tem o seu", () => {
    const r = (method: string, pathname: string, userId: string | null = null) => ruleFor({ method, pathname }, { userId, visitor });
    expect(r("POST", "/dashboard", "ana")).toMatchObject({ limit: 300, shared: true });
    expect(r("POST", "/faz-parte/autorizar/x")).toMatchObject({ limit: 60, shared: true });
    expect(r("GET", "/dashboard", "ana")).toMatchObject({ limit: 900, shared: false });
    // O que o Next busca sozinho conta à parte; a API e quem não manda o cabeçalho, não.
    const get = (pathname: string, fetchDest: string | null) => ruleFor({ method: "GET", pathname, fetchDest }, { userId: "ana", visitor });
    expect(get("/dashboard", "empty")).toMatchObject({ limit: 6000 });
    expect(get("/dashboard", "empty")!.key).not.toBe(get("/dashboard", "document")!.key);
    expect(get("/api/conta/dados", "empty")).toMatchObject({ limit: 900 });
    expect(get("/dashboard", "document")).toMatchObject({ limit: 900 });
    for (const p of ["/api/webhooks/clerk", "/api/cron/retencao", "/api/revalidate/news"]) expect(r("POST", p)).toBeNull();
    // nome parecido não ganha a exceção
    expect(r("POST", "/api/webhooksx")).not.toBeNull();
    expect(r("POST", "/provadores")!.limit).toBe(60);
    expect(JSON.stringify(r("POST", "/dashboard", "user_secreto"))).not.toContain("user_secreto");
  });
  it("sem login: 60 por minuto, depois 429 com quando voltar", async () => {
    for (let i = 0; i < GENERAL_PER_MINUTE.visitor; i++) expect(await limitRequest(req("/api/x"), null)).toBeNull();
    const res = (await limitRequest(req("/api/x"), null))!;
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await res.json()).toMatchObject({ error: expect.stringContaining("Espere") });
    expect(await limitRequest(req("/api/x", "POST", "5.6.7.8"), null)).toBeNull();
    expect(await limitRequest(req("/api/x"), "ana")).toBeNull();
  });
  it("uma turma na mesma rede responde prova sem travar", async () => {
    for (let i = 0; i < 40 * 5; i++) expect(await limitRequest(req("/prova/r/x"), null)).toBeNull();
    // e isso não gasta o limite das outras páginas
    expect(await limitRequest(req("/api/x"), null)).toBeNull();
  });
  it("sem banco, conta na memória e continua barrando", async () => {
    const spy = vi.spyOn(db, "execute").mockRejectedValue(new Error("fora do ar"));
    let blocked = 0;
    for (let i = 0; i < 70; i++) if (await limitRequest(req("/api/x"), null)) blocked++;
    expect(blocked).toBe(10);
    spy.mockRestore();
  });
  it("a tabela só guarda códigos, nunca IP ou id", async () => {
    await limitRequest(req("/api/x"), null);
    await limitRequest(req("/api/x"), "ana");
    await limitAction("search", "ana");
    const keys = (await db.select().from(quickscoutRateLimits)).map((r) => r.key).join(" ");
    expect(keys).not.toMatch(/1\.2\.3\.4|:ana\b/);
  });
  it("proxy chama o limite antes de tudo", () => {
    const text = readFileSync("proxy.ts", "utf8");
    expect(text.indexOf("limitRequest(req")).toBeGreaterThan(0);
    expect(text.indexOf("limitRequest(req")).toBeLessThan(text.indexOf("requiresAuth(pathname)"));
  });
});

describe("limite por ação", () => {
  it("recusa com a mensagem e não afeta outra pessoa", async () => {
    const [limit, , message] = ACTION_LIMITS.guardianEmail;
    for (let i = 0; i < limit; i++) await limitAction("guardianEmail", "ana");
    await expect(limitAction("guardianEmail", "ana")).rejects.toThrow(message);
    await limitAction("guardianEmail", "bia");
  });
  it("comentários em rajada param", async () => {
    actAs("ana");
    const [d] = await db.select().from(documents).where(eq(documents.userId, "ana"));
    await Promise.all(Array.from({ length: ACTION_LIMITS.comment[0] }, () => limitAction("comment", "ana")));
    const r = await postComment("document", d.id, "oi", []);
    expect(r).toEqual({ ok: false, error: ACTION_LIMITS.comment[2] });
  });
  it("chamadas ao mesmo tempo não furam a contagem", async () => {
    const all = await Promise.all(Array.from({ length: 50 }, () => hit("corrida", 10, 60)));
    expect(all.filter((r) => r.ok)).toHaveLength(10);
  });
});

/* ------------------------------------------------------------ travas do banco */

const reason = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    return String((e as { cause?: unknown }).cause ?? e);
  }
};

describe("criar equipe", () => {
  it("abrir o painel não gasta o limite; tentar criar, sim", async () => {
    await createUser("mentora");
    await db.update(users).set({ personaType: "mentor_tecnico" }).where(eq(users.id, "mentora"));
    actAs("mentora");
    const [limit, , message] = ACTION_LIMITS.createTeam;
    // O layout do painel pergunta isto em toda página.
    for (let i = 0; i < limit * 3; i++) expect(await canCurrentUserCreateTeam()).toBe(true);
    for (let i = 0; i < limit; i++) await expect(newTeam("Equipe")).rejects.toThrow(/clerk/i);
    await expect(newTeam("Equipe")).rejects.toThrow(message);
  });
});

describe("travas do banco", () => {
  const band = async (id: string) => (await db.select({ b: users.ageBand }).from(users).where(eq(users.id, id)))[0].b;
  it("idade: responde uma vez; mudar, apagar ou inventar valor, não", async () => {
    await db.update(users).set({ ageBand: "12_17" }).where(eq(users.id, "ana"));
    expect(await reason(db.update(users).set({ ageBand: "18_plus" }).where(eq(users.id, "ana")))).toMatch(/faixa de idade/);
    expect(await reason(db.update(users).set({ ageBand: null }).where(eq(users.id, "ana")))).toMatch(/faixa de idade/);
    expect(await reason(db.update(users).set({ ageBand: "30" as never }).where(eq(users.id, "bia")))).toMatch(/users_age_band_check/);
    await db.update(users).set({ ageBand: "12_17", name: "Ana" }).where(eq(users.id, "ana"));
    expect(await band("ana")).toBe("12_17");
  });
  it("correção pedida pela pessoa segue o caminho do docs/lgpd", async () => {
    expect(readFileSync("docs/lgpd/README.md", "utf8")).toContain("SET LOCAL robostage.corrigir_idade");
    await pglite.exec(`BEGIN; SET LOCAL robostage.corrigir_idade = 'sim'; UPDATE users SET age_band = '18_plus' WHERE id = 'ana'; COMMIT;`);
    expect(await band("ana")).toBe("18_plus");
    // a permissão acaba com a transação
    expect(await reason(db.update(users).set({ ageBand: "12_17" }).where(eq(users.id, "ana")))).toMatch(/faixa de idade/);
  });
  it("“Desconhecido” não some nem ganha nome, e a exclusão de conta continua funcionando", async () => {
    expect(await reason(db.delete(users).where(eq(users.id, "deleted_user")))).toMatch(/Desconhecido/);
    expect(await reason(db.update(users).set({ name: "Fulano" }).where(eq(users.id, "deleted_user")))).toMatch(/Desconhecido/);
    const teamId = await createTeam("T", [{ userId: "sai", role: "owner" }, { userId: "fica", role: "competidor" }]);
    await db.update(users).set({ ageBand: "12_17" }).where(eq(users.id, "sai"));
    const [d] = await db.insert(documents).values({ teamId, title: "Da equipe", createdBy: "sai" } as never).returning();
    await eraseUser("sai");
    expect(await db.select().from(users).where(eq(users.id, "sai"))).toEqual([]);
    expect((await db.select().from(documents).where(eq(documents.id, d.id)))[0].createdBy).toBe("deleted_user");
  });
  it("papel mínimo: lê e grava, mas não mexe na estrutura", async () => {
    await pglite.exec(readFileSync("drizzle/manual/papel_minimo.sql", "utf8"));
    await pglite.exec(readFileSync("drizzle/manual/papel_minimo.sql", "utf8"));
    // Em produção várias tabelas têm RLS ligado e nenhuma política: sem a do arquivo, o papel não veria nada.
    await pglite.exec("ALTER TABLE users ENABLE ROW LEVEL SECURITY");
    await pglite.exec(readFileSync("drizzle/manual/papel_minimo.sql", "utf8"));
    await pglite.exec("SET ROLE robostage_app");
    expect((await pglite.query("SELECT 1 FROM users WHERE id = 'bia'")).rows).toHaveLength(1);
    try {
      await pglite.exec("UPDATE users SET name = 'Bia' WHERE id = 'bia'; SELECT 1 FROM exams");
      for (const s of ["DROP TABLE users", "ALTER TABLE users DROP COLUMN age_band", "CREATE TABLE x (a int)", "TRUNCATE users CASCADE", "ALTER TABLE users DISABLE TRIGGER ALL"]) expect(await reason(pglite.exec(s)), s).not.toBeNull();
    } finally {
      await pglite.exec("RESET ROLE");
    }
    await db.execute(sql`select 1`);
  });
});

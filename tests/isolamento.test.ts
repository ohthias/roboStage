// Isolamento entre contas. Em vez de testar ação por ação, chama TODAS as
// Server Actions do projeto: sem login e com a conta de outra pessoa, usando
// ids reais. Ação nova entra na varredura sozinha.
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as client from "@/db/client";
import * as t from "@/db/schema";
import { quickscoutRateLimits } from "@/db/schema";
import { inlineActions, parseModule, sources, unguarded } from "./helpers/actions-scan";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const { db } = client;
const { pglite } = client as never as { pglite: { query(s: string): Promise<{ rows: Record<string, unknown>[] }> } };

// Nada aqui pode sair para a internet.
vi.mock("@/lib/r2", () => {
  const no = () => { throw new Error("R2 chamado"); };
  return new Proxy({ isR2Configured: () => true } as Record<string, unknown>, {
    get: (o, k: string) => (k in o ? o[k] : k === "then" ? undefined : no),
    has: () => true,
  });
});

// Milhares de argumentos inválidos de propósito: sem isto, cada um vira uma linha no terminal.
beforeAll(() => void vi.spyOn(console, "error").mockImplementation(() => {}));

const files = ["features", "app"].flatMap((d) => [...sources(d)]);
const modules = files.map((f) => parseModule(f));

/** Ações sem login, de propósito, e como cada uma se protege. */
const PUBLIC_ACTIONS: Record<string, string> = {
  "features/emotions/actions/guardian.ts:answerGuardianRequest": "código de 256 bits do link enviado ao responsável",
  "features/leagues/obr/teorica/actions.ts:listarTentativas": "sem login devolve null; com login, só as da própria conta",
  "features/onboarding/actions.ts:completeOnboarding": "sem sessão, manda para o login",
  "features/trust/actions/guardian.ts:answerAccountGuardian": "código de 256 bits do link enviado ao responsável",
  "features/trust/actions/guardian.ts:requestChildErasure": "código de 256 bits do link enviado ao responsável",
};

describe("varredura do código", () => {
  it("toda ação exportada chega a uma conferência de acesso, ou está na lista", () => {
    expect(modules.flatMap(unguarded).sort()).toEqual(Object.keys(PUBLIC_ACTIONS).sort());
  });

  it("ação escrita dentro de componente passa por aqui antes", () => {
    // thinklab/page.tsx só chama createThinkLab, que confere o espaço.
    expect(files.flatMap(inlineActions).map((x) => x.replace(/:\d+$/, ""))).toEqual(["app/(protected)/dashboard/thinklab/page.tsx"]);
  });

  it("a própria varredura não se engana com comentário, texto nem import sem uso", () => {
    const scan = (body: string) => unguarded(parseModule("x.ts", `"use server";\n${body}`));
    expect(scan("export async function a() { return 1 }")).toEqual(["x.ts:a"]);
    expect(scan("export async function a() { /* requireAuthenticatedUser() */ return 'managerScope()' }")).toEqual(["x.ts:a"]);
    expect(scan('import { requireAuthenticatedUser } from "@/features/stagebook/lib/scope";\nexport const a = async () => 1;')).toEqual(["x.ts:a"]);
    expect(scan("async function b() { await requireAuthenticatedUser() }\nexport async function a() { await b() }")).toEqual([]);
    expect(scan("async function b() {}\nexport { b as a };")).toEqual(["x.ts:a"]);
    expect(unguarded(parseModule("x.ts", "export async function a() {}"))).toEqual([]);
  });
});

/* -------------------------------------------------------------- ao vivo */

const MARK = "MARCA-DA-DONA";
let teamId: string;
/** Um recurso de cada tipo, da equipe da dona e do espaço pessoal dela. */
const ids: Record<string, string> = {};

beforeAll(async () => {
  await applySchema();
  await createUser("fora");
  teamId = await createTeam(`Equipe ${MARK}`, [{ userId: "dona", role: "owner" }, { userId: "membro", role: "competidor" }]);
  for (const [where, own] of [["equipe", { teamId }], ["pessoal", { userId: "dona" }]] as const) {
    const by = { ...own, createdBy: "dona" };
    const creator = { teamId: "teamId" in own ? teamId : null, userId: "dona" };
    const add = async (name: string, table: unknown, values: object) => {
      const [row] = (await db.insert(table as typeof t.documents).values(values as never).returning()) as { id: string }[];
      ids[`${name} ${where}`] = row.id;
      return row.id;
    };
    await add("documento", t.documents, { ...by, title: MARK, content: { root: { children: [{ type: "paragraph", children: [{ type: "text", text: MARK }] }] } } });
    await add("pasta", t.folders, { ...by, name: MARK });
    await add("etiqueta", t.tags, { ...by, name: `${MARK}-${where}` });
    await add("marco", t.milestones, { ...by, name: MARK });
    await add("evento", t.calendarEvents, { ...by, title: MARK, startAt: new Date() });
    const boardId = await add("quadro", t.boards, { ...by, name: MARK });
    const columnId = await add("coluna", t.boardColumns, { boardId, name: MARK });
    await add("cartão", t.boardCards, { boardId, columnId, title: MARK, createdBy: "dona" });
    await add("prova", t.exams, { ...by, kind: "prova", title: MARK, items: [], status: "open", code: null, requireLogin: true });
    await add("questão", t.examQuestions, { ...by, theme: MARK, difficulty: "facil", statement: MARK, options: ["a", "b"], correct: 0, explanation: MARK });
    await add("thinklab", t.thinklab, { ...creator, name: MARK });
    const testId = await add("teste", t.tests, { ...creator, name: MARK, mode: "custom", config: { parametros: [{ nome: MARK, tipo: "number" }] } });
    await add("versão", t.testVersions, { testId, number: 1, name: MARK });
    await add("conclusão", t.testConclusions, { testId, body: MARK, createdBy: "dona" });
    await add("execução", t.testExecutions, { testId, executionNumber: 1, notes: MARK, results: { [MARK]: 1 } });
    const labId = await add("anatix", t.anatixLabs, { ...creator, name: MARK });
    await add("sessão anatix", t.anatixSessions, { labId, userId: "dona", robotName: MARK });
    await add("arquivo", t.engrenaAssets, { ...by, objectKey: `${MARK}-${where}`, fileName: `${MARK}.png`, contentType: "image/png", size: 1, category: "imagem" });
  }
  ids["treino equipe"] = ((await db.insert(t.trainingSessions).values({ teamId, title: MARK, createdBy: "dona" } as never).returning()) as { id: string }[])[0].id;
  ids["equipe"] = teamId;
});
beforeEach(() => db.delete(quickscoutRateLimits));

/** Tudo o que existe no banco, menos contadores de uso. Serve para dizer se algo mudou. */
async function snapshot(): Promise<Record<string, string>> {
  const { rows } = await pglite.query("select table_name from information_schema.tables where table_schema = 'public' order by 1");
  const out: Record<string, string> = {};
  for (const { table_name: name } of rows) {
    if (name === "quickscout_rate_limits") continue;
    const r = await pglite.query(`select coalesce(string_agg(md5(x::text), ',' order by md5(x::text)), '') as h, count(*)::int as n from "${name}" x`);
    out[String(name)] = `${r.rows[0].n}:${r.rows[0].h}`;
  }
  return out;
}

const actions = async () => {
  const out: { name: string; fn: (...args: unknown[]) => Promise<unknown> }[] = [];
  for (const m of modules.filter((x) => x.server)) {
    const mod = (await import(path.resolve(m.file))) as Record<string, unknown>;
    for (const [name, fn] of m.fns) {
      if (fn.exported && typeof mod[name] === "function") out.push({ name: `${m.file}:${name}`, fn: mod[name] as never });
    }
  }
  return out;
};

/** Sem nenhum dado: null, false, "", [], {} e combinações. */
const empty = (v: unknown): boolean =>
  v === null || v === undefined || v === false || v === "" || v === 0 ||
  (typeof v === "object" && Object.values(v as object).every(empty));

/** As formas de argumento que as ações usam: id solto, dois ids e objeto com o id em qualquer campo. */
const shapes = (id: string, all: boolean): unknown[][] => {
  const any = new Proxy({} as Record<string, unknown>, {
    get: (_o, k) => (typeof k !== "string" || k === "then" || k === "toJSON" ? undefined : /id$/i.test(k) ? id : /ids$/i.test(k) ? [id] : undefined),
    has: (_o, k) => typeof k === "string" && /ids?$/i.test(k),
    ownKeys: () => [],
  });
  return all ? [[id], [id, id], [id, {}], [any], [[id]], ["document", id]] : [[id], [any]];
};

describe("chamando as ações de verdade", () => {
  it("há ações para testar (a varredura não ficou vazia)", async () => {
    expect((await actions()).length).toBeGreaterThan(300);
  });

  it("sem login, nenhuma devolve dado nem grava", async () => {
    const before = await snapshot();
    const leaks: string[] = [];
    for (const { name, fn } of await actions()) {
      for (const args of [[], [ids["documento equipe"], {}], [{ id: ids["teste equipe"] }], [ids["quadro equipe"], ids["cartão equipe"]]]) {
        actAs(null, teamId);
        const r = (await fn(...args).catch(() => null)) as { ok?: boolean; data?: unknown } | null;
        const data = r && typeof r === "object" && "ok" in r ? (r.ok ? r.data : null) : r;
        if (!empty(data)) leaks.push(`${name} → ${JSON.stringify(data).slice(0, 80)}`);
      }
    }
    expect(leaks).toEqual([]);
    expect(await snapshot()).toEqual(before);
  }, 120_000);

  /** Chama cada ação com cada id e diz quais devolveram algo marcado. */
  const sweep = async (as: (args: unknown[]) => void, entries: [string, string][], only = /./) => {
    const seen = new Set<string>();
    for (const { name, fn } of (await actions()).filter((a) => only.test(a.name))) {
      for (const [kind, id] of entries) {
        for (const args of shapes(id, kind.endsWith("equipe"))) {
          as(args);
          const r = await fn(...args).catch((e: Error) => e.message);
          if (JSON.stringify(r)?.includes(MARK)) seen.add(`${name} (${kind})`);
          if (fn.length === 0) break;
        }
        if (fn.length === 0) break;
      }
    }
    return seen;
  };

  it("com a conta de outra pessoa, nenhum id abre, muda ou apaga o que não é dela", async () => {
    const marked = async () => {
      const s: Record<string, string> = {};
      for (const [name] of Object.entries(await snapshot())) {
        const r = await pglite.query(`select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) as h from "${name}" x where x::text like '%${MARK}%'`);
        s[name] = String(r.rows[0].h);
      }
      return s;
    };
    const before = await marked();
    // Metade com o cookie da equipe da dona, que "fora" não integra.
    const leaks = await sweep((args) => actAs("fora", args.length % 2 ? teamId : null), Object.entries(ids));
    expect([...leaks]).toEqual([]);
    expect(await marked()).toEqual(before);
  }, 300_000);

  // Sem isto, uma varredura quebrada (que não acha nada) passaria por segura.
  it("controle: com a conta da dona, as mesmas leituras encontram os dados", async () => {
    const seen = await sweep(() => actAs("dona", teamId), Object.entries(ids).filter(([k]) => k.endsWith("equipe")), /:(get|list|search|find)/);
    const found = [...seen].map((x) => x.split(/[: ]/)[1]);
    for (const reader of ["getBoardDetail", "getLabTestViewData", "getTestEditData", "getTestJournal", "getThinkLabById", "getAnatixLab", "listTags", "searchLinkable"]) {
      expect(found, reader).toContain(reader);
    }
  }, 120_000);
});

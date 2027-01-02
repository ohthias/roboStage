import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { boardCardAssignees, boardCards, boards, calendarEvents, documents, engrenaLinks, engrenaProjects, quickbrickNotebooks, testConclusions, testExecutions, testVersions, tests, userPreferences } from "@/db/schema";
import { accountCapabilities } from "@/features/account/lib/capabilities";
import { eventToBoard, eventToPage, notebookToPage, projectToBoard, quickTask, setBenchBlocks, setBenchFunction, setBenchHooks, testToPage, testToTask } from "@/features/bench/actions";
import { loadAgenda, loadEventFacts, loadMembers, loadTasks } from "@/features/bench/lib/blocks.server";
import { byVersion, focusTest, loadFocusTest } from "@/features/bench/lib/focus.server";
import { BLOCK_IDS, FUNCTIONS, MAX_HOOKS, baseFunction, extraFunctions, normalizePrefs, resolveBench, toggleFunction, visibleBlocks } from "@/features/bench/lib/profile";
import { benchContext } from "@/features/bench/lib/prefs.server";
import { eventThread, leagueThread, lessonThread, notebookThread, projectThread, sequence, testThread } from "@/features/bench/lib/thread";
import { dayLabel, daysFromToday, dueOf, greeting } from "@/features/bench/lib/time";
import { QUICK_CREATE } from "@/features/engrena/shared/components/quick-create";
import { PERSONA_TYPES } from "@/features/stagebook/lib/persona";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => ({}), usePathname: () => "/dashboard" }));

const caps = accountCapabilities("competidor");

describe("perfil e funções", () => {
  it("cada função só cita blocos e criações que existem", () => {
    for (const f of Object.values(FUNCTIONS)) {
      for (const b of [...f.blocks, ...f.adds.blocks]) expect(BLOCK_IDS).toContain(b);
      for (const c of f.create) expect(QUICK_CREATE.map((q) => q.id), f.id).toContain(c);
      expect(f.hooks.length).toBeLessThanOrEqual(MAX_HOOKS);
    }
  });
  it("a função principal vem do perfil e não entra na lista do que liga e desliga", () => {
    expect(PERSONA_TYPES.map((p) => [p, baseFunction(p).id])).toEqual(
      expect.arrayContaining([["competidor", "competir"], ["mentor_tecnico", "acompanhar"], ["professor", "ensinar"], ["organizador", "organizar"], ["entusiasta", "explorar"]]),
    );
    expect(baseFunction(null).id).toBe("explorar");
    for (const p of PERSONA_TYPES) {
      const c = accountCapabilities(p);
      expect(extraFunctions(p, c).map((f) => f.id)).not.toContain(baseFunction(p).id);
      // Guardar uma função de fora do perfil não a liga.
      expect(resolveBench(p, { functions: [baseFunction(p).id] }, c).extras).toEqual([]);
    }
  });
  it("função que a conta não pode usar some; a que depende de preferência aparece presa", () => {
    expect(extraFunctions("professor", accountCapabilities("professor")).map((f) => f.id)).not.toContain("testar");
    const mentor = accountCapabilities("mentor_tecnico");
    expect(extraFunctions("mentor_tecnico", mentor).find((f) => f.id === "ensinar")).toMatchObject({ blocked: true });
    expect(resolveBench("mentor_tecnico", { functions: ["ensinar"] }, mentor).extras).toEqual([]);
  });
  it("ligar acrescenta ferramentas e blocos; desligar tira só os dela", () => {
    const start = resolveBench("competidor", undefined, caps);
    expect(start.extras.map((f) => f.id)).toEqual(["testar"]);
    expect(start.hooks).toContain("anatix");
    const on = resolveBench("competidor", toggleFunction("competidor", undefined, caps, "assistir", true), caps);
    expect(on.hooks).toEqual(expect.arrayContaining(["eventos", "showlive", "anatix"]));
    expect(on.blocks.order).toContain("competicoes");
    const off = resolveBench("competidor", toggleFunction("competidor", undefined, caps, "testar", false), caps);
    expect(off.hooks).not.toContain("anatix");
    expect(off.blocks.order).not.toContain("telemetria");
    // LabTest também é da função principal: fica.
    expect(off.hooks).toContain("labtest");
    expect(off.blocks.order).toContain("comparar");
  });
  it("numa barra arrumada à mão, só entram e saem as ferramentas da função", () => {
    const own = toggleFunction("competidor", { hooks: ["ciclos", "labtest"] }, caps, "assistir", true);
    expect(own.hooks).toEqual(["ciclos", "labtest", "eventos", "showlive"]);
    expect(toggleFunction("competidor", own, caps, "assistir", false).hooks).toEqual(["ciclos", "labtest"]);
  });
  it("não confia no que está guardado", () => {
    for (const bad of [{ order: ["tasks"], hidden: ["goals"] }, "x", null, { modes: { pessoal: "testar" } }, { profiles: { voador: {}, constructor: {} } }]) expect(normalizePrefs(bad)).toEqual({ profiles: {} });
    const p = normalizePrefs({ profiles: { competidor: { functions: ["voar", "assistir"], hooks: ["kanban", "kanban", "nada"], blocks: { order: ["metas", "turma"], hidden: ["fazer", 3] } } } });
    expect(p.profiles.competidor).toEqual({ functions: ["assistir"], hooks: ["kanban"], blocks: { order: ["metas", "turma"], hidden: ["fazer"] } });
    const b = resolveBench("competidor", p.profiles.competidor, caps).blocks;
    expect(b.order[0]).toBe("metas");
    expect(b.order).not.toContain("turma");
    expect(b.hidden).toEqual(["fazer"]);
  });
  it("bloco de equipe some no espaço pessoal", () => {
    const mentor = accountCapabilities("mentor_tecnico");
    const b = resolveBench("mentor_tecnico", undefined, mentor);
    expect(visibleBlocks(b, true, mentor)).toContain("integrantes");
    expect(visibleBlocks(b, false, mentor)).not.toContain("integrantes");
  });
});

describe("dias em Brasília", () => {
  const now = new Date("2026-12-30T23:30:00-03:00");
  it("a virada do dia não segue o relógio do servidor (UTC)", () => {
    expect(daysFromToday("2026-12-31T01:00:00-03:00", now)).toBe(1);
    expect(dayLabel("2026-12-30T22:00:00-03:00", now)).toBe("hoje");
    expect(dueOf("2026-12-30T23:59:00-03:00", now)).toBe("hoje");
    expect(dueOf("2026-12-30T10:00:00-03:00", now)).toBe("atrasadas");
    expect(dueOf(null, now)).toBe("sem-prazo");
    expect(greeting(now)).toBe("Boa noite");
    expect(greeting(new Date("2026-12-30T08:00:00-03:00"))).toBe("Bom dia");
  });
});

describe("o fio de trabalho", () => {
  const states = (t: { steps: { state: string }[] }) => t.steps.map((s) => s.state);
  it("só uma etapa é a vez, e é a primeira que falta", () => {
    expect(sequence([{ id: "a", tool: "", title: "", done: true }, { id: "b", tool: "", title: "", done: false, free: true }, { id: "c", tool: "", title: "", done: false }, { id: "d", tool: "", title: "", done: false }]).map((s) => s.state)).toEqual(["feito", "livre", "vez", "falta"]);
  });
  it("vazio, cada fio diz por onde começar", () => {
    expect(states(testThread(null, String))).toEqual(["vez", "falta", "falta", "falta", "falta"]);
    expect(states(lessonThread({ plan: null, exam: null, review: null }, String))[0]).toBe("vez");
    expect(states(eventThread({ event: null, board: null, page: null, live: null, showliveUrl: "https://x" }, String))[0]).toBe("vez");
    expect(states(leagueThread({ league: null, nextEvent: null, started: null }))[0]).toBe("vez");
    expect(notebookThread(null, String).steps[0]).toMatchObject({ id: "caderno", state: "vez" });
    expect(projectThread(null).steps[0]).toMatchObject({ id: "objetivos", state: "vez" });
  });
  it("sem execução não oferece conclusão, tarefa nem página", () => {
    const t = testThread({ id: "t", name: "T", runs: 0, lastRun: null, version: null, conclusion: null, task: null, page: null }, String);
    expect(t.steps.filter((s) => ["conclusao", "tarefa", "pagina"].includes(s.id)).every((s) => !s.action)).toBe(true);
  });
  it("turma que foi bem não ganha tarefa de revisão", () => {
    const t = lessonThread({ plan: null, exam: { id: "e", title: "P", phase: "Aberta", answered: 3, code: null, weak: null }, review: null }, String);
    expect(t.steps.at(-1)).toMatchObject({ id: "revisao", state: "livre", action: undefined });
  });
});

describe("no servidor", () => {
  let team: string;
  let test: string;
  beforeAll(async () => {
    await applySchema();
    await createUser("fora");
    team = await createTeam("Equipe", [{ userId: "tec", role: "owner" }, { userId: "comp", role: "competidor" }]);
    const [row] = await db.insert(tests).values({ userId: "comp", teamId: team, name: "Garra", mode: "runs", config: { missions: ["pontos"] } }).returning();
    test = row.id;
    const [v1, v2] = await db.insert(testVersions).values([{ testId: test, number: 1, name: "2 dedos" }, { testId: test, number: 2, name: "3 dedos", changes: ["Dedo novo"] }]).returning();
    await db.insert(testExecutions).values([40, 60, 90, 110].map((pontos, i) => ({ testId: test, executionNumber: i + 1, results: { pontos }, versionId: i < 2 ? v1.id : v2.id, createdBy: "comp" })));
    await db.insert(testConclusions).values({ testId: test, kind: "proximo_passo", body: "Reforçar o dedo do meio", createdBy: "comp" });
  });

  it("guarda funções, barra e blocos por perfil, e recusa o que não é da conta", async () => {
    actAs("comp", team);
    const { persona } = (await benchContext(await resolveStagebookScope())).access;
    const [extra] = extraFunctions(persona, (await benchContext(await resolveStagebookScope())).access.capabilities);
    await call(setBenchFunction(extra.id, false));
    await call(setBenchHooks(["kanban", "labtest", "invalida"]));
    await call(setBenchBlocks({ order: ["agenda"], hidden: ["agenda"] }));
    let ctx = await benchContext(await resolveStagebookScope());
    expect(ctx.bench.extras.map((f) => f.id)).not.toContain(extra.id);
    expect(ctx.bench).toMatchObject({ hooks: ["kanban", "labtest"], ownHooks: true, ownBlocks: true });
    expect(ctx.bench.blocks.hidden).toEqual(["agenda"]);
    // Voltar ao padrão.
    await call(setBenchHooks(null));
    await call(setBenchBlocks(null));
    ctx = await benchContext(await resolveStagebookScope());
    expect(ctx.bench).toMatchObject({ ownHooks: false, ownBlocks: false });
    // A função principal é do perfil: não se troca por aqui.
    for (const id of ["voar", ctx.bench.base.id]) expect((await setBenchFunction(id, true)).ok).toBe(false);
    expect(await db.select().from(userPreferences).where(eq(userPreferences.userId, "tec"))).toEqual([]);
  });

  it("compara versões com a média e a diferença para a anterior", async () => {
    actAs("comp", team);
    const { focus } = await focusTest(await resolveStagebookScope(), null);
    expect(byVersion(focus!).map((v) => [v.label, v.mean, v.delta])).toEqual([["2 dedos", 50, null], ["3 dedos", 100, 50]]);
  });

  it("teste → tarefa: leva a conclusão, liga e não duplica", async () => {
    actAs("comp", team);
    const a = await call(testToTask(test));
    const b = await call(testToTask(test));
    expect(b.href).toBe(a.href);
    const cards = await db.select().from(boardCards);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ title: "Reforçar o dedo do meio", description: expect.stringContaining("3 dedos: média de 100 pts") });
    expect((await db.select().from(boardCardAssignees)).map((x) => x.userId)).toEqual(["comp"]);
    expect((await loadFocusTest(await resolveStagebookScope(), test))!.task).toMatchObject({ title: "Reforçar o dedo do meio", done: false });
  });

  it("teste → página: gráfico vivo, versões e conclusão, uma vez só", async () => {
    actAs("comp", team);
    const a = await call(testToPage(test));
    expect((await call(testToPage(test))).href).toBe(a.href);
    const pages = await db.select().from(documents);
    expect(pages).toHaveLength(1);
    const content = JSON.stringify(pages[0].content);
    expect(content).toContain(`"refId":"${test}"`);
    expect(content).toContain("Reforçar o dedo do meio");
    expect(content).toContain("Média de 100 pts em 2 execuções");
    expect((await db.select().from(engrenaLinks)).map((l) => l.relation).sort()).toEqual(["documenta", "origina"]);
  });

  it("anotar tarefa usa o quadro do espaço e aparece na lista de quem anotou", async () => {
    actAs("comp", team);
    await call(quickTask("  Comprar fita  "));
    expect((await loadTasks(await resolveStagebookScope())).items.map((t) => t.title)).toContain("Comprar fita");
    expect(await db.select().from(boards)).toHaveLength(1);
    expect((await quickTask("   ")).ok).toBe(false);
    const { rows } = await loadMembers(team);
    expect(rows.find((r) => r.id === "comp")).toMatchObject({ open: 2, late: 0, runs: 4, present: null });
  });

  it("evento → quadro e roteiro ligados, uma vez só", async () => {
    actAs("tec", team);
    const [event] = await db.insert(calendarEvents).values({ teamId: team, title: "Regional", type: "competicao", startAt: new Date(Date.now() + 20 * 86_400_000), createdBy: "tec" }).returning();
    const board = await call(eventToBoard(event.id));
    const page = await call(eventToPage(event.id));
    expect((await call(eventToBoard(event.id))).href).toBe(board.href);
    expect((await call(eventToPage(event.id))).href).toBe(page.href);
    const scope = await resolveStagebookScope();
    expect(await loadEventFacts(scope, null)).toMatchObject({ event: { title: "Regional" }, board: { title: "Regional" }, page: { title: "Roteiro: Regional" }, live: null });
    // Fora dos 14 dias, a competição ainda aparece como o próximo grande dia.
    expect(await loadAgenda(scope)).toMatchObject({ rows: [], far: { title: "Regional" } });
  });

  it("projeto → quadro e caderno → página, ligados e sem duplicar", async () => {
    actAs("tec", team);
    const [project] = await db.insert(engrenaProjects).values({ teamId: team, name: "Regional", createdBy: "tec" }).returning();
    const board = await call(projectToBoard(project.id));
    const links = await db.select().from(engrenaLinks).where(eq(engrenaLinks.sourceId, project.id));
    expect(links).toMatchObject([{ targetKind: "board", relation: "contem" }]);
    expect(board.href).toContain(links[0].targetId);
    const [notebook] = await db.insert(quickbrickNotebooks).values({ teamId: team, userId: "tec", name: "Porca" }).returning();
    const page = await call(notebookToPage(notebook.id));
    expect((await call(notebookToPage(notebook.id))).href).toBe(page.href);
    actAs("fora");
    for (const r of [await projectToBoard(project.id), await notebookToPage(notebook.id), await notebookToPage("nao-e-uuid")]) expect(r.ok).toBe(false);
  });

  it("quem é de fora não leva nada adiante", async () => {
    actAs("fora");
    for (const r of [await testToTask(test), await testToPage(test)]) expect(r).toMatchObject({ ok: false, error: expect.stringContaining("não encontrado") });
    expect(await loadFocusTest(await resolveStagebookScope(), test)).toBeNull();
    expect((await focusTest(await resolveStagebookScope(), test)).focus).toBeNull();
  });
});

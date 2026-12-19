import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { boardCardAssignees, boardCards, boardColumns, boards, documents, engrenaLinks, tests } from "@/db/schema";
import { connectResources, disconnectResources, getConnections, getTramaGraph, searchLinkable } from "@/features/engrena/connections/actions";
import { addResourceToProject, createProject, deleteProject, setProjectMember, updateProject } from "@/features/engrena/projects/actions";
import { recordVisit, searchEngrena } from "@/features/engrena/shared/actions";
import { updateBancadaLayout } from "@/features/engrena/overview/actions";
import { getProject, listProjects } from "@/features/engrena/projects/lib/projects.server";
import { listRecent } from "@/features/engrena/shared/lib/recent.server";
import { getBancadaData } from "@/features/engrena/overview/lib/bancada.server";
import { normalizeLayout } from "@/features/engrena/overview/lib/widgets";
import { normalizeRelation, relationLabel } from "@/features/engrena/connections/relations";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { loadRastro } from "@/features/engrena/timeline/lib/rastro.server";
import { loadTrama } from "@/features/engrena/connections/lib/trama.server";
import { testConclusions, testExecutions } from "@/db/schema";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const ANA = "eng_ana";
const BIA = "eng_bia";
const CAIO = "eng_caio";
let teamId: string;
let otherTeam: string;

async function doc(title: string, owner: { userId?: string; teamId?: string }, content?: Record<string, unknown>) {
  const [row] = await db
    .insert(documents)
    .values({ userId: owner.userId ?? null, teamId: owner.teamId ?? null, title, createdBy: owner.userId ?? ANA, content: content ?? null })
    .returning({ id: documents.id });
  return row.id;
}

async function test(name: string, userId: string, team: string | null = null) {
  const [row] = await db.insert(tests).values({ userId, teamId: team, name, config: {} }).returning({ id: tests.id });
  return row.id;
}

beforeAll(async () => {
  await applySchema();
  await createUser(ANA);
  teamId = await createTeam("Engrena FC", [
    { userId: ANA, role: "competidor" },
    { userId: BIA, role: "owner" },
  ]);
  otherTeam = await createTeam("Outra equipe", [{ userId: CAIO, role: "owner" }]);
});

describe("Trama", () => {
  it("conecta recursos do mesmo espaço, nos dois sentidos, sem duplicar", async () => {
    actAs(ANA, teamId);
    const page = await doc("Hipóteses de precisão", { teamId });
    const run = await test("Precisão do giro", ANA, teamId);

    await call(connectResources({ sourceKind: "document", sourceId: page, targetKind: "test", targetId: run, relation: "Valida" }));
    await call(connectResources({ sourceKind: "document", sourceId: page, targetKind: "test", targetId: run, relation: "valida" }));

    const fromDoc = await call(getConnections("document", page));
    expect(fromDoc).toHaveLength(1);
    expect(fromDoc[0]).toMatchObject({ direction: "out", relation: "valida", label: "Valida" });
    expect(fromDoc[0].resource).toMatchObject({ kind: "test", title: "Precisão do giro", href: `/dashboard/labtest/${run}` });

    const fromTest = await call(getConnections("test", run));
    expect(fromTest[0]).toMatchObject({ direction: "in", label: "Validado por" });

    const graph = await call(getTramaGraph());
    expect(graph.nodes).toHaveLength(2);
    expect(graph.edges).toHaveLength(1);
  });

  it("recusa recurso de outro espaço e conexão consigo mesmo", async () => {
    actAs(ANA, teamId);
    const mine = await doc("Da equipe", { teamId });
    const personal = await doc("Pessoal da Ana", { userId: ANA });
    const foreign = await doc("De outra equipe", { teamId: otherTeam, userId: undefined });

    const r1 = await connectResources({ sourceKind: "document", sourceId: mine, targetKind: "document", targetId: personal });
    expect(r1.ok).toBe(false);
    const r2 = await connectResources({ sourceKind: "document", sourceId: mine, targetKind: "document", targetId: foreign });
    expect(r2.ok).toBe(false);
    const r3 = await connectResources({ sourceKind: "document", sourceId: mine, targetKind: "document", targetId: mine });
    expect(r3.ok).toBe(false);
    const r4 = await connectResources({ sourceKind: "nada", sourceId: mine, targetKind: "document", targetId: mine });
    expect(r4.ok).toBe(false);
    // "contem" é só de projeto.
    const other = await doc("Outra página", { teamId });
    const r5 = await connectResources({ sourceKind: "document", sourceId: mine, targetKind: "document", targetId: other, relation: "contem" });
    expect(r5.ok).toBe(false);

    // Quem é de outra equipe não lê as conexões desta.
    actAs(CAIO, otherTeam);
    expect(await call(getConnections("document", mine))).toEqual([]);
  });

  it("descarta vínculos cujo recurso foi excluído", async () => {
    actAs(ANA, teamId);
    const a = await doc("A", { teamId });
    const b = await doc("B", { teamId });
    await call(connectResources({ sourceKind: "document", sourceId: a, targetKind: "document", targetId: b }));
    await db.update(documents).set({ deletedAt: new Date() }).where(eq(documents.id, b));
    expect(await call(getConnections("document", a))).toEqual([]);
    const left = await db.select().from(engrenaLinks).where(eq(engrenaLinks.sourceId, a));
    expect(left).toHaveLength(0);
  });

  it("só quem criou ou a equipe técnica remove um vínculo", async () => {
    actAs(BIA, teamId);
    const a = await doc("Do técnico", { teamId });
    const b = await doc("Outro do técnico", { teamId });
    const { id } = await call(connectResources({ sourceKind: "document", sourceId: a, targetKind: "document", targetId: b }));
    actAs(ANA, teamId);
    expect((await disconnectResources(id)).ok).toBe(false);
    actAs(BIA, teamId);
    expect((await disconnectResources(id)).ok).toBe(true);
  });

  it("normaliza tipos de relação personalizados", () => {
    expect(normalizeRelation("  Testado   EM ")).toBe("testado em");
    expect(normalizeRelation("")).toBe("relacionado");
    expect(relationLabel("testado em", "in")).toBe("Testado em (recebido)");
  });
});

describe("Projetos integrados", () => {
  it("cria com modelo: quadro e página entram no projeto por vínculo", async () => {
    actAs(ANA, teamId);
    const { id } = await call(createProject({ name: "Robô 2027", modality: "fll", season: "2026/27", template: "design-robo" }));
    const detail = (await getProject(await resolveStagebookScope(), id))!;
    expect(detail.objectives.length).toBeGreaterThan(0);
    expect(detail.resources.map((r) => r.kind).sort()).toEqual(["board", "document"]);
    expect(detail.members).toEqual([expect.objectContaining({ userId: ANA, role: "responsavel" })]);

    const [board] = await db.select().from(boards).where(eq(boards.id, detail.resources.find((r) => r.kind === "board")!.id));
    expect(board.teamId).toBe(teamId);
    const cols = await db.select().from(boardColumns).where(eq(boardColumns.boardId, board.id));
    expect(cols.map((c) => c.name)).toContain("Prototipando");
  });

  it("adiciona recurso existente sem copiar, atualiza e conta por tipo", async () => {
    actAs(ANA, teamId);
    const { id } = await call(createProject({ name: "Inovação", template: "em-branco" }));
    const run = await test("Teste de campo", ANA, teamId);
    await call(addResourceToProject(id, "test", run));
    await call(addResourceToProject(id, "test", run));
    await call(updateProject(id, { status: "pausado", objectives: [{ text: "Validar", done: true }, { text: "" }] }));

    const list = await listProjects(await resolveStagebookScope());
    const p = list.find((x) => x.id === id)!;
    expect(p.counts).toEqual({ test: 1 });
    expect(p.status).toBe("pausado");
    expect(p.objectives).toEqual([expect.objectContaining({ text: "Validar", done: true })]);
    expect((await db.select().from(tests).where(eq(tests.name, "Teste de campo"))).length).toBe(1);

    expect((await addResourceToProject(id, "test", await test("Pessoal", ANA))).ok).toBe(false);
    expect((await updateProject(id, { status: "inventado" })).ok).toBe(false);
  });

  it("participantes só da equipe; exclusão preserva os recursos", async () => {
    actAs(ANA, teamId);
    const { id } = await call(createProject({ name: "Competição", template: "competicao", modality: "fll" }));
    expect((await setProjectMember(id, CAIO, "participante")).ok).toBe(false);
    await call(setProjectMember(id, BIA, "participante"));

    const detail = (await getProject(await resolveStagebookScope(), id))!;
    const boardId = detail.resources.find((r) => r.kind === "board")!.id;

    actAs(BIA, teamId);
    await call(deleteProject(id));
    expect(await getProject(await resolveStagebookScope(), id)).toBeNull();
    expect((await db.select().from(boards).where(eq(boards.id, boardId))).length).toBe(1);
  });

  it("outra equipe não vê nem altera o projeto", async () => {
    actAs(ANA, teamId);
    const { id } = await call(createProject({ name: "Secreto" }));
    actAs(CAIO, otherTeam);
    expect(await getProject(await resolveStagebookScope(), id)).toBeNull();
    expect((await updateProject(id, { name: "Hack" })).ok).toBe(false);
    expect((await deleteProject(id)).ok).toBe(false);
  });
});

describe("Busca, recentes e Bancada", () => {
  it("busca no título e no texto das páginas, só no espaço ativo", async () => {
    actAs(ANA);
    await doc("Diário de bordo", { userId: ANA }, {
      root: { type: "root", children: [{ type: "paragraph", children: [{ type: "text", text: "O sensor de cor falhou na mesa" }] }] },
    });
    await doc("Sem relação", { userId: ANA }, {
      root: { type: "root", children: [{ type: "paragraph", children: [{ type: "text", text: "paragraph" }] }] },
    });
    const groups = await call(searchEngrena("sensor de cor"));
    expect(groups.find((g) => g.kind === "document")?.items.map((i) => i.title)).toEqual(["Diário de bordo"]);
    // "type" não casa com as chaves do JSON do Lexical.
    const keys = await call(searchEngrena("type"));
    expect(keys.find((g) => g.kind === "document")).toBeUndefined();

    actAs(ANA, teamId);
    const team = await call(searchEngrena("sensor de cor"));
    expect(team.find((g) => g.kind === "document")).toBeUndefined();
    expect((await call(searchLinkable("Robô 2027"))).some((r) => r.kind === "project")).toBe(true);
  });

  it("'Continue de onde parou' guarda o último acesso por espaço", async () => {
    actAs(ANA, teamId);
    const a = await doc("Primeira", { teamId });
    const b = await doc("Segunda", { teamId });
    await call(recordVisit("document", a));
    await call(recordVisit("document", b));
    await call(recordVisit("document", a));
    const recent = await listRecent(await resolveStagebookScope());
    expect(recent.slice(0, 2).map((r) => r.title)).toEqual(["Primeira", "Segunda"]);

    // Recurso de outro espaço não é registrado.
    const personal = await doc("Só minha", { userId: ANA });
    expect(await call(recordVisit("document", personal))).toBe(false);

    actAs(ANA);
    expect((await listRecent(await resolveStagebookScope())).map((r) => r.title)).not.toContain("Primeira");
  });

  it("Bancada usa dados reais e respeita os widgets ocultos", async () => {
    actAs(ANA, teamId);
    const [board] = await db.insert(boards).values({ teamId, name: "Quadro", createdBy: ANA }).returning();
    const [col] = await db.insert(boardColumns).values({ boardId: board.id, name: "A fazer" }).returning();
    const yesterday = new Date(Date.now() - 86_400_000);
    const [late] = await db
      .insert(boardCards)
      .values({ boardId: board.id, columnId: col.id, title: "Trocar pneu", dueAt: yesterday, createdBy: ANA })
      .returning();
    await db.insert(boardCardAssignees).values({ cardId: late.id, userId: ANA });

    await call(updateBancadaLayout({ order: ["tasks", "attention"], hidden: ["documents", "thinklab"] }));
    const data = await getBancadaData(await resolveStagebookScope());
    expect(data.visible[0]).toBe("tasks");
    expect(data.documents).toBeUndefined();
    expect(data.tasks?.map((t) => t.title)).toContain("Trocar pneu");
    expect(data.tasks?.find((t) => t.title === "Trocar pneu")?.overdue).toBe(true);
    expect(data.attention?.some((a) => a.title === "Trocar pneu")).toBe(true);
    expect(data.projects?.some((p) => p.name === "Robô 2027")).toBe(true);
    expect(data.indicators?.connections).toBeGreaterThan(0);

    expect(normalizeLayout({ order: ["x", "tasks", "tasks"], hidden: ["y"] }).order[0]).toBe("tasks");
    expect(normalizeLayout(null).hidden).toEqual([]);
  });
});

describe("Rastro e Trama com filtros", () => {
  it("monta a linha do tempo com execuções agregadas e decisões, filtrando por pessoa e projeto", async () => {
    actAs(ANA, teamId);
    const run = await test("Rastro: giro", ANA, teamId);
    await db.insert(testExecutions).values([
      { testId: run, executionNumber: 1, createdBy: ANA, results: {} },
      { testId: run, executionNumber: 2, createdBy: ANA, results: {} },
    ]);
    await db.insert(testConclusions).values({ testId: run, kind: "decisao", body: "Trocar a roda dianteira", createdBy: BIA });
    const scope = await resolveStagebookScope();

    const all = await loadRastro(scope, { days: 7 });
    expect(all.find((e) => e.resource?.title === "Rastro: giro" && e.count === 2)?.verb).toBe("fez 2 execuções do teste");
    expect(all.find((e) => e.decision && e.detail === "Trocar a roda dianteira")?.actorName).toBe(BIA);

    const onlyBia = await loadRastro(scope, { days: 7, person: BIA });
    expect(onlyBia.every((e) => e.actorId === BIA)).toBe(true);

    const { id } = await call(createProject({ name: "Projeto do rastro" }));
    await call(addResourceToProject(id, "test", run));
    const inProject = await loadRastro(scope, { days: 7, project: id, tool: "labtest" });
    expect(inProject.length).toBeGreaterThan(0);
    expect(inProject.every((e) => e.resource?.title === "Rastro: giro")).toBe(true);

    const trama = await loadTrama(scope, { project: id });
    expect(trama.graph.edges.every((e) => e.source === `project:${id}` || e.target === `project:${id}`)).toBe(true);
    expect(trama.graph.nodes.some((n) => n.kind === "test" && n.id === run)).toBe(true);

    actAs(CAIO, otherTeam);
    const foreign = await loadRastro(await resolveStagebookScope(), { days: 7 });
    expect(foreign.some((e) => e.resource?.title === "Rastro: giro")).toBe(false);
  });
});

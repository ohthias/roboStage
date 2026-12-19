import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  boardCards,
  boardColumns,
  boards,
  documents,
  engrenaAssets,
  notifications,
  quickbrickNotebooks,
  quickbrickPhotos,
} from "@/db/schema";
import { createDecision, deleteDecision, updateDecision } from "@/features/engrena/decisions/actions";
import { getDecision, listDecisions } from "@/features/engrena/decisions/lib/decisions.server";
import { addToCycle, createCycle, updateCycle } from "@/features/engrena/cycles/actions";
import { getCycle } from "@/features/engrena/cycles/lib/cycles.server";
import { answerReview, askReview, getCollaboration, postComment, removeComment, saveNotificationPrefs, setNotificationsRead } from "@/features/engrena/collaboration/actions";
import { deleteAsset, getAssetUrl, updateAsset } from "@/features/engrena/assets/actions";
import { listAcervo } from "@/features/engrena/assets/lib/assets.server";
import { getConnections } from "@/features/engrena/connections/actions";
import { searchEngrena } from "@/features/engrena/shared/actions";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const ANA = "work_ana";
const BIA = "work_bia";
const CAIO = "work_caio";
const DUDA = "work_duda";
let teamId: string;
let otherTeam: string;

async function teamDoc(title: string) {
  const [row] = await db.insert(documents).values({ teamId, title, createdBy: ANA }).returning({ id: documents.id });
  return row.id;
}

beforeAll(async () => {
  await applySchema();
  teamId = await createTeam("Work FC", [
    { userId: ANA, role: "competidor" },
    { userId: BIA, role: "owner" },
    { userId: DUDA, role: "colaborador" },
  ]);
  otherTeam = await createTeam("Outros", [{ userId: CAIO, role: "owner" }]);
  await createUser(ANA);
});

describe("Registros de decisão", () => {
  it("cria com alternativas e participantes da equipe, liga ao recurso de origem e aparece na busca", async () => {
    actAs(ANA, teamId);
    const doc = await teamDoc("Testes do giro");
    const { id } = await call(
      createDecision({
        title: "Trocar para roda omni",
        context: "Regional em 3 semanas",
        problem: "Desvio de 4 cm",
        alternatives: [
          { id: "a", title: "Recalibrar giroscópio", pros: "barato", cons: "não resolve folga", chosen: false },
          { id: "b", title: "Roda omni", pros: "menos atrito", cons: "custo", chosen: true },
          { title: "" },
        ],
        decision: "Usar omni na dianteira",
        participants: [ANA, BIA],
        decidedOn: "2026-12-10",
        about: { kind: "document", id: doc },
      }),
    );
    const d = (await getDecision(await resolveStagebookScope(), id))!;
    expect(d.alternatives).toHaveLength(2);
    expect(d.people.map((p) => p.id).sort()).toEqual([ANA, BIA].sort());
    const links = await call(getConnections("document", doc));
    expect(links[0]).toMatchObject({ direction: "in", relation: "decide", resource: expect.objectContaining({ kind: "decision" }) });
    const found = await call(searchEngrena("omni"));
    expect(found.find((g) => g.kind === "decision")?.items[0].id).toBe(id);

    expect((await createDecision({ title: "X", participants: [CAIO] })).ok).toBe(false);
    expect((await updateDecision(id, { status: "inventado" })).ok).toBe(false);
    await call(updateDecision(id, { status: "revisada" }));
    expect((await listDecisions(await resolveStagebookScope(), { status: "revisada" })).map((x) => x.id)).toEqual([id]);

    actAs(CAIO, otherTeam);
    expect(await getDecision(await resolveStagebookScope(), id)).toBeNull();
    expect((await deleteDecision(id)).ok).toBe(false);

    actAs(DUDA, teamId);
    expect((await deleteDecision(id)).ok).toBe(false);
    actAs(BIA, teamId);
    expect((await deleteDecision(id)).ok).toBe(true);
  });
});

describe("Ciclos", () => {
  it("agrupa recursos sem copiar e calcula o progresso das tarefas", async () => {
    actAs(ANA, teamId);
    const [board] = await db.insert(boards).values({ teamId, name: "Sprint", createdBy: ANA }).returning();
    const [col] = await db.insert(boardColumns).values({ boardId: board.id, name: "A fazer" }).returning();
    const [c1] = await db.insert(boardCards).values({ boardId: board.id, columnId: col.id, title: "A", createdBy: ANA, completedAt: new Date() }).returning();
    await db.insert(boardCards).values({ boardId: board.id, columnId: col.id, title: "B", createdBy: ANA });

    const { id } = await call(createCycle({ name: "Semana de testes", startsOn: "2026-12-14", endsOn: "2026-12-20", status: "ativo" }));
    await call(addToCycle(id, "board", board.id));
    await call(addToCycle(id, "card", c1.id));
    const cycle = (await getCycle(await resolveStagebookScope(), id))!;
    expect(cycle.cards).toEqual({ done: 1, total: 2 });
    expect(cycle.resources.map((r) => r.kind).sort()).toEqual(["board", "card"]);

    expect((await createCycle({ name: "Ruim", startsOn: "2026-12-20", endsOn: "2026-12-01" })).ok).toBe(false);
    expect((await updateCycle(id, { endsOn: "2026-01-01" })).ok).toBe(false);
    await call(updateCycle(id, { retrospective: "Faltou tempo de mesa", status: "concluido" }));
    expect((await getCycle(await resolveStagebookScope(), id))?.status).toBe("concluido");
  });
});

describe("Colaboração", () => {
  it("comenta com menção, notifica, respeita preferências e só o autor apaga", async () => {
    actAs(ANA, teamId);
    const doc = await teamDoc("Caderno de engenharia");
    await call(postComment("document", doc, "@work_bia olha a seção 3", [BIA, CAIO]));
    let n = await db.select().from(notifications).where(eq(notifications.userId, BIA));
    expect(n.some((x) => x.type === "mention" && (x.data as { href?: string })?.href === `/dashboard/documents/${doc}`)).toBe(true);
    // CAIO não é da equipe: a menção é descartada.
    expect((await db.select().from(notifications).where(eq(notifications.userId, CAIO))).length).toBe(0);

    actAs(BIA, teamId);
    await call(saveNotificationPrefs(["comment"]));
    actAs(DUDA, teamId);
    await call(postComment("document", doc, "Concordo", []));
    n = await db.select().from(notifications).where(and(eq(notifications.userId, BIA), eq(notifications.type, "comment")));
    expect(n).toHaveLength(0);
    // ANA comentou antes: recebe o aviso.
    expect((await db.select().from(notifications).where(and(eq(notifications.userId, ANA), eq(notifications.type, "comment")))).length).toBe(1);

    const data = await call(getCollaboration("document", doc));
    expect(data.comments).toHaveLength(2);
    const anaComment = data.comments.find((c) => c.author.id === ANA)!;
    expect(anaComment.canDelete).toBe(false);
    expect((await removeComment(anaComment.id)).ok).toBe(false);

    actAs(CAIO, otherTeam);
    expect((await getCollaboration("document", doc)).ok).toBe(false);
  });

  it("pedido de revisão: só membro, só o revisor responde, quem pediu é avisado", async () => {
    actAs(ANA, teamId);
    const doc = await teamDoc("Relatório de testes");
    expect((await askReview("document", doc, ANA, "")).ok).toBe(false);
    expect((await askReview("document", doc, CAIO, "")).ok).toBe(false);
    await call(askReview("document", doc, BIA, "Confere os números?"));
    expect((await askReview("document", doc, BIA, "de novo")).ok).toBe(false);

    const { reviews } = await call(getCollaboration("document", doc));
    const reviewId = reviews[0].id;
    expect((await answerReview(reviewId, "aprovado", "")).ok).toBe(false);
    actAs(BIA, teamId);
    await call(answerReview(reviewId, "alteracoes", "Faltou a unidade"));
    const toAna = await db.select().from(notifications).where(and(eq(notifications.userId, ANA), eq(notifications.type, "review.responded")));
    expect(toAna[0].title).toMatch(/pediu alterações/);
    expect((await answerReview(reviewId, "aprovado", "")).ok).toBe(false);

    actAs(ANA, teamId);
    await call(setNotificationsRead([toAna[0].id], true));
    const [read] = await db.select().from(notifications).where(eq(notifications.id, toAna[0].id));
    expect(read.readAt).not.toBeNull();
    // Não marca notificação de outra pessoa.
    const [biaNote] = await db.select().from(notifications).where(eq(notifications.userId, BIA)).limit(1);
    await call(setNotificationsRead([biaNote.id], true));
    expect((await db.select().from(notifications).where(eq(notifications.id, biaNote.id)))[0].readAt).toBeNull();
  });
});

describe("Acervo", () => {
  it("lista arquivos do Acervo e do QuickBrick do espaço, com 'usado em', e protege os de outra equipe", async () => {
    actAs(ANA, teamId);
    const [asset] = await db
      .insert(engrenaAssets)
      .values({ teamId, objectKey: `engrena/team-${teamId}/a.pdf`, fileName: "regulamento.pdf", contentType: "application/pdf", size: 2048, category: "pdf", createdBy: ANA, season: "2026" })
      .returning();
    const [nb] = await db.insert(quickbrickNotebooks).values({ userId: ANA, teamId, name: "Robô v3", season: "2026" }).returning();
    await db.insert(quickbrickPhotos).values({ notebookId: nb.id, userId: ANA, objectKey: "notebooks/x/photos/1.jpg", fileName: "frente.jpg", contentType: "image/jpeg", size: 999 });

    const scope = await resolveStagebookScope();
    const all = await listAcervo(scope);
    expect(all.map((a) => a.fileName).sort()).toEqual(["frente.jpg", "regulamento.pdf"]);
    expect(all.find((a) => a.fileName === "frente.jpg")?.usedIn[0]).toMatchObject({ kind: "quickbrick", title: "Robô v3" });
    expect((await listAcervo(scope, { category: "pdf" })).length).toBe(1);
    expect((await listAcervo(scope, { q: "frente" })).length).toBe(1);

    await call(updateAsset(asset.id, { title: "Regulamento oficial", category: "documento" }));
    expect((await listAcervo(scope, { category: "documento" }))[0].name).toBe("Regulamento oficial");
    // Sem R2 configurado nos testes: a URL é recusada com mensagem clara.
    const url = await getAssetUrl("acervo", asset.id);
    expect(url.ok).toBe(false);

    actAs(CAIO, otherTeam);
    expect(await listAcervo(await resolveStagebookScope())).toEqual([]);
    expect((await updateAsset(asset.id, { title: "hack" })).ok).toBe(false);
    expect((await deleteAsset(asset.id)).ok).toBe(false);

    actAs(DUDA, teamId);
    expect((await deleteAsset(asset.id)).ok).toBe(false);
    actAs(ANA, teamId);
    expect((await deleteAsset(asset.id)).ok).toBe(true);
  });
});

import { createCard, moveCard, setCardCompleted, updateColumnRules } from "@/features/stagebook/kanban/actions/board";
import {
  addDependency,
  addSubtask,
  createBoardFromTemplate,
  getBoardSignals,
  getCardExtras,
  setBoardCustomFields,
  toggleSubtask,
  updateCardPlanning,
} from "@/features/stagebook/kanban/actions/card-extras";
import { listMyTasks } from "@/features/engrena/overview/lib/my-tasks.server";
import { boardCardAssignees as assignees } from "@/db/schema";
import { nextOccurrence } from "@/features/stagebook/kanban/lib/recurrence";

describe("Kanban (Engrena)", () => {
  it("subtarefas, dependências sem ciclo, bloqueio de conclusão, recorrência e histórico", async () => {
    actAs(ANA, teamId);
    const { id: boardId } = await call(createBoardFromTemplate("simples", "Robô"));
    const cols = await db.select().from(boardColumns).where(eq(boardColumns.boardId, boardId));
    const todo = cols.find((c) => c.name === "A fazer")!;
    const a = await call(createCard(boardId, todo.id, "Montar chassi"));
    const b = await call(createCard(boardId, todo.id, "Instalar sensores"));

    const sub = await call(addSubtask(boardId, a.id, "Parafusos"));
    await call(toggleSubtask(boardId, a.id, sub.id, true));
    await call(addDependency(boardId, b.id, a.id));
    expect((await addDependency(boardId, a.id, b.id)).ok).toBe(false); // ciclo
    expect((await addDependency(boardId, a.id, a.id)).ok).toBe(false);

    const blocked = await setCardCompleted(boardId, b.id, true);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error).toMatch(/Montar chassi/);

    const signals = await getBoardSignals(boardId);
    expect(signals[b.id].blocked).toBe(1);
    expect(signals[a.id].subtasks).toEqual([1, 1]);

    const due = new Date("2026-12-18T12:00:00Z");
    await db.update(boardCards).set({ dueAt: due }).where(eq(boardCards.id, a.id));
    await call(updateCardPlanning(boardId, a.id, { recurrence: { every: "week", interval: 1 }, estimate: 2.5, startAt: "2026-12-16" }));
    await call(setCardCompleted(boardId, a.id, true));
    const spawned = await db.select().from(boardCards).where(eq(boardCards.recurrenceSourceId, a.id));
    expect(spawned).toHaveLength(1);
    expect(spawned[0].dueAt?.toISOString()).toBe(nextOccurrence(due, { every: "week", interval: 1 })!.toISOString());
    expect(spawned[0].estimate).toBe(2.5);
    // A tarefa "Feito" do modelo conclui; "ao concluir, mover" não está no modelo simples.
    await call(setCardCompleted(boardId, b.id, true));

    const extras = await call(getCardExtras(boardId, a.id));
    expect(extras.history.map((h) => h.text).join(" | ")).toMatch(/concluiu/);
    expect(extras.subtasks).toEqual([expect.objectContaining({ title: "Parafusos", done: true })]);
    expect(extras.startAt?.slice(0, 10)).toBe("2026-12-16");

    actAs(CAIO, otherTeam);
    expect((await getCardExtras(boardId, a.id)).ok).toBe(false);
    expect((await addSubtask(boardId, a.id, "hack")).ok).toBe(false);
  });

  it("campos personalizados validados, automações de coluna e Minhas tarefas", async () => {
    actAs(ANA, teamId);
    const { id: boardId } = await call(createBoardFromTemplate("construcao", ""));
    const [board] = await db.select().from(boards).where(eq(boards.id, boardId));
    expect(board.name).toBe("Construção do robô");
    expect(board.customFields.map((f) => f.name)).toContain("Subsistema");
    const cols = await db.select().from(boardColumns).where(eq(boardColumns.boardId, boardId));
    const ideias = cols.find((c) => c.name === "Ideias")!;
    const testando = cols.find((c) => c.name === "Testando")!;
    const aprovado = cols.find((c) => c.name === "Aprovado")!;
    expect(ideias.rules.moveOnComplete).toBe(aprovado.id);

    const card = await call(createCard(boardId, ideias.id, "Garra nova"));
    const sub = board.customFields.find((f) => f.name === "Subsistema")!;
    await call(updateCardPlanning(boardId, card.id, { customFields: { [sub.id]: "Garra", inventado: 1 } }));
    await call(updateCardPlanning(boardId, card.id, { customFields: { [sub.id]: "Não existe" } }));
    const [row] = await db.select().from(boardCards).where(eq(boardCards.id, card.id));
    expect(row.customFields).toEqual({});
    await call(updateCardPlanning(boardId, card.id, { customFields: { [sub.id]: "Garra" } }));

    await call(updateColumnRules(boardId, testando.id, { assignOnEnter: true }));
    await call(moveCard(boardId, card.id, testando.id, null, null));
    expect((await db.select().from(assignees).where(eq(assignees.cardId, card.id))).map((x) => x.userId)).toEqual([ANA]);

    const mine = await listMyTasks(await resolveStagebookScope(), {});
    expect(mine.some((t) => t.id === card.id)).toBe(true);
    expect((await listMyTasks(await resolveStagebookScope(), { board: boardId, priority: "urgente" })).length).toBe(0);

    // Conclusão pela automação: vai para "Aprovado".
    await call(updateColumnRules(boardId, testando.id, { assignOnEnter: true, moveOnComplete: aprovado.id }));
    await call(setCardCompleted(boardId, card.id, true));
    const [moved] = await db.select().from(boardCards).where(eq(boardCards.id, card.id));
    expect(moved.columnId).toBe(aprovado.id);

    expect((await setBoardCustomFields(boardId, [{ name: "", type: "text" }, { name: "Peso", type: "number" }])).ok).toBe(true);
    const [after] = await db.select().from(boards).where(eq(boards.id, boardId));
    expect(after.customFields.map((f) => f.name)).toEqual(["Peso"]);
  });
});

import { createEvent, listEventsInRange, updateEvent } from "@/features/stagebook/calendar/actions";
import { createCalendarCategory } from "@/features/stagebook/calendar/engrena-actions";
import { deadlinesInRange, deliverDueReminders } from "@/features/stagebook/calendar/lib/planning.server";
import { occurrencesBetween } from "@/features/stagebook/calendar/lib/recurrence";
import { calendarEvents, milestones } from "@/db/schema";

describe("Calendário (Engrena)", () => {
  it("expande eventos recorrentes no intervalo, sem duplicar no banco", async () => {
    actAs(ANA, teamId);
    const { id } = await call(
      createEvent({
        title: "Treino",
        startAt: "2026-12-01T21:00:00.000Z",
        endAt: "2026-12-01T23:00:00.000Z",
        type: "treino",
        recurrence: { freq: "weekly", interval: 1, byWeekday: [2, 4] },
      }),
    );
    const list = await listEventsInRange(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-31T23:59:59Z"));
    const occ = list.filter((e) => e.id === id);
    expect(occ.length).toBeGreaterThanOrEqual(8);
    expect(occ.every((e) => (e.endAt!.getTime() - e.startAt.getTime()) === 2 * 3600_000)).toBe(true);
    expect(occ.some((e) => e.occurrence)).toBe(true);
    expect((await db.select().from(calendarEvents).where(eq(calendarEvents.id, id))).length).toBe(1);

    await call(updateEvent(id, { title: "Treino", startAt: "2026-12-01T21:00:00.000Z", recurrence: { freq: "daily", interval: 1, count: 3 } }));
    const daily = (await listEventsInRange(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-31T23:59:59Z"))).filter((e) => e.id === id);
    expect(daily).toHaveLength(3);

    expect(occurrencesBetween(new Date("2026-01-31T12:00:00Z"), { freq: "monthly", interval: 1 }, new Date("2026-02-01"), new Date("2026-03-01"))[0].getUTCDate()).toBe(28);
  });

  it("categorias do espaço, lembretes entregues uma vez e prazos de outras ferramentas", async () => {
    actAs(ANA, teamId);
    const { id: catId } = await call(createCalendarCategory("Mentoria", "#D96936"));
    expect((await createCalendarCategory("mentoria", "#000000")).ok).toBe(false);
    const soon = new Date(Date.now() + 30 * 60_000);
    const { id } = await call(createEvent({ title: "Reunião com mentor", startAt: soon.toISOString(), categoryId: catId, reminderMinutes: 60 }));
    expect((await db.select().from(calendarEvents).where(eq(calendarEvents.id, id)))[0].categoryId).toBe(catId);

    actAs(CAIO, otherTeam);
    expect((await createEvent({ title: "x", startAt: soon.toISOString(), categoryId: catId })).ok).toBe(false);

    actAs(ANA, teamId);
    const scope = await resolveStagebookScope();
    const first = await deliverDueReminders(scope);
    expect(first).toBe(3); // três membros
    expect(await deliverDueReminders(scope)).toBe(0);
    const reminders = await db.select().from(notifications).where(and(eq(notifications.userId, BIA), eq(notifications.type, "event.reminder")));
    expect(reminders[0].title).toBe("Lembrete: Reunião com mentor");

    await db.insert(milestones).values({ teamId, name: "Robô pronto", dueAt: new Date(Date.now() + 2 * 86_400_000), createdBy: ANA });
    const d = await deadlinesInRange(scope, new Date(), new Date(Date.now() + 5 * 86_400_000));
    expect(d.some((x) => x.kind === "milestone" && x.title === "Robô pronto")).toBe(true);
  });
});

import { getBlock } from "@/features/engrena/integrations/blocks.server";
import { getCollection } from "@/features/engrena/integrations/collections.server";
import { getEmbedEngrenaBlock } from "@/features/engrena/integrations/actions";
import { createProject, addResourceToProject } from "@/features/engrena/projects/actions";
import { loadRastro } from "@/features/engrena/timeline/lib/rastro.server";

describe("Blocos conectados e contrato Bora!", () => {
  it("monta blocos por tipo, respeita o espaço e reúne coleções de projeto", async () => {
    actAs(ANA, teamId);
    const [m] = await db
      .insert(milestones)
      .values({ teamId, name: "Robô no regional", criteria: [{ id: "c1", text: "Chassi", done: true }, { id: "c2", text: "Garra", done: false }], createdBy: ANA })
      .returning();
    const { id: decisionId } = await call(createDecision({ title: "Usar garra passiva", decision: "Garra passiva", alternatives: [{ title: "Ativa", chosen: false }, { title: "Passiva", chosen: true }] }));
    const { id: projectId } = await call(createProject({ name: "Portfólio 2027" }));
    await call(addResourceToProject(projectId, "milestone", m.id));
    await call(addResourceToProject(projectId, "decision", decisionId));

    const scope = await resolveStagebookScope();
    const goal = (await getBlock(scope, "milestone", m.id))!;
    expect(goal).toMatchObject({ version: "1.0", label: "Meta", progress: { done: 1, total: 2, label: "critérios" } });
    const dec = (await getBlock(scope, "decision", decisionId))!;
    expect(dec.items.find((i) => i.done)?.title).toBe("Passiva");
    const embed = await getEmbedEngrenaBlock(`decision:${decisionId}`);
    expect(embed.title).toBe("Usar garra passiva");

    const col = (await getCollection(scope, "project", projectId))!;
    expect(col.root.title).toBe("Portfólio 2027");
    expect(col.blocks.map((b) => b.kind).sort()).toEqual(["decision", "milestone"]);

    expect((await loadRastro(scope, { days: 7, tool: "decisoes" })).some((e) => e.resource?.title === "Usar garra passiva")).toBe(true);

    actAs(CAIO, otherTeam);
    const foreign = await resolveStagebookScope();
    expect(await getBlock(foreign, "milestone", m.id)).toBeNull();
    expect(await getCollection(foreign, "project", projectId)).toBeNull();
    await expect(getEmbedEngrenaBlock(`milestone:${m.id}`)).rejects.toThrow();
  });
});

/**
 * Testes de caracterização de calendar/actions.ts (ver documents-actions.test.ts).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { boardColumns, boards, calendarEvents, documents } from "@/db/schema";
import { createMilestone, deleteMilestone, setResourceMilestone } from "@/features/stagebook/actions/milestones";
import { addResourceTagByName, deleteTags, getResourcesTags, listTagsWithUsage } from "@/features/stagebook/actions/tags";
import { itemsWithMilestone, itemsWithTag } from "@/features/stagebook/lib/label-items.server";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { fromField, toField } from "@/lib/day";
import {
  createEvent,
  deleteEvent,
  exportCalendar,
  findConflicts,
  getEventWithDocuments,
  linkDocumentToEvent,
  listEventsInRange,
  listPagesForLinking,
  moveEvent,
  unlinkDocumentFromEvent,
  updateEvent,
} from "@/features/stagebook/calendar/actions";
import { createDocument, renameDocument } from "@/features/stagebook/documents/actions/documents";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const eventRow = async (id: string) =>
  (await db.select().from(calendarEvents).where(eq(calendarEvents.id, id)))[0];

let teamId: string;
let otherTeamId: string;

beforeAll(async () => {
  await applySchema();
  await createUser("user_gil");
  teamId = await createTeam("Equipe Delta", [
    { userId: "user_hana", role: "owner" },
    { userId: "user_ivo", role: "competidor" },
  ]);
  otherTeamId = await createTeam("Equipe Épsilon", [{ userId: "user_ivo", role: "competidor" }]);
});

describe("eventos", () => {
  it("cria com valores padrão e limpa o texto", async () => {
    actAs("user_hana");
    const event = await call(createEvent({ title: "  ", startAt: "2026-11-02T13:00:00.000Z" }));
    expect(await eventRow(event.id)).toMatchObject({
      title: "Novo evento",
      type: "evento",
      status: "confirmado",
      allDay: false,
      userId: "user_hana",
      teamId: null,
      createdBy: "user_hana",
    });
  });

  it("valida datas", async () => {
    actAs("user_hana");
    await expect(
      call(createEvent({ title: "Treino", startAt: "2026-11-02T13:00:00Z", endAt: "2026-11-01T13:00:00Z" })),
    ).rejects.toThrow("A data de fim não pode ser anterior à data de início.");
    await expect(call(createEvent({ title: "Treino", startAt: "ontem" }))).rejects.toThrow(
      "data de início inválida.",
    );
  });

  it("atualiza e exclui só dentro do escopo", async () => {
    actAs("user_hana");
    const event = await call(createEvent({ title: "Treino", startAt: "2026-11-03T13:00:00Z" }));

    actAs("user_gil");
    expect((await updateEvent(event.id, { title: "Invadido", startAt: "2026-11-03T13:00:00Z" })).ok).toBe(false);
    expect((await deleteEvent(event.id)).ok).toBe(false);
    expect((await eventRow(event.id)).title).toBe("Treino");

    actAs("user_hana");
    await call(
      updateEvent(event.id, { title: "Treino de mesa", startAt: "2026-11-03T13:00:00Z", type: "treino" }),
    );
    expect(await eventRow(event.id)).toMatchObject({ title: "Treino de mesa", type: "treino", updatedBy: "user_hana" });
    await expect(
      call(updateEvent(event.id, { title: "x", startAt: "2026-11-03T13:00:00Z", endAt: "2026-11-02T00:00:00Z" })),
    ).rejects.toThrow("A data de fim não pode ser anterior à data de início.");
    await call(deleteEvent(event.id));
    expect(await eventRow(event.id)).toBeUndefined();
  });
});

describe("páginas ligadas ao evento", () => {
  it("liga, lista e desliga páginas do mesmo escopo", async () => {
    actAs("user_hana");
    const event = await call(createEvent({ title: "Revisão", startAt: "2026-11-04T13:00:00Z" }));
    const page = await call(createDocument());
    await call(renameDocument(page.id, "Ata"));

    expect((await listPagesForLinking()).map((p) => p.id)).toContain(page.id);
    await call(linkDocumentToEvent(event.id, page.id));
    await call(linkDocumentToEvent(event.id, page.id)); // repetido não duplica
    expect((await getEventWithDocuments(event.id))?.documents).toEqual([
      { id: page.id, title: "Ata", icon: null },
    ]);

    await call(unlinkDocumentFromEvent(event.id, page.id));
    expect((await getEventWithDocuments(event.id))?.documents).toEqual([]);
  });

  it("recusa página de outro escopo e evento inexistente", async () => {
    actAs("user_gil");
    const foreignPage = await call(createDocument());
    actAs("user_hana");
    const event = await call(createEvent({ title: "Revisão", startAt: "2026-11-04T13:00:00Z" }));
    await expect(call(linkDocumentToEvent(event.id, foreignPage.id))).rejects.toThrow(
      "Os recursos precisam pertencer ao mesmo espaço",
    );
    const missing = "00000000-0000-4000-8000-000000000000";
    await expect(call(linkDocumentToEvent(missing, foreignPage.id))).rejects.toThrow("Evento não encontrado.");
    await expect(call(unlinkDocumentFromEvent(missing, foreignPage.id))).rejects.toThrow(
      "Evento não encontrado.",
    );
    expect(await getEventWithDocuments(missing)).toBeNull();
  });
});

describe("listEventsInRange", () => {
  it("lista o escopo atual e, se pedido, outras equipes do usuário", async () => {
    actAs("user_ivo", teamId);
    const mine = await call(createEvent({ title: "Equipe Delta", startAt: "2026-12-01T10:00:00Z" }));
    actAs("user_ivo", otherTeamId);
    const other = await call(createEvent({ title: "Equipe Épsilon", startAt: "2026-12-02T10:00:00Z" }));
    actAs("user_hana", teamId);
    const notMine = await call(createEvent({ title: "Só Delta", startAt: "2026-12-03T10:00:00Z" }));

    actAs("user_ivo", teamId);
    const start = new Date("2026-12-01T00:00:00Z");
    const end = new Date("2026-12-31T00:00:00Z");
    const base = (await listEventsInRange(start, end)).map((e) => e.id);
    expect(base).toEqual(expect.arrayContaining([mine.id, notMine.id]));
    expect(base).not.toContain(other.id);

    const withOther = (await listEventsInRange(start, end, [otherTeamId])).map((e) => e.id);
    expect(withOther).toContain(other.id);

    actAs("user_hana", teamId); // não é da Épsilon: o id extra é ignorado
    expect((await listEventsInRange(start, end, [otherTeamId])).map((e) => e.id)).not.toContain(other.id);
  });
});

describe("horário e séries", () => {
  const range = [new Date("2027-01-01T00:00:00Z"), new Date("2027-02-10T00:00:00Z")] as const;
  const list = async (title: string) => (await listEventsInRange(...range)).filter((e) => e.title === title);
  const starts = async (title: string) => (await list(title)).map((e) => toField(e.startAt));
  const serie = (title: string) =>
    call(createEvent({ title, startAt: "2027-01-05T19:00", endAt: "2027-01-05T21:00", recurrence: { freq: "weekly", interval: 1, byWeekday: [2], count: 5 } }));
  const occ = (day: string) => fromField(`${day}T19:00`).toISOString();

  it("19h do formulário é 19h em Brasília, e salvar de novo não anda", async () => {
    actAs("user_hana");
    const { id } = await call(createEvent({ title: "Hora", startAt: "2027-01-04T19:00" }));
    expect((await eventRow(id)).startAt.toISOString()).toBe("2027-01-04T22:00:00.000Z");
    await call(updateEvent(id, { title: "Hora", startAt: toField((await eventRow(id)).startAt) }));
    expect(await starts("Hora")).toEqual(["2027-01-04T19:00"]);
  });

  it("evento antigo sem fim não aparece em outro mês", async () => {
    actAs("user_hana");
    await call(createEvent({ title: "Velho", startAt: "2026-03-01T10:00" }));
    expect(await list("Velho")).toEqual([]);
  });

  it("mudar só um dia tira da série e leva tags, meta e páginas", async () => {
    actAs("user_hana");
    const { id } = await serie("Um dia");
    const { tag } = await call(addResourceTagByName("calendar-event", id, "mesa"));
    const saved = await call(updateEvent(id, { title: "Um dia", startAt: "2027-01-13T20:00" }, { occurrence: occ("2027-01-12"), scope: "one" }));
    expect(saved.id).not.toBe(id);
    expect(await starts("Um dia")).toEqual(["2027-01-05T19:00", "2027-01-13T20:00", "2027-01-19T19:00", "2027-01-26T19:00", "2027-02-02T19:00"]);
    expect((await getResourcesTags("calendar-event", [saved.id]))[saved.id]).toMatchObject([{ id: tag.id }]);
    // O dia já saiu: não dá para tirar duas vezes.
    expect((await deleteEvent(id, { occurrence: occ("2027-01-12"), scope: "one" })).ok).toBe(false);
  });

  it("este e os próximos parte a série e reparte a contagem", async () => {
    actAs("user_hana");
    const { id } = await serie("Parte");
    await call(moveEvent(id, "2027-01-20T18:00", { occurrence: occ("2027-01-19"), scope: "following" }));
    // As terças viram quartas daqui para a frente: 2 antes, 3 depois.
    expect(await starts("Parte")).toEqual(["2027-01-05T19:00", "2027-01-12T19:00", "2027-01-20T18:00", "2027-01-27T18:00", "2027-02-03T18:00"]);
  });

  it("todos: a mudança num dia do meio vale desde o primeiro", async () => {
    actAs("user_hana");
    const { id } = await serie("Todos");
    await call(deleteEvent(id, { occurrence: occ("2027-01-19"), scope: "one" }));
    await call(moveEvent(id, "2027-01-13T20:00", { occurrence: occ("2027-01-12"), scope: "all" }));
    expect(await starts("Todos")).toEqual(["2027-01-06T20:00", "2027-01-13T20:00", "2027-01-27T20:00", "2027-02-03T20:00"]);
    expect((await list("Todos")).every((e) => e.endAt!.getTime() - e.startAt.getTime() === 2 * 3_600_000)).toBe(true);
    await call(deleteEvent(id, { occurrence: occ("2027-01-13").replace("22:00", "23:00"), scope: "following" }));
    expect(await starts("Todos")).toEqual(["2027-01-06T20:00"]);
    await call(deleteEvent(id));
    expect(await list("Todos")).toEqual([]);
  });

  it("avisa choque de horário, sem contar o próprio, o cancelado e o que só encosta", async () => {
    actAs("user_hana");
    const { id } = await call(createEvent({ title: "Choque", startAt: "2027-03-01T14:00", endAt: "2027-03-01T16:00" }));
    await call(createEvent({ title: "Caiu", startAt: "2027-03-01T14:00", endAt: "2027-03-01T16:00", status: "cancelado" }));
    const titles = async (startAt: string, endAt: string, ignoreId?: string) => (await call(findConflicts({ startAt, endAt, ignoreId }))).map((c) => c.title);
    expect(await titles("2027-03-01T15:00", "2027-03-01T17:00")).toEqual(["Choque"]);
    expect(await titles("2027-03-01T16:00", "2027-03-01T17:00")).toEqual([]);
    expect(await titles("2027-03-01T15:00", "2027-03-01T17:00", id)).toEqual([]);
    actAs("user_gil");
    expect(await titles("2027-03-01T15:00", "2027-03-01T17:00")).toEqual([]);
    expect((await moveEvent(id, "2027-03-02T10:00")).ok).toBe(false);
    expect(await call(exportCalendar())).not.toContain("Choque");
  });
});

describe("tags e metas", () => {
  it("a página lista os itens do espaço, sem os da lixeira", async () => {
    actAs("user_hana");
    const page = await call(createDocument());
    const { id } = await call(createEvent({ title: "Com meta", startAt: "2027-04-01T10:00" }));
    const { tag } = await call(addResourceTagByName("document", page.id, "lista"));
    await call(addResourceTagByName("calendar-event", id, "lista"));
    const goal = await call(createMilestone({ name: "Regional", dueAt: "2027-04-02", criteria: [{ text: "Garra" }] }));
    expect(goal).toMatchObject({ dueAt: "2027-04-02T00:00:00.000Z", criteria: [{ text: "Garra", done: false }] });
    await call(setResourceMilestone("calendar-event", id, goal.id));
    const scope = await resolveStagebookScope();
    expect((await itemsWithTag(scope, tag.id)).map((i) => i.tool).sort()).toEqual(["calendar-event", "document"]);
    expect(await itemsWithMilestone(scope, goal.id)).toMatchObject([{ kind: "event", title: "Com meta", href: `/dashboard/calendar?evento=${id}` }]);
    await db.update(documents).set({ deletedAt: new Date() }).where(eq(documents.id, page.id));
    expect((await itemsWithTag(scope, tag.id)).map((i) => i.tool)).toEqual(["calendar-event"]);
    expect((await listTagsWithUsage()).find((t) => t.id === tag.id)).toMatchObject({ total: 1, usage: { document: 0 } });
    actAs("user_gil");
    expect(await itemsWithTag(await resolveStagebookScope(), tag.id)).toEqual([]);
    expect(await call(deleteTags([tag.id]))).toEqual({ deleted: 0 });
  });

  it("excluir a meta solta a coluna do Kanban que só aceitava ela", async () => {
    actAs("user_hana");
    const goal = await call(createMilestone({ name: "Some" }));
    const [board] = await db.insert(boards).values({ userId: "user_hana", name: "Quadro", createdBy: "user_hana" }).returning();
    const [col] = await db.insert(boardColumns).values({ boardId: board.id, name: "Só da meta", rules: { milestoneId: goal.id, maxCards: 3 } }).returning();
    await call(deleteMilestone(goal.id));
    const [after] = await db.select().from(boardColumns).where(eq(boardColumns.id, col.id));
    expect(after.rules).toEqual({ maxCards: 3 });
  });
});

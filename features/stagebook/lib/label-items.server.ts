import "server-only";

import { and, eq, inArray, isNotNull, sql, type AnyColumn } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import {
  boardCards,
  boardCardTags,
  calendarEvents,
  calendarEventTags,
  documents,
  documentTags,
  examQuestions,
  examQuestionTags,
  exams,
  examTags,
  journalEntries,
  journalEntryTags,
  tests,
  testTags,
  thinklab,
  thinklabTags,
} from "@/db/schema";
import { quickbrickNotebooks, quickbrickNotebookTags } from "@/db/schema/quickbrick";
import { resolveRefs } from "@/features/engrena/shared/lib/resources.server";
import type { ResourceKind, ResourceRef } from "@/features/engrena/shared/resources";
import type { StagebookScope } from "./scope";
import type { LabelableKind } from "../types/labels";

/** Onde cada ferramenta guarda a tag (tabela de vínculo) e a meta (coluna do item). */
type Place = { kinds: ResourceKind[]; link: PgTable; item: AnyColumn; tag: AnyColumn; table: PgTable; id: AnyColumn; milestone: AnyColumn };
const PLACES: Record<LabelableKind, Place> = {
  "kanban-card": { kinds: ["card"], link: boardCardTags, item: boardCardTags.cardId, tag: boardCardTags.tagId, table: boardCards, id: boardCards.id, milestone: boardCards.milestoneId },
  document: { kinds: ["document"], link: documentTags, item: documentTags.documentId, tag: documentTags.tagId, table: documents, id: documents.id, milestone: documents.milestoneId },
  "calendar-event": { kinds: ["event"], link: calendarEventTags, item: calendarEventTags.eventId, tag: calendarEventTags.tagId, table: calendarEvents, id: calendarEvents.id, milestone: calendarEvents.milestoneId },
  thinklab: { kinds: ["thinklab"], link: thinklabTags, item: thinklabTags.thinklabId, tag: thinklabTags.tagId, table: thinklab, id: thinklab.id, milestone: thinklab.milestoneId },
  labtest: { kinds: ["test"], link: testTags, item: testTags.testId, tag: testTags.tagId, table: tests, id: tests.id, milestone: tests.milestoneId },
  quickbrick: { kinds: ["quickbrick"], link: quickbrickNotebookTags, item: quickbrickNotebookTags.notebookId, tag: quickbrickNotebookTags.tagId, table: quickbrickNotebooks, id: quickbrickNotebooks.id, milestone: quickbrickNotebooks.milestoneId },
  journal: { kinds: ["journal"], link: journalEntryTags, item: journalEntryTags.entryId, tag: journalEntryTags.tagId, table: journalEntries, id: journalEntries.id, milestone: journalEntries.milestoneId },
  // Prova e simulado dividem a tabela: a fonte certa se reconhece pelo id.
  exam: { kinds: ["exam", "mock"], link: examTags, item: examTags.examId, tag: examTags.tagId, table: exams, id: exams.id, milestone: exams.milestoneId },
  question: { kinds: ["question"], link: examQuestionTags, item: examQuestionTags.questionId, tag: examQuestionTags.tagId, table: examQuestions, id: examQuestions.id, milestone: examQuestions.milestoneId },
};
const KINDS = Object.keys(PLACES) as LabelableKind[];
const MAX_PER_TOOL = 200;

export type LabelItem = ResourceRef & { tool: LabelableKind; /** Tarefa concluída. */ done?: boolean };

async function itemsFrom(scope: StagebookScope, idsOf: (p: Place) => Promise<{ id: string }[]>): Promise<LabelItem[]> {
  const found = (await Promise.all(KINDS.map(async (tool) => (await idsOf(PLACES[tool])).flatMap(({ id }) => PLACES[tool].kinds.map((kind) => ({ tool, kind, id })))))).flat();
  // `resolveRefs` confere o espaço, a lixeira e o que só a equipe técnica pode ver.
  const refs = await resolveRefs(scope, found);
  const cards = found.filter((f) => f.kind === "card").map((f) => f.id);
  const done = new Set(
    cards.length ? (await db.select({ id: boardCards.id }).from(boardCards).where(and(inArray(boardCards.id, cards), isNotNull(boardCards.completedAt)))).map((r) => r.id) : [],
  );
  return found
    .flatMap(({ tool, kind, id }) => {
      const ref = refs.get(`${kind}:${id}`);
      return ref ? [{ ...ref, tool, ...(kind === "card" && { done: done.has(id) }) }] : [];
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export const itemsWithTag = (scope: StagebookScope, tagId: string) =>
  itemsFrom(scope, (p) => db.select({ id: sql<string>`${p.item}` }).from(p.link).where(eq(p.tag, tagId)).limit(MAX_PER_TOOL));

export const itemsWithMilestone = (scope: StagebookScope, milestoneId: string) =>
  itemsFrom(scope, (p) => db.select({ id: sql<string>`${p.id}` }).from(p.table).where(eq(p.milestone, milestoneId)).limit(MAX_PER_TOOL));

import "server-only";

import { dayKey, dueDay, formatDay } from "@/lib/day";
import { and, desc, eq, inArray, isNull, ne, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { canSeeKind } from "@/features/account/lib/capabilities";
import { getAccountAccess } from "@/features/account/lib/capabilities.server";
import {
  anatixLabs,
  anatixSessions,
  engrenaAssets,
  engrenaCycles,
  engrenaDecisions,
  examQuestions,
  exams,
  boardCards,
  boards,
  calendarEvents,
  documents,
  engrenaProjects,
  folders,
  journalEntries,
  milestones,
  quickbrickNotebooks,
  tests,
  thinklab,
} from "@/db/schema";
import { creatorScopeWhere, isOwnedByScope, scopeWhere } from "@/features/stagebook/lib/permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { roleCan } from "@/features/stagebook/lib/team-permissions";
import type { ExamKind } from "@/db/schema";
import {
  RESOURCE_KINDS,
  refKey,
  resourceHref,
  type ResourceKind,
  type ResourceRef,
} from "../resources";

/**
 * Registro de fontes do Engrena. Cada ferramenta vira uma fonte com a mesma
 * forma (id, título, ícone, dono, atualização), e o resto do Engrena (busca,
 * Trama, Bancada, projetos, "Continue de onde parou") não precisa saber de
 * que tabela o recurso vem. Mesmo padrão de `stagebook/lib/pins-core.ts`.
 *
 * Toda leitura passa pelo escopo: `search` filtra no SQL; `byIds` devolve o
 * dono e o chamador confere com `isOwnedByScope` (ver `resolveRefs`).
 */

export type SourceRow = {
  id: string;
  title: string | null;
  icon: string | null;
  userId: string | null;
  teamId: string | null;
  updatedAt: Date;
  /** Contêiner (quadro do cartão). */
  parentId?: string | null;
  /** Data relevante (início do evento, prazo do marco). */
  date?: Date | string | null;
  context?: string | null;
  /** Na equipe, só técnico e mentor podem saber que existe. */
  staffOnly?: boolean;
};

type Source = {
  byIds(ids: string[]): Promise<SourceRow[]>;
  search(scope: StagebookScope, q: string, limit: number): Promise<SourceRow[]>;
};

const managesExams = (scope: StagebookScope) => scope.type === "personal" || roleCan(scope.role, "exam.manage");

function escapeLike(q: string) {
  return `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
}

const like = (column: AnyColumn | SQL, q: string): SQL | undefined => (q ? sql`${column} ilike ${escapeLike(q)}` : undefined);

/** Busca no texto do Lexical (nós de texto), sem casar com as chaves do JSON. */
function lexicalTextMatches(column: AnyColumn, q: string): SQL | undefined {
  if (q.length < 3) return undefined;
  return sql`exists (select 1 from jsonb_path_query(${column}, '$.** ? (@.type == "text").text') as t(v) where t.v #>> '{}' ilike ${escapeLike(q)})`;
}

/** Dia do evento (AAAA-MM-DD): dia inteiro é só a data; com hora, o dia de Brasília. */
const eventDay = sql<string>`to_char(${calendarEvents.startAt} at time zone (case when ${calendarEvents.allDay} then 'UTC' else 'America/Sao_Paulo' end), 'YYYY-MM-DD')`;

const docOwnerWhere = (scope: StagebookScope) =>
  scope.type === "personal"
    ? and(eq(documents.userId, scope.userId), isNull(documents.teamId))
    : eq(documents.teamId, scope.teamId);

const STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  active: "Em andamento",
  completed: "Concluído",
  open: "Aberta",
  closed: "Encerrada",
  // decisões e ciclos
  proposta: "Proposta",
  decidida: "Decidida",
  revisada: "Revisada",
  substituida: "Substituída",
  planejado: "Planejado",
  ativo: "Ativo",
  concluido: "Concluído",
};

const ASSET_LABEL: Record<string, string> = {
  imagem: "Imagem",
  video: "Vídeo",
  pdf: "PDF",
  codigo: "Código",
  modelagem: "Modelagem",
  studio: "Studio 2.0",
  dados: "Dados",
  documento: "Documento",
  outro: "Arquivo",
};

/** Prova e simulado: título e situação. Nota, resposta e gabarito nunca passam por aqui. */
function examSource(kind: ExamKind): Source {
  const columns = {
    id: exams.id,
    title: exams.title,
    icon: sql<null>`null`,
    userId: exams.userId,
    teamId: exams.teamId,
    updatedAt: exams.updatedAt,
    date: exams.closesAt,
    context: exams.status,
    staffOnly: sql<boolean>`${exams.status} = 'draft'`,
  };
  return {
    byIds: (ids) => db.select(columns).from(exams).where(and(eq(exams.kind, kind), inArray(exams.id, ids))),
    search: (scope, q, limit) =>
      db
        .select(columns)
        .from(exams)
        .where(and(eq(exams.kind, kind), scopeWhere(scope, { userId: exams.userId, teamId: exams.teamId }), managesExams(scope) ? undefined : ne(exams.status, "draft"), like(exams.title, q)))
        .orderBy(desc(exams.updatedAt))
        .limit(limit),
  };
}

const questionColumns = {
  id: examQuestions.id,
  title: sql<string>`left(${examQuestions.statement}, 120)`,
  icon: sql<null>`null`,
  userId: examQuestions.userId,
  teamId: examQuestions.teamId,
  updatedAt: examQuestions.updatedAt,
  context: examQuestions.theme,
  staffOnly: sql<boolean>`true`,
};

const SOURCES: Record<ResourceKind, Source> = {
  exam: examSource("prova"),
  mock: examSource("simulado"),
  question: {
    byIds: (ids) => db.select(questionColumns).from(examQuestions).where(inArray(examQuestions.id, ids)),
    search: async (scope, q, limit) =>
      managesExams(scope)
        ? db
            .select(questionColumns)
            .from(examQuestions)
            .where(and(scopeWhere(scope, { userId: examQuestions.userId, teamId: examQuestions.teamId }), q ? or(like(examQuestions.statement, q), like(examQuestions.theme, q)) : undefined))
            .orderBy(desc(examQuestions.updatedAt))
            .limit(limit)
        : [],
  },
  project: {
    byIds: (ids) =>
      db
        .select({
          id: engrenaProjects.id,
          title: engrenaProjects.name,
          icon: engrenaProjects.icon,
          userId: engrenaProjects.userId,
          teamId: engrenaProjects.teamId,
          updatedAt: engrenaProjects.updatedAt,
          context: engrenaProjects.season,
        })
        .from(engrenaProjects)
        .where(inArray(engrenaProjects.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: engrenaProjects.id,
          title: engrenaProjects.name,
          icon: engrenaProjects.icon,
          userId: engrenaProjects.userId,
          teamId: engrenaProjects.teamId,
          updatedAt: engrenaProjects.updatedAt,
          context: engrenaProjects.season,
        })
        .from(engrenaProjects)
        .where(
          and(
            scopeWhere(scope, { userId: engrenaProjects.userId, teamId: engrenaProjects.teamId }),
            q ? or(like(engrenaProjects.name, q), like(engrenaProjects.description, q)) : undefined,
          ),
        )
        .orderBy(desc(engrenaProjects.updatedAt))
        .limit(limit),
  },
  document: {
    byIds: (ids) =>
      db
        .select({ id: documents.id, title: documents.title, icon: documents.icon, userId: documents.userId, teamId: documents.teamId, updatedAt: documents.updatedAt })
        .from(documents)
        .where(and(inArray(documents.id, ids), isNull(documents.deletedAt))),
    search: (scope, q, limit) =>
      db
        .select({ id: documents.id, title: documents.title, icon: documents.icon, userId: documents.userId, teamId: documents.teamId, updatedAt: documents.updatedAt })
        .from(documents)
        .where(
          and(
            docOwnerWhere(scope),
            isNull(documents.deletedAt),
            q ? or(like(documents.title, q), like(documents.description, q), lexicalTextMatches(documents.content, q)) : undefined,
          ),
        )
        .orderBy(desc(documents.updatedAt))
        .limit(limit),
  },
  folder: {
    byIds: (ids) =>
      db
        .select({ id: folders.id, title: folders.name, icon: folders.icon, userId: folders.userId, teamId: folders.teamId, updatedAt: folders.updatedAt })
        .from(folders)
        .where(inArray(folders.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({ id: folders.id, title: folders.name, icon: folders.icon, userId: folders.userId, teamId: folders.teamId, updatedAt: folders.updatedAt })
        .from(folders)
        .where(and(scopeWhere(scope, { userId: folders.userId, teamId: folders.teamId }), like(folders.name, q)))
        .orderBy(desc(folders.updatedAt))
        .limit(limit),
  },
  board: {
    byIds: (ids) =>
      db
        .select({ id: boards.id, title: boards.name, icon: boards.icon, userId: boards.userId, teamId: boards.teamId, updatedAt: boards.updatedAt })
        .from(boards)
        .where(inArray(boards.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({ id: boards.id, title: boards.name, icon: boards.icon, userId: boards.userId, teamId: boards.teamId, updatedAt: boards.updatedAt })
        .from(boards)
        .where(and(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }), like(boards.name, q)))
        .orderBy(desc(boards.updatedAt))
        .limit(limit),
  },
  card: {
    // O dono do cartão é o dono do quadro.
    byIds: (ids) =>
      db
        .select({
          id: boardCards.id,
          title: boardCards.title,
          icon: sql<null>`null`,
          userId: boards.userId,
          teamId: boards.teamId,
          updatedAt: boardCards.updatedAt,
          parentId: boardCards.boardId,
          date: boardCards.dueAt,
          context: boards.name,
        })
        .from(boardCards)
        .innerJoin(boards, eq(boards.id, boardCards.boardId))
        .where(inArray(boardCards.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: boardCards.id,
          title: boardCards.title,
          icon: sql<null>`null`,
          userId: boards.userId,
          teamId: boards.teamId,
          updatedAt: boardCards.updatedAt,
          parentId: boardCards.boardId,
          date: boardCards.dueAt,
          context: boards.name,
        })
        .from(boardCards)
        .innerJoin(boards, eq(boards.id, boardCards.boardId))
        .where(
          and(
            scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }),
            q ? or(like(boardCards.title, q), like(boardCards.description, q)) : undefined,
          ),
        )
        .orderBy(desc(boardCards.updatedAt))
        .limit(limit),
  },
  event: {
    byIds: (ids) =>
      db
        .select({
          id: calendarEvents.id,
          title: calendarEvents.title,
          icon: calendarEvents.icon,
          userId: calendarEvents.userId,
          teamId: calendarEvents.teamId,
          updatedAt: calendarEvents.updatedAt,
          date: eventDay,
        })
        .from(calendarEvents)
        .where(inArray(calendarEvents.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: calendarEvents.id,
          title: calendarEvents.title,
          icon: calendarEvents.icon,
          userId: calendarEvents.userId,
          teamId: calendarEvents.teamId,
          updatedAt: calendarEvents.updatedAt,
          date: eventDay,
        })
        .from(calendarEvents)
        .where(
          and(
            scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }),
            q ? or(like(calendarEvents.title, q), like(calendarEvents.location, q)) : undefined,
          ),
        )
        .orderBy(desc(calendarEvents.startAt))
        .limit(limit),
  },
  milestone: {
    byIds: (ids) =>
      db
        .select({
          id: milestones.id,
          title: milestones.name,
          icon: sql<null>`null`,
          userId: milestones.userId,
          teamId: milestones.teamId,
          updatedAt: milestones.updatedAt,
          date: milestones.dueAt,
        })
        .from(milestones)
        .where(inArray(milestones.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: milestones.id,
          title: milestones.name,
          icon: sql<null>`null`,
          userId: milestones.userId,
          teamId: milestones.teamId,
          updatedAt: milestones.updatedAt,
          date: milestones.dueAt,
        })
        .from(milestones)
        .where(
          and(
            scopeWhere(scope, { userId: milestones.userId, teamId: milestones.teamId }),
            q ? or(like(milestones.name, q), like(milestones.description, q)) : undefined,
          ),
        )
        .orderBy(desc(milestones.updatedAt))
        .limit(limit),
  },
  thinklab: {
    byIds: (ids) =>
      db
        .select({ id: thinklab.id, title: thinklab.name, icon: sql<null>`null`, userId: thinklab.userId, teamId: thinklab.teamId, updatedAt: thinklab.updatedAt })
        .from(thinklab)
        .where(inArray(thinklab.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({ id: thinklab.id, title: thinklab.name, icon: sql<null>`null`, userId: thinklab.userId, teamId: thinklab.teamId, updatedAt: thinklab.updatedAt })
        .from(thinklab)
        .where(
          and(
            creatorScopeWhere(scope, { userId: thinklab.userId, teamId: thinklab.teamId }),
            // `config.text` é o texto do quadro, gravado a cada salvamento.
            q ? or(like(thinklab.name, q), like(thinklab.description, q), like(sql`${thinklab.config}->>'text'`, q)) : undefined,
          ),
        )
        .orderBy(desc(thinklab.updatedAt))
        .limit(limit),
  },
  test: {
    byIds: (ids) =>
      db
        .select({
          id: tests.id,
          title: tests.name,
          icon: sql<null>`null`,
          userId: tests.userId,
          teamId: tests.teamId,
          updatedAt: tests.updatedAt,
          context: tests.status,
        })
        .from(tests)
        .where(inArray(tests.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: tests.id,
          title: tests.name,
          icon: sql<null>`null`,
          userId: tests.userId,
          teamId: tests.teamId,
          updatedAt: tests.updatedAt,
          context: tests.status,
        })
        .from(tests)
        .where(
          and(
            creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId }),
            q ? or(like(tests.name, q), like(tests.description, q)) : undefined,
          ),
        )
        .orderBy(desc(tests.updatedAt))
        .limit(limit),
  },
  quickbrick: {
    byIds: (ids) =>
      db
        .select({
          id: quickbrickNotebooks.id,
          title: quickbrickNotebooks.name,
          icon: sql<null>`null`,
          userId: quickbrickNotebooks.userId,
          teamId: quickbrickNotebooks.teamId,
          updatedAt: quickbrickNotebooks.updatedAt,
          context: quickbrickNotebooks.robotName,
        })
        .from(quickbrickNotebooks)
        .where(inArray(quickbrickNotebooks.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: quickbrickNotebooks.id,
          title: quickbrickNotebooks.name,
          icon: sql<null>`null`,
          userId: quickbrickNotebooks.userId,
          teamId: quickbrickNotebooks.teamId,
          updatedAt: quickbrickNotebooks.updatedAt,
          context: quickbrickNotebooks.robotName,
        })
        .from(quickbrickNotebooks)
        .where(
          and(
            creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId }),
            q ? or(like(quickbrickNotebooks.name, q), like(quickbrickNotebooks.robotName, q)) : undefined,
          ),
        )
        .orderBy(desc(quickbrickNotebooks.updatedAt))
        .limit(limit),
  },
  journal: {
    byIds: (ids) =>
      db
        .select({
          id: journalEntries.id,
          title: journalEntries.title,
          icon: sql<null>`null`,
          userId: journalEntries.userId,
          teamId: journalEntries.teamId,
          updatedAt: journalEntries.updatedAt,
          date: journalEntries.entryDate,
        })
        .from(journalEntries)
        .where(inArray(journalEntries.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: journalEntries.id,
          title: journalEntries.title,
          icon: sql<null>`null`,
          userId: journalEntries.userId,
          teamId: journalEntries.teamId,
          updatedAt: journalEntries.updatedAt,
          date: journalEntries.entryDate,
        })
        .from(journalEntries)
        .where(
          and(
            scopeWhere(scope, { userId: journalEntries.userId, teamId: journalEntries.teamId }),
            q ? or(like(journalEntries.title, q), like(journalEntries.searchText, q)) : undefined,
          ),
        )
        .orderBy(desc(journalEntries.updatedAt))
        .limit(limit),
  },
  decision: {
    byIds: (ids) =>
      db
        .select({
          id: engrenaDecisions.id,
          title: engrenaDecisions.title,
          icon: sql<null>`null`,
          userId: engrenaDecisions.userId,
          teamId: engrenaDecisions.teamId,
          updatedAt: engrenaDecisions.updatedAt,
          date: engrenaDecisions.decidedOn,
          context: engrenaDecisions.status,
        })
        .from(engrenaDecisions)
        .where(inArray(engrenaDecisions.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: engrenaDecisions.id,
          title: engrenaDecisions.title,
          icon: sql<null>`null`,
          userId: engrenaDecisions.userId,
          teamId: engrenaDecisions.teamId,
          updatedAt: engrenaDecisions.updatedAt,
          date: engrenaDecisions.decidedOn,
          context: engrenaDecisions.status,
        })
        .from(engrenaDecisions)
        .where(
          and(
            scopeWhere(scope, { userId: engrenaDecisions.userId, teamId: engrenaDecisions.teamId }),
            q
              ? or(
                  like(engrenaDecisions.title, q),
                  like(engrenaDecisions.problem, q),
                  like(engrenaDecisions.decision, q),
                  like(engrenaDecisions.justification, q),
                )
              : undefined,
          ),
        )
        .orderBy(desc(engrenaDecisions.updatedAt))
        .limit(limit),
  },
  cycle: {
    byIds: (ids) =>
      db
        .select({
          id: engrenaCycles.id,
          title: engrenaCycles.name,
          icon: sql<null>`null`,
          userId: engrenaCycles.userId,
          teamId: engrenaCycles.teamId,
          updatedAt: engrenaCycles.updatedAt,
          date: engrenaCycles.endsOn,
          context: engrenaCycles.status,
        })
        .from(engrenaCycles)
        .where(inArray(engrenaCycles.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: engrenaCycles.id,
          title: engrenaCycles.name,
          icon: sql<null>`null`,
          userId: engrenaCycles.userId,
          teamId: engrenaCycles.teamId,
          updatedAt: engrenaCycles.updatedAt,
          date: engrenaCycles.endsOn,
          context: engrenaCycles.status,
        })
        .from(engrenaCycles)
        .where(
          and(
            scopeWhere(scope, { userId: engrenaCycles.userId, teamId: engrenaCycles.teamId }),
            q ? or(like(engrenaCycles.name, q), like(engrenaCycles.goal, q)) : undefined,
          ),
        )
        .orderBy(desc(engrenaCycles.startsOn))
        .limit(limit),
  },
  asset: {
    byIds: (ids) =>
      db
        .select({
          id: engrenaAssets.id,
          title: sql<string>`coalesce(${engrenaAssets.title}, ${engrenaAssets.fileName})`,
          icon: sql<null>`null`,
          userId: engrenaAssets.userId,
          teamId: engrenaAssets.teamId,
          updatedAt: engrenaAssets.updatedAt,
          context: engrenaAssets.category,
        })
        .from(engrenaAssets)
        .where(inArray(engrenaAssets.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: engrenaAssets.id,
          title: sql<string>`coalesce(${engrenaAssets.title}, ${engrenaAssets.fileName})`,
          icon: sql<null>`null`,
          userId: engrenaAssets.userId,
          teamId: engrenaAssets.teamId,
          updatedAt: engrenaAssets.updatedAt,
          context: engrenaAssets.category,
        })
        .from(engrenaAssets)
        .where(
          and(
            scopeWhere(scope, { userId: engrenaAssets.userId, teamId: engrenaAssets.teamId }),
            q ? or(like(engrenaAssets.title, q), like(engrenaAssets.fileName, q), like(engrenaAssets.description, q)) : undefined,
          ),
        )
        .orderBy(desc(engrenaAssets.updatedAt))
        .limit(limit),
  },
  anatix: {
    // Sessão de telemetria: o dono é o do laboratório (criador em user_id, como nos testes).
    byIds: (ids) =>
      db
        .select({
          id: anatixSessions.id,
          title: sql<string>`coalesce(${anatixSessions.robotName}, ${anatixLabs.name})`,
          icon: sql<null>`null`,
          userId: anatixLabs.userId,
          teamId: anatixLabs.teamId,
          updatedAt: anatixSessions.startedAt,
          parentId: anatixLabs.id,
          date: anatixSessions.startedAt,
          context: anatixLabs.name,
        })
        .from(anatixSessions)
        .innerJoin(anatixLabs, eq(anatixLabs.id, anatixSessions.labId))
        .where(inArray(anatixSessions.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({
          id: anatixSessions.id,
          title: sql<string>`coalesce(${anatixSessions.robotName}, ${anatixLabs.name})`,
          icon: sql<null>`null`,
          userId: anatixLabs.userId,
          teamId: anatixLabs.teamId,
          updatedAt: anatixSessions.startedAt,
          parentId: anatixLabs.id,
          date: anatixSessions.startedAt,
          context: anatixLabs.name,
        })
        .from(anatixSessions)
        .innerJoin(anatixLabs, eq(anatixLabs.id, anatixSessions.labId))
        .where(
          and(
            creatorScopeWhere(scope, { userId: anatixLabs.userId, teamId: anatixLabs.teamId }),
            q ? or(like(anatixLabs.name, q), like(anatixSessions.robotName, q)) : undefined,
          ),
        )
        .orderBy(desc(anatixSessions.startedAt))
        .limit(limit),
  },
};

function isoDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.toISOString();
}

const fmtDay = (iso: string | null) => (iso ? formatDay(iso.length === 10 ? iso : dayKey(iso), { day: "2-digit", month: "short" }) : null);
const fmtDue = (iso: string | null) => (iso ? formatDay(dueDay(iso), { day: "2-digit", month: "short" }) : null);

function contextFor(kind: ResourceKind, row: SourceRow): string | null {
  const date = isoDate(row.date);
  switch (kind) {
    case "card":
      return [row.context, date ? `prazo ${fmtDue(date)}` : null].filter(Boolean).join(" · ") || null;
    case "milestone":
      return fmtDue(date);
    case "event":
    case "journal":
      return fmtDay(date);
    case "test":
      return row.context ? (STATUS_LABEL[row.context] ?? row.context) : null;
    case "decision":
      return [row.context ? (STATUS_LABEL[row.context] ?? row.context) : null, date ? fmtDay(date) : null].filter(Boolean).join(" · ") || null;
    case "exam":
    case "mock":
    case "cycle":
      return [row.context ? (STATUS_LABEL[row.context] ?? row.context) : null, date ? `até ${fmtDay(date)}` : null].filter(Boolean).join(" · ") || null;
    case "asset":
      return row.context ? (ASSET_LABEL[row.context] ?? row.context) : null;
    case "anatix":
      return [row.context, fmtDay(date)].filter(Boolean).join(" · ") || null;
    default:
      return row.context ?? null;
  }
}

function fallbackTitle(kind: ResourceKind, row: SourceRow) {
  if (row.title?.trim()) return row.title;
  if (kind === "journal") return `Entrada de ${fmtDay(isoDate(row.date)) ?? "diário"}`;
  return "Sem título";
}

export function toRef(kind: ResourceKind, row: SourceRow): ResourceRef {
  return {
    kind,
    id: row.id,
    title: fallbackTitle(kind, row),
    icon: row.icon,
    href: resourceHref(kind, row.id, { parentId: row.parentId ?? null, date: isoDate(row.date) }),
    context: contextFor(kind, row),
    updatedAt: row.updatedAt.toISOString(),
    ...(row.staffOnly && row.teamId ? { staffOnly: true as const } : {}),
  };
}

/**
 * Resolve pares (tipo, id) em recursos do espaço. O que não existe mais ou
 * não pertence ao espaço fica de fora (nunca vaza título de outra equipe).
 * Uma consulta por tipo, nunca uma por item (sem N+1).
 */
export async function resolveRefs(
  scope: StagebookScope,
  items: Array<{ kind: string; id: string }>,
): Promise<Map<string, ResourceRef>> {
  const byKind = new Map<ResourceKind, Set<string>>();
  for (const item of items) {
    if (!(RESOURCE_KINDS as readonly string[]).includes(item.kind)) continue;
    const kind = item.kind as ResourceKind;
    if (!byKind.has(kind)) byKind.set(kind, new Set());
    byKind.get(kind)!.add(item.id);
  }
  const out = new Map<string, ResourceRef>();
  await Promise.all(
    [...byKind.entries()].map(async ([kind, ids]) => {
      const rows = await SOURCES[kind].byIds([...ids]);
      for (const row of rows) {
        if (isOwnedByScope(scope, row) && (!row.staffOnly || managesExams(scope))) out.set(refKey(kind, row.id), toRef(kind, row));
      }
    }),
  );
  return out;
}

/** Um recurso do espaço, ou null. */
export async function resolveRef(scope: StagebookScope, kind: ResourceKind, id: string) {
  return (await resolveRefs(scope, [{ kind, id }])).get(refKey(kind, id)) ?? null;
}

/** Busca por texto nas fontes escolhidas, `perKind` de cada, mais recentes primeiro. */
export async function searchResources(
  scope: StagebookScope,
  { q = "", kinds = [...RESOURCE_KINDS], perKind = 5 }: { q?: string; kinds?: ResourceKind[]; perKind?: number },
): Promise<ResourceRef[]> {
  const query = q.trim().slice(0, 80);
  const { capabilities } = await getAccountAccess(scope.userId);
  const lists = await Promise.all(
    [...new Set(kinds)].filter((kind) => canSeeKind(capabilities, kind)).map(async (kind) => (await SOURCES[kind].search(scope, query, perKind)).map((row) => toRef(kind, row))),
  );
  return lists.flat();
}

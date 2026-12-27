import "server-only";

import { and, asc, desc, eq, inArray, isNull, ne, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { canSeeKind } from "@/features/account/lib/capabilities";
import { getAccountAccess } from "@/features/account/lib/capabilities.server";
import { documents, engrenaProjects, examQuestions, exams, quickbrickNotebooks, tests, thinklab, userPins } from "@/db/schema";
import { creatorScopeWhere, isOwnedByScope, scopeWhere } from "./permissions";
import { roleCan } from "./team-permissions";
import type { StagebookScope } from "./scope";
import { pinHref, type PinCandidate, type PinDTO, type PinKind } from "@/features/stagebook/types/pins";

/**
 * Leitura dos itens fixados e busca de candidatos. Cada tipo de item vira uma
 * "fonte" com a mesma forma (id, título, ícone, dono, atualização) para que o
 * resto do código não precise saber de que tabela o item vem.
 */

type Row = {
  id: string;
  title: string;
  icon: string | null;
  userId: string | null;
  teamId: string | null;
  updatedAt: Date;
  /** Na equipe, só técnico e mentor veem (questão, prova em rascunho). */
  staffOnly?: boolean;
};

type Source = {
  /** Busca linhas por id (sem filtro de escopo; o chamador confere o dono). */
  byIds(ids: string[]): Promise<Row[]>;
  /** Itens do espaço, mais recentes primeiro, filtrando pelo título. */
  search(scope: StagebookScope, q: string, limit: number): Promise<Row[]>;
};

const like = (column: AnyColumn, q: string): SQL | undefined =>
  q ? sql`${column} ilike ${`%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`}` : undefined;

const managesExams = (scope: StagebookScope) => scope.type === "personal" || roleCan(scope.role, "exam.manage");
const examColumns = { id: exams.id, title: exams.title, icon: sql<null>`null`, userId: exams.userId, teamId: exams.teamId, updatedAt: exams.updatedAt, staffOnly: sql<boolean>`${exams.status} = 'draft'` };
const questionColumns = { id: examQuestions.id, title: sql<string>`left(${examQuestions.statement}, 120)`, icon: sql<null>`null`, userId: examQuestions.userId, teamId: examQuestions.teamId, updatedAt: examQuestions.updatedAt, staffOnly: sql<boolean>`true` };

const SOURCES: Record<PinKind, Source> = {
  exam: {
    byIds: (ids) => db.select(examColumns).from(exams).where(inArray(exams.id, ids)),
    search: (scope, q, limit) =>
      db
        .select(examColumns)
        .from(exams)
        .where(and(scopeWhere(scope, { userId: exams.userId, teamId: exams.teamId }), managesExams(scope) ? undefined : ne(exams.status, "draft"), like(exams.title, q)))
        .orderBy(desc(exams.updatedAt))
        .limit(limit),
  },
  question: {
    byIds: (ids) => db.select(questionColumns).from(examQuestions).where(inArray(examQuestions.id, ids)),
    search: async (scope, q, limit) =>
      managesExams(scope)
        ? db
            .select(questionColumns)
            .from(examQuestions)
            .where(and(scopeWhere(scope, { userId: examQuestions.userId, teamId: examQuestions.teamId }), like(examQuestions.statement, q)))
            .orderBy(desc(examQuestions.updatedAt))
            .limit(limit)
        : [],
  },
  project: {
    byIds: (ids) =>
      db
        .select({ id: engrenaProjects.id, title: engrenaProjects.name, icon: engrenaProjects.icon, userId: engrenaProjects.userId, teamId: engrenaProjects.teamId, updatedAt: engrenaProjects.updatedAt })
        .from(engrenaProjects)
        .where(inArray(engrenaProjects.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({ id: engrenaProjects.id, title: engrenaProjects.name, icon: engrenaProjects.icon, userId: engrenaProjects.userId, teamId: engrenaProjects.teamId, updatedAt: engrenaProjects.updatedAt })
        .from(engrenaProjects)
        .where(
          and(
            scope.type === "personal"
              ? and(eq(engrenaProjects.userId, scope.userId), isNull(engrenaProjects.teamId))
              : eq(engrenaProjects.teamId, scope.teamId),
            like(engrenaProjects.name, q),
          ),
        )
        .orderBy(desc(engrenaProjects.updatedAt))
        .limit(limit),
  },
  labtest: {
    byIds: (ids) =>
      db
        .select({ id: tests.id, title: tests.name, icon: sql<null>`null`, userId: tests.userId, teamId: tests.teamId, updatedAt: tests.updatedAt })
        .from(tests)
        .where(inArray(tests.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({ id: tests.id, title: tests.name, icon: sql<null>`null`, userId: tests.userId, teamId: tests.teamId, updatedAt: tests.updatedAt })
        .from(tests)
        .where(and(creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId }), like(tests.name, q)))
        .orderBy(desc(tests.updatedAt))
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
        .where(and(creatorScopeWhere(scope, { userId: thinklab.userId, teamId: thinklab.teamId }), like(thinklab.name, q)))
        .orderBy(desc(thinklab.updatedAt))
        .limit(limit),
  },
  quickbrick: {
    byIds: (ids) =>
      db
        .select({ id: quickbrickNotebooks.id, title: quickbrickNotebooks.name, icon: sql<null>`null`, userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId, updatedAt: quickbrickNotebooks.updatedAt })
        .from(quickbrickNotebooks)
        .where(inArray(quickbrickNotebooks.id, ids)),
    search: (scope, q, limit) =>
      db
        .select({ id: quickbrickNotebooks.id, title: quickbrickNotebooks.name, icon: sql<null>`null`, userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId, updatedAt: quickbrickNotebooks.updatedAt })
        .from(quickbrickNotebooks)
        .where(
          and(
            creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId }),
            like(quickbrickNotebooks.name, q),
          ),
        )
        .orderBy(desc(quickbrickNotebooks.updatedAt))
        .limit(limit),
  },
  stagebook: {
    // Páginas: pessoal = user_id; equipe = team_id (user_id null). Lixeira não conta.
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
            scope.type === "personal"
              ? and(eq(documents.userId, scope.userId), isNull(documents.teamId))
              : eq(documents.teamId, scope.teamId),
            isNull(documents.deletedAt),
            like(documents.title, q),
          ),
        )
        .orderBy(desc(documents.updatedAt))
        .limit(limit),
  },
};

/** Dono do item, se ele existir (para validar antes de fixar). */
export async function pinTarget(kind: PinKind, id: string): Promise<Row | null> {
  const [row] = await SOURCES[kind].byIds([id]);
  return row ?? null;
}

export function pinSpaceWhere(scope: StagebookScope) {
  return and(
    eq(userPins.userId, scope.userId),
    scope.type === "team" ? eq(userPins.teamId, scope.teamId) : isNull(userPins.teamId),
  );
}

/**
 * Fixados do espaço ativo, na ordem escolhida. Itens excluídos (ou que não
 * pertencem mais ao espaço) são removidos da lista — e do banco.
 */
export async function getPinsForScope(scope: StagebookScope): Promise<PinDTO[]> {
  const pins = await db
    .select()
    .from(userPins)
    .where(pinSpaceWhere(scope))
    .orderBy(asc(userPins.position), asc(userPins.createdAt));
  if (pins.length === 0) return [];

  const byKind = new Map<PinKind, string[]>();
  for (const p of pins) {
    const kind = p.kind as PinKind;
    if (!SOURCES[kind]) continue;
    byKind.set(kind, [...(byKind.get(kind) ?? []), p.resourceId]);
  }
  const found = new Map<string, Row>();
  await Promise.all(
    [...byKind.entries()].map(async ([kind, ids]) => {
      for (const row of await SOURCES[kind].byIds(ids)) found.set(`${kind}:${row.id}`, row);
    }),
  );

  const { capabilities } = await getAccountAccess(scope.userId);
  const out: PinDTO[] = [];
  const stale: string[] = [];
  for (const p of pins) {
    const kind = p.kind as PinKind;
    const row = found.get(`${kind}:${p.resourceId}`);
    if (!row || !isOwnedByScope(scope, row)) {
      stale.push(p.id);
      continue;
    }
    // ferramenta fora do tipo de conta: o fixado continua salvo e volta se o acesso voltar
    if (!canSeeKind(capabilities, kind) || (row.staffOnly && !managesExams(scope))) continue;
    out.push({
      id: p.id,
      kind,
      resourceId: row.id,
      title: row.title || "Sem título",
      icon: row.icon,
      href: pinHref(kind, row.id),
    });
  }
  if (stale.length) await db.delete(userPins).where(inArray(userPins.id, stale));
  return out;
}

/** Itens do espaço que podem ser fixados (até `perKind` de cada tipo). */
export async function searchPinCandidates(
  scope: StagebookScope,
  { q = "", kinds, perKind = 6 }: { q?: string; kinds: PinKind[]; perKind?: number },
): Promise<PinCandidate[]> {
  const query = q.trim().slice(0, 80);
  const pinned = new Set(
    (await db.select({ kind: userPins.kind, id: userPins.resourceId }).from(userPins).where(pinSpaceWhere(scope))).map(
      (p) => `${p.kind}:${p.id}`,
    ),
  );
  const { capabilities } = await getAccountAccess(scope.userId);
  const lists = await Promise.all(
    kinds.filter((kind) => canSeeKind(capabilities, kind)).map(async (kind) =>
      (await SOURCES[kind].search(scope, query, perKind)).map(
        (row): PinCandidate => ({
          kind,
          id: row.id,
          title: row.title || "Sem título",
          icon: row.icon,
          href: pinHref(kind, row.id),
          updatedAt: row.updatedAt.toISOString(),
          pinned: pinned.has(`${kind}:${row.id}`),
        }),
      ),
    ),
  );
  return lists.flat().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

// ---------------------------------------------------------------------------
// Itens do espaço (genérico): também usado pelos vínculos do Diário.
// ---------------------------------------------------------------------------

export type WorkspaceItem<K extends PinKind = PinKind> = {
  kind: K;
  id: string;
  title: string;
  icon: string | null;
  href: string;
  updatedAt: string;
};

const toItem = (kind: PinKind, row: Row): WorkspaceItem => ({
  kind,
  id: row.id,
  title: row.title || "Sem título",
  icon: row.icon,
  href: pinHref(kind, row.id),
  updatedAt: row.updatedAt.toISOString(),
});

/** Itens por id, só os que existem e pertencem ao espaço. */
export async function workspaceItemsByIds(scope: StagebookScope, kind: PinKind, ids: string[]): Promise<WorkspaceItem[]> {
  if (!ids.length) return [];
  const rows = await SOURCES[kind].byIds(ids);
  return rows.filter((row) => isOwnedByScope(scope, row)).map((row) => toItem(kind, row));
}

/** Busca por título nas ferramentas escolhidas, mais recentes primeiro. */
export async function searchWorkspaceItems<K extends PinKind>(
  scope: StagebookScope,
  { q = "", kinds, perKind = 6 }: { q?: string; kinds: K[]; perKind?: number },
): Promise<WorkspaceItem<K>[]> {
  const query = q.trim().slice(0, 80);
  const { capabilities } = await getAccountAccess(scope.userId);
  const lists = await Promise.all(
    kinds.filter((kind) => canSeeKind(capabilities, kind)).map(async (kind) =>
      (await SOURCES[kind].search(scope, query, perKind)).map((row) => ({ ...toItem(kind, row), kind })),
    ),
  );
  return lists.flat().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

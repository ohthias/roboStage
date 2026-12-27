import "server-only";

import { and, count, desc, eq, gte, inArray, isNotNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import {
  boardCards,
  boards,
  documentVersions,
  documents,
  engrenaDecisions,
  engrenaLinks,
  engrenaProjects,
  exams,
  journalEntries,
  milestones,
  teamActivity,
  teamMembers,
  testConclusions,
  testExecutions,
  tests,
  users,
} from "@/db/schema";
import { creatorScopeWhere, scopeWhere } from "@/features/stagebook/lib/permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { refKey, resourceHref, type ResourceKind, type ResourceRef } from "../../shared/resources";
import { hydrateLinks, linkScopeWhere, projectMemberIds } from "../../connections/lib/links.server";

/**
 * Rastro: linha do tempo do trabalho do espaço, montada a partir do que as
 * ferramentas já registram (versões de páginas, execuções de testes, tarefas
 * e metas concluídas, conclusões do LabTest, conexões, projetos e o diário).
 * Nada é gravado em duplicidade: o Rastro só lê.
 */

export const RASTRO_TOOLS = ["documentos", "decisoes", "labtest", "kanban", "metas", "trama", "projetos", "diario", "provas", "equipe"] as const;
export type RastroTool = (typeof RASTRO_TOOLS)[number];

export const RASTRO_TOOL_LABEL: Record<RastroTool, string> = {
  documentos: "Documentos",
  decisoes: "Decisões",
  labtest: "LabTest",
  kanban: "Kanban",
  metas: "Metas",
  trama: "Trama",
  projetos: "Projetos",
  diario: "Diário",
  provas: "Provas",
  equipe: "Equipe",
};

export type RastroEntry = {
  id: string;
  at: string;
  tool: RastroTool;
  kind: ResourceKind;
  actorId: string | null;
  actorName: string | null;
  /** Texto do acontecimento, sem o nome de quem fez. */
  verb: string;
  resource: { title: string; href: string } | null;
  /** Segundo recurso (conexões). */
  target?: { title: string; href: string } | null;
  detail?: string | null;
  /** Decisão técnica (destaque na linha do tempo). */
  decision?: boolean;
  count?: number;
};

export type RastroFilters = {
  person?: string;
  tool?: RastroTool;
  days: number;
  project?: string;
};

/** Verbos do feed da equipe que só existem lá (treinos, membros, escala, legado). */
const TEAM_ONLY_VERBS = ["session.", "member.", "roster.", "legacy.", "anatix."];

const VERB_TEXT: Record<string, string> = {
  "session.created": "agendou o treino",
  "session.started": "iniciou o treino",
  "session.ended": "encerrou o treino",
  "session.checked_in": "marcou presença em",
  "member.joined": "entrou na equipe",
  "member.role_changed": "mudou o cargo de",
  "roster.published": "publicou a escala de",
  "roster.updated": "atualizou a escala de",
  "legacy.chapter_created": "criou o capítulo do legado",
  "legacy.items_added": "guardou itens no legado",
  "anatix.session_ended": "encerrou a sessão de telemetria",
};

const LIMIT = 60;

export async function loadRastro(scope: StagebookScope, filters: RastroFilters): Promise<RastroEntry[]> {
  const since = new Date(Date.now() - filters.days * 86_400_000);
  const want = (tool: RastroTool) => !filters.tool || filters.tool === tool;
  const person = filters.person ?? null;
  const byPerson = (col: Parameters<typeof eq>[0]) => (person ? eq(col, person) : undefined);

  // Filtro por projeto: só recursos que o projeto reúne (e o próprio projeto).
  let projectSet: Set<string> | null = null;
  if (filters.project) {
    const members = await projectMemberIds(scope, [filters.project]);
    projectSet = new Set([refKey("project", filters.project), ...members.map((m) => refKey(m.kind, m.id))]);
  }
  const idsOf = (kind: ResourceKind) => (projectSet ? [...projectSet].filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1)) : null);
  const restrict = (kind: ResourceKind, col: Parameters<typeof inArray>[0]): SQL | undefined => {
    const ids = idsOf(kind);
    if (!ids) return undefined;
    return ids.length ? inArray(col, ids) : sql`false`;
  };

  const docScope = scopeWhere(scope, { userId: documents.userId, teamId: documents.teamId });
  const testScope = creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId });
  const boardScope = scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId });
  const milestoneScope = scopeWhere(scope, { userId: milestones.userId, teamId: milestones.teamId });
  const none = Promise.resolve([] as never[]);

  const decisions = want("decisoes")
    ? await db
        .select({ id: engrenaDecisions.id, at: engrenaDecisions.createdAt, actor: engrenaDecisions.createdBy, title: engrenaDecisions.title, decision: engrenaDecisions.decision })
        .from(engrenaDecisions)
        .where(
          and(
            scopeWhere(scope, { userId: engrenaDecisions.userId, teamId: engrenaDecisions.teamId }),
            gte(engrenaDecisions.createdAt, since),
            byPerson(engrenaDecisions.createdBy),
            restrict("decision", engrenaDecisions.id),
          ),
        )
        .orderBy(desc(engrenaDecisions.createdAt))
        .limit(LIMIT)
    : [];

  // Abertura e encerramento de provas. Rascunho, nota e resposta ficam de fora.
  const tested = want("provas")
    ? await db
        .select({ id: exams.id, title: exams.title, kind: exams.kind, actor: exams.createdBy, opened: exams.publishedAt, closed: exams.closedAt })
        .from(exams)
        .where(
          and(
            scopeWhere(scope, { userId: exams.userId, teamId: exams.teamId }),
            ne(exams.status, "draft"),
            gte(exams.updatedAt, since),
            byPerson(exams.createdBy),
            or(restrict("exam", exams.id), restrict("mock", exams.id)),
          ),
        )
        .orderBy(desc(exams.updatedAt))
        .limit(LIMIT)
    : [];

  const [versions, runs, conclusions, cards, goals, links, projects, journal, team] = await Promise.all([
    want("documentos")
      ? db
          .select({ id: documentVersions.id, at: documentVersions.createdAt, actor: documentVersions.createdBy, docId: documents.id, title: documents.title })
          .from(documentVersions)
          .innerJoin(documents, eq(documents.id, documentVersions.documentId))
          .where(and(docScope, gte(documentVersions.createdAt, since), byPerson(documentVersions.createdBy), restrict("document", documents.id)))
          .orderBy(desc(documentVersions.createdAt))
          .limit(LIMIT)
      : none,
    // Execuções agregadas por teste, pessoa e dia (uma linha por "rodada de treino").
    want("labtest")
      ? db
          .select({
            testId: tests.id,
            title: tests.name,
            actor: testExecutions.createdBy,
            day: sql<string>`to_char(date_trunc('day', ${testExecutions.createdAt}), 'YYYY-MM-DD')`,
            at: sql<Date>`max(${testExecutions.createdAt})`,
            n: count(),
          })
          .from(testExecutions)
          .innerJoin(tests, eq(tests.id, testExecutions.testId))
          .where(and(testScope, gte(testExecutions.createdAt, since), byPerson(testExecutions.createdBy), restrict("test", tests.id)))
          .groupBy(tests.id, tests.name, testExecutions.createdBy, sql`4`)
          .orderBy(desc(sql`max(${testExecutions.createdAt})`))
          .limit(LIMIT)
      : none,
    want("labtest")
      ? db
          .select({ id: testConclusions.id, at: testConclusions.createdAt, actor: testConclusions.createdBy, kind: testConclusions.kind, body: testConclusions.body, testId: tests.id, title: tests.name })
          .from(testConclusions)
          .innerJoin(tests, eq(tests.id, testConclusions.testId))
          .where(and(testScope, gte(testConclusions.createdAt, since), byPerson(testConclusions.createdBy), restrict("test", tests.id)))
          .orderBy(desc(testConclusions.createdAt))
          .limit(LIMIT)
      : none,
    want("kanban")
      ? db
          .select({ id: boardCards.id, at: boardCards.completedAt, actor: boardCards.completedBy, title: boardCards.title, boardId: boards.id, boardName: boards.name })
          .from(boardCards)
          .innerJoin(boards, eq(boards.id, boardCards.boardId))
          .where(
            and(
              boardScope,
              isNotNull(boardCards.completedAt),
              gte(boardCards.completedAt, since),
              byPerson(boardCards.completedBy),
              idsOf("card") || idsOf("board")
                ? sql`(${restrict("card", boardCards.id) ?? sql`false`} or ${restrict("board", boards.id) ?? sql`false`})`
                : undefined,
            ),
          )
          .orderBy(desc(boardCards.completedAt))
          .limit(LIMIT)
      : none,
    want("metas")
      ? db
          .select({ id: milestones.id, at: milestones.completedAt, actor: milestones.completedBy, title: milestones.name })
          .from(milestones)
          .where(and(milestoneScope, isNotNull(milestones.completedAt), gte(milestones.completedAt, since), byPerson(milestones.completedBy), restrict("milestone", milestones.id)))
          .orderBy(desc(milestones.completedAt))
          .limit(LIMIT)
      : none,
    want("trama")
      ? db
          .select()
          .from(engrenaLinks)
          .where(and(linkScopeWhere(scope), gte(engrenaLinks.createdAt, since), byPerson(engrenaLinks.createdBy)))
          .orderBy(desc(engrenaLinks.createdAt))
          .limit(LIMIT)
      : none,
    want("projetos")
      ? db
          .select({ id: engrenaProjects.id, at: engrenaProjects.createdAt, actor: engrenaProjects.createdBy, title: engrenaProjects.name })
          .from(engrenaProjects)
          .where(
            and(
              scopeWhere(scope, { userId: engrenaProjects.userId, teamId: engrenaProjects.teamId }),
              gte(engrenaProjects.createdAt, since),
              byPerson(engrenaProjects.createdBy),
              filters.project ? eq(engrenaProjects.id, filters.project) : undefined,
            ),
          )
          .limit(LIMIT)
      : none,
    want("diario")
      ? db
          .select({ id: journalEntries.id, at: journalEntries.createdAt, actor: journalEntries.authorId, title: journalEntries.title, date: journalEntries.entryDate })
          .from(journalEntries)
          .where(
            and(
              scopeWhere(scope, { userId: journalEntries.userId, teamId: journalEntries.teamId }),
              gte(journalEntries.createdAt, since),
              byPerson(journalEntries.authorId),
              restrict("journal", journalEntries.id),
            ),
          )
          .orderBy(desc(journalEntries.createdAt))
          .limit(LIMIT)
      : none,
    want("equipe") && scope.type === "team" && !filters.project
      ? db
          .select({ id: teamActivity.id, at: teamActivity.updatedAt, actor: teamActivity.actorId, verb: teamActivity.verb, data: teamActivity.data, count: teamActivity.count })
          .from(teamActivity)
          .where(
            and(
              eq(teamActivity.teamId, scope.teamId),
              gte(teamActivity.updatedAt, since),
              byPerson(teamActivity.actorId),
              sql`(${sql.join(
                TEAM_ONLY_VERBS.map((v) => sql`${teamActivity.verb} like ${`${v}%`}`),
                sql` or `,
              )})`,
            ),
          )
          .orderBy(desc(teamActivity.updatedAt))
          .limit(LIMIT)
      : none,
  ]);

  // Conexões: resolve as pontas (só as que ainda existem neste espaço).
  const hydrated = links.length ? await hydrateLinks(scope, links) : [];
  const linkEntries = hydrated.filter(
    ({ source, target }) => !projectSet || projectSet.has(refKey(source.kind, source.id)) || projectSet.has(refKey(target.kind, target.id)),
  );

  const actorIds = [
    ...new Set(
      [
        ...versions.map((v) => v.actor),
        ...runs.map((r) => r.actor),
        ...conclusions.map((c) => c.actor),
        ...cards.map((c) => c.actor),
        ...goals.map((g) => g.actor),
        ...linkEntries.map((l) => l.row.createdBy),
        ...projects.map((p) => p.actor),
        ...decisions.map((d) => d.actor),
        ...journal.map((j) => j.actor),
        ...team.map((t) => t.actor),
      ].filter((v): v is string => !!v),
    ),
  ];
  const names = new Map(
    actorIds.length ? (await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, actorIds))).map((u) => [u.id, u.name]) : [],
  );
  const who = (id: string | null) => ({ actorId: id, actorName: id ? (names.get(id) ?? null) : null });
  const ref = (r: ResourceRef) => ({ title: r.title, href: r.href });

  const entries: RastroEntry[] = [
    ...versions.map((v) => ({
      id: `v:${v.id}`,
      at: v.at.toISOString(),
      tool: "documentos" as const,
      kind: "document" as const,
      ...who(v.actor),
      verb: "editou a página",
      resource: { title: v.title || "Sem título", href: resourceHref("document", v.docId) },
    })),
    ...runs.map((r) => ({
      id: `r:${r.testId}:${r.actor}:${r.day}`,
      at: new Date(r.at).toISOString(),
      tool: "labtest" as const,
      kind: "test" as const,
      ...who(r.actor),
      verb: r.n === 1 ? "executou o teste" : `fez ${r.n} execuções do teste`,
      resource: { title: r.title, href: resourceHref("test", r.testId) },
      count: r.n,
    })),
    ...conclusions.map((c) => ({
      id: `c:${c.id}`,
      at: c.at.toISOString(),
      tool: "labtest" as const,
      kind: "test" as const,
      ...who(c.actor),
      verb: c.kind === "decisao" ? "registrou uma decisão em" : c.kind === "proximo_passo" ? "definiu um próximo passo em" : "registrou uma descoberta em",
      resource: { title: c.title, href: resourceHref("test", c.testId) },
      detail: c.body.slice(0, 280),
      decision: c.kind === "decisao",
    })),
    ...cards.map((c) => ({
      id: `k:${c.id}`,
      at: c.at!.toISOString(),
      tool: "kanban" as const,
      kind: "card" as const,
      ...who(c.actor),
      verb: "concluiu a tarefa",
      resource: { title: c.title, href: resourceHref("card", c.id, { parentId: c.boardId }) },
      detail: c.boardName,
    })),
    ...goals.map((g) => ({
      id: `m:${g.id}`,
      at: g.at!.toISOString(),
      tool: "metas" as const,
      kind: "milestone" as const,
      ...who(g.actor),
      verb: "concluiu a meta",
      resource: { title: g.title, href: resourceHref("milestone", g.id) },
    })),
    ...linkEntries.map(({ row, source, target }) => ({
      id: `l:${row.id}`,
      at: row.createdAt.toISOString(),
      tool: "trama" as const,
      kind: source.kind,
      ...who(row.createdBy),
      verb: row.relation === "contem" ? "pôs no projeto" : "conectou",
      resource: row.relation === "contem" ? ref(target) : ref(source),
      target: row.relation === "contem" ? ref(source) : ref(target),
      detail: row.note,
      decision: row.relation === "decide",
    })),
    ...decisions.map((d) => ({
      id: `d:${d.id}`,
      at: d.at.toISOString(),
      tool: "decisoes" as const,
      kind: "decision" as const,
      ...who(d.actor),
      verb: "registrou a decisão",
      resource: { title: d.title, href: resourceHref("decision", d.id) },
      detail: d.decision?.slice(0, 280) ?? null,
      decision: true,
    })),
    ...projects.map((p) => ({
      id: `p:${p.id}`,
      at: p.at.toISOString(),
      tool: "projetos" as const,
      kind: "project" as const,
      ...who(p.actor),
      verb: "criou o projeto",
      resource: { title: p.title, href: resourceHref("project", p.id) },
    })),
    ...tested.flatMap((e) =>
      ([["opened", e.opened, "abriu"], ["closed", e.closed, "encerrou"]] as const)
        .filter(([, at]) => at && at >= since)
        .map(([key, at, verb]) => ({
          id: `e:${key}:${e.id}`,
          at: at!.toISOString(),
          tool: "provas" as const,
          kind: e.kind === "simulado" ? ("mock" as const) : ("exam" as const),
          ...who(e.actor),
          verb: `${verb} ${e.kind === "simulado" ? "o simulado" : "a prova"}`,
          resource: { title: e.title, href: resourceHref("exam", e.id) },
        })),
    ),
    ...journal.map((j) => ({
      id: `j:${j.id}`,
      at: j.at.toISOString(),
      tool: "diario" as const,
      kind: "journal" as const,
      ...who(j.actor),
      verb: "escreveu no diário de bordo",
      resource: { title: j.title || `Entrada de ${j.date}`, href: resourceHref("journal", j.id) },
    })),
    ...team.map((t) => {
      const d = (t.data ?? {}) as Record<string, unknown>;
      const title = [d.title, d.name, d.targetName].find((v): v is string => typeof v === "string" && !!v) ?? null;
      return {
        id: `t:${t.id}`,
        at: t.at.toISOString(),
        tool: "equipe" as const,
        kind: "event" as const,
        ...who(t.actor),
        verb: VERB_TEXT[t.verb] ?? t.verb,
        resource: title ? { title, href: "/dashboard/team" } : null,
        count: t.count,
      };
    }),
  ];

  return entries.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 150);
}

/** Pessoas que podem aparecer no filtro (na equipe, os membros). */
export async function rastroPeople(scope: StagebookScope) {
  if (scope.type === "personal") {
    const [me] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, scope.userId));
    return me ? [me] : [];
  }
  return db
    .select({ id: users.id, name: users.name })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(eq(teamMembers.teamId, scope.teamId));
}

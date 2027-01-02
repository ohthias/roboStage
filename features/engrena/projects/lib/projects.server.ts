import "server-only";

import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import {
  boardCards,
  boardColumns,
  boards,
  documents,
  engrenaLinks,
  engrenaProjectMembers,
  engrenaProjects,
  teamMembers,
  users,
  type EngrenaProjectRow,
  type ProjectObjective,
} from "@/db/schema";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { StagebookAuthError, scopeOwnership, type StagebookScope } from "@/features/stagebook/lib/scope";
import { canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { nextPosition } from "@/features/stagebook/lib/position";
import { recordTeamActivity } from "@/features/stagebook/lib/team-activity";
import { ValidationError, optionalText, requireOneOf, requireText } from "@/features/stagebook/lib/validation";
import { refKey, type ResourceKind, type ResourceRef } from "../../shared/resources";
import { resolveRefs } from "../../shared/lib/resources.server";
import { createLink, linkScopeWhere, projectMemberIds } from "../../connections/lib/links.server";
import { PROJECT_RELATION } from "../../connections/relations";
import {
  MAX_OBJECTIVES,
  PROJECT_MODALITIES,
  PROJECT_STATUSES,
  templateById,
  type ProjectModality,
  type ProjectStatus,
} from "./project-core";

export type ProjectSummary = {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  cover: string | null;
  color: string | null;
  modality: ProjectModality;
  season: string | null;
  status: ProjectStatus;
  objectives: ProjectObjective[];
  updatedAt: string;
  createdAt: string;
  createdBy: string;
  counts: Partial<Record<ResourceKind, number>>;
  total: number;
  members: Array<{ userId: string; name: string | null; avatarUrl: string | null; role: string }>;
};

const projectWhere = (scope: StagebookScope) =>
  scopeWhere(scope, { userId: engrenaProjects.userId, teamId: engrenaProjects.teamId });

function asStatus(value: string): ProjectStatus {
  return (PROJECT_STATUSES as readonly string[]).includes(value) ? (value as ProjectStatus) : "ativo";
}
function asModality(value: string): ProjectModality {
  return (PROJECT_MODALITIES as readonly string[]).includes(value) ? (value as ProjectModality) : "geral";
}

async function membersOf(projectIds: string[]) {
  if (!projectIds.length) return [];
  return db
    .select({
      projectId: engrenaProjectMembers.projectId,
      userId: engrenaProjectMembers.userId,
      role: engrenaProjectMembers.role,
      name: users.name,
      avatarUrl: users.avatarUrl,
    })
    .from(engrenaProjectMembers)
    .innerJoin(users, eq(users.id, engrenaProjectMembers.userId))
    .where(inArray(engrenaProjectMembers.projectId, projectIds))
    .orderBy(asc(engrenaProjectMembers.createdAt));
}

function toSummary(
  row: EngrenaProjectRow,
  counts: Partial<Record<ResourceKind, number>>,
  members: ProjectSummary["members"],
): ProjectSummary {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    icon: row.icon,
    cover: row.cover,
    color: row.color,
    modality: asModality(row.modality),
    season: row.season,
    status: asStatus(row.status),
    objectives: row.objectives ?? [],
    updatedAt: row.updatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdBy,
    counts,
    total: Object.values(counts).reduce((a, b) => a + (b ?? 0), 0),
    members,
  };
}

/**
 * Projetos do espaço com a contagem de recursos por tipo. Três consultas
 * no total (projetos, vínculos, membros), qualquer que seja o número de projetos.
 */
export async function listProjects(
  scope: StagebookScope,
  { statuses }: { statuses?: ProjectStatus[] } = {},
): Promise<ProjectSummary[]> {
  const rows = await db
    .select()
    .from(engrenaProjects)
    .where(and(projectWhere(scope), statuses?.length ? inArray(engrenaProjects.status, statuses) : undefined))
    .orderBy(desc(engrenaProjects.updatedAt));
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [links, members] = await Promise.all([projectMemberIds(scope, ids), membersOf(ids)]);

  // Conta só o que ainda existe no espaço.
  const alive = await resolveRefs(scope, links);
  const counts = new Map<string, Partial<Record<ResourceKind, number>>>();
  for (const l of links) {
    if (!alive.has(refKey(l.kind, l.id))) continue;
    const c = counts.get(l.projectId) ?? {};
    const kind = l.kind as ResourceKind;
    c[kind] = (c[kind] ?? 0) + 1;
    counts.set(l.projectId, c);
  }
  return rows.map((row) =>
    toSummary(
      row,
      counts.get(row.id) ?? {},
      members.filter((m) => m.projectId === row.id).map(({ userId, name, avatarUrl, role }) => ({ userId, name, avatarUrl, role })),
    ),
  );
}

/** Projeto do espaço, ou erro de autorização. */
export async function requireProject(scope: StagebookScope, id: string): Promise<EngrenaProjectRow> {
  const [row] = await db
    .select()
    .from(engrenaProjects)
    .where(and(eq(engrenaProjects.id, id), projectWhere(scope)))
    .limit(1);
  if (!row) throw new StagebookAuthError("Projeto não encontrado neste espaço.");
  return row;
}

export type ProjectDetail = ProjectSummary & {
  resources: Array<ResourceRef & { linkId: string; addedAt: string; addedBy: string }>;
};

export async function getProject(scope: StagebookScope, id: string): Promise<ProjectDetail | null> {
  const [row] = await db
    .select()
    .from(engrenaProjects)
    .where(and(eq(engrenaProjects.id, id), projectWhere(scope)))
    .limit(1);
  if (!row) return null;

  const [links, members] = await Promise.all([
    db
      .select()
      .from(engrenaLinks)
      .where(
        and(
          linkScopeWhere(scope),
          eq(engrenaLinks.sourceKind, "project"),
          eq(engrenaLinks.sourceId, id),
          eq(engrenaLinks.relation, PROJECT_RELATION),
        ),
      )
      .orderBy(desc(engrenaLinks.createdAt)),
    membersOf([id]),
  ]);
  const refs = await resolveRefs(
    scope,
    links.map((l) => ({ kind: l.targetKind, id: l.targetId })),
  );
  const resources: ProjectDetail["resources"] = [];
  const counts: Partial<Record<ResourceKind, number>> = {};
  for (const l of links) {
    const ref = refs.get(refKey(l.targetKind, l.targetId));
    if (!ref) continue;
    counts[ref.kind] = (counts[ref.kind] ?? 0) + 1;
    resources.push({ ...ref, linkId: l.id, addedAt: l.createdAt.toISOString(), addedBy: l.createdBy });
  }
  return {
    ...toSummary(
      row,
      counts,
      members.map(({ userId, name, avatarUrl, role }) => ({ userId, name, avatarUrl, role })),
    ),
    resources,
  };
}

function cleanObjectives(value: unknown): ProjectObjective[] {
  if (!Array.isArray(value)) throw new ValidationError("Objetivos inválidos.");
  return value.slice(0, MAX_OBJECTIVES).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const o = item as Record<string, unknown>;
    const text = typeof o.text === "string" ? o.text.trim().slice(0, 200) : "";
    if (!text) return [];
    const id = typeof o.id === "string" && /^[\w-]{1,40}$/.test(o.id) ? o.id : crypto.randomUUID();
    return [{ id, text, done: o.done === true }];
  });
}

export type ProjectInput = {
  name: unknown;
  description?: unknown;
  icon?: unknown;
  modality?: unknown;
  season?: unknown;
  status?: unknown;
  template?: unknown;
};

/**
 * Cria o projeto. Com um modelo, cria também o quadro Kanban e a página do
 * modelo e os põe no projeto (vínculos da Trama, nada é copiado).
 */
export async function createProjectIn(scope: StagebookScope, input: ProjectInput) {
  requireCapability(scope, "tool.create");
  const name = requireText(input.name, "o nome do projeto", { maxLength: 80 });
  const modality = input.modality ? requireOneOf(input.modality, PROJECT_MODALITIES, "Modalidade") : "geral";
  const status = input.status ? requireOneOf(input.status, PROJECT_STATUSES, "Status") : "ativo";
  const template = templateById(input.template);
  const icon = optionalText(input.icon, 16) ?? template.icon;

  const existing = await db.select({ position: engrenaProjects.position }).from(engrenaProjects).where(projectWhere(scope));
  const [project] = await db
    .insert(engrenaProjects)
    .values({
      ...scopeOwnership(scope),
      name,
      description: optionalText(input.description, 600),
      icon,
      modality,
      season: optionalText(input.season, 40),
      status,
      template: template.id,
      objectives: template.objectives.map((text) => ({ id: crypto.randomUUID(), text, done: false })),
      position: nextPosition(existing.map((p) => p.position)),
      createdBy: scope.userId,
    })
    .returning();

  await db.insert(engrenaProjectMembers).values({ projectId: project.id, userId: scope.userId, role: "responsavel" });

  if (template.board) {
    const boardRows = await db
      .select({ position: boards.position })
      .from(boards)
      .where(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }));
    const [board] = await db
      .insert(boards)
      .values({
        ...scopeOwnership(scope),
        name: `${name} · Tarefas`,
        icon,
        createdBy: scope.userId,
        position: nextPosition(boardRows.map((b) => b.position)),
      })
      .returning({ id: boards.id });
    const columns = await db
      .insert(boardColumns)
      .values(template.board.columns.map((columnName, i) => ({ boardId: board.id, name: columnName, position: (i + 1) * 1024 })))
      .returning({ id: boardColumns.id, position: boardColumns.position });
    const first = columns.sort((a, b) => a.position - b.position)[0];
    if (first && template.board.cards?.length) {
      await db.insert(boardCards).values(
        template.board.cards.map((title, i) => ({
          boardId: board.id,
          columnId: first.id,
          title,
          position: (i + 1) * 1024,
          createdBy: scope.userId,
        })),
      );
    }
    await createLink(scope, { sourceKind: "project", sourceId: project.id, targetKind: "board", targetId: board.id, relation: PROJECT_RELATION });
  }

  if (template.document) {
    const rootDocs = await db
      .select({ position: documents.position })
      .from(documents)
      .where(and(scopeWhere(scope, { userId: documents.userId, teamId: documents.teamId }), isNull(documents.folderId), isNull(documents.parentId)));
    const [doc] = await db
      .insert(documents)
      .values({
        ...scopeOwnership(scope),
        title: template.document,
        icon,
        createdBy: scope.userId,
        position: nextPosition(rootDocs.map((d) => d.position)),
      })
      .returning({ id: documents.id });
    await createLink(scope, { sourceKind: "project", sourceId: project.id, targetKind: "document", targetId: doc.id, relation: PROJECT_RELATION });
  }

  if (scope.type === "team") {
    await recordTeamActivity({
      teamId: scope.teamId,
      actorId: scope.userId,
      verb: "project.created",
      entityType: "project",
      entityId: project.id,
      data: { name },
      aggregate: false,
    });
  }
  return project;
}

export type ProjectPatch = {
  name?: unknown;
  description?: unknown;
  icon?: unknown;
  cover?: unknown;
  modality?: unknown;
  season?: unknown;
  status?: unknown;
  objectives?: unknown;
};

export async function updateProjectIn(scope: StagebookScope, id: string, patch: ProjectPatch) {
  requireCapability(scope, "tool.create");
  await requireProject(scope, id);
  const set: Partial<typeof engrenaProjects.$inferInsert> = { updatedAt: new Date(), updatedBy: scope.userId };
  if (patch.name !== undefined) set.name = requireText(patch.name, "o nome do projeto", { maxLength: 80 });
  if (patch.description !== undefined) set.description = optionalText(patch.description, 600);
  if (patch.icon !== undefined) set.icon = optionalText(patch.icon, 16);
  if (patch.cover !== undefined) set.cover = optionalText(patch.cover, 500);
  if (patch.modality !== undefined) set.modality = requireOneOf(patch.modality, PROJECT_MODALITIES, "Modalidade");
  if (patch.season !== undefined) set.season = optionalText(patch.season, 40);
  if (patch.status !== undefined) set.status = requireOneOf(patch.status, PROJECT_STATUSES, "Status");
  if (patch.objectives !== undefined) set.objectives = cleanObjectives(patch.objectives);
  const [row] = await db.update(engrenaProjects).set(set).where(and(eq(engrenaProjects.id, id), projectWhere(scope))).returning();
  return row;
}

/** Exclui o projeto. Os recursos continuam onde estão; só os vínculos somem. */
export async function deleteProjectIn(scope: StagebookScope, id: string) {
  const row = await requireProject(scope, id);
  if (scope.type === "team" && !canDeleteResource(scope.role, row.createdBy, scope.userId)) {
    throw new StagebookAuthError("Só quem criou o projeto, técnicos e mentores podem excluí-lo.");
  }
  await db
    .delete(engrenaLinks)
    .where(
      and(
        linkScopeWhere(scope),
        or(
          and(eq(engrenaLinks.sourceKind, "project"), eq(engrenaLinks.sourceId, id)),
          and(eq(engrenaLinks.targetKind, "project"), eq(engrenaLinks.targetId, id)),
        ),
      ),
    );
  await db.delete(engrenaProjects).where(eq(engrenaProjects.id, id));
}

/** Responsável/participante: só pessoas do espaço (na equipe, membros). */
export async function setProjectMemberIn(scope: StagebookScope, projectId: string, userId: string, role: unknown) {
  requireCapability(scope, "tool.create");
  await requireProject(scope, projectId);
  if (scope.type === "personal") {
    if (userId !== scope.userId) throw new StagebookAuthError("No espaço pessoal o projeto é só seu.");
  } else {
    const [member] = await db
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, scope.teamId), eq(teamMembers.userId, userId)))
      .limit(1);
    if (!member) throw new ValidationError("Essa pessoa não é membro da equipe.");
  }
  if (role === null) {
    await db
      .delete(engrenaProjectMembers)
      .where(and(eq(engrenaProjectMembers.projectId, projectId), eq(engrenaProjectMembers.userId, userId)));
    return;
  }
  const clean = requireOneOf(role, ["responsavel", "participante"] as const, "Papel");
  await db
    .insert(engrenaProjectMembers)
    .values({ projectId, userId, role: clean })
    .onConflictDoUpdate({ target: [engrenaProjectMembers.projectId, engrenaProjectMembers.userId], set: { role: clean } });
}

/** Põe um recurso existente no projeto (sem duplicar nem mover). */
export async function addToProjectIn(scope: StagebookScope, projectId: string, kind: ResourceKind, resourceId: string) {
  requireCapability(scope, "tool.create");
  const project = await requireProject(scope, projectId);
  const link = await createLink(scope, { sourceKind: "project", sourceId: projectId, targetKind: kind, targetId: resourceId, relation: PROJECT_RELATION });
  await db.update(engrenaProjects).set({ updatedAt: new Date() }).where(eq(engrenaProjects.id, projectId));
  if (scope.type === "team") {
    const refs = await resolveRefs(scope, [{ kind, id: resourceId }]);
    await recordTeamActivity({
      teamId: scope.teamId,
      actorId: scope.userId,
      verb: "project.resource_added",
      entityType: "project",
      entityId: projectId,
      data: { name: project.name, title: refs.get(refKey(kind, resourceId))?.title ?? null },
    });
  }
  return link;
}

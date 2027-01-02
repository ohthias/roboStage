import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
  doublePrecision,
  index,
  uniqueIndex,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";
import { teams } from "./teams";

/**
 * Engrena — evolução do Stagebook. Só tabelas NOVAS: documentos, pastas,
 * quadros, eventos e marcos continuam nas tabelas de sempre (ids, arquivos e
 * relações preservados). Mesmo esquema de dono do Stagebook: um registro é
 * PESSOAL (user_id) ou de EQUIPE (team_id), nunca os dois.
 */
const ownershipCheck = (name: string, userIdCol: any, teamIdCol: any) =>
  check(
    name,
    sql`(${userIdCol} is not null and ${teamIdCol} is null) or (${userIdCol} is null and ${teamIdCol} is not null)`,
  );

export type ProjectObjective = { id: string; text: string; done: boolean };

/**
 * Projetos integrados: um espaço de desenvolvimento que reúne recursos de
 * várias ferramentas. O projeto NÃO copia nem move nada: os recursos ficam
 * onde estão e entram no projeto por um vínculo da Trama
 * (`engrena_links` com source_kind = "project", relation = "contem").
 *
 * `status`, `modality` e `template` são texto validado na aplicação
 * (features/engrena/projects/lib/project-core.ts), como `calendar_events.type`:
 * um valor novo não exige migração.
 */
export const engrenaProjects = pgTable(
  "engrena_projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    teamId: uuid("team_id"),
    name: text("name").notNull(),
    description: text("description"),
    icon: text("icon"),
    cover: text("cover"),
    color: text("color"),
    /** "fll" | "fll-fe" | "obr-resgate" | "obr-artistica" | "ftc" | "geral" */
    modality: text("modality").notNull().default("geral"),
    season: text("season"),
    /** "planejamento" | "ativo" | "pausado" | "concluido" | "arquivado" */
    status: text("status").notNull().default("ativo"),
    objectives: jsonb("objectives").$type<ProjectObjective[]>().notNull().default([]),
    /** Modelo usado na criação (só informativo). */
    template: text("template"),
    position: doublePrecision("position").notNull().default(0),
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("engrena_projects_user_idx").on(t.userId),
    index("engrena_projects_team_idx").on(t.teamId),
    ownershipCheck("engrena_projects_ownership_xor", t.userId, t.teamId),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "engrena_projects_user_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [t.teamId], foreignColumns: [teams.id], name: "engrena_projects_team_id_fkey" }).onDelete("cascade"),
  ],
);

/** Responsáveis e participantes de um projeto (só membros da equipe dona). */
export const engrenaProjectMembers = pgTable(
  "engrena_project_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id").notNull(),
    userId: text("user_id").notNull(),
    /** "responsavel" | "participante" */
    role: text("role").notNull().default("participante"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("engrena_project_members_unique").on(t.projectId, t.userId),
    index("engrena_project_members_user_idx").on(t.userId),
    foreignKey({ columns: [t.projectId], foreignColumns: [engrenaProjects.id], name: "engrena_project_members_project_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "engrena_project_members_user_id_fkey" }).onDelete("cascade"),
  ],
);

/**
 * Trama: relação universal entre dois recursos do RoboStage.
 *
 * Polimórfica (`*_kind` + `*_id`) para que uma ferramenta nova entre na Trama
 * só registrando uma fonte em features/engrena/shared/lib/resources.server.ts,
 * sem migração. Integridade: os dois lados são conferidos (existem e são do
 * mesmo espaço) ao criar; na leitura, vínculos cujo recurso sumiu são
 * descartados e apagados (mesma estratégia de `user_pins`).
 *
 * `relation` é texto livre: há tipos sugeridos (relacionado, contem, origina,
 * valida, depende, evidencia, decide) e a equipe pode digitar os seus.
 */
export const engrenaLinks = pgTable(
  "engrena_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id"),
    teamId: uuid("team_id"),
    sourceKind: text("source_kind").notNull(),
    sourceId: uuid("source_id").notNull(),
    targetKind: text("target_kind").notNull(),
    targetId: uuid("target_id").notNull(),
    relation: text("relation").notNull().default("relacionado"),
    note: text("note"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("engrena_links_pair_relation_unique").on(t.sourceKind, t.sourceId, t.targetKind, t.targetId, t.relation),
    index("engrena_links_source_idx").on(t.sourceKind, t.sourceId),
    index("engrena_links_target_idx").on(t.targetKind, t.targetId),
    index("engrena_links_user_idx").on(t.userId),
    index("engrena_links_team_idx").on(t.teamId),
    ownershipCheck("engrena_links_ownership_xor", t.userId, t.teamId),
    check("engrena_links_not_self", sql`not (${t.sourceKind} = ${t.targetKind} and ${t.sourceId} = ${t.targetId})`),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "engrena_links_user_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [t.teamId], foreignColumns: [teams.id], name: "engrena_links_team_id_fkey" }).onDelete("cascade"),
  ],
);

/**
 * "Continue de onde parou": últimos recursos abertos por usuário e espaço
 * (team_id null = pessoal). Uma linha por recurso; abrir de novo só avança
 * `visited_at`. Guardamos no máximo 40 por usuário e espaço.
 */
export const engrenaRecentItems = pgTable(
  "engrena_recent_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    teamId: uuid("team_id"),
    kind: text("kind").notNull(),
    resourceId: uuid("resource_id").notNull(),
    visitedAt: timestamp("visited_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("engrena_recent_items_user_resource_unique").on(t.userId, t.kind, t.resourceId),
    index("engrena_recent_items_user_team_visited_idx").on(t.userId, t.teamId, t.visitedAt),
    foreignKey({ columns: [t.userId], foreignColumns: [users.id], name: "engrena_recent_items_user_id_fkey" }).onDelete("cascade"),
    foreignKey({ columns: [t.teamId], foreignColumns: [teams.id], name: "engrena_recent_items_team_id_fkey" }).onDelete("cascade"),
  ],
);

export type EngrenaProjectRow = typeof engrenaProjects.$inferSelect;
export type EngrenaLinkRow = typeof engrenaLinks.$inferSelect;

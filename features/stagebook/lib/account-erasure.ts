import "server-only";
import { describeError } from "@/lib/security/log";

import { and, asc, eq, inArray, isNotNull, isNull, ne, notExists, or, sql } from "drizzle-orm";
import { clerkClient } from "@clerk/nextjs/server";
import { db } from "@/db/client";
import {
  eetStories,
  engrenaAssets,
  engrenaReviewRequests,
  anatixLabs,
  anatixSessions,
  notifications,
  quickbrickNotebooks,
  quickbrickPhotos,
  safetyCases,
  teamActivity,
  teamMembers,
  teams,
  tests,
  thinklab,
  users,
} from "@/db/schema";
import { deleteObjectsStrict, isR2Configured } from "@/lib/r2";
import { clerkRoleKeyFor } from "./clerk-org-roles";
import { DELETED_USER_ID, DELETED_USER_NAME } from "./deleted-user";
import { AUTHOR_COLUMNS, CREATOR_COLUMNS, JSON_WITH_PEOPLE, SUBJECT_COLUMNS } from "./person-columns";
import { recordTeamActivity } from "./team-activity";

/**
 * Exclusão de uma pessoa (LGPD, art. 18, VI). Usada pela tela de
 * Configurações e pelo webhook `user.deleted` do Clerk, para o resultado ser o
 * mesmo por qualquer caminho.
 *
 * - Equipe com outros membros: continua. Se a pessoa era a única técnica, o
 *   cargo passa para o membro mais antigo (`joined_at`).
 * - Equipe sem mais ninguém: é apagada, com os arquivos.
 * - Conteúdo criado em equipes: fica, com autoria "Desconhecido".
 * - Todo o resto (espaço pessoal, relatos, reflexões, preferências): apagado.
 *
 * O driver neon-http não tem transação interativa, então os passos rodam em
 * sequência e a linha de `users` sai por último: se algo falhar no meio, nada
 * de equipe foi perdido e basta rodar de novo (todos os passos são idempotentes).
 */

type Member = { userId: string; role: string; joinedAt: Date };

/** Quem está na equipe além de `leavingUserId`, do mais antigo ao mais novo. */
async function remainingMembers(teamId: string, leavingUserId: string): Promise<Member[]> {
  return db
    .select({ userId: teamMembers.userId, role: teamMembers.role, joinedAt: teamMembers.joinedAt })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), ne(teamMembers.userId, leavingUserId)))
    .orderBy(asc(teamMembers.joinedAt), asc(teamMembers.id));
}

/** Membro que assume como técnico, ou null se a equipe já tem outro (ou ninguém). */
export function pickHeir<T extends { role: string }>(remaining: readonly T[]): T | null {
  if (remaining.some((m) => m.role === "owner")) return null;
  return remaining[0] ?? null;
}

export type TeamFate = {
  id: string;
  name: string;
  /** keep: já tem outro técnico; transfer: passa para o mais antigo; delete: não sobra ninguém. */
  fate: "keep" | "transfer" | "delete";
  heirName: string | null;
};

/** O que acontece com cada equipe se a pessoa excluir a conta agora (para avisar antes). */
export async function previewTeamsAfterErasure(userId: string): Promise<TeamFate[]> {
  const mine = await db
    .select({ id: teams.id, name: teams.name })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(eq(teamMembers.userId, userId))
    .orderBy(asc(teams.name));

  return Promise.all(
    mine.map(async (team): Promise<TeamFate> => {
      const rest = await remainingMembers(team.id, userId);
      if (!rest.length) return { ...team, fate: "delete", heirName: null };
      const heir = pickHeir(rest);
      if (!heir) return { ...team, fate: "keep", heirName: null };
      const [person] = await db.select({ name: users.name }).from(users).where(eq(users.id, heir.userId));
      return { ...team, fate: "transfer", heirName: person?.name ?? null };
    }),
  );
}

/**
 * Garante que a equipe tenha técnico depois que `leavingUserId` sair. Promove o
 * membro mais antigo no banco (que é o que vale para as permissões) e tenta
 * refletir no Clerk; se o Clerk falhar, o cargo local continua valendo.
 */
export async function ensureTeamHasOwner(teamId: string, leavingUserId = ""): Promise<string | null> {
  const heir = pickHeir(await remainingMembers(teamId, leavingUserId));
  if (!heir) return null;

  await db
    .update(teamMembers)
    .set({ role: "owner" })
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, heir.userId)));

  const [team] = await db
    .select({ name: teams.name, clerkOrgId: teams.clerkOrgId })
    .from(teams)
    .where(eq(teams.id, teamId));
  if (team?.clerkOrgId) {
    try {
      const client = await clerkClient();
      await client.organizations.updateOrganizationMembership({
        organizationId: team.clerkOrgId,
        userId: heir.userId,
        role: await clerkRoleKeyFor(team.clerkOrgId, "owner"),
      });
    } catch (error) {
      console.error("[conta] novo técnico não foi atualizado no Clerk:", describeError(error));
    }
  }

  const [person] = await db.select({ name: users.name }).from(users).where(eq(users.id, heir.userId));
  await recordTeamActivity({
    teamId,
    actorId: null,
    verb: "member.role_changed",
    entityType: "member",
    data: { userId: heir.userId, name: person?.name ?? null, from: heir.role, to: "owner" },
    aggregate: false,
  });
  // Aviso importante: não passa pelo filtro de notificações silenciadas.
  await db.insert(notifications).values({
    userId: heir.userId,
    type: "team_owner",
    title: `Você agora é técnico da equipe ${team?.name ?? ""}`.trim(),
    message: "O técnico anterior saiu, e você é o membro mais antigo. Você pode passar o cargo para outra pessoa em Membros.",
    data: { href: `/dashboard/team/${teamId}` },
  });
  return heir.userId;
}

/** Arquivos no R2 que pertencem à equipe. */
async function teamFileKeys(teamId: string): Promise<string[]> {
  const [assets, notebooks, photos] = await Promise.all([
    db.select({ key: engrenaAssets.objectKey }).from(engrenaAssets).where(eq(engrenaAssets.teamId, teamId)),
    db.select({ key: quickbrickNotebooks.studioKey }).from(quickbrickNotebooks).where(eq(quickbrickNotebooks.teamId, teamId)),
    db
      .select({ key: quickbrickPhotos.objectKey })
      .from(quickbrickPhotos)
      .innerJoin(quickbrickNotebooks, eq(quickbrickNotebooks.id, quickbrickPhotos.notebookId))
      .where(eq(quickbrickNotebooks.teamId, teamId)),
  ]);
  return [...assets, ...notebooks, ...photos].flatMap((r) => (r.key ? [r.key] : []));
}

/** Arquivos no R2 do espaço pessoal e dos relatos da pessoa. */
async function personalFileKeys(userId: string): Promise<string[]> {
  const personalNotebook = and(eq(quickbrickNotebooks.userId, userId), isNull(quickbrickNotebooks.teamId));
  const [assets, notebooks, photos, covers] = await Promise.all([
    db.select({ key: engrenaAssets.objectKey }).from(engrenaAssets).where(eq(engrenaAssets.userId, userId)),
    db.select({ key: quickbrickNotebooks.studioKey }).from(quickbrickNotebooks).where(personalNotebook),
    db
      .select({ key: quickbrickPhotos.objectKey })
      .from(quickbrickPhotos)
      .innerJoin(quickbrickNotebooks, eq(quickbrickNotebooks.id, quickbrickPhotos.notebookId))
      .where(personalNotebook),
    db.select({ key: eetStories.coverKey }).from(eetStories).where(eq(eetStories.authorId, userId)),
  ]);
  return [...assets, ...notebooks, ...photos, ...covers].flatMap((r) => (r.key ? [r.key] : []));
}

async function removeFiles(keys: string[]) {
  // Falhar aqui interrompe a exclusão: apagar o banco antes deixaria arquivos sem dono.
  if (keys.length && isR2Configured()) await deleteObjectsStrict(keys);
}

/**
 * Apaga uma equipe com os arquivos. `tests` e `thinklab` usam `set null` no
 * `team_id` (voltam para o espaço pessoal do criador); os de quem já excluiu a
 * conta não têm para onde voltar e são apagados.
 */
export async function eraseTeam(teamId: string): Promise<void> {
  await removeFiles(await teamFileKeys(teamId));
  await db.delete(tests).where(and(eq(tests.teamId, teamId), eq(tests.userId, DELETED_USER_ID)));
  await db.delete(thinklab).where(and(eq(thinklab.teamId, teamId), eq(thinklab.userId, DELETED_USER_ID)));
  await db.delete(teams).where(eq(teams.id, teamId));
}

/** Cria (uma vez) o registro "Desconhecido". */
async function ensureDeletedUser() {
  await db.insert(users).values({ id: DELETED_USER_ID, email: "", name: DELETED_USER_NAME }).onConflictDoNothing({ target: users.id });
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Tira o nome da pessoa dos textos já gravados nas equipes dela. */
async function scrubNames(userId: string, name: string | null, teamIds: string[]) {
  if (!teamIds.length) return;
  // "Ana entrou na equipe": o nome foi copiado para o feed.
  await db
    .update(teamActivity)
    .set({ data: sql`${teamActivity.data} || ${JSON.stringify({ name: DELETED_USER_NAME })}::jsonb` })
    .where(
      and(
        inArray(teamActivity.teamId, teamIds),
        or(
          and(eq(teamActivity.verb, "member.joined"), eq(teamActivity.actorId, userId)),
          sql`${teamActivity.data}->>'userId' = ${userId}`,
        ),
      ),
    );

  const clean = name?.trim() ?? "";
  if (clean.length < 2) return;
  // "Ana comentou em…": avisos que colegas de equipe receberam.
  const colleagues = db.select({ id: teamMembers.userId }).from(teamMembers).where(inArray(teamMembers.teamId, teamIds));
  const pattern = `(^|[^[:alnum:]])${escapeRegex(clean)}($|[^[:alnum:]])`;
  await db
    .update(notifications)
    .set({
      title: sql`regexp_replace(${notifications.title}, ${pattern}, ${`\\1${DELETED_USER_NAME}\\2`}, 'g')`,
      message: sql`regexp_replace(${notifications.message}, ${pattern}, ${`\\1${DELETED_USER_NAME}\\2`}, 'g')`,
    })
    .where(
      and(
        inArray(notifications.userId, colleagues),
        ne(notifications.userId, userId),
        or(sql`${notifications.title} ~ ${pattern}`, sql`${notifications.message} ~ ${pattern}`),
      ),
    );
}

/** Troca o id da pessoa por "Desconhecido" em tudo que continua com as equipes. */
async function reassignAuthorship(userId: string) {
  // Pedido de revisão que só ela podia responder não tem mais sentido.
  await db
    .delete(engrenaReviewRequests)
    .where(and(eq(engrenaReviewRequests.reviewerId, userId), eq(engrenaReviewRequests.status, "pendente")));

  // Pedidos e contestações são só da pessoa; denúncias ficam, sem autor nem contato.
  await db.delete(safetyCases).where(and(eq(safetyCases.reporterId, userId), inArray(safetyCases.kind, ["data", "appeal"])));
  await db.update(safetyCases).set({ contactEmail: null }).where(eq(safetyCases.reporterId, userId));

  for (const { table, column } of [...AUTHOR_COLUMNS, ...SUBJECT_COLUMNS]) {
    await db.execute(sql`update ${table} set ${sql.identifier(column.name)} = ${DELETED_USER_ID} where ${column} = ${userId}`);
  }
  for (const { table, column, teamId } of CREATOR_COLUMNS) {
    await db.execute(
      sql`update ${table} set ${sql.identifier(column.name)} = ${DELETED_USER_ID} where ${column} = ${userId} and ${teamId} is not null`,
    );
  }
  const teamNotebooks = db.select({ id: quickbrickNotebooks.id }).from(quickbrickNotebooks).where(isNotNull(quickbrickNotebooks.teamId));
  await db
    .update(quickbrickPhotos)
    .set({ userId: DELETED_USER_ID })
    .where(and(eq(quickbrickPhotos.userId, userId), inArray(quickbrickPhotos.notebookId, teamNotebooks)));
  const teamLabs = db.select({ id: anatixLabs.id }).from(anatixLabs).where(isNotNull(anatixLabs.teamId));
  await db
    .update(anatixSessions)
    .set({ userId: DELETED_USER_ID })
    .where(and(eq(anatixSessions.userId, userId), inArray(anatixSessions.labId, teamLabs)));

  // Ids do Clerk são únicos e só têm letras, números e "_": trocar no texto do JSON é seguro.
  for (const { table, column } of JSON_WITH_PEOPLE) {
    await db.execute(
      sql`update ${table} set ${sql.identifier(column.name)} = replace(${column}::text, ${userId}, ${DELETED_USER_ID})::jsonb where strpos(${column}::text, ${userId}) > 0`,
    );
  }
}

export type ErasureResult = { transferred: string[]; deletedTeamOrgs: string[] };

/**
 * Apaga a pessoa do banco e do armazenamento. NÃO mexe no login do Clerk:
 * quem chama faz isso depois, com o banco já limpo.
 */
export async function eraseUser(userId: string): Promise<ErasureResult> {
  const result: ErasureResult = { transferred: [], deletedTeamOrgs: [] };
  if (!userId || userId === DELETED_USER_ID) return result;

  const [person] = await db.select({ name: users.name }).from(users).where(eq(users.id, userId));
  if (!person) return result;
  await ensureDeletedUser();

  const memberships = await db.select({ teamId: teamMembers.teamId }).from(teamMembers).where(eq(teamMembers.userId, userId));
  // Equipe que ela criou e ficou sem ninguém (o Clerk pode avisar a saída antes da exclusão).
  const empty = await db
    .select({ teamId: teams.id })
    .from(teams)
    .where(
      and(
        eq(teams.createdBy, userId),
        notExists(db.select({ id: teamMembers.id }).from(teamMembers).where(eq(teamMembers.teamId, teams.id))),
      ),
    );

  const kept: string[] = [];
  const emptied: string[] = empty.map((t) => t.teamId);
  for (const { teamId } of memberships) {
    const rest = await remainingMembers(teamId, userId);
    if (rest.length) kept.push(teamId);
    else emptied.push(teamId);
  }

  await removeFiles(await personalFileKeys(userId));
  for (const teamId of emptied) {
    const [team] = await db.select({ org: teams.clerkOrgId }).from(teams).where(eq(teams.id, teamId));
    await eraseTeam(teamId);
    if (team?.org) result.deletedTeamOrgs.push(team.org);
  }
  for (const teamId of kept) {
    if (await ensureTeamHasOwner(teamId, userId)) result.transferred.push(teamId);
  }

  await scrubNames(userId, person.name, kept);
  await reassignAuthorship(userId);
  // O que sobrou é da pessoa: sai por cascata (ver OWNED_COLUMNS).
  await db.delete(users).where(eq(users.id, userId));
  return result;
}

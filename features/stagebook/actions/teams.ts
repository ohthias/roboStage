"use server";

import { limitAction } from "@/lib/security/limits";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { count, eq } from "drizzle-orm";
import { clerkClient } from "@clerk/nextjs/server";
import { db } from "@/db/client";
import { teams, teamMembers, users } from "@/db/schema";
import { requireAuthenticatedUser, StagebookAuthError } from "../lib/scope";
import { requireText } from "../lib/validation";
import { personaCanCreateTeam } from "../lib/persona";
import { runAction, type ActionResult } from "@/lib/action-result";

const SCOPE_COOKIE = "stagebook_team_id";
const MAX_CREATED_TEAMS = 2;

// Regra "só quem não é competidor cria equipe" vive em `../persona.ts`.

export async function canCurrentUserCreateTeam(): Promise<boolean> {
  const userId = await requireAuthenticatedUser();
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { personaType: true },
  });
  if (!personaCanCreateTeam(user?.personaType)) return false;

  const [{ value: createdTeams }] = await db
    .select({ value: count() })
    .from(teams)
    .where(eq(teams.createdBy, userId));

  return createdTeams < MAX_CREATED_TEAMS;
}

/** Lista as equipes das quais o usuário atual é membro (para o seletor de contexto). */
export async function listMyTeams() {
  const userId = await requireAuthenticatedUser();

  const myTeams = await db
    .select({
      id: teams.id,
      name: teams.name,
      role: teamMembers.role,
      clerkOrgId: teams.clerkOrgId,
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(eq(teamMembers.userId, userId))
    .orderBy(teams.name);

  const client = await clerkClient();

  return Promise.all(
    myTeams.map(async (team) => {
      if (!team.clerkOrgId) return { ...team, imageUrl: null };

      try {
        const organization = await client.organizations.getOrganization({
          organizationId: team.clerkOrgId,
        });
        return {
          ...team,
          imageUrl: organization.hasImage ? organization.imageUrl : null,
        };
      } catch (error) {
        console.warn(
          "[stagebook] não foi possível ler a imagem da equipe no Clerk:",
          team.clerkOrgId,
          error,
        );
        return { ...team, imageUrl: null };
      }
    }),
  );
}

/**
 * Cria uma equipe nova. Por trás, cria uma Clerk Organization de verdade —
 * o criador vira automaticamente `org:admin` dela (comportamento padrão do
 * `createOrganization`) — e guarda o vínculo em `teams.clerk_org_id`.
 *
 * `team_members` continua sendo a fonte usada pelo resto do Stagebook para
 * resolver scope/permissão (evita reescrever todo o app pra consultar a API
 * do Clerk a cada request), mas fica sincronizada com a Organization via
 * webhook (`organizationMembership.*` em db/clerk-sync.ts) — então se
 * alguém for adicionado/removido pela tela de organização do Clerk, o
 * Stagebook reflete isso automaticamente.
 */
export async function createTeam(name: string) {
  const userId = await requireAuthenticatedUser();

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { personaType: true },
  });

  if (!personaCanCreateTeam(user?.personaType)) {
    throw new StagebookAuthError(
      "Só perfis de mentor técnico, entusiasta ou organizador podem criar um espaço de equipe."
    );
  }

  const [{ value: createdTeams }] = await db
    .select({ value: count() })
    .from(teams)
    .where(eq(teams.createdBy, userId));

  if (createdTeams >= MAX_CREATED_TEAMS) {
    throw new StagebookAuthError("Você já atingiu o limite de 2 equipes criadas.");
  }

  const clean = requireText(name, "o nome da equipe", { maxLength: 120 });
  await limitAction("createTeam", userId);
  const client = await clerkClient();

  const organization = await client.organizations.createOrganization({
    name: clean,
    createdBy: userId,
  });

  try {
    // neon-http não oferece suporte a transações; compensa a primeira escrita
    // caso a criação do vínculo falhe.
    const [team] = await db
      .insert(teams)
      .values({ name: clean, createdBy: userId, clerkOrgId: organization.id })
      .returning({ id: teams.id, name: teams.name });

    try {
      await db.insert(teamMembers).values({
        teamId: team.id,
        userId,
        role: "owner",
      });
    } catch (error) {
      await db.delete(teams).where(eq(teams.id, team.id)).catch(() => {});
      throw error;
    }

    revalidatePath("/dashboard", "layout");
    return team;
  } catch (error) {
    // Não deixa uma Organization órfã no Clerk se a escrita no nosso banco falhar.
    await client.organizations.deleteOrganization(organization.id).catch(() => {});
    throw error;
  }
}

/**
 * Mesma criação, mas devolvendo `ActionResult` — em produção o Next mascara a
 * mensagem de erros lançados por Server Actions, então a UI usa esta variante
 * para mostrar o motivo real (permissão, nome vazio…).
 */
export async function createTeamAction(
  name: string,
): Promise<ActionResult<{ id: string; name: string }>> {
  return runAction(() => createTeam(name));
}

/** Troca o scope ativo do Stagebook (seção 4). `teamId` null volta ao espaço pessoal. */
export async function switchStagebookScope(teamId: string | null) {
  const userId = await requireAuthenticatedUser();

  if (teamId) {
    const membership = await db.query.teamMembers.findFirst({
      where: (fields, { and, eq }) =>
        and(eq(fields.teamId, teamId), eq(fields.userId, userId)),
    });
    if (!membership) throw new Error("Você não é membro desta equipe.");
  }

  const cookieStore = await cookies();
  if (teamId) {
    cookieStore.set(SCOPE_COOKIE, teamId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  } else {
    cookieStore.delete(SCOPE_COOKIE);
  }

  revalidatePath("/dashboard", "layout");
}

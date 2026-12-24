"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { clerkClient } from "@clerk/nextjs/server";
import { db } from "@/db/client";
import {
  boards,
  calendarEvents,
  documents,
  folders,
  milestones,
  notifications,
  tags,
  teamMembers,
  teams,
  tests,
  thinklab,
  userPreferences,
  users,
} from "@/db/schema";
import { requireAuthenticatedUser } from "../lib/scope";
import { eraseUser, previewTeamsAfterErasure, type TeamFate } from "../lib/account-erasure";
import { AGE_BANDS, isMinorBand, type AgeBand } from "@/features/account/lib/age";
import { runAction, type ActionResult } from "@/lib/action-result";
import { PERSONA_META, PERSONA_TYPES, type PersonaType } from "../lib/persona";
import { ValidationError, requireOneOf } from "../lib/validation";
import { PERSONA_LOCKED_MESSAGE, personaLockState } from "../lib/persona-lock";
import { CLEANUP_CATEGORIES, type CleanupCategory, type CleanupResult } from "../lib/cleanup-categories";

function refresh() {
  revalidatePath("/dashboard", "layout");
}

/** Equipes em que o usuário é técnico (`owner`). */
function ownedTeams(userId: string) {
  return db
    .select({ id: teams.id, name: teams.name })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(and(eq(teamMembers.userId, userId), eq(teamMembers.role, "owner")));
}

// ---------------------------------------------------------------------------
// Tipo de conta
// ---------------------------------------------------------------------------

/**
 * Troca o tipo de conta entre os quatro perfis. Regra: competidor não cria
 * equipes, então quem ainda é técnico de alguma equipe não vira competidor —
 * senão teria uma equipe que a regra do perfil não permitiria ter criado.
 */
export async function updatePersonaType(persona: PersonaType): Promise<ActionResult<PersonaType>> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    const next = requireOneOf(persona, PERSONA_TYPES, "Tipo de conta");

    const me = await db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: { personaType: true, createdAt: true },
    });
    if (me?.personaType === next) return next;
    // Sem tipo ainda (onboarding pendente) sempre pode escolher.
    if (me?.personaType && personaLockState(me.createdAt).locked) {
      throw new ValidationError(PERSONA_LOCKED_MESSAGE);
    }

    if (next === "competidor") {
      const owned = await ownedTeams(userId);
      if (owned.length > 0) {
        throw new ValidationError(
          `Você é técnico em ${owned.length} equipe${owned.length > 1 ? "s" : ""} (${owned
            .map((t) => t.name)
            .join(", ")}). ${PERSONA_META.competidor.label} não cria equipes: passe o cargo de técnico para outra pessoa ou exclua a equipe antes de trocar.`,
        );
      }
    }

    await db.update(users).set({ personaType: next, updatedAt: new Date() }).where(eq(users.id, userId));
    refresh();
    return next;
  });
}

/** Corrige a faixa de idade. Virar menor desliga convites e e-mails de novidades. */
export async function updateAgeBand(band: AgeBand): Promise<ActionResult<AgeBand>> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    const next = requireOneOf(band, AGE_BANDS, "Faixa de idade");
    await db.update(users).set({ ageBand: next, updatedAt: new Date() }).where(eq(users.id, userId));
    if (isMinorBand(next)) {
      await db
        .update(userPreferences)
        .set({ allowTeamInvites: false, emailProductUpdates: false, updatedAt: new Date() })
        .where(eq(userPreferences.userId, userId));
    }
    refresh();
    return next;
  });
}

// ---------------------------------------------------------------------------
// Limpeza de dados
// ---------------------------------------------------------------------------

const CLEANUP_CONFIRMATION = "limpar";

/**
 * Apaga dados do ESPAÇO PESSOAL do usuário, por categoria, sem excluir a
 * conta. Nunca toca em conteúdo de equipe: aquilo é da equipe, mesmo quando
 * foi o usuário que criou. As categorias rodam em sequência: o driver neon-http
 * não aceita `db.transaction` (a versão anterior falhava sempre em produção).
 * Se uma falhar, as anteriores já saíram e basta tentar de novo.
 */
export async function clearPersonalData(input: {
  categories: CleanupCategory[];
  confirmation: string;
}): Promise<ActionResult<CleanupResult>> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();

    if (!Array.isArray(input.categories) || input.categories.length === 0) {
      throw new ValidationError("Escolha ao menos uma categoria para limpar.");
    }
    const categories = [
      ...new Set(input.categories.map((c) => requireOneOf(c, CLEANUP_CATEGORIES, "Categoria"))),
    ];
    if (String(input.confirmation ?? "").trim().toLowerCase() !== CLEANUP_CONFIRMATION) {
      throw new ValidationError(`Digite “${CLEANUP_CONFIRMATION}” para confirmar.`);
    }

    const result: CleanupResult = {};
    const wants = (c: CleanupCategory) => categories.includes(c);

    if (wants("documents")) {
      const docs = await db
        .delete(documents)
        .where(and(eq(documents.userId, userId), isNull(documents.teamId)))
        .returning({ id: documents.id });
      const dirs = await db
        .delete(folders)
        .where(and(eq(folders.userId, userId), isNull(folders.teamId)))
        .returning({ id: folders.id });
      result.documents = docs.length + dirs.length;
    }
    if (wants("kanban")) {
      // Colunas, cards e vínculos caem em cascata.
      result.kanban = (
        await db
          .delete(boards)
          .where(and(eq(boards.userId, userId), isNull(boards.teamId)))
          .returning({ id: boards.id })
      ).length;
    }
    if (wants("thinklab")) {
      result.thinklab = (
        await db
          .delete(thinklab)
          .where(and(eq(thinklab.userId, userId), isNull(thinklab.teamId)))
          .returning({ id: thinklab.id })
      ).length;
    }
    if (wants("tests")) {
      // Execuções e valores caem em cascata.
      result.tests = (
        await db
          .delete(tests)
          .where(and(eq(tests.userId, userId), isNull(tests.teamId)))
          .returning({ id: tests.id })
      ).length;
    }
    if (wants("calendar")) {
      result.calendar = (
        await db
          .delete(calendarEvents)
          .where(and(eq(calendarEvents.userId, userId), isNull(calendarEvents.teamId)))
          .returning({ id: calendarEvents.id })
      ).length;
    }
    if (wants("labels")) {
      const t = await db.delete(tags).where(and(eq(tags.userId, userId), isNull(tags.teamId))).returning({ id: tags.id });
      const m = await db
        .delete(milestones)
        .where(and(eq(milestones.userId, userId), isNull(milestones.teamId)))
        .returning({ id: milestones.id });
      result.labels = t.length + m.length;
    }
    if (wants("notifications")) {
      result.notifications = (
        await db.delete(notifications).where(eq(notifications.userId, userId)).returning({ id: notifications.id })
      ).length;
    }

    refresh();
    return result;
  });
}

// ---------------------------------------------------------------------------
// Exclusão da conta
// ---------------------------------------------------------------------------

/** O que acontece com cada equipe da pessoa se ela excluir a conta agora. */
export async function getAccountDeletionPreview(): Promise<TeamFate[]> {
  return previewTeamsAfterErasure(await requireAuthenticatedUser());
}

/**
 * Exclui a conta no servidor (em vez de `user.delete()` no navegador): passa as
 * equipes adiante, troca a autoria por "Desconhecido", apaga o resto e só então
 * remove o login. Ver `lib/account-erasure.ts`.
 *
 * O login sai por último de propósito: na ordem antiga, uma falha no banco
 * deixava os dados gravados e a pessoa sem como entrar para tentar de novo.
 */
export async function deleteMyAccount(confirmation: string): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();

    if (String(confirmation ?? "").trim().toLowerCase() !== "excluir") {
      throw new ValidationError("Digite “excluir” para confirmar.");
    }

    const { deletedTeamOrgs } = await eraseUser(userId);

    const client = await clerkClient();
    for (const organizationId of deletedTeamOrgs) {
      await client.organizations.deleteOrganization(organizationId).catch((error: unknown) => {
        console.error("[conta] Organização vazia não foi removida do Clerk:", error instanceof Error ? error.message : typeof error);
      });
    }
    try {
      await client.users.deleteUser(userId);
    } catch (error) {
      console.error("[conta] login não foi removido do Clerk:", error instanceof Error ? error.message : typeof error);
      throw new ValidationError("Seus dados foram apagados, mas o login ainda não. Tente excluir de novo em alguns minutos.");
    }
  });
}

import "server-only";

import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { requireAuthenticatedUser, StagebookAuthError } from "@/features/stagebook/lib/scope";

/**
 * Quem pode moderar os relatos do Faz Parte.
 *
 * Mesma convenção do painel `robostage-admin` (mesmo Clerk):
 * - `ADMIN_USER_IDS`: ids do Clerk separados por vírgula (admins do RoboStage);
 * - `EET_MODERATOR_IDS`: ids extras só para esta moderação;
 * - ou `publicMetadata.role` igual a `"admin"` ou `"eet_moderator"` no Clerk.
 *
 * As reflexões privadas da "Pausa para sentir" NÃO passam por aqui: nem a
 * moderação tem acesso a elas.
 */
const MODERATOR_ROLES = ["admin", "eet_moderator"];

function idsFromEnv(): Set<string> {
  const raw = `${process.env.ADMIN_USER_IDS ?? ""},${process.env.EET_MODERATOR_IDS ?? ""}`;
  return new Set(raw.split(",").map((s) => s.trim()).filter(Boolean));
}

export const isModerator = cache(async (userId: string | null | undefined): Promise<boolean> => {
  if (!userId) return false;
  if (idsFromEnv().has(userId)) return true;
  try {
    const user = await currentUser();
    if (!user || user.id !== userId) return false;
    const role = (user.publicMetadata as { role?: unknown } | undefined)?.role;
    return typeof role === "string" && MODERATOR_ROLES.includes(role);
  } catch {
    return false;
  }
});

/** Id da sessão atual, sem exigir login (páginas públicas). */
export async function sessionUserId(): Promise<string | null> {
  try {
    const { userId } = await auth();
    return userId ?? null;
  } catch {
    return null;
  }
}

/** Exige login e garante a linha em `users` (FK das tabelas). */
export async function requireUser(): Promise<string> {
  return requireAuthenticatedUser();
}

export async function requireModerator(): Promise<string> {
  const userId = await requireAuthenticatedUser();
  if (!(await isModerator(userId))) throw new StagebookAuthError("Acesso restrito à moderação do Faz Parte.");
  return userId;
}

export { StagebookAuthError as EetAccessError };

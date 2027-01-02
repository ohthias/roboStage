import "server-only";

import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { requireAuthenticatedUser, requireSignedInUser, StagebookAuthError } from "@/features/stagebook/lib/scope";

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

/**
 * Mostrar o link "Moderação" no menu do painel? Lê o cargo do token da sessão,
 * sem consultar o Clerk a cada página. É só o menu: quem protege a página e as
 * ações é `requireModerator`.
 */
export async function canSeeModeration(userId: string): Promise<boolean> {
  if (idsFromEnv().has(userId)) return true;
  const { sessionClaims } = await auth();
  const role = (sessionClaims?.publicMetadata as { role?: unknown } | undefined)?.role;
  return typeof role === "string" && MODERATOR_ROLES.includes(role);
}

/** Id da sessão atual, sem exigir login (páginas públicas). */
export async function sessionUserId(): Promise<string | null> {
  try {
    const { userId } = await auth();
    return userId ?? null;
  } catch {
    return null;
  }
}

/** Exige login e garante a linha em `users` (FK das tabelas). Para ver, corrigir e apagar o que é da pessoa. */
export async function requireUser(): Promise<string> {
  return requireSignedInUser();
}

/** Para escrever e enviar: a conta também precisa estar liberada (sem suspensão, com responsável se menor de 12). */
export async function requireWriter(): Promise<string> {
  return requireAuthenticatedUser();
}

export async function requireModerator(): Promise<string> {
  const userId = await requireAuthenticatedUser();
  if (!(await isModerator(userId))) throw new StagebookAuthError("Acesso restrito à moderação do Faz Parte.");
  return userId;
}

export { StagebookAuthError as EetAccessError };

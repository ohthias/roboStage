import "server-only";

import { cache } from "react";
import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { requireAuthenticatedUser, StagebookAuthError } from "@/features/stagebook/lib/scope";

/**
 * Quem revisa denúncias, alertas e medidas. Papel separado do moderador do Faz
 * Parte (`eet_moderator`), que não vê nada daqui.
 *
 * - `ADMIN_USER_IDS` ou `TRUST_REVIEWER_IDS`: ids do Clerk separados por vírgula;
 * - ou `publicMetadata.role` igual a `"admin"` ou `"trust_reviewer"`.
 */
const ROLES = ["admin", "trust_reviewer"];

export function reviewerIds(): string[] {
  const raw = `${process.env.ADMIN_USER_IDS ?? ""},${process.env.TRUST_REVIEWER_IDS ?? ""}`;
  return [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))];
}
const hasRole = (metadata: unknown) => ROLES.includes(String((metadata as { role?: unknown } | undefined)?.role ?? ""));

export const isTrustReviewer = cache(async (userId: string | null | undefined): Promise<boolean> => {
  if (!userId) return false;
  if (reviewerIds().includes(userId)) return true;
  try {
    const user = await currentUser();
    return user?.id === userId && hasRole(user.publicMetadata);
  } catch {
    return false;
  }
});

export async function requireTrustReviewer(): Promise<string> {
  const userId = await requireAuthenticatedUser();
  if (!(await isTrustReviewer(userId))) throw new StagebookAuthError("Acesso restrito à equipe de revisão do RoboStage.");
  return userId;
}

/** Outra conta também é da equipe? Na dúvida (Clerk fora do ar), responde que sim: medida sobre a equipe não sai daqui. */
export async function isStaffAccount(userId: string): Promise<boolean> {
  if (reviewerIds().includes(userId)) return true;
  try {
    const client = await clerkClient();
    return hasRole((await client.users.getUser(userId)).publicMetadata);
  } catch (error) {
    // 404: a pessoa não existe mais no Clerk, então não é da equipe.
    return (error as { status?: number }).status !== 404;
  }
}

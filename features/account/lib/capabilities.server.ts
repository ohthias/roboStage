import "server-only";

import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { userPreferences, users } from "@/db/schema";
import { isPersonaType, type PersonaType } from "@/features/stagebook/lib/persona";
import { StagebookAuthError } from "@/features/stagebook/lib/scope-errors";
import { requireAuthenticatedUser, resolveStagebookScope, type StagebookScope } from "@/features/stagebook/lib/scope";
import { accountCapabilities, deniedReason, type AccountCapabilities, type Capability } from "./capabilities";

export type AccountAccess = { persona: PersonaType | null; examsEnabled: boolean; capabilities: AccountCapabilities };

/** Tipo de conta e acesso, do banco. Uma consulta por requisição. */
export const getAccountAccess = cache(async (userId: string): Promise<AccountAccess> => {
  const [row] = await db
    .select({ persona: users.personaType, exams: userPreferences.examsEnabled })
    .from(users)
    .leftJoin(userPreferences, eq(userPreferences.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  const persona = isPersonaType(row?.persona) ? row.persona : null;
  const examsEnabled = row?.exams ?? false;
  return { persona, examsEnabled, capabilities: accountCapabilities(persona, { examsEnabled }) };
});

/** Barreira das Server Actions: recusa com o motivo. Não substitui a verificação de cargo na equipe. */
export async function requireAccountCapability(userId: string, capability: Capability): Promise<void> {
  const { persona, capabilities } = await getAccountAccess(userId);
  if (!capabilities[capability]) throw new StagebookAuthError(deniedReason(persona, capability).reason);
}

/** `resolveStagebookScope()` das ferramentas que dependem do tipo de conta. */
export async function resolveToolScope(capability: Capability): Promise<StagebookScope> {
  const scope = await resolveStagebookScope();
  await requireAccountCapability(scope.userId, capability);
  return scope;
}

/** Para páginas: `null` quando pode abrir; senão, o motivo e o caminho para resolver. */
export async function blockedBy(capability: Capability) {
  const { persona, capabilities } = await getAccountAccess(await requireAuthenticatedUser());
  return capabilities[capability] ? null : deniedReason(persona, capability);
}

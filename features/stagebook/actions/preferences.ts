"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { userPreferences } from "@/db/schema";
import { requireAuthenticatedUser } from "../lib/scope";
import { recordAccountEvent } from "@/features/trust/lib/records.server";
import { getPreferencesFor } from "../lib/preferences-core";
import { runAction, type ActionResult } from "@/lib/action-result";
import { isMinorAccount } from "@/features/account/lib/age.server";
import { isOptionalFor } from "@/features/account/lib/capabilities";
import { getAccountAccess } from "@/features/account/lib/capabilities.server";
import { ValidationError } from "../lib/validation";
import { PREFERENCE_KEYS, type UserPreferences } from "@/features/stagebook/types/preferences";

export async function getUserPreferences(): Promise<UserPreferences> {
  return getPreferencesFor(await requireAuthenticatedUser());
}

/**
 * Atualiza só as chaves enviadas. Chaves desconhecidas e valores que não são
 * booleanos são rejeitados (o navegador é não confiável).
 */
export async function updatePreferences(
  patch: Partial<UserPreferences>,
): Promise<ActionResult<UserPreferences>> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();

    if (typeof patch !== "object" || patch === null) {
      throw new ValidationError("Preferências inválidas.");
    }
    const clean: Partial<UserPreferences> = {};
    for (const [key, value] of Object.entries(patch)) {
      if (!(PREFERENCE_KEYS as string[]).includes(key) || typeof value !== "boolean") {
        throw new ValidationError("Preferências inválidas.");
      }
      clean[key as keyof UserPreferences] = value;
    }

    if (clean.emailProductUpdates && (await isMinorAccount(userId))) {
      throw new ValidationError("E-mails de novidades são só para maiores de 18 anos.");
    }

    if (clean.examsEnabled) {
      const { persona } = await getAccountAccess(userId);
      if (!isOptionalFor(persona, "exams.create")) throw new ValidationError("Esta opção não existe para o seu tipo de conta.");
    }

    const current = await getPreferencesFor(userId);
    const next = { ...current, ...clean };

    await db
      .insert(userPreferences)
      .values({ userId, ...next })
      .onConflictDoUpdate({ target: userPreferences.userId, set: { ...next, updatedAt: new Date() } });

    // Escolhas de privacidade entram no histórico; as de interface, não.
    if (clean.allowTeamInvites !== undefined && clean.allowTeamInvites !== current.allowTeamInvites) await recordAccountEvent(userId, "preference", { what: "Convites para equipes", value: clean.allowTeamInvites ? "ligados" : "desligados" });
    if (clean.emailProductUpdates !== undefined && clean.emailProductUpdates !== current.emailProductUpdates) await recordAccountEvent(userId, "preference", { what: "E-mails de novidades", value: clean.emailProductUpdates ? "ligados" : "desligados" });

    revalidatePath("/dashboard", "layout");
    return next;
  });
}

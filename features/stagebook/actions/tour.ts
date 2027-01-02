"use server";

import { db } from "@/db/client";
import { userPreferences } from "@/db/schema";
import { requireAuthenticatedUser } from "../lib/scope";
import { runAction, type ActionResult } from "@/lib/action-result";
import { DASHBOARD_TOUR_VERSION } from "../shell/tour/tour-model";

/**
 * Marca o tour do painel como visto (concluído ou fechado). A versão vem do
 * servidor, não do navegador. Não revalida o layout: o tour já está fechado
 * na tela e um refresh agora só custaria um render a mais.
 */
export async function markDashboardTourSeen(): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    await db
      .insert(userPreferences)
      .values({ userId, dashboardTourVersion: DASHBOARD_TOUR_VERSION })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: { dashboardTourVersion: DASHBOARD_TOUR_VERSION, updatedAt: new Date() },
      });
  });
}

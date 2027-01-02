import "server-only";
import { describeError } from "@/lib/security/log";

import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { userPreferences } from "@/db/schema";
import { DASHBOARD_TOUR_VERSION } from "./tour-model";

/**
 * Última versão do tour vista pelo usuário (null = nunca viu).
 * Se a coluna ainda não existir (migração 0018 não aplicada), devolve a versão
 * atual: melhor não mostrar o tour do que mostrá-lo em toda visita sem
 * conseguir gravar que foi visto.
 */
export async function getDashboardTourSeenVersion(userId: string): Promise<string | null> {
  try {
    const [row] = await db
      .select({ version: userPreferences.dashboardTourVersion })
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId))
      .limit(1);
    return row?.version ?? null;
  } catch (error) {
    console.error("[tour] não foi possível ler dashboard_tour_version:", describeError(error));
    return DASHBOARD_TOUR_VERSION;
  }
}

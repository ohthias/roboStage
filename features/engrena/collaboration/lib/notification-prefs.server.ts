import "server-only";

import { inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { userPreferences } from "@/db/schema";

/** Remove quem silenciou este tipo de notificação (uma consulta para todos). */
export async function withoutMuted(userIds: readonly string[], type: string): Promise<string[]> {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (!unique.length) return [];
  const rows = await db
    .select({ userId: userPreferences.userId, prefs: userPreferences.notificationPrefs })
    .from(userPreferences)
    .where(inArray(userPreferences.userId, unique));
  const muted = new Set(rows.filter((r) => r.prefs?.muted?.includes(type)).map((r) => r.userId));
  return unique.filter((id) => !muted.has(id));
}

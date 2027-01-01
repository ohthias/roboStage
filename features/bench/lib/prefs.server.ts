import "server-only";

import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { userPreferences } from "@/db/schema";
import { getAccountAccess } from "@/features/account/lib/capabilities.server";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { normalizePrefs, resolveBench, type BenchPrefs, type ProfilePrefs } from "./profile";

const getBenchPrefs = cache(async (userId: string): Promise<BenchPrefs> => {
  const [row] = await db.select({ layout: userPreferences.bancadaLayout }).from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
  return normalizePrefs(row?.layout);
});

/** Perfil, funções ligadas e acesso: a barra, a página inicial e as ferramentas leem daqui. */
export async function benchContext(scope: StagebookScope) {
  const [prefs, access] = await Promise.all([getBenchPrefs(scope.userId), getAccountAccess(scope.userId)]);
  const own = prefs.profiles[access.persona ?? "entusiasta"];
  return { access, own, bench: resolveBench(access.persona, own, access.capabilities), teamId: scope.type === "team" ? scope.teamId : null };
}

/** Grava as escolhas do perfil atual. As de outro tipo de conta ficam como estão. */
export async function saveProfilePrefs(scope: StagebookScope, change: (own: ProfilePrefs | undefined) => ProfilePrefs) {
  const [prefs, { persona }] = await Promise.all([getBenchPrefs(scope.userId), getAccountAccess(scope.userId)]);
  const key = persona ?? "entusiasta";
  const bancadaLayout: BenchPrefs = { profiles: { ...prefs.profiles, [key]: change(prefs.profiles[key]) } };
  await db
    .insert(userPreferences)
    .values({ userId: scope.userId, bancadaLayout })
    .onConflictDoUpdate({ target: userPreferences.userId, set: { bancadaLayout, updatedAt: new Date() } });
}

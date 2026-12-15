import "server-only";

import { auth } from "@clerk/nextjs/server";
import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import { accessFromLeagues, type CompetitiveAccess } from "./access";

/** Acesso do Competitivo do usuário logado, pelas ligas da conta. */
export async function getCompetitiveAccess(): Promise<CompetitiveAccess> {
  const { userId } = await auth();
  if (!userId) return {};
  return accessFromLeagues(await getUserLeagues(userId));
}

import "server-only";

import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import type { LeagueKey } from "@/features/thinklab/types";
import { leagueKeys } from "./leagues";

/** Coleções que a pessoa vê, conforme as ligas do perfil dela. Sem as ligas, o quadro abre igual. */
export async function myLeagueKeys(userId: string): Promise<LeagueKey[]> {
  return leagueKeys(await getUserLeagues(userId).catch(() => []));
}

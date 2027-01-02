import "server-only";
import { describeError } from "@/lib/security/log";

import { eq } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { db } from "@/db/client";
import { leagues, teams } from "@/db/schema";
import { COMPETICOES } from "@/features/leagues/shared/lib/competicoes";
import { competitionOf } from "@/features/stagebook/leagues/lib/implemented";
import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import type { NavCompetition } from "../nav-model";

/**
 * Competição principal da conta para a barra (atalhos de arena e de explorar):
 * a liga da equipe ativa, senão a primeira liga em que a pessoa participa,
 * senão a primeira que acompanha. Só conta liga com página no RoboStage
 * (FLL, FTC, OBR). Erro na consulta não derruba o painel.
 */
export async function loadNavCompetition(scope: StagebookScope): Promise<NavCompetition | null> {
  try {
    const [mine, teamLeague] = await Promise.all([
      getUserLeagues(scope.userId),
      scope.type === "team"
        ? db
            .select({ code: leagues.code, name: leagues.name })
            .from(teams)
            .innerJoin(leagues, eq(leagues.id, teams.leagueId))
            .where(eq(teams.id, scope.teamId))
            .limit(1)
        : Promise.resolve([]),
    ]);
    const ordered = [
      ...teamLeague,
      ...mine.filter((l) => l.relationType === "participante"),
      ...mine.filter((l) => l.relationType !== "participante"),
    ];
    for (const league of ordered) {
      const key = competitionOf({ code: league.code.trim(), name: league.name.trim() });
      if (key) return { key, label: COMPETICOES[key].nome };
    }
    return null;
  } catch (error) {
    unstable_rethrow(error);
    console.error("[dashboard] não foi possível carregar a competição da barra", describeError(error));
    return null;
  }
}

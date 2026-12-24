import "server-only";
import { describeError } from "@/lib/security/log";

import { eq } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { db } from "@/db/client";
import { leagues, teams } from "@/db/schema";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import type { TemplateLeague } from "@/features/stagebook/editor/league-templates";

/**
 * Ligas que definem os modelos de documento: a liga da equipe (no caderno de
 * equipe) e as ligas ativas da pessoa em Configurações › Ligas e competições.
 * Falha na consulta não derruba a página: só não há modelos de liga.
 */
export async function loadTemplateLeagues(scope: StagebookScope): Promise<TemplateLeague[]> {
  try {
    const [mine, teamLeague] = await Promise.all([
      getUserLeagues(scope.userId),
      scope.type === "team"
        ? db
            .select({ id: leagues.id, code: leagues.code, name: leagues.name, teamName: teams.name })
            .from(teams)
            .innerJoin(leagues, eq(leagues.id, teams.leagueId))
            .where(eq(teams.id, scope.teamId))
            .limit(1)
        : Promise.resolve([]),
    ]);

    const result: TemplateLeague[] = teamLeague.map((l) => ({
      id: l.id,
      code: l.code,
      name: l.name,
      relation: "equipe",
      teamName: l.teamName,
      season: mine.find((m) => m.leagueId === l.id)?.season ?? null,
    }));
    for (const l of mine) {
      result.push({
        id: l.leagueId,
        code: l.code,
        name: l.name,
        relation: l.relationType,
        teamName: l.teamName,
        season: l.season,
      });
    }
    return result;
  } catch (error) {
    unstable_rethrow(error);
    console.error("[documents] não foi possível carregar as ligas dos modelos", describeError(error));
    return [];
  }
}

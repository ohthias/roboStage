import "server-only";

import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { leagues, userLeagueInterests } from "@/db/schema";
import type { LeagueItem } from "../components/leagues-view";
import { competitionOf, type CompetitionKey } from "./implemented";

/**
 * Ligas implementadas no RoboStage (FLL, FTC e OBR) com a relação do usuário,
 * e a ordem das competições para as notícias (participo primeiro, depois acompanho).
 */
export async function loadLeagueItems(userId: string): Promise<{ items: LeagueItem[]; followed: CompetitionKey[] }> {
  const [allLeagues, interests] = await Promise.all([
    db
      .select({ id: leagues.id, code: leagues.code, name: leagues.name, description: leagues.description })
      .from(leagues)
      .orderBy(asc(leagues.code)),
    db
      .select({
        leagueId: userLeagueInterests.leagueId,
        relationType: userLeagueInterests.relationType,
        teamName: userLeagueInterests.teamName,
        season: userLeagueInterests.season,
      })
      .from(userLeagueInterests)
      .where(eq(userLeagueInterests.userId, userId)),
  ]);

  const byLeague = new Map(interests.map((i) => [i.leagueId, i]));

  const items: LeagueItem[] = allLeagues.flatMap((league) => {
    const competition = competitionOf(league);
    if (!competition) return [];
    const interest = byLeague.get(league.id);
    return [
      {
        ...league,
        competition,
        relation: interest?.relationType ?? null,
        teamName: interest?.teamName ?? null,
        season: interest?.season ?? null,
      },
    ];
  });

  const followed = [
    ...new Set<CompetitionKey>(
      [...items]
        .filter((l) => l.relation)
        .sort((a, b) => Number(b.relation === "participante") - Number(a.relation === "participante"))
        .map((l) => l.competition),
    ),
  ];

  return { items, followed };
}

import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { leagues, userLeagueInterests } from "@/db/schema";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { LeaguesView, type LeagueItem } from "@/features/stagebook/leagues/components/leagues-view";
import { LeagueNewsBanner } from "@/features/stagebook/leagues/components/league-news-banner";
import { competitionOf, type CompetitionKey } from "@/features/stagebook/leagues/lib/implemented";

export default async function LeaguesPage() {
  const scope = await resolveStagebookScope();

  const [allLeagues, interests] = await Promise.all([
    db
      .select({
        id: leagues.id,
        code: leagues.code,
        name: leagues.name,
        description: leagues.description,
      })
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
      .where(eq(userLeagueInterests.userId, scope.userId)),
  ]);

  const byLeague = new Map(interests.map((i) => [i.leagueId, i]));

  // Só as ligas que já existem no RoboStage (FLL, FTC e OBR); o resto do catálogo fica de fora.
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

  // Notícias do NECTA: primeiro as das ligas em que a pessoa participa, depois as que acompanha.
  const followed = [
    ...new Set<CompetitionKey>(
      [...items]
        .filter((l) => l.relation)
        .sort((a, b) => Number(b.relation === "participante") - Number(a.relation === "participante"))
        .map((l) => l.competition),
    ),
  ];

  return (
    <LeaguesView
      leagues={items}
      news={
        <Suspense fallback={<NewsSkeleton />}>
          <LeagueNewsBanner followed={followed} />
        </Suspense>
      }
    />
  );
}

function NewsSkeleton() {
  return (
    <div className="grid animate-pulse gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" aria-hidden>
      <div className="h-72 rounded-tl-[30px] rounded-br-[30px] bg-base-200" />
      <div className="space-y-3">
        <div className="h-32 rounded-2xl bg-base-200" />
        <div className="h-32 rounded-2xl bg-base-200" />
      </div>
    </div>
  );
}

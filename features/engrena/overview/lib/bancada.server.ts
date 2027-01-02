import "server-only";
import { describeError } from "@/lib/security/log";

import { and, desc, eq, sql } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { db } from "@/db/client";
import { leagues, teams, testExecutions, tests } from "@/db/schema";
import { quickbrickNotebooks } from "@/db/schema/quickbrick";
import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import { testCompetitionKey } from "@/features/labtest/lib/list-filters";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { buildStations, type Station, type StationLeague } from "./league-stations";

/**
 * Ligas ativas no espaço (liga da equipe + as da conta) com o que cada uma
 * libera e os números do espaço: testes competitivos da modalidade e cadernos
 * do QuickBrick da liga.
 */
export async function loadStations(scope: StagebookScope): Promise<Station[] | null> {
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
    const input: StationLeague[] = [
      ...teamLeague.map((l) => ({ id: l.id, code: l.code, name: l.name, relation: "equipe" as const, teamName: l.teamName })),
      ...mine.map((l) => ({
        id: l.leagueId,
        code: l.code,
        name: l.name,
        relation: l.relationType === "participante" ? ("participante" as const) : ("interessado" as const),
        season: l.season,
        teamName: l.teamName,
      })),
    ];
    const stations = buildStations(input);
    if (!stations.length) return stations;

    const [testRows, notebookRows] = await Promise.all([
      db
        .select({
          id: tests.id,
          mode: tests.mode,
          config: tests.config,
          lastRun: sql<Date | null>`max(${testExecutions.createdAt})`,
        })
        .from(tests)
        .leftJoin(testExecutions, eq(testExecutions.testId, tests.id))
        .where(and(creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId }), eq(tests.mode, "runs")))
        .groupBy(tests.id)
        .limit(500),
      db
        .select({ id: quickbrickNotebooks.id, leagueId: quickbrickNotebooks.leagueId, updatedAt: quickbrickNotebooks.updatedAt })
        .from(quickbrickNotebooks)
        .where(creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId }))
        .orderBy(desc(quickbrickNotebooks.updatedAt))
        .limit(200),
    ]);

    const byModality = new Map<string, { tests: number; lastRun: number }>();
    for (const t of testRows) {
      const key = testCompetitionKey({ mode: t.mode, config: t.config });
      if (!key) continue;
      const cur = byModality.get(key) ?? { tests: 0, lastRun: 0 };
      cur.tests += 1;
      const last = t.lastRun ? new Date(t.lastRun).getTime() : 0;
      if (last > cur.lastRun) cur.lastRun = last;
      byModality.set(key, cur);
    }

    return stations.map((station) => {
      const t = station.modality ? byModality.get(station.modality) : undefined;
      const notebooks = notebookRows.filter((n) => n.leagueId === station.leagueId);
      return {
        ...station,
        stats: {
          tests: t?.tests ?? 0,
          lastRunAt: t?.lastRun ? new Date(t.lastRun).toISOString() : null,
          notebooks: notebooks.length,
          latestNotebookHref: notebooks[0] ? `/dashboard/quickbrick/${notebooks[0].id}` : null,
        },
      };
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("[bancada] não foi possível carregar as estações por liga", describeError(error));
    return null;
  }
}

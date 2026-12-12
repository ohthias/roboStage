import { CURRENT_SEASON } from "@/features/quickscout/lib/constants";
import { searchQuerySchema, seasonSchema } from "@/features/quickscout/lib/schemas";
import { searchEvents, searchTeams } from "@/features/quickscout/lib/search";
import { quickscoutRoute } from "@/features/quickscout/lib/server/http";
import { findTeam, getSeasonEvents, searchTeamsUpstream } from "@/features/quickscout/lib/server/sync";

// Pesquisa universal: eventos (nome, código, cidade, estado, país) e equipes (número ou nome).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = quickscoutRoute(
  async (req, ctx) => {
    const sp = new URL(req.url).searchParams;
    const season = seasonSchema.parse(sp.get("season") ?? CURRENT_SEASON);
    const q = searchQuerySchema.parse(sp.get("q") ?? "");
    const list = await getSeasonEvents(season, ctx);
    const events = searchEvents(q, list.events, 15);
    let teams: ReturnType<typeof searchTeams> = [];
    let partial = false;
    if (/^\d{1,5}$/.test(q)) {
      const t = await findTeam(season, Number(q), ctx);
      teams = t ? [{ kind: "team", score: 200, team: { number: t.number, name: t.name, city: t.city, country: t.country } }] : [];
    } else {
      // O FTCScout já faz a busca aproximada por nome; o ranking local só ordena.
      const found = await searchTeamsUpstream(season, q, ctx);
      partial = found.partial;
      const ranked = searchTeams(q, found.teams, 10);
      const seen = new Set(ranked.map((h) => (h.kind === "team" ? h.team.number : 0)));
      // Resultados aproximados do FTCScout que o ranking local não pontuou ficam no fim, na ordem dele.
      const rest = found.teams
        .filter((t) => !seen.has(t.number))
        .map((t) => ({ kind: "team" as const, score: 1, team: { number: t.number, name: t.name, city: t.city, country: t.country } }));
      teams = [...ranked, ...rest].slice(0, 10);
    }
    return { season, query: q, events, teams, partial, sync: list.sync };
  },
  { cacheSec: () => 600 },
);

import { seasonSchema } from "@/features/quickscout/lib/schemas";
import { CURRENT_SEASON } from "@/features/quickscout/lib/constants";
import { quickscoutRoute } from "@/features/quickscout/lib/server/http";
import { getSeasonEvents } from "@/features/quickscout/lib/server/sync";

// Eventos da temporada (lista para o radar). Sem login: público e com cache.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = quickscoutRoute(
  async (req, ctx) => {
    const season = seasonSchema.parse(new URL(req.url).searchParams.get("season") ?? CURRENT_SEASON);
    return getSeasonEvents(season, ctx);
  },
  { cacheSec: () => 300 },
);

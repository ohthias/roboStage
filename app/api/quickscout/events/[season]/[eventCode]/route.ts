import { eventParamsSchema } from "@/features/quickscout/lib/schemas";
import { quickscoutRoute } from "@/features/quickscout/lib/server/http";
import { getEventBundle } from "@/features/quickscout/lib/server/sync";
import type { EventBundle } from "@/features/quickscout/lib/types";

// Dados oficiais de um evento: equipes, ranking, agenda, placares, alianças e premiações.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = quickscoutRoute(
  async (_req, ctx, params) => {
    const { season, eventCode } = eventParamsSchema.parse(params);
    return getEventBundle(season, eventCode, ctx);
  },
  { cacheSec: (b) => Math.min(60, Math.max(15, Math.round(((b as EventBundle).sync?.nextRefreshSec ?? 60) / 4))) },
);

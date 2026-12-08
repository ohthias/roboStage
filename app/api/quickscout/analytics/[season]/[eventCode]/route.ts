import { eventParamsSchema } from "@/features/quickscout/lib/schemas";
import { quickscoutRoute } from "@/features/quickscout/lib/server/http";
import { getEventAnalytics } from "@/features/quickscout/lib/server/sync";

// Indicadores derivados (OPR, DPR, CCWM…) — "Calculado pelo QuickScout".
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = quickscoutRoute(async (_req, ctx, params) => {
  const { season, eventCode } = eventParamsSchema.parse(params);
  return getEventAnalytics(season, eventCode, ctx);
});

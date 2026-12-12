import { quickscoutRoute } from "@/features/quickscout/lib/server/http";
import { upstreamState } from "@/features/quickscout/lib/server/ftcscout-client";

// Estado da integração com o FTCScout.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = quickscoutRoute(async (_req, ctx) => ({
  mode: ctx.mode,
  upstream: ctx.mode === "disabled" ? "desativado" : ctx.mode === "live" ? upstreamState() : "ok",
}));

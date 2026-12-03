import { teamParamsSchema } from "@/features/quickscout/lib/schemas";
import { quickscoutRoute } from "@/features/quickscout/lib/server/http";
import { getTeamProfile } from "@/features/quickscout/lib/server/sync";

// Perfil público da equipe na temporada (dados oficiais + histórico por evento).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = quickscoutRoute(
  async (_req, ctx, params) => {
    const { season, teamNumber } = teamParamsSchema.parse(params);
    return getTeamProfile(season, teamNumber, ctx);
  },
  { cacheSec: () => 300 },
);

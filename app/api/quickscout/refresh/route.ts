import { refreshBodySchema } from "@/features/quickscout/lib/schemas";
import { quickscoutRoute } from "@/features/quickscout/lib/server/http";
import { getEventBundle, requestRefresh } from "@/features/quickscout/lib/server/sync";

// Pedido de atualização manual. Não força a FIRST: marca os dados do evento
// como vencidos no máximo uma vez por intervalo para todos os visitantes.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = quickscoutRoute(
  async (req, ctx) => {
    const raw = await req.text();
    if (raw.length > 512) throw new SyntaxError("corpo grande demais");
    const { season, eventCode } = refreshBodySchema.parse(JSON.parse(raw || "{}"));
    const claim = await requestRefresh(season, eventCode, ctx);
    const bundle = await getEventBundle(season, eventCode, ctx);
    return { ...claim, bundle };
  },
  { kind: "refresh" },
);

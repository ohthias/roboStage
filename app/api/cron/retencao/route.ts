import { applyRetention } from "@/features/account/lib/retention.server";
import { bearerMatches } from "@/lib/security/secrets";

export const dynamic = "force-dynamic";

/**
 * GET /api/cron/retencao: apaga o que passou do prazo de guarda. Chamado uma vez
 * por dia pela Vercel (vercel.json), que envia `Authorization: Bearer CRON_SECRET`.
 */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ ok: false, error: "CRON_SECRET não configurado" }, { status: 500 });
  if (!bearerMatches(req, process.env.CRON_SECRET)) return Response.json({ ok: false, error: "Não autorizado" }, { status: 401 });
  return Response.json({ ok: true, removidos: await applyRetention() });
}

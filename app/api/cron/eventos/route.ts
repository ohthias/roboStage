import { notifyEventChanges } from "@/features/events/lib/calendar.server";
import { bearerMatches } from "@/lib/security/secrets";

export const dynamic = "force-dynamic";

/** GET /api/cron/eventos: rede de segurança dos avisos de mudança de evento (ver vercel.json). */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ ok: false, error: "CRON_SECRET não configurado" }, { status: 500 });
  if (!bearerMatches(req, process.env.CRON_SECRET)) return Response.json({ ok: false, error: "Não autorizado" }, { status: 401 });
  return Response.json({ ok: true, ...(await notifyEventChanges()) });
}

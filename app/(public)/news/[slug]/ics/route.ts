import { toIcs } from "@/features/events/lib/event-core";
import { getEvent } from "@/features/events/lib/events.server";
import { decodeNewsSlug, sanitizeNewsSlug } from "@/features/institutional/lib/news";
import { SITE_URL } from "@/features/leagues/shared/lib/site";

/** Evento em iCalendar, para qualquer aplicativo de calendário. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const e = await getEvent(decodeNewsSlug((await params).slug));
  if (!e) return new Response("Evento não encontrado.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(toIcs(e, SITE_URL), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${sanitizeNewsSlug(e.slug) || "evento"}.ics"`, "Cache-Control": "public, max-age=300" },
  });
}

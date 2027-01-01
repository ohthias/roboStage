import { liveStep } from "@/features/ensino/lib/lessons.server";

export const dynamic = "force-dynamic";

/**
 * Em que parte o professor está. Só um número: nada de quem pergunta é lido nem
 * guardado. O cache de 3 s faz a turma inteira custar uma consulta.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const step = await liveStep((await params).slug);
  return Response.json({ step }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=3, stale-while-revalidate=10" } });
}

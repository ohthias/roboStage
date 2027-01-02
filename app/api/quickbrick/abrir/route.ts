import { hit, visitorKey } from "@/features/quickscout/lib/server/rate-limit";
import { readStudioModel } from "@/features/quickbrick/notebook/lib/studio-model.server";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
/** a Vercel recusa corpos maiores que 4,5 MB */
const MAX_BYTES = 4 * 1024 * 1024;
const headers = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers });

/**
 * POST /api/quickbrick/abrir: recebe um .io do BrickLink Studio e devolve o modelo em
 * texto. A senha do formato fica no servidor. Nada é guardado.
 */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return fail("Arquivo maior que 4 MB. No Studio, exporte como LDraw (.ldr) e abra o .ldr aqui.", 413);
  if (!(await hit(`studio:${visitorKey(req)}`, 20, 600)).ok) return fail("Muitos arquivos em pouco tempo. Espere alguns minutos.", 429);
  const body = await req.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return fail("Arquivo maior que 4 MB. No Studio, exporte como LDraw (.ldr) e abra o .ldr aqui.", 413);
  try {
    const { text } = await readStudioModel(new Blob([body]));
    if (!text) return fail("Este arquivo não tem um modelo do Studio.", 422);
    // só as linhas de peça e de submodelo: o resto do arquivo não interessa e pesaria na resposta
    const lines = text.split(/\r?\n/).filter((l) => /^\s*(1\s|0\s+FILE\s)/i.test(l));
    return new Response(lines.join("\n"), { headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  } catch {
    return fail("Não conseguimos abrir este arquivo .io. No Studio, exporte como LDraw (.ldr) e tente com ele.", 422);
  }
}

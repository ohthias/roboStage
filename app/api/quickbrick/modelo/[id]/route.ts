import { getStudioFileForViewer } from "@/features/quickbrick/shared/lib/studio-file.server";
import { readStudioModel } from "@/features/quickbrick/notebook/lib/studio-model.server";
import { StagebookAuthError } from "@/features/stagebook/lib/scope-errors";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { fetchObject } from "@/lib/r2";
import { describeError } from "@/lib/security/log";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** GET /api/quickbrick/modelo/[id]: modelo 3D do caderno, já aberto. Confere login e espaço. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { key } = await getStudioFileForViewer((await params).id);
    const file = await fetchObject(key, null);
    if (!file.ok) return Response.json({ error: "Arquivo do Studio não encontrado." }, { status: 404 });
    const json = new TextEncoder().encode(JSON.stringify(await readStudioModel(await file.blob())));
    // Em fluxo: a Vercel limita respostas inteiras a 4,5 MB, e um modelo grande passa disso.
    let at = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (at >= json.length) return controller.close();
        controller.enqueue(json.subarray(at, (at += 256 * 1024)));
      },
    });
    return new Response(body, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof StagebookAuthError || error instanceof ValidationError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    console.error("[quickbrick] modelo do Studio não abriu:", describeError(error));
    return Response.json({ error: "Não conseguimos abrir este arquivo .io. Envie de novo pelo Studio 2.0." }, { status: 422 });
  }
}

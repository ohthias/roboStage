import { serveStoryCover } from "@/features/emotions/lib/cover-route";

/** Capa de um relato. O bucket é privado: a imagem sai pelo site, depois de conferir quem pode ver. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return serveStoryCover(req, (await params).id);
}

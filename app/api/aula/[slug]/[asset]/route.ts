import { lessonImage } from "@/features/ensino/lib/lessons.server";
import { fileResponse } from "@/lib/file-response";
import { isR2Configured } from "@/lib/r2";

/** Imagem de uma aula publicada. Só o que está na versão no ar (ver `lessonImage`). */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; asset: string }> }) {
  const { slug, asset } = await params;
  const image = /^[0-9a-f-]{36}$/i.test(asset) && isR2Configured() ? await lessonImage(slug, asset) : null;
  return image ? fileResponse(req, image.key, { cacheControl: "public, max-age=300" }) : new Response(null, { status: 404 });
}

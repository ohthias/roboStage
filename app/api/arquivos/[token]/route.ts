import { auth } from "@clerk/nextjs/server";
import { fileResponse } from "@/lib/file-response";
import { isR2Configured } from "@/lib/r2";
import { openFileToken } from "@/lib/security/file-links";

export const dynamic = "force-dynamic";
// Arquivo grande em conexão lenta: o fluxo continua enquanto houver tempo.
export const maxDuration = 300;

/** GET /api/arquivos/[token]: entrega um arquivo privado. Ver lib/security/file-links.ts. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Não autenticado" }, { status: 401 });
  const grant = openFileToken((await params).token, userId);
  if (!grant || !isR2Configured()) return Response.json({ error: "Arquivo não encontrado" }, { status: 404 });
  return fileResponse(req, grant.key, { fileName: grant.fileName });
}

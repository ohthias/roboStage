import { auth } from "@clerk/nextjs/server";
import { exportUserData } from "@/features/account/lib/export.server";
import { hit } from "@/features/quickscout/lib/server/rate-limit";
import { recordAccountEvent } from "@/features/trust/lib/records.server";
import { sha256 } from "@/lib/security/secrets";

export const dynamic = "force-dynamic";

/** GET /api/conta/dados: baixa os dados da própria pessoa. O id vem sempre da sessão. */
export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Não autenticado" }, { status: 401 });

  const limit = await hit(`export:${sha256(userId)}`, 5, 60 * 60);
  if (!limit.ok) {
    return Response.json(
      { error: "Você já baixou seus dados várias vezes. Tente de novo mais tarde." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  const data = await exportUserData(userId);
  if (!data) return Response.json({ error: "Conta não encontrada" }, { status: 404 });
  await recordAccountEvent(userId, "data_downloaded");
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="robostage-meus-dados-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}

import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { eetStories } from "@/db/schema";
import { fileResponse } from "@/lib/file-response";
import { isR2Configured } from "@/lib/r2";
import { isModerator, sessionUserId } from "./access";

/**
 * Quem pode ver a capa:
 * - todo mundo, se o relato está publicado e sem pedido de remoção;
 * - a pessoa autora, sempre (prévia no formulário);
 * - a moderação, para relatos enviados (nunca rascunhos).
 */
export async function serveStoryCover(req: Request, id: string): Promise<Response> {
  const notFound = () => new Response(null, { status: 404 });
  if (!/^[0-9a-f-]{36}$/i.test(id) || !isR2Configured()) return notFound();
  const [row] = await db
    .select({
      coverKey: eetStories.coverKey,
      status: eetStories.status,
      authorId: eetStories.authorId,
      removalRequestedAt: eetStories.removalRequestedAt,
    })
    .from(eetStories)
    .where(eq(eetStories.id, id))
    .limit(1);
  if (!row?.coverKey) return notFound();

  const isPublic = row.status === "published" && !row.removalRequestedAt;
  if (!isPublic) {
    const userId = await sessionUserId();
    const allowed = userId === row.authorId || (row.status !== "draft" && (await isModerator(userId)));
    if (!allowed) return notFound();
  }
  return fileResponse(req, row.coverKey, { cacheControl: isPublic ? "public, max-age=600" : "private, no-store" });
}

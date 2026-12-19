import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { eetStories } from "@/db/schema";
import { isR2Configured, presignDownload } from "@/lib/r2";
import { isModerator, sessionUserId } from "./access";

/**
 * Quem pode ver a capa:
 * - todo mundo, se o relato está publicado e sem pedido de remoção;
 * - a pessoa autora, sempre (prévia no formulário);
 * - a moderação, para relatos enviados (nunca rascunhos).
 */
export async function serveStoryCover(id: string): Promise<{ url: string; public: boolean } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !isR2Configured()) return null;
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
  if (!row?.coverKey) return null;

  const isPublic = row.status === "published" && !row.removalRequestedAt;
  if (!isPublic) {
    const userId = await sessionUserId();
    const allowed = userId === row.authorId || (row.status !== "draft" && (await isModerator(userId)));
    if (!allowed) return null;
  }
  return { url: await presignDownload(row.coverKey, { expiresIn: 3600 }), public: isPublic };
}

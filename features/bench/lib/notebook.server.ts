import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { quickbrickDiagrams, quickbrickNotebooks, quickbrickPhotos } from "@/db/schema";
import { connectionsOf } from "@/features/engrena/connections/lib/links.server";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { isUuid } from "@/features/stagebook/lib/validation";
import type { NotebookFacts } from "./thread";

export type Notebook = NotebookFacts & { description: string | null; versions: { title: string; at: string; notes: string | null }[]; test: { id: string; title: string; href: string } | null };

/** Um caderno e por onde ele já passou. `null` quando não é deste espaço. */
export async function loadNotebook(scope: StagebookScope, id: string): Promise<Notebook | null> {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({ id: quickbrickNotebooks.id, name: quickbrickNotebooks.name, description: quickbrickNotebooks.description, studio: quickbrickNotebooks.studioKey })
    .from(quickbrickNotebooks)
    .where(and(eq(quickbrickNotebooks.id, id), creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId })))
    .limit(1);
  if (!row) return null;
  const [photos, diagrams, links] = await Promise.all([
    db.select({ title: quickbrickPhotos.title, file: quickbrickPhotos.fileName, notes: quickbrickPhotos.notes, at: quickbrickPhotos.takenAt }).from(quickbrickPhotos).where(eq(quickbrickPhotos.notebookId, id)).orderBy(desc(quickbrickPhotos.takenAt)).limit(50),
    db.select({ id: quickbrickDiagrams.id, title: quickbrickDiagrams.title }).from(quickbrickDiagrams).where(eq(quickbrickDiagrams.notebookId, id)).orderBy(desc(quickbrickDiagrams.updatedAt)).limit(20),
    connectionsOf(scope, "quickbrick", id),
  ]);
  const versions = photos.map((p) => ({ title: p.title?.trim() || p.file, at: p.at.toISOString(), notes: p.notes }));
  const test = links.find((l) => l.resource.kind === "test")?.resource;
  const page = links.find((l) => l.resource.kind === "document")?.resource;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    studio: !!row.studio,
    photos: versions.length,
    lastPhoto: versions[0] ?? null,
    versions,
    diagrams,
    test: test ? { id: test.id, title: test.title, href: test.href } : null,
    page: page ? { title: page.title, href: page.href } : null,
  };
}

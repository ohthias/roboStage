"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, max, notExists, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { documents, teachingDocs, teachingTrails } from "@/db/schema";
import { requireAccountCapability } from "@/features/account/lib/capabilities.server";
import { liveDocumentWhere } from "@/features/stagebook/documents/lib/history-core";
import { requireCapability } from "@/features/stagebook/lib/permissions";
import { resolveStagebookScope, scopeOwnership, type StagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, optionalText, requireOneOf, requireText, requireUuid } from "@/features/stagebook/lib/validation";
import { runAction } from "@/lib/action-result";
import { isDayKey } from "@/lib/day";
import { limitAction } from "@/lib/security/limits";
import { readLook, type Look } from "../lib/slides";

const PATH = "/dashboard/ensino/planos";
const refresh = () => revalidatePath(PATH, "layout");

async function planning(): Promise<StagebookScope> {
  const scope = await resolveStagebookScope();
  await requireAccountCapability(scope.userId, "planning");
  // Ler a estante é de todos da equipe; organizar, só de técnico e mentor.
  requireCapability(scope, "exam.manage");
  return scope;
}
const trailWhere = (scope: StagebookScope) => (scope.type === "team" ? eq(teachingTrails.teamId, scope.teamId) : eq(teachingTrails.userId, scope.userId));

async function requireTeachingDocs(scope: StagebookScope, ids: string[]) {
  const list = [...new Set(ids.map((id) => requireUuid(id, "aula")))];
  if (!list.length || list.length > 100) throw new ValidationError("Escolha de 1 a 100 itens.");
  const rows = await db
    .select({ id: documents.id, kind: teachingDocs.kind, slug: teachingDocs.slug, publishedAt: teachingDocs.publishedAt, updatedAt: documents.updatedAt })
    .from(teachingDocs)
    .innerJoin(documents, eq(documents.id, teachingDocs.documentId))
    .where(and(inArray(documents.id, list), liveDocumentWhere(scope)));
  if (rows.length !== list.length) throw new ValidationError("Aula não encontrada neste espaço.");
  return rows;
}
async function requireTrail(scope: StagebookScope, id: string) {
  const [row] = await db.select().from(teachingTrails).where(and(eq(teachingTrails.id, requireUuid(id, "trilha")), trailWhere(scope))).limit(1);
  if (!row) throw new ValidationError("Trilha não encontrada neste espaço.");
  return row;
}
async function endOfTrail(trailId: string) {
  const [{ last }] = await db.select({ last: max(teachingDocs.trailOrder) }).from(teachingDocs).where(eq(teachingDocs.trailId, trailId));
  return (last ?? -1) + 1;
}

export type OrganizeInput = { className?: string | null; subject?: string | null; minutes?: number | null; scheduledOn?: string | null; trailId?: string | null; taught?: boolean };

/** Turma, tema, data e trilha, de uma aula ou de várias. Campo ausente fica como está. */
export async function organizeLessons(ids: string[], input: OrganizeInput) {
  return runAction(async () => {
    const scope = await planning();
    const rows = await requireTeachingDocs(scope, ids);
    const set: Partial<typeof teachingDocs.$inferInsert> = {};
    if (input.className !== undefined) set.className = optionalText(input.className, 60);
    if (input.subject !== undefined) set.subject = optionalText(input.subject, 60);
    if (input.minutes !== undefined) {
      if (input.minutes !== null && (!Number.isInteger(input.minutes) || input.minutes < 1 || input.minutes > 600)) throw new ValidationError("A duração vai de 1 a 600 minutos.");
      set.minutes = input.minutes;
    }
    if (input.scheduledOn !== undefined) {
      if (input.scheduledOn !== null && !isDayKey(input.scheduledOn)) throw new ValidationError("Data inválida.");
      set.scheduledOn = input.scheduledOn;
    }
    if (input.taught !== undefined) set.taughtAt = input.taught ? new Date() : null;
    const where = inArray(teachingDocs.documentId, rows.map((r) => r.id));
    if (input.trailId === null) Object.assign(set, { trailId: null, trailOrder: 0 });
    if (Object.keys(set).length) await db.update(teachingDocs).set(set).where(where);
    if (input.trailId) {
      const trail = await requireTrail(scope, input.trailId);
      let next = await endOfTrail(trail.id);
      // Quem já está na trilha mantém o lugar.
      for (const id of ids) {
        const moved = await db.update(teachingDocs).set({ trailId: trail.id, trailOrder: next }).where(and(eq(teachingDocs.documentId, id), sql`${teachingDocs.trailId} is distinct from ${trail.id}`)).returning({ id: teachingDocs.documentId });
        if (moved.length) next++;
      }
    }
    refresh();
  });
}

/** Aula vira plano e plano vira aula. No ar não troca: a turma perderia o link sem aviso. */
export async function changeTeachingKind(id: string, kind: "aula" | "plano") {
  return runAction(async () => {
    const scope = await planning();
    const [row] = await requireTeachingDocs(scope, [id]);
    if (row.slug) throw new ValidationError("Tire a aula do ar antes de transformá-la em plano.");
    await db.update(teachingDocs).set({ kind: requireOneOf(kind, ["aula", "plano"] as const, "Tipo") }).where(eq(teachingDocs.documentId, row.id));
    refresh();
  });
}

/** Sai de Ensino. A página continua nos Documentos. */
export async function unmarkTeachingDoc(id: string) {
  return runAction(async () => {
    const scope = await planning();
    const [row] = await requireTeachingDocs(scope, [id]);
    if (row.slug) throw new ValidationError("Tire a aula do ar primeiro.");
    await db.delete(teachingDocs).where(eq(teachingDocs.documentId, row.id));
    refresh();
  });
}

/** Páginas do espaço que ainda não são aula nem plano. */
export async function searchPages(query: string) {
  return runAction(async () => {
    const scope = await planning();
    const q = (optionalText(query, 80) ?? "").replace(/[\\%_]/g, "\\$&");
    return db
      .select({ id: documents.id, title: documents.title })
      .from(documents)
      .where(and(liveDocumentWhere(scope), q ? sql`${documents.title} ilike ${`%${q}%`}` : undefined, notExists(db.select({ one: sql`1` }).from(teachingDocs).where(eq(teachingDocs.documentId, documents.id)))))
      .orderBy(sql`${documents.updatedAt} desc`)
      .limit(20);
  });
}

/** Liga o plano à aula, nos dois sentidos. */
export async function pairLessons(planId: string, lessonId: string) {
  return runAction(async () => {
    const scope = await planning();
    const rows = await requireTeachingDocs(scope, [planId, lessonId]);
    if (rows.find((r) => r.id === planId)?.kind !== "plano" || rows.find((r) => r.id === lessonId)?.kind !== "aula") throw new ValidationError("Ligue um plano a uma aula.");
    // O par antigo de cada um fica livre.
    await db.update(teachingDocs).set({ pairId: null }).where(inArray(teachingDocs.pairId, [planId, lessonId]));
    await db.update(teachingDocs).set({ pairId: lessonId }).where(eq(teachingDocs.documentId, planId));
    await db.update(teachingDocs).set({ pairId: planId }).where(eq(teachingDocs.documentId, lessonId));
    refresh();
  });
}

/* ------------------------------------------------------------------ trilhas */

export async function saveTrail(id: string | null, input: { title: string; description?: string | null }) {
  return runAction(async () => {
    const scope = await planning();
    const values = { title: requireText(input.title, "o nome da trilha", { maxLength: 80 }), description: optionalText(input.description, 400) };
    if (id) {
      const trail = await requireTrail(scope, id);
      await db.update(teachingTrails).set({ ...values, updatedAt: new Date() }).where(eq(teachingTrails.id, trail.id));
      refresh();
      return { id: trail.id };
    }
    const mine = await db.select({ id: teachingTrails.id }).from(teachingTrails).where(trailWhere(scope)).limit(100);
    if (mine.length >= 100) throw new ValidationError("Limite de 100 trilhas por espaço.");
    const [row] = await db.insert(teachingTrails).values({ ...scopeOwnership(scope), ...values }).returning({ id: teachingTrails.id });
    refresh();
    return row;
  });
}
/** Apaga só a trilha: as aulas ficam, soltas. */
export async function deleteTrail(id: string) {
  return runAction(async () => {
    const trail = await requireTrail(await planning(), id);
    await db.delete(teachingTrails).where(eq(teachingTrails.id, trail.id));
    refresh();
  });
}
/** Nova ordem, com todos os itens da trilha. */
export async function orderTrail(id: string, ids: string[]) {
  return runAction(async () => {
    const scope = await planning();
    const trail = await requireTrail(scope, id);
    const rows = await requireTeachingDocs(scope, ids);
    const inside = await db.select({ id: teachingDocs.documentId }).from(teachingDocs).where(and(eq(teachingDocs.trailId, trail.id), inArray(teachingDocs.documentId, rows.map((r) => r.id))));
    if (inside.length !== rows.length) throw new ValidationError("A trilha mudou. Atualize a página.");
    await Promise.all([...new Set(ids)].map((doc, i) => db.update(teachingDocs).set({ trailOrder: i }).where(eq(teachingDocs.documentId, doc))));
    refresh();
  });
}
export async function publishTrail(id: string, on: boolean) {
  return runAction(async () => {
    const scope = await planning();
    const trail = await requireTrail(scope, id);
    if (on) await limitAction("publish", scope.userId);
    const slug = on ? (trail.slug ?? randomBytes(12).toString("base64url")) : null;
    await db.update(teachingTrails).set({ slug, updatedAt: new Date() }).where(eq(teachingTrails.id, trail.id));
    refresh();
    return { slug };
  });
}

/* ------------------------------------------------------------------ ao vivo */

/** A parte que está no telão, para o celular da turma acompanhar. `null` encerra. */
export async function setLiveStep(id: string, step: number | null) {
  return runAction(async () => {
    const scope = await planning();
    const [row] = await requireTeachingDocs(scope, [id]);
    if (step !== null) {
      if (!Number.isInteger(step) || step < 0 || step > 200) throw new ValidationError("Parte inválida.");
      if (!row.slug || !row.publishedAt) throw new ValidationError("Publique a aula para a turma acompanhar.");
      if (row.updatedAt.getTime() > row.publishedAt.getTime() + 1000) throw new ValidationError("A aula mudou depois de publicada. Publique as mudanças para o telão e a turma ficarem iguais.");
    }
    await db.update(teachingDocs).set({ liveStep: step, liveAt: step === null ? null : new Date() }).where(eq(teachingDocs.documentId, row.id));
  });
}

/** O visual do telão. O texto da aula não muda, então a página no ar também não. */
export async function saveLook(id: string, look: Look) {
  return runAction(async () => {
    const scope = await planning();
    const [row] = await requireTeachingDocs(scope, [id]);
    await db.update(teachingDocs).set({ look: readLook(look) }).where(eq(teachingDocs.documentId, row.id));
  });
}

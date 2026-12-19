"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { calendarCategories, calendarEvents } from "@/db/schema";
import { runAction, type ActionResult } from "@/lib/action-result";
import { resolveStagebookScope, scopeOwnership } from "@/features/stagebook/lib/scope";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { ValidationError, requireText, requireUuid } from "@/features/stagebook/lib/validation";
import { categoriesOf } from "./lib/planning.server";

/** Categorias personalizadas de eventos (Engrena). */
export async function listCalendarCategories(): Promise<ActionResult<Array<{ id: string; name: string; color: string }>>> {
  return runAction(async () => categoriesOf(await resolveStagebookScope()));
}

export async function createCalendarCategory(name: string, color: string): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new ValidationError("Cor inválida.");
    const existing = await categoriesOf(scope);
    if (existing.length >= 30) throw new ValidationError("Limite de 30 categorias.");
    const clean = requireText(name, "o nome da categoria", { maxLength: 40 });
    if (existing.some((c) => c.name.toLowerCase() === clean.toLowerCase())) throw new ValidationError("Já existe uma categoria com esse nome.");
    const [row] = await db.insert(calendarCategories).values({ ...scopeOwnership(scope), name: clean, color, createdBy: scope.userId }).returning({ id: calendarCategories.id });
    revalidatePath("/dashboard/calendar", "layout");
    return row;
  });
}

export async function deleteCalendarCategory(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const [row] = await db
      .delete(calendarCategories)
      .where(and(eq(calendarCategories.id, requireUuid(id, "categoria")), scopeWhere(scope, { userId: calendarCategories.userId, teamId: calendarCategories.teamId })))
      .returning({ id: calendarCategories.id });
    if (row) await db.update(calendarEvents).set({ categoryId: null }).where(eq(calendarEvents.categoryId, row.id));
    revalidatePath("/dashboard/calendar", "layout");
  });
}

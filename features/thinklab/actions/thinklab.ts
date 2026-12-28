"use server";

import { and, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { folders } from "@/db/schema/notebook";
import { thinklab } from "@/db/schema/thinklab";
import { creatorScopeWhere, requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { resolveStagebookScope, StagebookAuthError, type StagebookScope } from "@/features/stagebook/lib/scope";
import { canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { ValidationError, optionalText, requireUuid } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import type { Board } from "../types";
import { MAX_BOARD_BYTES, MAX_ITEMS, boardText, itemCount, readBoard } from "../lib/board";
import { templateBoard } from "../lib/templates";

const DEFAULT_NAME = "Novo quadro";

/** Quadros do espaço atual (o criador fica em `userId` mesmo na equipe). */
const thinkLabScope = (scope: StagebookScope) => creatorScopeWhere(scope, { userId: thinklab.userId, teamId: thinklab.teamId });

/** Forma salva: o quadro limpo mais o texto dele, que a busca do Engrena consulta. */
function toConfig(input: unknown) {
  // `readBoard` cortaria o excesso calado: melhor recusar do que perder parte do desenho.
  if (itemCount(input) > MAX_ITEMS) throw new ValidationError(`O quadro passou de ${MAX_ITEMS} itens. Divida em dois quadros.`);
  const board = readBoard(input);
  const config = { ...board, text: boardText(board) };
  if (Buffer.byteLength(JSON.stringify(config)) > MAX_BOARD_BYTES) {
    throw new ValidationError("O quadro passou do tamanho máximo. Tire alguma imagem ou divida em dois quadros.");
  }
  return config;
}

async function insertBoard(scope: StagebookScope, input: { name: string; description?: string | null; board?: unknown; folderId?: string | null }) {
  requireCapability(scope, "tool.create");
  const folderId = input.folderId ? requireUuid(input.folderId, "pasta") : null;
  if (folderId) {
    const [folder] = await db
      .select({ id: folders.id })
      .from(folders)
      .where(and(eq(folders.id, folderId), scopeWhere(scope, { userId: folders.userId, teamId: folders.teamId })))
      .limit(1);
    if (!folder) throw new ValidationError("Pasta inválida ou sem permissão.");
  }
  const [created] = await db
    .insert(thinklab)
    .values({
      userId: scope.userId,
      teamId: scope.type === "team" ? scope.teamId : null,
      folderId,
      name: input.name.trim().slice(0, 100) || DEFAULT_NAME,
      description: optionalText(input.description, 1000),
      config: toConfig(input.board ?? {}),
    })
    .returning();
  revalidatePath("/dashboard/thinklab");
  revalidatePath("/dashboard/folders", "layout");
  return created;
}

/** Uso interno das outras ferramentas (menu Criar, pastas). */
export async function createThinkLab(name = DEFAULT_NAME, description: string | null = null, config: unknown = {}, folderId: string | null = null) {
  return insertBoard(await resolveStagebookScope(), { name: String(name ?? ""), description, board: config, folderId });
}

/** Quadro novo a partir de um modelo (`null` = em branco). */
export async function createBoard(input: { template?: string | null; name?: string; folderId?: string | null } = {}): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const board = input.template ? templateBoard(input.template) : null;
    const created = await insertBoard(scope, { name: typeof input.name === "string" ? input.name : DEFAULT_NAME, board, folderId: input.folderId });
    return { id: created.id };
  });
}

export async function getThinkLabById(id: string) {
  const scope = await resolveStagebookScope();
  const where = and(eq(thinklab.id, requireUuid(id, "quadro")), thinkLabScope(scope));
  const [found] = await db.select().from(thinklab).where(where).limit(1);
  if (found) await db.update(thinklab).set({ lastAccessAt: new Date() }).where(where);
  return found;
}

export type SaveResult = { updatedAt: string; conflict?: false } | { conflict: true; updatedAt: string };

/**
 * Salva o quadro inteiro. `base` é a versão que a pessoa abriu: se outra pessoa
 * da equipe salvou depois dela, nada é gravado e a tela pergunta o que fazer.
 * Sem ela a ação recusa: é o que impede gravar por cima às cegas.
 * O formato antigo fica guardado em `legacy` na primeira vez que é regravado.
 */
export async function saveThinkLab(id: string, board: Board, base: string): Promise<ActionResult<SaveResult>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const where = and(eq(thinklab.id, requireUuid(id, "quadro")), thinkLabScope(scope));
    requireCapability(scope, "tool.create");
    const expected = new Date(typeof base === "string" ? base : "");
    if (Number.isNaN(expected.getTime())) throw new ValidationError("Recarregue o quadro antes de salvar.");
    const config = toConfig(board);
    const now = new Date();
    const [updated] = await db
      .update(thinklab)
      .set({
        config: sql`${JSON.stringify(config)}::jsonb || case
          when ${thinklab.config} ? 'legacy' then jsonb_build_object('legacy', ${thinklab.config}->'legacy')
          when ${thinklab.config} ? 'elements' then jsonb_build_object('legacy', ${thinklab.config}->'elements')
          else '{}'::jsonb end`,
        updatedAt: now,
        lastAccessAt: now,
      })
      // O navegador conhece a data em milissegundos; o Postgres guarda microssegundos.
      .where(and(where, sql`date_trunc('milliseconds', ${thinklab.updatedAt}) <= ${expected.toISOString()}::timestamptz`))
      .returning({ updatedAt: thinklab.updatedAt });
    if (updated) return { updatedAt: updated.updatedAt.toISOString() };

    const [current] = await db.select({ updatedAt: thinklab.updatedAt }).from(thinklab).where(where).limit(1);
    if (!current) throw new ValidationError("Este quadro não existe mais ou saiu deste espaço.");
    return { conflict: true, updatedAt: current.updatedAt.toISOString() };
  });
}

/** Cópia no mesmo espaço e na mesma pasta. Com `board`, copia o que está na tela. */
export async function duplicateThinkLab(id: string, board?: Board): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const [source] = await db.select().from(thinklab).where(and(eq(thinklab.id, requireUuid(id, "quadro")), thinkLabScope(scope))).limit(1);
    if (!source) throw new ValidationError("Quadro não encontrado.");
    const created = await insertBoard(scope, { name: `${source.name.slice(0, 90)} (cópia)`, description: source.description, board: board ?? source.config, folderId: source.folderId });
    return { id: created.id };
  });
}

export async function deleteThinkLabById(id: string) {
  const scope = await resolveStagebookScope();
  const where = and(eq(thinklab.id, requireUuid(id, "quadro")), thinkLabScope(scope));

  // Na equipe, membros excluem só o que criaram; técnicos e mentores, qualquer quadro.
  if (scope.type === "team") {
    const [existing] = await db.select({ creatorId: thinklab.userId }).from(thinklab).where(where).limit(1);
    if (existing && !canDeleteResource(scope.role, existing.creatorId, scope.userId)) {
      throw new StagebookAuthError("Só técnicos e mentores podem excluir quadros criados por outras pessoas.");
    }
  }
  const [deleted] = await db.delete(thinklab).where(where).returning();
  return deleted;
}

export async function deleteThinkLabAction(id: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!(await deleteThinkLabById(id))) throw new ValidationError("Quadro não encontrado.");
    revalidatePath("/dashboard/thinklab");
    revalidatePath("/dashboard/folders", "layout");
  });
}

export async function listThinkLabsByUserId() {
  const scope = await resolveStagebookScope();
  return db.select().from(thinklab).where(thinkLabScope(scope)).orderBy(desc(thinklab.updatedAt));
}

/**
 * Nome e descrição. Não mexe em `updatedAt`: ele é a versão do desenho, e
 * renomear não pode virar conflito para quem está editando.
 */
export async function updateThinkLabDetails(id: string, input: { name?: string; description?: string }): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const patch: { name?: string; description?: string | null } = {};
    if (input.name !== undefined) {
      patch.name = String(input.name).trim();
      if (!patch.name) throw new ValidationError("O nome do quadro é obrigatório.");
      if (patch.name.length > 100) throw new ValidationError("O nome deve ter no máximo 100 caracteres.");
    }
    if (input.description !== undefined) {
      const description = String(input.description).trim();
      if (description.length > 1000) throw new ValidationError("A descrição deve ter no máximo 1000 caracteres.");
      patch.description = description || null;
    }
    if (!Object.keys(patch).length) return;
    const [updated] = await db
      .update(thinklab)
      .set(patch)
      .where(and(eq(thinklab.id, requireUuid(id, "quadro")), thinkLabScope(scope)))
      .returning({ id: thinklab.id });
    if (!updated) throw new ValidationError("Quadro não encontrado ou sem permissão para editá-lo.");
    revalidatePath("/dashboard/thinklab");
  });
}

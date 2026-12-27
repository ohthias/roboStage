"use server";

import { limitAction } from "@/lib/security/limits";
import { runAction, type ActionResult } from "@/lib/action-result";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, requireUuid, uniqueKinds } from "@/features/stagebook/lib/validation";
import { RESOURCE_KINDS, isResourceKind, type ResourceKind, type ResourceRef } from "./resources";
import { searchResources } from "./lib/resources.server";
import { recordRecent } from "./lib/recent.server";

/**
 * Registra a visita a um recurso ("Continue de onde parou"). Chamado pelas
 * páginas das ferramentas em segundo plano; só grava se o recurso for do
 * espaço ativo.
 */
export async function recordVisit(kind: string, id: string): Promise<ActionResult<boolean>> {
  return runAction(async () => {
    if (!isResourceKind(kind)) throw new ValidationError("Tipo de recurso inválido.");
    const scope = await resolveStagebookScope();
    return recordRecent(scope, kind, requireUuid(id));
  });
}

export type SearchGroup = { kind: ResourceKind; items: ResourceRef[] };

/**
 * Busca unificada (Ctrl/Cmd + K): título, descrição e, nos documentos, o
 * texto das páginas. Só o espaço ativo; poucos itens de cada tipo.
 */
export async function searchEngrena(q: string, kinds?: string[]): Promise<ActionResult<SearchGroup[]>> {
  return runAction(async () => {
    const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
    if (query.length < 2) return [];
    const scope = await resolveStagebookScope();
    await limitAction("search", scope.userId);
    const wanted = uniqueKinds(kinds, isResourceKind);
    const results = await searchResources(scope, {
      q: query,
      kinds: wanted.length ? wanted : [...RESOURCE_KINDS],
      perKind: 5,
    });
    const groups = new Map<ResourceKind, ResourceRef[]>();
    for (const r of results) groups.set(r.kind, [...(groups.get(r.kind) ?? []), r]);
    return RESOURCE_KINDS.filter((k) => groups.has(k)).map((kind) => ({ kind, items: groups.get(kind)! }));
  });
}

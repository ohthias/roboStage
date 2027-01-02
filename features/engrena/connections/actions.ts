"use server";

import { limitAction } from "@/lib/security/limits";
import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/action-result";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { requireCapability } from "@/features/stagebook/lib/permissions";
import { recordTeamActivity } from "@/features/stagebook/lib/team-activity";
import { ValidationError, optionalText, requireUuid, uniqueKinds } from "@/features/stagebook/lib/validation";
import { RESOURCE_KINDS, isResourceKind, refKey, type ResourceKind, type ResourceRef } from "../shared/resources";
import { resolveRefs, searchResources } from "../shared/lib/resources.server";
import { connectionsOf, createLink, deleteLink, scopeLinks, toGraph, type Connection, type TramaGraph } from "./lib/links.server";

function requireKind(value: unknown): ResourceKind {
  if (!isResourceKind(value)) throw new ValidationError("Tipo de recurso inválido.");
  return value;
}

/** Conexões (enviadas e recebidas) de um recurso do espaço ativo. */
export async function getConnections(kind: string, id: string): Promise<ActionResult<Connection[]>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    return connectionsOf(scope, requireKind(kind), requireUuid(id));
  });
}

/** Cria um vínculo da Trama a partir de qualquer ferramenta. */
export async function connectResources(input: {
  sourceKind: string;
  sourceId: string;
  targetKind: string;
  targetId: string;
  relation?: string;
  note?: string;
}): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const sourceKind = requireKind(input.sourceKind);
    const targetKind = requireKind(input.targetKind);
    const sourceId = requireUuid(input.sourceId, "recurso");
    const targetId = requireUuid(input.targetId, "recurso");
    const link = await createLink(scope, {
      sourceKind,
      sourceId,
      targetKind,
      targetId,
      relation: input.relation,
      note: optionalText(input.note, 280),
    });
    if (scope.type === "team") {
      const refs = await resolveRefs(scope, [
        { kind: sourceKind, id: sourceId },
        { kind: targetKind, id: targetId },
      ]);
      // Título de prova em rascunho ou de questão não vai para o histórico da equipe.
      const hidden = [...refs.values()].some((r) => r.staffOnly);
      if (!hidden) await recordTeamActivity({
        teamId: scope.teamId,
        actorId: scope.userId,
        verb: "connection.created",
        entityType: "connection",
        entityId: link.id,
        data: {
          source: refs.get(refKey(sourceKind, sourceId))?.title ?? null,
          target: refs.get(refKey(targetKind, targetId))?.title ?? null,
        },
        aggregate: false,
      });
    }
    revalidatePath("/dashboard/engrena", "layout");
    return { id: link.id };
  });
}

export async function disconnectResources(linkId: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await deleteLink(scope, requireUuid(linkId, "vínculo"));
    revalidatePath("/dashboard/engrena", "layout");
  });
}

/** Busca recursos do espaço para conectar (seletor das ferramentas). */
export async function searchLinkable(q: string, kinds?: string[]): Promise<ActionResult<ResourceRef[]>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await limitAction("search", scope.userId);
    const wanted = uniqueKinds(kinds, isResourceKind);
    const results = await searchResources(scope, {
      q: typeof q === "string" ? q : "",
      kinds: wanted.length ? wanted : [...RESOURCE_KINDS],
      perKind: 4,
    });
    return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 30);
  });
}

/** Grafo da Trama do espaço (lista e mapa usam a mesma fonte). */
export async function getTramaGraph(filters: { kinds?: string[]; relation?: string } = {}): Promise<ActionResult<TramaGraph>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    return toGraph(
      await scopeLinks(scope, {
        kinds: (filters.kinds ?? []).filter(isResourceKind),
        relation: filters.relation || undefined,
      }),
    );
  });
}

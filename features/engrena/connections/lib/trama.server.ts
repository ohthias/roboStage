import "server-only";

import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { isResourceKind, refKey, type ResourceKind } from "../../shared/resources";
import { projectMemberIds, scopeLinks, toGraph, type TramaGraph } from "./links.server";
import { listProjects } from "../../projects/lib/projects.server";
import { normalizeRelation } from "../relations";

export type TramaFilters = {
  kind?: string;
  relation?: string;
  project?: string;
  season?: string;
  modality?: string;
};

/**
 * Grafo da Trama com os filtros da página (tipo, relação, projeto, temporada
 * e modalidade). Temporada e modalidade são as dos projetos: um recurso entra
 * quando está num projeto daquela temporada/modalidade.
 */
export async function loadTrama(scope: StagebookScope, filters: TramaFilters) {
  const kind = isResourceKind(filters.kind) ? (filters.kind as ResourceKind) : undefined;
  const relation = filters.relation ? normalizeRelation(filters.relation) : undefined;

  const projects = await listProjects(scope);
  const projectFilter = filters.project || filters.season || filters.modality;
  let allowed: Set<string> | null = null;

  if (projectFilter) {
    const chosen = projects.filter(
      (p) =>
        (!filters.project || p.id === filters.project) &&
        (!filters.season || p.season === filters.season) &&
        (!filters.modality || p.modality === filters.modality),
    );
    const members = await projectMemberIds(
      scope,
      chosen.map((p) => p.id),
    );
    allowed = new Set([...chosen.map((p) => refKey("project", p.id)), ...members.map((m) => refKey(m.kind, m.id))]);
  }

  const links = await scopeLinks(scope, { kinds: kind ? [kind] : undefined, relation, limit: 600 });
  const filtered = allowed
    ? links.filter(({ source, target }) => allowed!.has(refKey(source.kind, source.id)) || allowed!.has(refKey(target.kind, target.id)))
    : links;
  const graph: TramaGraph = toGraph(filtered);

  return {
    graph,
    projects: projects.map((p) => ({ id: p.id, name: p.name, season: p.season, modality: p.modality })),
    seasons: [...new Set(projects.map((p) => p.season).filter((s): s is string => !!s))].sort(),
    relations: [...new Set(links.map((l) => l.row.relation))].sort(),
  };
}

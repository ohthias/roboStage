import "server-only";

import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { getProject } from "../projects/lib/projects.server";
import { getCycle } from "../cycles/lib/cycles.server";
import { connectionsOf } from "../connections/lib/links.server";
import { getBlock } from "./blocks.server";
import { BLOCK_CONTRACT_VERSION, type EngrenaBlock } from "./blocks";

/**
 * Coleção de blocos de um contêiner (projeto ou ciclo) ou de um recurso e
 * suas conexões — a matéria-prima de portfólios, relatórios e coleções de
 * evidências do Bora!. Um bloco por recurso, na ordem em que entraram.
 */
export async function getCollection(scope: StagebookScope, kind: string, id: string, { limit = 60 } = {}) {
  let members: Array<{ kind: string; id: string }> = [];
  if (kind === "project") members = (await getProject(scope, id))?.resources.map((r) => ({ kind: r.kind, id: r.id })) ?? [];
  else if (kind === "cycle") members = (await getCycle(scope, id))?.resources.map((r) => ({ kind: r.kind, id: r.id })) ?? [];
  else members = (await connectionsOf(scope, kind as never, id)).map((c) => ({ kind: c.resource.kind, id: c.resource.id }));
  const head = await getBlock(scope, kind, id);
  if (!head) return null;
  const blocks = (await Promise.all(members.slice(0, limit).map((m) => getBlock(scope, m.kind, m.id)))).filter((b): b is EngrenaBlock => !!b);
  return { version: BLOCK_CONTRACT_VERSION, root: head, blocks };
}

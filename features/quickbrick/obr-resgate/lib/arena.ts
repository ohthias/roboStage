/**
 * OBR Resgate no QuickBrick Studio — arena guardada num diagrama do caderno.
 *
 * O formato é o mesmo do Criador de Arenas (`features/quickbrick/arena-builder`),
 * então uma arena vai e volta entre a ferramenta pública (biblioteca no
 * navegador) e o caderno (banco) sem conversão.
 */

import { analyzePath } from "@/features/quickbrick/arena-builder/lib/analysis";
import { sampleProject, sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { LibraryOptions } from "@/features/quickbrick/shared/lib/localLibrary";

/** Mesma biblioteca local do Criador de Arenas (`/obr/quickbrick/criador-de-arenas`). */
export const ARENA_LIBRARY: LibraryOptions<Project> = {
  ns: "obr-arena-builder",
  legacyKey: "obr-arena-builder:v1",
  sanitize: sanitizeProject,
  // quem abre pela primeira vez vê uma arena inteira; "Nova arena" começa vazia
  fallback: sampleProject,
  nameOf: (p) => p.name,
};

/** Arena salva no jsonb (ou `null` se não houver / estiver inválida). */
export function readArena(raw: unknown): Project | null {
  return raw ? sanitizeProject(raw) : null;
}

const tilesUsed = (p: Project) => p.boards.reduce((n, b) => n + b.tiles.filter((t) => t.shape !== "empty").length, 0);

export function summarizeArena(raw: unknown): string {
  const arena = readArena(raw);
  if (!arena) return "Arena ainda não montada";
  const tiles = tilesUsed(arena);
  if (tiles === 0) return `${arena.name} · sem ladrilhos`;
  const { total } = analyzePath(arena);
  return `${arena.name} · ${tiles} ${tiles === 1 ? "ladrilho" : "ladrilhos"} · ${total} pts no percurso`;
}

/** Arena de um diagrama do caderno, oferecida como fonte para outros diagramas. */
export type NotebookArena = { id: string; title: string; arena: Project; updatedAt: string };

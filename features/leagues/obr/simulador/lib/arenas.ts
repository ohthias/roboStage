/** De onde vem a pista aberta: treino, sorteio, biblioteca deste navegador ou sala da equipe. */
import { ARENA_LIBRARY } from "@/features/quickbrick/obr-resgate/lib/arena";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { createLibrary } from "@/features/quickbrick/shared/lib/localLibrary";
import { EXAMPLES, STARTER, type Example } from "./examples";
import { drawTrack, parseDraw } from "./tracks";

export const library = () => createLibrary<Project>(window.localStorage, ARENA_LIBRARY);

/** arena da sala: vem do servidor, não da biblioteca deste navegador */
export const ROOM = "my:sala";
/** as pistas sorteadas dividem um programa só: a ideia é ele servir para qualquer uma */
const DRAWN = "gen:livre";
/** onde fica guardado o programa de cada pista; a segunda placa tem o dela */
export const programKey = (arena: string, board: 0 | 1 = 0) => `${arena.startsWith("gen:") ? DRAWN : arena}${board ? "#2" : ""}`;

export interface Opened {
  arena: Project;
  /** treino pronto, com objetivo escrito */
  example: Example | null;
  /** robô e programas que vêm com a pista */
  start: Pick<Example, "robotId" | "cpp" | "blocks"> | null;
}

/** `null` se a pista não existe mais neste navegador */
export function openArena(key: string): Opened | null {
  if (key.startsWith("ex:")) {
    const example = EXAMPLES.find((e) => e.id === key.slice(3));
    return example ? { arena: example.arena(), example, start: example } : null;
  }
  const drawn = parseDraw(key);
  if (drawn) return { arena: drawTrack(drawn.level, drawn.seed), example: null, start: STARTER };
  if (!key.startsWith("my:")) return null;
  try {
    const arena = library().load(key.slice(3));
    return arena ? { arena, example: null, start: null } : null;
  } catch {
    return null;
  }
}

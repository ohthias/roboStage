/** O programa aberto do jeito que o QuickDoc recebe. */
import type { SimProgram } from "@/features/quickdoc/lib/fill";
import { openArena, programKey } from "./arenas";
import { blocksToCpp } from "./lang/blocks";
import type { SimState } from "./programs";
import type { RoundNote } from "./rounds";

/** nomes das tarefas que o programa inicia, na ordem em que aparecem */
export const taskNames = (cpp: string) => [...new Set([...cpp.replace(/\/\/.*/g, "").matchAll(/robo\.(?:repetir|iniciar)Tarefa\(\s*(\w+)\s*\)/g)].map((m) => m[1].replaceAll("_", " ")))];

/** programa guardado para a pista; `null` se a equipe ainda não escreveu nem a pista traz um */
export function programNote(state: Pick<SimState, "mode" | "programs">, arena: string, robot: string, rounds: readonly RoundNote[]): SimProgram | null {
  const opened = openArena(arena);
  const saved = state.programs[programKey(arena)] ?? {};
  const blocks = saved.blocks ?? opened?.start?.blocks;
  const code = state.mode === "cpp" ? (saved.cpp ?? opened?.start?.cpp) : blocks && blocksToCpp(blocks).source;
  if (!code) return null;
  const name = opened?.arena.name;
  return { robot, blocks: state.mode === "blocks", code, tasks: taskNames(code), rounds: name ? rounds.filter((r) => r.arena === name) : [], ...(opened?.example ? { goal: opened.example.goal } : {}) };
}

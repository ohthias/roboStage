/**
 * Estado que a página e o robô 3D dividem.
 *
 * O motor lê este objeto a cada quadro, sem passar pelo React: rolar a página
 * não gera render. Só o que muda a interface (aliança, área, carregamento)
 * avisa os componentes, por `useRobotState`.
 */
import { useSyncExternalStore } from "react";
import type { AreaId } from "@/features/leagues/frc/lib/content";

/** Onde o robô para ao longo da página, na ordem em que aparece. */
export type SceneId = "hero" | "sobre" | "areas" | "partida" | "torneio" | "premios" | "robostage";
export type Alliance = "red" | "blue";
export type EngineStatus = "loading" | "ready" | "failed";

type State = { alliance: Alliance; area: AreaId; status: EngineStatus };

let state: State = { alliance: "red", area: "projeto", status: "loading" };
const listeners = new Set<() => void>();

export const robotStore = {
  get: () => state,
  set(patch: Partial<State>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  /** Os lugares reservados para o robô (`RobotSlot`). */
  slots: new Map<SceneId, HTMLElement>(),
  /** Avanço da partida, de 0 (início) a 3 (fim), um inteiro por fase. */
  match: 0,
  /** Giro que a pessoa deu arrastando, em radianos. */
  drag: { yaw: 0, pitch: 0, active: false },
};

const initial = state;
export function useRobotState<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    robotStore.subscribe,
    () => pick(state),
    () => pick(initial),
  );
}

export type ToolMode = "select" | "mesh" | "shaft" | "measure";
export type CameraKind = "perspective" | "orthographic";
export type ViewPreset = "iso" | "top" | "front" | "side";

export interface ViewSettings {
  camera: CameraKind;
  showCircles: boolean;
  wireframe: boolean;
  showGrid: boolean;
  /** Passo da grade para snapping, mm (0 = livre). */
  grid: number;
}

export const DEFAULT_VIEW: ViewSettings = {
  camera: "perspective",
  showCircles: true,
  wireframe: false,
  showGrid: true,
  grid: 1,
};

/**
 * Relógio da simulação: ângulo acumulado da motora (rad), lido a cada quadro
 * fora do ciclo de renderização do React.
 */
export interface SimClock {
  theta: () => number;
  advance: (d: number) => void;
  reset: () => void;
}

export function createSimClock(): SimClock {
  let theta = 0;
  return {
    theta: () => theta,
    advance: (d) => void (theta += d),
    reset: () => void (theta = 0),
  };
}

import type { Frame, RunSummary, SimConfig } from "./runner";

export type ToSim =
  | { type: "load"; config: SimConfig }
  | { type: "run"; speed: number }
  | { type: "pause" }
  | { type: "step" }
  | /** falha declarada pelo capitão */ { type: "fail" }
  | /** várias rodadas até o fim, uma por semente, sem desenhar */ { type: "batch"; config: SimConfig; seeds: number[] };
export type FromSim = { type: "frame"; frame: Frame } | { type: "crash"; message: string } | { type: "batch"; results: RunSummary[] };

import type { Frame, SimConfig } from "./runner";

export type ToSim = { type: "load"; config: SimConfig } | { type: "run"; speed: number } | { type: "pause" } | { type: "step" } | /** falha declarada pelo capitão */ { type: "fail" };
export type FromSim = { type: "frame"; frame: Frame } | { type: "crash"; message: string };

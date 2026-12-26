import type { Frame, SimConfig } from "./runner";

export type ToSim = { type: "load"; config: SimConfig } | { type: "run"; speed: number } | { type: "pause" } | { type: "step" };
export type FromSim = { type: "frame"; frame: Frame } | { type: "crash"; message: string };

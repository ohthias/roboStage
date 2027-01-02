import type { CameraRequest } from "@/features/quickbrick/shared/components/stage/Viewport3D";
import { arenaLights } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { emptyBoard } from "@/features/quickbrick/arena-builder/lib/project";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { defaultStageSpec } from "@/features/quickbrick/shared/lib/stage-core/spec";

const SIDE = 900;
export const BENCH_CENTER = SIDE / 2;
export const BENCH = { platforms: [{ x: 0, y: 0, w: SIDE, d: SIDE }], height: 40 };

/** bancada: um tablado de 90 cm da arena, com a linha passando sob o robô */
export function benchSpec(): StageSpec {
  const s = defaultStageSpec("Bancada");
  const b = emptyBoard(1, 0, 0);
  for (const i of [1, 4, 7]) b.tiles[i] = { ...b.tiles[i], shape: "straight" };
  return {
    ...s,
    id: "bench",
    stage: { width: SIDE, depth: SIDE, height: 500 },
    floor: { color: "#ffffff", borderTape: 0, borderColor: "#111827" },
    track: { ...s.track, boards: [b, emptyBoard(2, 3, 0), emptyBoard(3, 6, 0)] },
    lights: arenaLights(SIDE, SIDE),
    cameras: [],
  };
}

export type View = "iso" | "front" | "side" | "top" | "under";

export function benchCamera(view: View, r: RobotSpec): NonNullable<CameraRequest["pose"]> {
  const f = robotFootprint(r);
  const s = Math.max(f.w, f.d, f.h);
  const z = f.h * 0.42;
  const at = {
    iso: { x: BENCH_CENTER + s * 1.05, y: BENCH_CENTER + s * 1.45, z: z + s * 0.95 },
    front: { x: BENCH_CENTER, y: BENCH_CENTER + s * 2, z: z + s * 0.12 },
    side: { x: BENCH_CENTER - s * 2, y: BENCH_CENTER, z: z + s * 0.12 },
    top: { x: BENCH_CENTER, y: BENCH_CENTER + 1, z: s * 2.3 },
    // o robô é que vira de cabeça para baixo, como na mão
    under: { x: BENCH_CENTER, y: BENCH_CENTER + s * 0.7, z: s * 2.2 },
  }[view];
  return { position: at, target: { x: BENCH_CENTER, y: BENCH_CENTER, z: view === "top" ? 0 : z }, fov: 40, ortho: false };
}

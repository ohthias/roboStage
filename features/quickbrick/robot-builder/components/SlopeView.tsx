"use client";

import { useMemo } from "react";
import Viewport3D from "@/features/quickbrick/shared/components/stage/Viewport3D";
import { arenaLights, part } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { defaultStageSpec } from "@/features/quickbrick/shared/lib/stage-core/spec";
import type { Deck, DynamicActor } from "@/features/quickbrick/shared/lib/stage3d/engine";
import { APPROACH, LANE, RAMP, TOP } from "./slope-scene";

const LENGTH = APPROACH + RAMP + TOP;
const POST = 25;
const PLAN = { platforms: [{ x: 0, y: 0, w: LANE, d: APPROACH }], height: 40 };
const SHEET = 15;
const CAM = { nonce: 1, pose: { position: { x: -1480, y: LENGTH * 0.66, z: 680 }, target: { x: LANE / 2, y: LENGTH * 0.52, z: 90 }, fov: 38, ortho: false } };
const UV = { x: 0, y: 0, w: 1, h: 1 };
/** a linha preta atravessa a rampa inteira */
const LINE = (len: number) => (
  <>
    <rect width={LANE} height={len} fill="#ffffff" />
    <rect x={LANE / 2 - 8} width="16" height={len} fill="#1c1c1b" />
  </>
);
const FLOOR = { key: "slope", node: LINE(APPROACH) };
const ART = LINE(LANE);

export default function SlopeView({ robot, deg, run }: { robot: RobotSpec; deg: number; run: { y: number; tip: number; rolled: number } | null }) {
  const rise = RAMP * Math.tan((deg * Math.PI) / 180);
  const { spec, decks } = useMemo(() => {
    const base = defaultStageSpec("Rampa");
    const list: Deck[] = [
      { id: "ramp", x: 0, y: APPROACH, w: LANE, d: RAMP, top: [0, 0, rise, rise], thickness: SHEET, uv: UV },
      { id: "top", x: 0, y: APPROACH + RAMP, w: LANE, d: TOP, top: [rise, rise, rise, rise], thickness: SHEET, uv: UV },
    ];
    const posts = [APPROACH + RAMP + POST / 2, LENGTH - POST / 2].flatMap((y) => [POST / 2, LANE - POST / 2].map((x) => ({ x, y })));
    return {
      decks: { list, key: "slope", art: ART, width: LANE, height: LANE },
      spec: {
        ...base,
        id: "slope",
        stage: { width: LANE, depth: LENGTH, height: 500 },
        floor: { color: "#ffffff", borderTape: 0, borderColor: "#111827" },
        lights: arenaLights(LANE, LENGTH),
        cameras: [],
        objects: rise > SHEET + 5 ? posts.map((p, i) => part(`post-${i}`, "Pilar", "box", { ...p, z: -PLAN.height, w: POST, d: POST, h: rise - SHEET + PLAN.height, prop: "pillar" })) : [],
      },
    };
  }, [rise]);

  const actors = useMemo<DynamicActor[]>(() => {
    const ground = (y: number) => rise * Math.max(0, Math.min(1, (y - APPROACH) / RAMP));
    const reach = Math.max(30, robot.drive.kind === "two-wheel" ? 40 : robot.drive.wheelBase / 2);
    const y = run?.y ?? APPROACH + RAMP * 0.45;
    const [a, b] = [ground(y - reach), ground(y + reach)];
    const tip = run?.tip ?? 0;
    return [
      {
        id: "robot",
        name: robot.name,
        kind: "robot-mobile",
        robotModel: "two-wheel",
        avatar: "",
        color: robot.appearance.body,
        ...robotFootprint(robot),
        robot,
        x: LANE / 2,
        y,
        z: Math.max(ground(y), (a + b) / 2) + reach * Math.sin((tip * Math.PI) / 180),
        angle: 0,
        pitch: (Math.atan2(b - a, 2 * reach) * 180) / Math.PI + tip,
        scale: 1,
        opacity: 1,
        assetId: null,
        alert: false,
        pose: { anim: null, phase: run?.rolled ?? 0, speed: 1, arm: 0, claw: 0, turret: 0, led: null },
      },
    ];
  }, [robot, run, rise]);

  return <Viewport3D spec={spec} actors={actors} decks={decks} floorArt={FLOOR} floorplan={PLAN} cameraRequest={CAM} bare />;
}

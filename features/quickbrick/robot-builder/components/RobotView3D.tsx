"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, Pause, Play, ScanEye } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { toolGroup } from "@/components/kit";
import Viewport3D, { type CameraRequest } from "@/features/quickbrick/shared/components/stage/Viewport3D";
import { arenaLights } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { emptyBoard } from "@/features/quickbrick/arena-builder/lib/project";
import { magnet } from "@/features/quickbrick/shared/lib/robot-core/bench";
import type { RobotPart, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { defaultStageSpec } from "@/features/quickbrick/shared/lib/stage-core/spec";
import type { DynamicActor } from "@/features/quickbrick/shared/lib/stage3d/engine";

const SIDE = 900;
const C = SIDE / 2;
const BENCH = { platforms: [{ x: 0, y: 0, w: SIDE, d: SIDE }], height: 40 };

/** bancada: um tablado de 90 cm da arena, com a linha passando sob o robô */
function benchSpec(): StageSpec {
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

type View = "iso" | "front" | "side" | "top";
const VIEWS: { id: View; label: string }[] = [
  { id: "iso", label: "Perspectiva" },
  { id: "front", label: "Frente" },
  { id: "side", label: "Lado" },
  { id: "top", label: "De cima" },
];

function camera(view: View, r: RobotSpec): NonNullable<CameraRequest["pose"]> {
  const f = robotFootprint(r);
  const s = Math.max(f.w, f.d, f.h);
  const z = f.h * 0.42;
  const at = {
    iso: { x: C + s * 1.05, y: C + s * 1.45, z: z + s * 0.95 },
    front: { x: C, y: C + s * 2, z: z + s * 0.12 },
    side: { x: C - s * 2, y: C, z: z + s * 0.12 },
    top: { x: C, y: C + 1, z: s * 2.3 },
  }[view];
  return { position: at, target: { x: C, y: C, z: view === "top" ? 0 : z }, fov: 40, ortho: false };
}

export default function RobotView3D({
  robot,
  selected,
  onSelect,
  beams,
  onBeams,
  onMoveStart,
  onMove,
}: {
  robot: RobotSpec;
  /** peça ou sensor em destaque; mais de um no passo a passo */
  selected: string | readonly string[] | null;
  onSelect: (id: string | null) => void;
  beams: boolean;
  onBeams: (v: boolean) => void;
  /** com as duas, as peças se arrastam no próprio 3D */
  onMoveStart?: () => void;
  onMove?: (id: string, q: Pick<RobotPart, "x" | "y" | "z">) => void;
}) {
  const [spec] = useState(benchSpec);
  const nonce = useRef(0);
  const [cam, setCam] = useState<CameraRequest>(() => ({ nonce: 0, pose: camera("iso", robot) }));
  const [running, setRunning] = useState(false);
  const [t, setT] = useState(0);
  const origin = useRef<RobotPart | null>(null);

  // "Girar rodas": rodas, garra e braço se mexem; só anda quando a pessoa pede
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      setT((now - t0) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  const actors = useMemo<DynamicActor[]>(() => {
    const f = robotFootprint(robot);
    const cycle = running ? (1 - Math.cos(t * 1.6)) / 2 : 0;
    return [
      {
        id: "robot",
        name: robot.name,
        kind: "robot-mobile",
        robotModel: "two-wheel",
        avatar: "",
        color: robot.appearance.body,
        ...f,
        robot,
        detail: { beams, highlight: selected, pickParts: true },
        x: C,
        y: C,
        z: 0,
        angle: 0,
        scale: 1,
        opacity: 1,
        assetId: null,
        alert: false,
        // giro lento, para dar para ver as rodas
        pose: { anim: null, phase: running ? t : 0, speed: running ? 90 : 0, arm: running ? cycle : 0, claw: cycle, turret: 0, led: null },
      },
    ];
  }, [robot, beams, selected, running, t]);

  const partId = (id: string) => id.slice(id.indexOf(":") + 1);
  const drag = onMove && {
    canGrab: (id: string) => id.startsWith("part:"),
    onGrab: (id: string, d: { x: number; y: number; z: number }, phase: "start" | "move" | "end") => {
      if (phase === "start") {
        origin.current = robot.parts.find((p) => p.id === partId(id)) ?? null;
        if (!origin.current) return;
        onSelect(partId(id));
        onMoveStart?.();
      }
      const o = origin.current;
      if (!o) return;
      if (phase === "end") origin.current = null;
      else if (phase === "move") {
        // no palco a direita do robô fica para o lado negativo
        const { x, y, z } = magnet(robot.parts, { ...o, x: o.x - d.x, y: o.y + d.y, z: o.z + d.z });
        onMove(o.id, { x, y, z });
      }
    },
  };

  return (
    <div className="relative size-full">
      <Viewport3D
        spec={spec}
        actors={actors}
        bare
        cameraRequest={cam}
        floorplan={BENCH}
        onPick={(id) => onSelect(/^(sensor|part):/.test(id ?? "") ? partId(id!) : null)}
        {...drag}
      />
      <div className="absolute bottom-2 left-2 flex flex-wrap gap-1">
        <div className={toolGroup} role="group" aria-label="Câmera">
          {VIEWS.map((v) => (
            <ToolButton key={v.id} variant="ghost" size="xs" className="bg-base-100/90" onClick={() => setCam({ nonce: ++nonce.current, pose: camera(v.id, robot) })}>
              {v.label}
            </ToolButton>
          ))}
        </div>
        <ToolButton size="xs" className="bg-base-100/90" active={beams} aria-pressed={beams} title="O que cada sensor enxerga" icon={beams ? <ScanEye /> : <Eye />} onClick={() => onBeams(!beams)}>
          Sensores
        </ToolButton>
        <ToolButton size="xs" className="bg-base-100/90" active={running} aria-pressed={running} icon={running ? <Pause /> : <Play />} onClick={() => setRunning(!running)}>
          {running ? "Parar" : "Girar rodas"}
        </ToolButton>
      </div>
    </div>
  );
}

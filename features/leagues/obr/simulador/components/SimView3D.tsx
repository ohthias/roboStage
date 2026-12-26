"use client";

import { useMemo, useState } from "react";
import { useArenaScene } from "@/features/quickbrick/arena-builder/components/ArenaScene";
import { arenaToStage } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import Viewport3D, { type CameraRequest } from "@/features/quickbrick/shared/components/stage/Viewport3D";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import type { DynamicActor, Overlay } from "@/features/quickbrick/shared/lib/stage3d/engine";
import { useSim, type SimStore } from "../hooks/useSimulation";
import type { Frame } from "../lib/sim/runner";
import { VICTIM_RADIUS } from "../lib/sim/world";

const IDLE = { anim: null, phase: 0, speed: 0, arm: 0, claw: 0, turret: 0, led: null };
export type Camera = "arena" | "robot" | "top";

/** a cena acompanha a simulação lendo a loja a cada quadro, sem redesenhar a página */
export default function SimView3D({ arena, robot, store, camera, beams, running }: { arena: Project; robot: RobotSpec; store: SimStore; camera: Camera; beams: boolean; running: boolean }) {
  const flipped = useSim(store, (s) => s.frame?.flipped.join("|") ?? "");
  const stage = useMemo(() => arenaToStage(arena, new Set(flipped ? flipped.split("|") : [])), [arena, flipped]);
  const scene = useArenaScene(arena, stage);
  const frame = useSim(store, (s) => s.frame);
  const trail = useSim(store, (s) => s.trail, 120);
  // só mudam quando há falha ou checkpoint novo: o texto evita refazer a cena a cada quadro
  const marks = useSim(store, (s) => (s.frame ? JSON.stringify({ failures: s.frame.failures, checkpoints: s.frame.checkpoints }) : ""));
  const ride = stage.ride;

  // as vítimas são da simulação, não do cenário
  const hidden = useMemo(() => new Set(stage.spec.objects.filter((o) => o.id.startsWith("victim-")).map((o) => o.id)), [stage]);

  const foot = useMemo(() => robotFootprint(robot), [robot]);
  const actors: DynamicActor[] = [];
  const pose = frame?.pose ?? (stage.start && { ...stage.start, pitch: 0 });
  const base = { avatar: "", robotModel: "two-wheel", scale: 1, opacity: 1, assetId: null, alert: false };
  if (pose)
    actors.push({
      ...base,
      ...foot,
      id: "robot",
      name: robot.name,
      kind: "robot-mobile",
      color: robot.appearance.body,
      robot,
      detail: { beams },
      x: pose.x,
      y: pose.y,
      z: pose.z,
      angle: pose.angle,
      pitch: pose.pitch,
      pose: { ...IDLE, phase: frame?.rolled ?? 0, speed: 1, arm: frame?.claw.up ? 1 : 0, claw: frame && !frame.claw.open ? 1 : 0 },
    });
  const size = VICTIM_RADIUS * 2;
  const victims =
    frame?.victims ??
    (stage.hasRoom ? arena.rescue.victims.map((v) => ({ id: v.id, kind: v.kind, x: stage.room.x + v.x * 10, y: stage.room.y + v.y * 10, z: stage.room.z })) : []);
  for (const v of victims)
    actors.push({ ...base, id: `v-${v.id}`, name: "Vítima", kind: "ball", color: v.kind === "alive" ? "#e2e8f0" : "#111827", w: size, d: size, h: size, x: v.x, y: v.y, z: v.z, angle: 0, pose: IDLE });

  const overlay = useMemo<Overlay>(() => {
    const { failures, checkpoints } = (marks ? JSON.parse(marks) : { failures: [], checkpoints: [] }) as Pick<Frame, "failures" | "checkpoints">;
    return {
      trajectories: trail.map((pts, i) => ({ id: `t${i}`, color: i === trail.length - 1 ? "#2563eb" : "#94a3b8", pts, selected: i === trail.length - 1 })),
      keyPoints:
        ride
          ? checkpoints.map((c) => {
              const t = ride.tiles[c.index];
              const p = ride.points.reduce((a, b) => (Math.abs(b.s - t.mid) < Math.abs(a.s - t.mid) ? b : a));
              return { x: p.x, y: p.y, z: p.z, color: c.status === "reached" ? "#16a34a" : c.status === "skipped" ? "#94a3b8" : "#f59e0b" };
            })
          : [],
      alerts: failures.map((f) => ({ x: f.x, y: f.y, z: f.z, severe: true })),
      ghosts: [],
    };
  }, [trail, ride, marks]);

  const { width: w, depth: d } = stage.spec.stage;
  const [request, setRequest] = useState<{ camera: Camera | null; req: CameraRequest }>({ camera: null, req: { nonce: 0 } });
  if (request.camera !== camera) {
    const r = Math.max(w, d);
    const nonce = request.req.nonce + 1;
    const at = (position: { x: number; y: number; z: number }): CameraRequest => ({ nonce, follow: null, pose: { position, target: { x: w / 2, y: d / 2, z: 0 }, fov: 45, ortho: false } });
    setRequest({
      camera,
      req: camera === "robot" ? { nonce, follow: "robot" } : camera === "top" ? at({ x: w / 2, y: d / 2 + 1, z: r * 1.35 }) : at({ x: w / 2 + r * 0.3, y: d / 2 + r * 0.9, z: r * 0.75 }),
    });
  }

  return <Viewport3D spec={stage.spec} actors={actors} decks={scene.decks} floorArt={scene.floorArt} overlay={overlay} hiddenObjects={hidden} cameraRequest={request.req} continuous={running} bare />;
}

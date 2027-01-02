"use client";

import { useMemo, useState } from "react";
import { useArenaScene } from "@/features/quickbrick/arena-builder/components/ArenaScene";
import { arenaToStage, markerSpot, tiltDeck } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import Viewport3D, { type CameraRequest } from "@/features/quickbrick/shared/components/stage/Viewport3D";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import type { DynamicActor, Overlay } from "@/features/quickbrick/shared/lib/stage3d/engine";
import { useSim, type SimStore } from "../hooks/useSimulation";
import type { Frame } from "../lib/sim/runner";
import { VICTIM_RADIUS } from "../lib/sim/world";

const EMPTY = "[{},{}]";
const rounded = (t: Record<string, number>) => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(v * 20) / 20]));
const IDLE = { anim: null, phase: 0, speed: 0, arm: 0, claw: 0, turret: 0, led: null };
export type Camera = "arena" | "robot" | "top";

/** a cena acompanha a simulação lendo a loja a cada quadro, sem redesenhar a página */
export default function SimView3D({ arena, robot, store, camera, beams, running }: { arena: Project; robot: RobotSpec; store: SimStore; camera: Camera; beams: boolean; running: boolean }) {
  const stage = useMemo(() => arenaToStage(arena), [arena]);
  const scene = useArenaScene(arena, stage);
  // gangorras e peças empurradas mudam pouco: o texto evita refazer a cena a cada quadro
  const motion = useSim(store, (s) => (s.frame ? JSON.stringify([rounded(s.frame.tilts), s.frame.moved]) : EMPTY));
  const { decks, spec } = useMemo(() => {
    const [tilts, moved] = JSON.parse(motion) as [Record<string, number>, Frame["moved"]];
    if (!Object.keys(tilts).length && !Object.keys(moved).length) return { decks: scene.decks, spec: stage.spec };
    return {
      decks: { ...scene.decks, list: stage.decks.map((d) => (d.id in tilts ? tiltDeck(d, tilts[d.id]) : d)) },
      spec: {
        ...stage.spec,
        objects: stage.spec.objects.map((o) => {
          const m = Object.entries(moved).find(([id]) => o.id.startsWith(id))?.[1];
          return m ? { ...o, x: o.x + m.dx, y: o.y + m.dy } : o;
        }),
      },
    };
  }, [motion, scene.decks, stage]);
  const frame = useSim(store, (s) => s.frame);
  const trail = useSim(store, (s) => s.trail, 120);
  // só mudam quando há falha ou checkpoint novo: o texto evita refazer a cena a cada quadro
  const marks = useSim(store, (s) => (s.frame ? JSON.stringify({ failures: s.frame.failures, checkpoints: s.frame.checkpoints }) : ""));
  const ride = stage.ride;

  // as vítimas são da simulação, não do cenário
  const hidden = useMemo(() => new Set(stage.spec.objects.filter((o) => o.id.startsWith("victim-")).map((o) => o.id)), [stage]);

  const foot = useMemo(() => robotFootprint(robot), [robot]);
  const actors: DynamicActor[] = [];
  const pose = frame?.pose ?? (stage.start && { ...stage.start, pitch: 0, roll: 0 });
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
      roll: pose.roll,
      alert: !!frame?.failing,
      pose: { ...IDLE, phase: frame?.rolled ?? 0, speed: 1, arm: frame?.claw.up ? 1 : 0, claw: frame && !frame.claw.open ? 1 : 0 },
    });
  const size = VICTIM_RADIUS * 2;
  const victims =
    frame?.victims ??
    (stage.hasRoom ? arena.rescue.victims.map((v) => ({ id: v.id, kind: v.kind, x: stage.room.x + v.x * 10, y: stage.room.y + v.y * 10, z: stage.room.z })) : []);
  for (const v of victims)
    actors.push({ ...base, id: `v-${v.id}`, name: "Vítima", kind: "ball", victim: v.kind, color: v.kind === "alive" ? "#d5d8db" : "#1c1c1b", w: size, d: size, h: size, x: v.x, y: v.y, z: v.z, angle: 0, pose: IDLE });

  const overlay = useMemo<Overlay>(() => {
    const { failures, checkpoints } = (marks ? JSON.parse(marks) : { failures: [], checkpoints: [] }) as Pick<Frame, "failures" | "checkpoints">;
    return {
      trajectories: trail.map((pts, i) => ({ id: `t${i}`, color: i === trail.length - 1 ? "#2563eb" : "#94a3b8", pts, selected: i === trail.length - 1 })),
      keyPoints:
        ride
          ? checkpoints.map((c) => {
              return { ...markerSpot(ride.tiles[c.index]), ring: true, color: c.status === "reached" ? "#16a34a" : c.status === "skipped" ? "#94a3b8" : "#f59e0b" };
            })
          : [],
      alerts: failures.map((f) => ({ x: f.x, y: f.y, z: f.z, severe: true })),
      ghosts: [],
    };
  }, [trail, ride, marks]);

  const [request, setRequest] = useState<{ camera: Camera | null; req: CameraRequest }>({ camera: null, req: { nonce: 0 } });
  if (request.camera !== camera) {
    const nonce = request.req.nonce + 1;
    setRequest({ camera, req: camera === "robot" ? { nonce, follow: "robot" } : { nonce, follow: null, fit: camera === "top" ? { x: 0, y: 0.001, z: 1 } : { x: 0.1, y: 0.8, z: 0.68 } } });
  }

  return <Viewport3D spec={spec} actors={actors} decks={decks} floorArt={scene.floorArt} floorplan={scene.floorplan} overlay={overlay} hiddenObjects={hidden} cameraRequest={request.req} continuous={running} bare />;
}

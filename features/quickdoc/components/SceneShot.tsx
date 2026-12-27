"use client";

/**
 * Tira uma foto do robô ou da arena no mesmo 3D das ferramentas, fora da tela,
 * para entrar no documento. A cena carrega malhas e texturas aos poucos: a foto
 * vale quando dois quadros seguidos saem iguais.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Viewport3D from "@/features/quickbrick/shared/components/stage/Viewport3D";
import { useArenaScene } from "@/features/quickbrick/arena-builder/components/ArenaScene";
import { arenaToStage } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { BENCH, BENCH_CENTER, benchCamera, benchSpec } from "@/features/quickbrick/robot-builder/components/bench-scene";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import type { DynamicActor, StageEngine } from "@/features/quickbrick/shared/lib/stage3d/engine";

const SIZE = { width: 1200, height: 800 };
const STEP_MS = 500;
const MIN_MS = 1500;
const MAX_MS = 9000;

const toBlob = (dataUrl: string) => fetch(dataUrl).then((r) => r.blob());

function useShot(onDone: (photo: Blob | null) => void, frame?: (e: StageEngine) => void) {
  const engine = useRef<StageEngine | null>(null);
  const done = useRef(onDone);
  const aim = useRef(frame);
  useEffect(() => {
    done.current = onDone;
    aim.current = frame;
  });
  useEffect(() => {
    let last = "";
    const t0 = performance.now();
    const id = setInterval(() => {
      const spent = performance.now() - t0;
      // com a cena inteira já montada, o enquadramento sai certo
      if (engine.current) aim.current?.(engine.current);
      const url = engine.current?.screenshot() ?? "";
      const settled = !!url && url === last && spent > MIN_MS;
      last = url;
      if (!settled && spent < MAX_MS) return;
      clearInterval(id);
      // sem WebGL não há quadro: o documento segue sem a foto
      if (!url) done.current(null);
      else void toBlob(url).then((b) => done.current(b), () => done.current(null));
    }, STEP_MS);
    return () => clearInterval(id);
  }, []);
  return (e: StageEngine | null) => {
    engine.current = e;
  };
}

const OffScreen = ({ children }: { children: React.ReactNode }) =>
  createPortal(
    <div aria-hidden inert style={{ position: "fixed", left: -SIZE.width - 100, top: 0, ...SIZE }}>
      {children}
    </div>,
    document.body,
  );

export function RobotShot({ robot, onDone }: { robot: RobotSpec; onDone: (photo: Blob | null) => void }) {
  const onEngine = useShot(onDone);
  const [spec] = useState(benchSpec);
  const [cam] = useState(() => ({ nonce: 1, pose: benchCamera("iso", robot) }));
  const actors = useMemo<DynamicActor[]>(
    () => [
      {
        id: "robot",
        name: robot.name,
        kind: "robot-mobile",
        robotModel: "two-wheel",
        avatar: "",
        color: robot.appearance.body,
        ...robotFootprint(robot),
        robot,
        x: BENCH_CENTER,
        y: BENCH_CENTER,
        z: 0,
        angle: 0,
        scale: 1,
        opacity: 1,
        assetId: null,
        alert: false,
        pose: { anim: null, phase: 0, speed: 0, arm: 0, claw: 0, turret: 0, led: null },
      },
    ],
    [robot],
  );
  return (
    <OffScreen>
      <Viewport3D className="size-full" spec={spec} actors={actors} bare cameraRequest={cam} floorplan={BENCH} onEngine={onEngine} />
    </OffScreen>
  );
}

const FROM = { x: 0.3, y: 0.75, z: 0.8 };

export function ArenaShot({ arena, onDone }: { arena: Project; onDone: (photo: Blob | null) => void }) {
  const onEngine = useShot(onDone, (e) => e.fitStage(FROM));
  const stage = useMemo(() => arenaToStage(arena), [arena]);
  const { decks, floorArt, floorplan } = useArenaScene(arena, stage);
  const [cam] = useState({ nonce: 1, fit: FROM });
  return (
    <OffScreen>
      <Viewport3D className="size-full" spec={stage.spec} bare cameraRequest={cam} decks={decks} floorArt={floorArt} floorplan={floorplan} onEngine={onEngine} />
    </OffScreen>
  );
}

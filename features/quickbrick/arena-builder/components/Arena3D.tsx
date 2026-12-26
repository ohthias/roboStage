"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { InlineAlert, Segmented, ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolRange } from "@/components/kit";
import Viewport3D, { type CameraRequest } from "@/features/quickbrick/shared/components/stage/Viewport3D";
import RobotPicker from "@/features/quickbrick/shared/components/stage/RobotPicker";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { ROBOT_TEMPLATES } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { verifyForRescue } from "@/features/quickbrick/shared/lib/robot-core/verify";
import type { DynamicActor } from "@/features/quickbrick/shared/lib/stage3d/engine";
import { analyzePath } from "../lib/analysis";
import { arenaToStage, ridePose } from "../lib/arena-stage";
import { cornerTriangle, doorStrip, roomH, roomW } from "../lib/rescue";
import type { Project, Rescue } from "../lib/types";
import { TileArt } from "./TileSvg";

/** velocidade do passeio em 1×, mm/s */
const RIDE_SPEED = 300;

function RoomFloor({ r }: { r: Rescue }) {
  const tri = (c: Rescue["green"]) => {
    const t = cornerTriangle(r, c);
    return `M${t.corner}L${t.a}L${t.b}Z`;
  };
  return (
    <g>
      <rect width={roomW(r)} height={roomH(r)} fill="#ffffff" />
      <path d={tri(r.green)} fill="#22c55e" />
      <path d={tri(r.red)} fill="#ef4444" />
      {[
        { ...doorStrip(r, r.entrance), fill: "#94a3b8" },
        { ...doorStrip(r, r.exit), fill: "#0f172a" },
      ].map(({ x, y, w, h, fill }, i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </g>
  );
}

/** A arena em 3D, com rampas, pontes e o robô do Criador de Robôs percorrendo o trajeto. */
export default function Arena3D({ project }: { project: Project }) {
  const [robot, setRobot] = useState<RobotSpec>(() => ROBOT_TEMPLATES[0].build());
  const [s, setS] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<"1" | "2" | "4">("1");
  const [chase, setChase] = useState(false);

  const rest = useMemo(() => arenaToStage(project), [project]);
  const ride = rest.ride;
  // só refaz a cena quando uma gangorra tomba, não a cada quadro
  const tipped = ride ? ride.seesaws.filter((x) => s > x.s).map((x) => x.id).join("|") : "";
  const { spec, start, room, decks, atlas } = useMemo(() => (tipped ? arenaToStage(project, new Set(tipped.split("|"))) : rest), [project, rest, tipped]);

  const nonce = useRef(1);
  const overview = () => {
    const { width: w, depth: d } = rest.spec.stage;
    const r = Math.max(w, d);
    return { position: { x: w / 2 + r * 0.45, y: d / 2 + r * 0.85, z: r * 0.75 }, target: { x: w / 2, y: d / 2, z: 0 }, fov: 45, ortho: false };
  };
  const [cam, setCam] = useState<CameraRequest>(() => ({ nonce: 0, pose: overview() }));

  const length = ride?.length ?? 0;
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      // aba em segundo plano: não dá um salto ao voltar
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setS((v) => Math.min(length, v + dt * RIDE_SPEED * Number(rate)));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, rate, length]);
  const done = !!ride && s >= length;
  const running = playing && !done;

  const issues = useMemo(() => verifyForRescue(robot).filter((c) => c.level === "error"), [robot]);
  const floorErrors = useMemo(() => analyzePath(project).checks.filter((c) => c.level === "error"), [project]);

  const actors = useMemo<DynamicActor[]>(() => {
    if (!start) return [];
    const pose = ride && s > 0 ? ridePose(ride, s, robot.drive.kind === "two-wheel" ? 40 : robot.drive.wheelBase / 2) : { ...start, pitch: 0 };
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
        x: pose.x,
        y: pose.y,
        z: pose.z,
        angle: pose.angle,
        pitch: pose.pitch,
        scale: 1,
        opacity: 1,
        assetId: null,
        alert: false,
        // fase × velocidade = distância andada: as rodas giram o quanto o robô anda
        pose: { anim: null, phase: s / RIDE_SPEED, speed: RIDE_SPEED, arm: 0, claw: 0, turret: 0, led: null },
      },
    ];
  }, [robot, start, ride, s]);

  const deckSheet = useMemo(
    () => ({
      list: decks,
      key: JSON.stringify([atlas.art, project.rescue]),
      width: atlas.width,
      height: atlas.height,
      art: atlas.art.map((a, i) => (
        <g key={i} transform={`translate(${a.x} ${a.y}) scale(10)`}>
          {a.tile === "room" ? (
            <RoomFloor r={project.rescue} />
          ) : (
            <>
              <rect width="30" height="30" fill="#ffffff" />
              {a.tile !== "blank" && <TileArt tile={a.tile} />}
            </>
          )}
        </g>
      )),
    }),
    [decks, atlas, project.rescue],
  );
  const floorArt = useMemo(
    () => ({
      key: JSON.stringify([project.rescue, room]),
      node:
        room.z > 0 ? null : (
          <g transform={`translate(${room.x} ${room.y}) scale(10)`}>
            <RoomFloor r={project.rescue} />
          </g>
        ),
    }),
    [project.rescue, room],
  );

  function follow(on: boolean) {
    setChase(on);
    setCam({ nonce: ++nonce.current, ...(on ? { follow: "robot" } : { follow: null, pose: overview() }) });
  }

  return (
    <div className="flex flex-col gap-3 pb-2">
      <div className="flex flex-wrap items-start gap-3">
        <div className="w-60">
          <RobotPicker value={robot} emptyLabel={null} label="Robô" onChange={(r) => r && setRobot(r)} />
        </div>
        <div className="flex min-w-60 flex-1 flex-wrap items-center gap-2 pt-4">
          <ToolButton
            variant="primary"
            icon={running ? <Pause /> : <Play />}
            disabled={!ride}
            onClick={() => {
              if (done) setS(0);
              setPlaying(!running);
            }}
          >
            {running ? "Pausar" : "Percorrer"}
          </ToolButton>
          <ToolButton
            icon={<RotateCcw />}
            disabled={!ride || s === 0}
            onClick={() => {
              setPlaying(false);
              setS(0);
            }}
          >
            Voltar à partida
          </ToolButton>
          <Segmented
            label="Velocidade"
            value={rate}
            onChange={setRate}
            options={[
              { value: "1", label: "1×" },
              { value: "2", label: "2×" },
              { value: "4", label: "4×" },
            ]}
          />
          <Segmented
            label="Câmera"
            value={chase ? "robot" : "arena"}
            onChange={(v) => follow(v === "robot")}
            options={[
              { value: "arena", label: "Arena toda" },
              { value: "robot", label: "Seguir o robô", disabled: !start },
            ]}
          />
          <ToolRange
            className="basis-full"
            aria-label="Posição no trajeto"
            aria-valuetext={`${Math.round(s / 10)} de ${Math.round(length / 10)} cm`}
            min={0}
            max={Math.max(1, Math.round(length))}
            step={10}
            value={Math.round(s)}
            disabled={!ride}
            onChange={(e) => {
              setPlaying(false);
              setS(Math.min(length, Number(e.target.value)));
            }}
          />
        </div>
      </div>
      {!start ? (
        <InlineAlert type="info">Coloque um ladrilho de partida no percurso para o robô aparecer.</InlineAlert>
      ) : (
        !ride && <InlineAlert type="info">Para percorrer, ligue a partida à fita prata e a fita preta à chegada.</InlineAlert>
      )}
      {floorErrors.length > 0 && (
        <InlineAlert type="warning" title="A arena tem problemas">
          {floorErrors.map((c) => c.text).join(" ")}
        </InlineAlert>
      )}
      {issues.length > 0 && (
        <InlineAlert type="warning" title="Este robô pode não passar">
          {issues.map((c) => c.detail).join(" ")}
        </InlineAlert>
      )}
      <div className="h-[48vh] min-h-72 overflow-hidden rounded-lg">
        <Viewport3D spec={spec} actors={actors} decks={deckSheet} floorArt={floorArt} cameraRequest={cam} continuous={running} initialView="iso" />
      </div>
      <p className="text-xs text-base-content/60">O robô segue o desenho do trajeto para mostrar alturas e vãos. Ainda não é a simulação do programa dele.</p>
    </div>
  );
}

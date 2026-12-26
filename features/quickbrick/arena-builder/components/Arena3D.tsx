"use client";

import { useMemo, useRef, useState } from "react";
import { InlineAlert, ToolButton } from "@robostage/stageui/tool/Tool";
import Viewport3D, { type CameraRequest } from "@/features/quickbrick/shared/components/stage/Viewport3D";
import RobotPicker from "@/features/quickbrick/shared/components/stage/RobotPicker";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotFootprint } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { ROBOT_TEMPLATES } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { verifyForRescue } from "@/features/quickbrick/shared/lib/robot-core/verify";
import type { DynamicActor } from "@/features/quickbrick/shared/lib/stage3d/engine";
import { arenaToStage } from "../lib/arena-stage";
import { cornerTriangle, doorStrip, roomH, roomW } from "../lib/rescue";
import type { Project } from "../lib/types";
import { TRACK_CELL_MM } from "@/features/quickbrick/shared/lib/stage-core/contract";

/** A arena em 3D com o robô do Criador de Robôs no ladrilho de partida. */
export default function Arena3D({ project }: { project: Project }) {
  const [robot, setRobot] = useState<RobotSpec>(() => ROBOT_TEMPLATES[0].build());
  const nonce = useRef(0);
  const { spec, start, room } = useMemo(() => arenaToStage(project), [project]);
  // começa enquadrando a arena, mais perto que a vista isométrica dos palcos
  const [cam, setCam] = useState<CameraRequest | null>(() => {
    const { width: w, depth: d } = spec.stage;
    const r = Math.max(w, d);
    return { nonce: 0, pose: { position: { x: w / 2 + r * 0.45, y: d / 2 + r * 0.85, z: r * 0.75 }, target: { x: w / 2, y: d / 2, z: 0 }, fov: 45, ortho: false } };
  });
  const issues = useMemo(() => verifyForRescue(robot).filter((c) => c.level === "error"), [robot]);

  const actors = useMemo<DynamicActor[]>(
    () =>
      start
        ? [
            {
              id: "robot",
              name: robot.name,
              kind: "robot-mobile",
              robotModel: "two-wheel",
              avatar: "",
              color: robot.appearance.body,
              ...robotFootprint(robot),
              robot,
              x: start.x,
              y: start.y,
              z: 0,
              angle: start.angle,
              scale: 1,
              opacity: 1,
              assetId: null,
              alert: false,
              pose: { anim: null, phase: 0, speed: 0, arm: 0, claw: 0, turret: 0, led: null },
            },
          ]
        : [],
    [robot, start],
  );

  const floorArt = useMemo(() => {
    const r = project.rescue;
    const tri = (c: typeof r.green) => {
      const t = cornerTriangle(r, c);
      return `M${t.corner}L${t.a}L${t.b}Z`;
    };
    return {
      key: JSON.stringify([r, room, project.boards]),
      node: (
          <g transform={`translate(${room.x} ${room.y}) scale(10)`}>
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
      ),
    };
  }, [project.rescue, project.boards, room]);

  /** câmera atrás do robô, na altura de quem está na pista */
  function toRobot() {
    if (!start) return;
    const a = (start.angle * Math.PI) / 180;
    const f = { x: -Math.sin(a), y: Math.cos(a) };
    setCam({
      nonce: ++nonce.current,
      pose: { position: { x: start.x - f.x * 520, y: start.y - f.y * 520, z: 380 }, target: { x: start.x + f.x * 160, y: start.y + f.y * 160, z: 30 }, fov: 45, ortho: false },
    });
  }

  return (
    <div className="flex flex-col gap-3 pb-2">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-60">
          <RobotPicker value={robot} emptyLabel={null} label="Robô" onChange={(r) => r && setRobot(r)} />
        </div>
        <ToolButton size="sm" className="mb-7.5" disabled={!start} onClick={toRobot}>
          Ver do robô
        </ToolButton>
      </div>
      {!start && <InlineAlert type="info">Coloque um ladrilho de partida no percurso para o robô aparecer.</InlineAlert>}
      {issues.length > 0 && (
        <InlineAlert type="warning" title="Este robô pode não passar">
          {issues.map((c) => c.detail).join(" ")}
        </InlineAlert>
      )}
      <div className="h-[50vh] min-h-72 overflow-hidden rounded-lg">
        <Viewport3D spec={spec} actors={actors} floorArt={floorArt} cameraRequest={cam} initialView="iso" />
      </div>
      <p className="text-xs text-base-content/60">Cada ladrilho tem {TRACK_CELL_MM / 10} cm. Rampas e gangorras ainda aparecem planas.</p>
    </div>
  );
}

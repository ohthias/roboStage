import type { RobotSensor, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotWheels } from "@/features/quickbrick/shared/lib/robot-core/geometry";

const INK = "#0f172a";

/**
 * Robô visto de cima, em mm, com a origem no centro e a frente para +y
 * (como nas plantas do palco). O Criador de Robôs gira 180° para a frente
 * ficar para cima. Coordenadas do robô → SVG: (x, y) → (−x, y).
 */
export function RobotTop({ robot: r, beams = false, highlight = null }: { robot: RobotSpec; beams?: boolean; highlight?: string | null }) {
  const { chassis: c, drive, appearance: a, gripper: g } = r;
  const line = { stroke: INK, strokeWidth: 2.5 } as const;
  const rad = drive.wheelDiameter / 2;
  return (
    <g>
      {beams && r.sensors.filter((s) => s.kind === "distance").map((s) => <Beam key={s.id} s={s} on={s.id === highlight} />)}
      {drive.kind === "tracks"
        ? [-1, 1].map((s) => (
            <rect
              key={s}
              x={(s * drive.trackWidth) / 2 - drive.wheelWidth / 2}
              y={drive.axleY - drive.wheelBase / 2 - rad}
              width={drive.wheelWidth}
              height={drive.wheelBase + 2 * rad}
              rx={6}
              fill={a.wheels}
              {...line}
            />
          ))
        : robotWheels(r).map((w, i) => (
            <rect
              key={i}
              x={-drive.wheelWidth / 2}
              y={-rad}
              width={drive.wheelWidth}
              height={drive.wheelDiameter}
              rx={5}
              fill={a.wheels}
              transform={`translate(${-w.x} ${w.y}) rotate(${w.yaw})`}
              {...line}
            />
          ))}
      {g && (
        <g fill="none" stroke={a.accent} strokeWidth={6} strokeLinejoin="round">
          <path d={`M0 ${g.y}V${g.y + g.reach * 0.4}`} stroke="#94a3b8" strokeWidth={10} />
          <path
            d={
              g.kind === "claw"
                ? `M${-g.opening * 0.25} ${g.y + g.reach}H${-g.opening * 0.48}V${g.y + g.reach * 0.4}H${g.opening * 0.48}V${g.y + g.reach}H${g.opening * 0.25}`
                : `M${-g.opening / 2} ${g.y + g.reach}V${g.y + g.reach * 0.35}H${g.opening / 2}V${g.y + g.reach}`
            }
          />
        </g>
      )}
      {c.shape === "round" ? (
        <ellipse rx={c.width / 2} ry={c.length / 2} fill={a.body} {...line} />
      ) : (
        <rect x={-c.width / 2} y={-c.length / 2} width={c.width} height={c.length} rx={c.shape === "box" ? 4 : c.shape === "plates" ? 8 : Math.min(c.width, c.length) * 0.22} fill={a.body} {...line} />
      )}
      <path d={`M${-c.width * 0.12} ${c.length * 0.1}L0 ${c.length * 0.28}L${c.width * 0.12} ${c.length * 0.1}Z`} fill={a.accent} stroke={INK} strokeWidth={1.5} />
      {drive.kind === "two-wheel" && drive.casterY !== null && <circle cy={drive.casterY} r={8} fill="#e2e8f0" fillOpacity={0.55} stroke={INK} strokeWidth={1.5} strokeDasharray="4 3" />}
    </g>
  );
}

function Beam({ s, on }: { s: RobotSensor; on: boolean }) {
  const h = Math.tan(((s.fov / 2) * Math.PI) / 180) * s.range;
  return (
    <path
      d={`M0 0L${-h} ${s.range}H${h}Z`}
      transform={`translate(${-s.x} ${s.y}) rotate(${s.angle})`}
      fill={on ? "#f59e0b" : "#38bdf8"}
      fillOpacity={on ? 0.28 : 0.16}
      stroke={on ? "#f59e0b" : "#38bdf8"}
      strokeOpacity={0.5}
      strokeWidth={1}
    />
  );
}

export const SENSOR_COLOR: Record<RobotSensor["kind"], string> = {
  line: "#f43f5e",
  color: "#8b5cf6",
  distance: "#0ea5e9",
  touch: "#f97316",
  gyro: "#14b8a6",
  camera: "#ca8a04",
};

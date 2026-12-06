import { memo } from "react";
import { FIELD_GEOMETRY, TILE } from "@/features/leagues/ftc/lib/arena";
import { ALLIANCE_HEX } from "../lib/model";

export const U = 1000;
const POLLEN = "#facc15";
const POLLEN_STROKE = "#a16207";

type Rect = { x: number; y: number; w: number; h: number };
const r = (q: Rect) => ({ x: q.x * U, y: q.y * U, width: q.w * U, height: q.h * U });

function Hex({ cx, cy, size }: { cx: number; cy: number; size: number }) {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${cx + size * Math.cos(a)},${cy + size * Math.sin(a)}`;
  }).join(" ");
  return <polygon points={pts} fill="#fcd34d" stroke="#92400e" strokeWidth={3} />;
}

/**
 * Arena BIOBUZZ vista de cima (aliança vermelha embaixo). Desenho estático,
 * memorizado: só muda com o tema (cores por variável CSS) ou a grade.
 */
export const FieldArt = memo(function FieldArt({ grid, flipped = false }: { grid: boolean; flipped?: boolean }) {
  const G = FIELD_GEOMETRY;
  return (
    <g aria-hidden>
      {/* ALLIANCE AREAS (fora do campo) */}
      {(["red", "blue"] as const).map((a) => (
        <g key={a}>
          <rect {...r(G.allianceAreas[a])} rx={10} fill={ALLIANCE_HEX[a]} fillOpacity={0.14} stroke={ALLIANCE_HEX[a]} strokeOpacity={0.6} strokeWidth={3} />
          <text
            x={(G.allianceAreas[a].x + G.allianceAreas[a].w / 2) * U}
            y={(G.allianceAreas[a].y + G.allianceAreas[a].h / 2) * U}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={26}
            fontWeight={800}
            letterSpacing={3}
            fill={ALLIANCE_HEX[a]}
            transform={flipped ? `rotate(180 ${(G.allianceAreas[a].x + G.allianceAreas[a].w / 2) * U} ${(G.allianceAreas[a].y + G.allianceAreas[a].h / 2) * U})` : undefined}
          >
            ALLIANCE AREA {a === "red" ? "VERMELHA" : "AZUL"}
          </text>
        </g>
      ))}

      {/* piso */}
      <rect x={0} y={0} width={U} height={U} fill="var(--color-base-100)" />
      {grid &&
        Array.from({ length: 5 }, (_, i) => (i + 1) * TILE * U).map((v) => (
          <g key={v} stroke="var(--color-base-content)" strokeOpacity={0.14} strokeWidth={2}>
            <line x1={v} y1={0} x2={v} y2={U} />
            <line x1={0} y1={v} x2={U} y2={v} />
          </g>
        ))}

      {/* LOADING ZONES */}
      {(["red", "blue"] as const).map((a) => {
        const z = G.loadingZones[a];
        const x0 = z.x * U;
        const x1 = (z.x + z.w) * U;
        const yWall = a === "red" ? U : 0;
        const yIn = a === "red" ? (z.y) * U : (z.y + z.h) * U;
        return (
          <g key={a}>
            <rect {...r(z)} fill={ALLIANCE_HEX[a]} fillOpacity={0.08} />
            <path d={`M ${x0} ${yWall} L ${x0} ${yIn} L ${x1} ${yIn} L ${x1} ${yWall}`} fill="none" stroke={ALLIANCE_HEX[a]} strokeWidth={12} strokeLinejoin="miter" />
          </g>
        );
      })}

      {/* GARDENS */}
      {(["red", "blue"] as const).map((a) => (
        <g key={a}>
          <rect {...r(G.gardens[a])} fill={ALLIANCE_HEX[a]} />
          {G.staging.gardenPollen[a].map((p, i) => (
            <circle key={i} cx={p.x * U} cy={p.y * U} r={9} fill={POLLEN} stroke={POLLEN_STROKE} strokeWidth={2} />
          ))}
        </g>
      ))}

      {/* FLOWERS */}
      {G.flowers.map((f, i) => (
        <g key={i}>
          <Hex cx={f.x * U} cy={f.y * U} size={22} />
          <circle cx={f.x * U} cy={f.y * U} r={9} fill={POLLEN} stroke={POLLEN_STROKE} strokeWidth={2} />
        </g>
      ))}

      {/* HIVE */}
      <rect {...r(G.hive.frame)} fill="none" stroke="var(--color-base-content)" strokeOpacity={0.55} strokeWidth={10} rx={4} />
      <line
        x1={(G.hive.frame.x + G.hive.frame.w / 2) * U}
        y1={G.hive.frame.y * U}
        x2={(G.hive.frame.x + G.hive.frame.w / 2) * U}
        y2={(G.hive.frame.y + G.hive.frame.h) * U}
        stroke="var(--color-base-content)"
        strokeOpacity={0.45}
        strokeWidth={8}
      />
      {(["blue", "red"] as const).map((a) => {
        const h = G.hive[a];
        const half = h.w / 2;
        return (
          <g key={a}>
            {[0, 1].map((k) => (
              <rect
                key={k}
                x={(h.x + k * half + 0.006) * U}
                y={h.y * U}
                width={(half - 0.012) * U}
                height={h.h * U}
                rx={8}
                fill="var(--color-base-300)"
                fillOpacity={0.7}
                stroke={ALLIANCE_HEX[a]}
                strokeWidth={6}
              />
            ))}
          </g>
        );
      })}
      {(["blue", "red"] as const).map((a) =>
        G.staging.cellNectar[a].map((p, i) => <circle key={`${a}${i}`} cx={p.x * U} cy={p.y * U} r={11} fill={ALLIANCE_HEX[a]} stroke="#111" strokeWidth={2} />),
      )}

      {/* paredes */}
      <rect x={0} y={0} width={U} height={U} fill="none" stroke="var(--color-base-content)" strokeOpacity={0.7} strokeWidth={6} />
    </g>
  );
});

"use client";

import { memo, useId, useMemo } from "react";
import type { DetectionMode } from "../types";
import { COLOR_SWATCH, REFLECTANCE_LABEL } from "../lib/classify";
import type { FloorRect } from "../lib/demo";
import type { SensorView } from "../hooks/useSurfaceDetection";
import { reflectanceFill } from "./ui";

type Props = {
  views: SensorView[];
  mode: DetectionMode;
  /** Chão simulado (só no modo de demonstração). */
  floor?: FloorRect[] | null;
  /** Quanto o robô andou no percurso simulado (mm). */
  travel?: number;
  connected: boolean;
};

const SENSOR_R = 5;

/**
 * Robô visto de cima, com os sensores na posição física configurada
 * (frente para cima). Cada sensor pinta a superfície interpretada.
 */
function SensorArrayPreviewBase({ views, mode, floor, travel = 0, connected }: Props) {
  const clipId = useId();
  const patternId = useId();

  const box = useMemo(() => {
    const xs = views.map((v) => v.sensor.position.x);
    const ys = views.map((v) => v.sensor.position.y);
    const half = Math.max(55, ...xs.map((x) => Math.abs(x) + 18));
    const front = Math.max(40, ...ys) + 16;
    const rear = Math.min(-55, ...ys.map((y) => y - 16));
    return { half, front, rear };
  }, [views]);

  const pad = 26;
  const vb = { x: -box.half - pad, y: -box.front - pad, w: (box.half + pad) * 2, h: box.front - box.rear + pad * 2 };
  const wheelX = box.half - 4;

  return (
    <figure className="relative overflow-hidden rounded-lg border border-base-300 bg-base-200/50">
      <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="block h-[240px] w-full sm:h-[280px]" role="img" aria-label="Robô visto de cima com os sensores na posição configurada">
        <defs>
          <clipPath id={clipId}>
            <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} />
          </clipPath>
          <pattern id={patternId} width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M10 0H0V10" fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="0.6" />
          </pattern>
        </defs>

        {/* Chão: simulado (demonstração) ou grade neutra (desconhecido). */}
        <g clipPath={`url(#${clipId})`}>
          {floor ? (
            <>
              <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={COLOR_SWATCH.white} />
              {floor.map((r, i) => (
                <rect key={i} x={r.x} y={-(r.y + r.h - travel)} width={r.w} height={r.h} fill={COLOR_SWATCH[r.surface]} />
              ))}
            </>
          ) : (
            <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={`url(#${patternId})`} className="text-base-content" />
          )}
        </g>

        {/* Chassi */}
        <g className="text-base-content">
          <rect x={-box.half} y={-box.front + 6} width={box.half * 2} height={box.front - box.rear - 6} rx="10" fill="currentColor" fillOpacity={floor ? 0.12 : 0.06} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
          <rect x={-wheelX - 10} y={-12} width="9" height="26" rx="3" fill="currentColor" fillOpacity="0.55" />
          <rect x={wheelX + 1} y={-12} width="9" height="26" rx="3" fill="currentColor" fillOpacity="0.55" />
          <line x1={-wheelX} y1="1" x2={wheelX} y2="1" stroke="currentColor" strokeOpacity="0.25" strokeDasharray="3 3" />
          <path d={`M0 ${-box.front - 2} l-6 9 h12 z`} fill="currentColor" fillOpacity="0.5" />
          <text x="0" y={-box.front - 8} textAnchor="middle" fontSize="7" fill="currentColor" fillOpacity="0.55" fontWeight="700">
            FRENTE
          </text>
        </g>

        {/* Barra que liga os sensores na ordem física */}
        {views.length > 1 && (
          <polyline
            points={views.map((v) => `${v.sensor.position.x},${-v.sensor.position.y}`).join(" ")}
            fill="none"
            className="text-base-content"
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        )}

        {views.map((v) => {
          const { sensor, reflectance: r, color } = v;
          const cx = sensor.position.x;
          const cy = -sensor.position.y;
          let fill = reflectanceFill(r.cls, r.normalized);
          let label = REFLECTANCE_LABEL[r.cls];
          if (mode === "color" && color) {
            fill = color.swatch ?? "transparent";
            label = color.label;
          }
          const empty = fill === "transparent";
          const unknown = r.cls === "unknown" || (mode === "color" && color?.cls === "unknown");
          return (
            <g key={sensor.id}>
              <title>{`${sensor.name} (${sensor.port}): ${label}`}</title>
              <circle cx={cx} cy={cy} r={SENSOR_R + 2.2} className="fill-base-100" stroke="currentColor" strokeOpacity="0.4" strokeWidth="0.8" style={{ color: "var(--color-base-content)" }} />
              <circle
                cx={cx}
                cy={cy}
                r={SENSOR_R}
                fill={empty ? "none" : fill}
                stroke={unknown ? "var(--color-warning)" : "currentColor"}
                strokeOpacity={unknown ? 1 : 0.35}
                strokeWidth={unknown ? 1.4 : 0.7}
                strokeDasharray={empty ? "1.6 1.4" : undefined}
                style={{ color: "var(--color-base-content)", transition: "fill 90ms linear" }}
              />
              <text x={cx} y={cy + SENSOR_R + 9} textAnchor="middle" fontSize="5.6" fontFamily="ui-monospace, monospace" fontWeight="700" className="fill-base-content" fillOpacity="0.75">
                {sensor.port}
              </text>
              {r.logical != null && mode === "reflectance" && (
                <text x={cx} y={cy - SENSOR_R - 4} textAnchor="middle" fontSize="5" fontWeight="800" className={r.logical ? "fill-primary" : "fill-base-content"} fillOpacity={r.logical ? 1 : 0.45}>
                  {r.logical}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1 text-[11px]">
        <span className="rounded bg-base-100/85 px-1.5 py-0.5 font-semibold text-base-content/70 backdrop-blur">
          {floor ? "Chão simulado" : connected ? "Chão real (não visível)" : "Sem conexão"}
        </span>
      </figcaption>
    </figure>
  );
}

export const SensorArrayPreview = memo(SensorArrayPreviewBase);

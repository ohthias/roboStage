"use client";

import { useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@robostage/stageui/core/Button";
import { clamp } from "@/features/leagues/obr/bug/shared/lib/math";
import { ARRAY_LAYOUTS, BENCH_LINE_WIDTH, BENCH_STATUS_LABEL, readBench, type SensorCount } from "@/features/leagues/obr/bug/seguidor-de-linha/lib/sensors";
import { ChoiceGroup, LabFrame, RangeField, Readout } from "@/features/leagues/obr/bug/shared/components/ui";
import { ToolToggle } from "@/components/kit";

const RANGE = 6; // cm para cada lado
const W = 360;
const CX = W / 2;
const K = 24; // px por cm
const INITIAL = { count: 5 as SensorCount, line: 0, crossing: false };

const fmtCm = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1).replace(".", ",")} cm`;

export function SensorArrayLab() {
  const [s, setS] = useState(INITIAL);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const r = readBench(s.count, s.line, s.crossing);
  const positions = ARRAY_LAYOUTS[s.count];

  const setLine = (v: number) => setS((p) => ({ ...p, line: Math.round(clamp(v, -RANGE, RANGE) * 10) / 10 }));
  const fromPointer = (e: PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    setLine((x - CX) / K);
  };

  const pattern = r.digital.map((d) => (d ? "■" : "□")).join(" ");
  const statusTone = r.status === "detected" ? "ok" : r.status === "ambiguous" ? "warn" : "bad";

  return (
    <LabFrame
      title="Onde está a linha?"
      objective="Escolha uma configuração e mova a linha lateralmente. Observe os sensores ativos e a decisão estimada."
      onReset={() => setS(INITIAL)}
      legend="A classificação depende da geometria escolhida. Arraste a linha no desenho, use o controle deslizante ou os botões."
      status={
        <p className="text-sm font-semibold" aria-live="polite">
          {BENCH_STATUS_LABEL[r.status]} · {r.correction}
          {r.note && <span className="block font-normal text-base-content/65">{r.note}</span>}
        </p>
      }
      controls={
        <div className="space-y-5">
          <ChoiceGroup<SensorCount>
            label="Sensores"
            value={s.count}
            onChange={(v) => setS({ ...s, count: v })}
            options={([1, 2, 3, 5] as SensorCount[]).map((n) => ({ value: n, label: `${n} ${n === 1 ? "sensor" : "sensores"}` }))}
          />
          <RangeField label="Posição da linha" value={s.line} min={-RANGE} max={RANGE} step={0.1} onChange={setLine} format={fmtCm} hint="Positivo = linha à direita do centro do robô." />
          <div className="flex flex-wrap gap-2">
            <Button tone="outline" size="sm" iconLeft={<ChevronLeft size={14} />} onClick={() => setLine(s.line - 0.5)}>
              Mover para esquerda
            </Button>
            <Button tone="outline" size="sm" iconRight={<ChevronRight size={14} />} onClick={() => setLine(s.line + 0.5)}>
              Mover para direita
            </Button>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
            Simular cruzamento
            <ToolToggle size="sm" checked={s.crossing} onChange={(e) => setS({ ...s, crossing: e.target.checked })} />
          </label>
          <dl>
            <Readout label="Padrão de leitura" value={<span aria-label={r.digital.map((d) => (d ? "preto" : "branco")).join(", ")}>{pattern}</span>} />
            <Readout label="Posição estimada" value={r.position === null ? "—" : fmtCm(r.position)} />
            <Readout label="Correção" value={r.correction} tone="info" />
            <Readout label="Estado" value={BENCH_STATUS_LABEL[r.status]} tone={statusTone} />
          </dl>
        </div>
      }
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} 200`}
        role="img"
        aria-labelledby="arr-t arr-d"
        className="h-auto w-full touch-none select-none"
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e);
        }}
        onPointerMove={(e) => dragging.current && fromPointer(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <title id="arr-t">Sensores sobre a linha</title>
        <desc id="arr-d">{`${s.count} sensores, linha em ${fmtCm(s.line)}. ${BENCH_STATUS_LABEL[r.status]}: ${r.correction}.`}</desc>
        {/* chão branco real */}
        <rect x="0" y="0" width={W} height="200" rx="12" fill="#f7f6f2" />
        <rect x={CX + s.line * K - (BENCH_LINE_WIDTH * K) / 2} y="0" width={BENCH_LINE_WIDTH * K} height="200" fill="#141210" className="cursor-ew-resize" />
        {s.crossing && <rect x="0" y="86" width={W} height={BENCH_LINE_WIDTH * K} fill="#141210" />}
        {/* corpo do robô */}
        <rect x={CX - 100} y="70" width="200" height="60" rx="10" fill="var(--color-primary)" fillOpacity="0.18" stroke="#cf2a2a" strokeWidth="2" strokeDasharray="5 4" />
        <line x1={CX} x2={CX} y1="60" y2="140" stroke="#1e459f" strokeWidth="1.5" strokeDasharray="3 3" />
        <text x={CX + 4} y="152" fontSize="9" fontFamily="ui-monospace, monospace" fill="#1e459f">centro</text>
        {positions.map((p, i) => {
          const on = r.digital[i];
          return (
            <g key={`${s.count}-${p}`} transform={`translate(${CX + p * K} 100)`}>
              <circle r="11" fill={on ? "#fabd32" : "#ffffff"} stroke="#1b150f" strokeWidth="2" />
              <text textAnchor="middle" dy="4" fontSize="10" fontWeight="800" fill="#1b150f">{on ? "P" : "B"}</text>
              <rect x="-11" y="16" width="22" height="4" rx="2" fill="#e9e6dd" />
              <rect x="-11" y="16" width={22 * r.values[i]} height="4" rx="2" fill="#1b150f" />
            </g>
          );
        })}
        <rect x="6" y="176" width="210" height="18" rx="4" fill="#f7f6f2" fillOpacity="0.92" />
        <text x="12" y="189" fontSize="10" fontFamily="ui-monospace, monospace" fill="#1b150f" fillOpacity="0.75">
          {`linha ${fmtCm(s.line)} · P = preto, B = branco`}
        </text>
      </svg>
    </LabFrame>
  );
}

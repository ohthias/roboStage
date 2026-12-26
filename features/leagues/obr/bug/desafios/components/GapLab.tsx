"use client";

import { useState } from "react";
import { Pause, Play, StepForward } from "lucide-react";
import { Button } from "@robostage/stageui/core/Button";
import { ChoiceGroup, LabFrame, RangeField, Readout } from "@/features/leagues/obr/bug/shared/components/ui";
import { useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";
import { CAPTURE_HALF_WIDTH_CM, clampGapLength, distanceInTime, gapOutcome, isOfficialGap, maxGap, SEARCH_SWEEP_CM } from "../lib/gap";
import { SPECS, type Level } from "../lib/rules-2026";
import { ToolToggle } from "@/components/kit";

const INITIAL = { level: 1 as Level, length: 12, angle: 6, speed: 1, extra: false };
const V_REF = 20; // cm/s na velocidade relativa 1 (hipótese)
const K = 4; // px por cm
const LEAD = 10; // cm de linha antes da lacuna (mínimo do manual: 5)
const AFTER = 18;

type Phase = "detected" | "lost" | "search" | "found" | "failed";
const PHASE_LABEL: Record<Phase, string> = {
  detected: "Linha detectada",
  lost: "Linha perdida",
  search: "Busca limitada",
  found: "Linha reencontrada",
  failed: "Busca encerrada sem a linha",
};

const fmt = (v: number, d = 1) => v.toFixed(d).replace(".", ",");

export function GapLab() {
  const [s, setS] = useState(INITIAL);
  const [t, setT] = useState(0); // 0…1 da animação
  const [playing, setPlaying] = useState(false);
  const length = clampGapLength(s.length, s.level, s.extra);
  const out = gapOutcome(length, s.angle);
  const total = LEAD + length + AFTER;

  const { ref } = useLoop<HTMLDivElement>(playing, (dt) => {
    setT((x) => {
      const n = Math.min(1, x + (dt * s.speed * V_REF) / total / 1.6);
      if (n >= 1) setPlaying(false);
      return n;
    });
  });

  // posição ao longo de x (cm) e desvio lateral até o fim da lacuna
  const x = t * total;
  const theta = (s.angle * Math.PI) / 180;
  const inGapDist = Math.max(0, Math.min(x - LEAD, length + AFTER));
  let lateral = x <= LEAD ? 0 : inGapDist * Math.tan(theta);
  let phase: Phase = x <= LEAD ? "detected" : x <= LEAD + length ? "lost" : "detected";
  if (x > LEAD + length) {
    if (out.result === "found") {
      phase = "found";
      lateral = out.offsetCm * Math.max(0, 1 - (x - LEAD - length) / 6);
    } else if (out.result === "search") {
      const k = Math.min(1, (x - LEAD - length) / AFTER);
      phase = k < 0.6 ? "search" : "found";
      lateral = out.offsetCm * (1 - k);
    } else {
      phase = x - LEAD - length < AFTER * 0.6 ? "search" : "failed";
    }
  }
  const finalPhase: Phase = out.result === "lost" ? "failed" : "found";
  const H = 120;
  const cy = H / 2;
  const X = (cm: number) => 10 + cm * K;
  const Y = (cm: number) => cy - cm * K;
  const pts = Array.from({ length: 40 }, (_, i) => {
    const xx = (i / 39) * (LEAD + length);
    return `${X(xx).toFixed(1)},${Y(xx <= LEAD ? 0 : (xx - LEAD) * Math.tan(theta)).toFixed(1)}`;
  }).join(" ");

  const reset = () => {
    setPlaying(false);
    setT(0);
  };

  return (
    <LabFrame
      title="Atravesse a lacuna"
      objective="Selecione o nível, altere o comprimento do gap e o desvio angular de entrada. Observe onde a projeção da trajetória encontra o final do trecho."
      onReset={() => {
        setS(INITIAL);
        reset();
      }}
      legend={`Modelo geométrico idealizado, sem escorregamento real. Desvio lateral d = L · tan(θ); o robô "reencontra" a linha se |d| ≤ ${CAPTURE_HALF_WIDTH_CM} cm e a busca limitada varre mais ${SEARCH_SWEEP_CM} cm para cada lado. Velocidade 1 = ${V_REF} cm/s (hipótese).`}
      status={
        <div className="text-sm" aria-live="polite">
          <p className="font-semibold">Resultado no modelo: {PHASE_LABEL[finalPhase]}.</p>
          {s.extra && !isOfficialGap(length, s.level) && <p className="font-semibold text-warning">Treino extra: este comprimento passa do máximo do Nível {s.level} ({maxGap(s.level)} cm) e não aparece na arena oficial.</p>}
        </div>
      }
      controls={
        <div ref={ref} className="space-y-4">
          <ChoiceGroup<Level>
            label="Nível"
            value={s.level}
            onChange={(v) => {
              setS({ ...s, level: v, length: clampGapLength(s.length, v, s.extra) });
              reset();
            }}
            options={[
              { value: 1, label: "Nível 1" },
              { value: 2, label: "Nível 2" },
            ]}
          />
          <RangeField label="Comprimento da lacuna (cm)" value={length} min={0} max={s.extra ? maxGap(s.level) * 2 : maxGap(s.level)} step={1} onChange={(v) => { setS({ ...s, length: v }); reset(); }} format={(v) => `${v} cm`} hint={`Máximo oficial: ${maxGap(s.level)} cm; trecho reto anterior ≥ ${SPECS.gap.minLeadCm} cm.`} />
          <RangeField label="Desvio angular (°)" value={s.angle} min={-30} max={30} step={1} onChange={(v) => { setS({ ...s, angle: v }); reset(); }} format={(v) => `${v}°`} tone="secondary" />
          <RangeField label="Velocidade relativa" value={s.speed} min={0.5} max={2} step={0.25} onChange={(v) => setS({ ...s, speed: v })} format={(v) => `${fmt(v, 2)}×`} tone="accent" />
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
            Modo treino extra (acima do máximo)
            <ToolToggle size="sm" tone="warning" checked={s.extra} onChange={(e) => { setS({ ...s, extra: e.target.checked, length: clampGapLength(s.length, s.level, e.target.checked) }); reset(); }} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button tone="ink" size="sm" iconLeft={playing ? <Pause size={14} /> : <Play size={14} />} aria-pressed={playing} onClick={() => { if (!playing && t >= 1) setT(0); setPlaying(!playing); }}>
              {playing ? "Pausar" : "Reproduzir"}
            </Button>
            <Button tone="outline" size="sm" iconLeft={<StepForward size={14} />} disabled={playing || t >= 1} onClick={() => setT((v) => Math.min(1, v + 0.1))}>
              Passo a passo
            </Button>
          </div>
          <dl>
            <Readout label="Desvio ao fim da lacuna" value={`${fmt(out.offsetCm)} cm`} tone={out.result === "found" ? "ok" : out.result === "search" ? "warn" : "bad"} />
            <Readout label="Se avançasse 1 s (Sam)" value={`${fmt(distanceInTime(V_REF * s.speed, 1))} cm`} />
            <Readout label="Estado" value={PHASE_LABEL[phase]} tone="info" />
          </dl>
        </div>
      }
    >
      <svg viewBox={`0 0 ${X(LEAD + maxGap(s.level) * (s.extra ? 2 : 1) + AFTER) + 10} ${H}`} role="img" aria-labelledby="gap-t gap-d" className="h-auto w-full rounded-xl bg-[#fbfaf6]">
        <title id="gap-t">Lacuna vista de cima</title>
        <desc id="gap-d">{`Lacuna de ${length} cm, desvio de ${s.angle}°. Desvio lateral previsto de ${fmt(out.offsetCm)} cm. ${PHASE_LABEL[finalPhase]}.`}</desc>
        {/* faixa de captura no fim da lacuna */}
        <rect x={X(LEAD + length)} y={Y(CAPTURE_HALF_WIDTH_CM + SEARCH_SWEEP_CM)} width={AFTER * K} height={(CAPTURE_HALF_WIDTH_CM + SEARCH_SWEEP_CM) * 2 * K} fill="#fabd32" opacity={0.15} />
        <rect x={X(LEAD + length)} y={Y(CAPTURE_HALF_WIDTH_CM)} width={AFTER * K} height={CAPTURE_HALF_WIDTH_CM * 2 * K} fill="#4f7a2a" opacity={0.15} />
        <rect x={X(0)} y={cy - 0.8 * K} width={LEAD * K} height={1.6 * K} fill="#141210" />
        <rect x={X(LEAD + length)} y={cy - 0.8 * K} width={AFTER * K} height={1.6 * K} fill="#141210" />
        <path d={`M ${X(LEAD)} ${cy + 10} h ${length * K}`} stroke="#1e459f" strokeWidth={1.5} />
        <text x={X(LEAD)} y={cy + 22} fontSize={9} fill="#1e459f" fontFamily="ui-monospace, monospace">{`gap ${length} cm`}</text>
        <polyline points={pts} fill="none" stroke="#cf2a2a" strokeWidth={1.4} strokeDasharray="4 3" />
        <g transform={`translate(${X(x)} ${Y(lateral)}) rotate(${phase === "lost" ? -s.angle : 0})`}>
          <rect x={-18} y={-12} width={22} height={24} rx={3} fill="#cf2a2a" stroke="#141210" />
          <rect x={4} y={-12} width={4} height={24} fill={phase === "lost" || phase === "failed" ? "#8a8782" : "#fabd32"} />
        </g>
        <text x={8} y={14} fontSize={9} fill="#141210" fontFamily="ui-monospace, monospace">{PHASE_LABEL[phase]}</text>
      </svg>
    </LabFrame>
  );
}

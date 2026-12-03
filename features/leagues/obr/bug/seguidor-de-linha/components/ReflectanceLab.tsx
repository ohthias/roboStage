"use client";

import { useState } from "react";
import { PauseOffscreen } from "@/components/stage/core/Motion";
import { clamp } from "@/features/leagues/obr/bug/shared/lib/math";
import { ChoiceGroup, LabFrame, RangeField, Readout } from "@/features/leagues/obr/bug/shared/components/ui";

type Surface = "branco" | "cinza" | "preto";

const SURFACE = {
  branco: { label: "Branco", fill: "#f7f6f2", reflect: 0.9 },
  cinza: { label: "Cinza", fill: "#8a8782", reflect: 0.5 },
  preto: { label: "Preto", fill: "#141210", reflect: 0.1 },
} as const;

const INITIAL = { surface: "branco" as Surface, height: 2, ambient: 10 };

/** Nível qualitativo (sem números de um sensor real). */
function level(v: number) {
  if (v < 0.2) return "Muito baixo";
  if (v < 0.4) return "Baixo";
  if (v < 0.6) return "Médio";
  if (v < 0.8) return "Alto";
  return "Muito alto";
}

/**
 * Modelo qualitativo: a luz refletida cai com a altura (fora de uma faixa
 * próxima) e a luz ambiente soma um "fundo" que reduz o contraste.
 */
export function reflectanceModel(surface: Surface, height: number, ambient: number) {
  const r = SURFACE[surface].reflect;
  const heightFactor = height <= 2 ? 0.75 + height * 0.125 : 1 / (1 + (height - 2) * 0.55);
  const reflected = clamp(r * heightFactor, 0, 1);
  const amb = ambient / 100;
  const signal = clamp(reflected * (1 - amb * 0.5) + amb * 0.55, 0, 1);
  return { reflected, signal, ambient: amb };
}

export function ReflectanceLab() {
  const [s, setS] = useState(INITIAL);
  const m = reflectanceModel(s.surface, s.height, s.ambient);
  const surf = SURFACE[s.surface];
  const gap = 20 + s.height * 16; // distância sensor → superfície (px)
  const sensorY = 150 - gap;
  const contrast = reflectanceModel("branco", s.height, s.ambient).signal - reflectanceModel("preto", s.height, s.ambient).signal;

  return (
    <LabFrame
      title="Luz em movimento"
      objective="Selecione uma superfície e compare a intensidade relativa da luz refletida. Altere a altura e a interferência luminosa para perceber por que o posicionamento importa."
      onReset={() => setS(INITIAL)}
      legend="Representação qualitativa, não leitura de um TCRT5000 real."
      controls={
        <div className="space-y-5">
          <ChoiceGroup
            label="Superfície"
            value={s.surface}
            onChange={(v) => setS({ ...s, surface: v })}
            options={(Object.keys(SURFACE) as Surface[]).map((k) => ({ value: k, label: SURFACE[k].label }))}
          />
          <RangeField label="Altura relativa" value={s.height} min={1} max={5} step={0.5} onChange={(v) => setS({ ...s, height: v })} format={(v) => `${v.toLocaleString("pt-BR")} de 5`} />
          <RangeField label="Luz ambiente" value={s.ambient} min={0} max={100} step={5} onChange={(v) => setS({ ...s, ambient: v })} format={(v) => (v < 30 ? "Fraca" : v < 70 ? "Moderada" : "Forte")} tone="accent" />
          <dl>
            <Readout label="Luz emitida" value="Constante" />
            <Readout label="Luz refletida" value={level(m.reflected)} />
            <Readout label="Sinal relativo" value={level(m.signal)} tone="info" />
            <Readout label="Contraste branco × preto" value={level(contrast)} tone={contrast < 0.3 ? "warn" : "ok"} />
          </dl>
        </div>
      }
    >
      <PauseOffscreen>
      <svg viewBox="0 0 360 220" role="img" aria-labelledby="refl-t refl-d" className="h-auto w-full">
        <title id="refl-t">Sensor reflexivo sobre a superfície</title>
        <desc id="refl-d">
          {`Superfície ${surf.label.toLowerCase()}, altura ${s.height} de 5, luz ambiente ${s.ambient} por cento. Luz refletida ${level(m.reflected).toLowerCase()}; sinal relativo ${level(m.signal).toLowerCase()}.`}
        </desc>
        {/* luz ambiente */}
        {s.ambient > 0 &&
          [110, 250, 330].map((x, i) => (
            <g key={x} opacity={m.ambient}>
              <circle cx={x} cy={18} r={8} fill="#fabd32" />
              <path d={`M ${x} 30 L ${x + (i - 1) * 20} 140`} stroke="#fabd32" strokeWidth="2" strokeDasharray="3 5" />
            </g>
          ))}
        {/* superfície */}
        <rect x="20" y="150" width="320" height="50" rx="6" fill={surf.fill} stroke="#1b150f" strokeOpacity="0.3" />
        <text x="30" y="190" fontSize="11" fontFamily="ui-monospace, monospace" fill={s.surface === "branco" ? "#1b150f" : "#f3ecdc"}>
          superfície: {surf.label.toLowerCase()}
        </text>
        {/* sensor */}
        <g transform={`translate(130 ${sensorY - 34})`}>
          <rect width="100" height="34" rx="4" fill="#1e459f" />
          <circle cx="28" cy="34" r="9" fill="#e9e6dd" stroke="#1b150f" />
          <circle cx="72" cy="34" r="9" fill="#1b150f" stroke="#e9e6dd" />
          <text x="30" y="-6" textAnchor="end" fontSize="10" fontFamily="ui-monospace, monospace" fill="currentColor">LED IR</text>
          <text x="70" y="-6" textAnchor="start" fontSize="10" fontFamily="ui-monospace, monospace" fill="currentColor">receptor</text>
        </g>
        {/* raio emitido */}
        <line x1="158" y1={sensorY + 6} x2="180" y2="150" stroke="var(--color-primary)" strokeWidth="4" strokeLinecap="round" className="bug-ray" />
        {/* raio refletido: espessura e opacidade pela intensidade */}
        <line
          x1="180"
          y1="150"
          x2="202"
          y2={sensorY + 6}
          stroke="var(--color-primary)"
          strokeWidth={1 + m.reflected * 5}
          strokeOpacity={0.15 + m.reflected * 0.85}
          strokeLinecap="round"
          strokeDasharray={m.reflected < 0.25 ? "2 6" : undefined}
          className="bug-ray"
        />
        {/* barra de sinal */}
        <g transform="translate(24 36)">
          <text x="0" y="-6" fontSize="10" fontFamily="ui-monospace, monospace" fill="currentColor">sinal</text>
          <rect width="18" height="90" rx="3" fill="none" stroke="currentColor" strokeOpacity="0.35" />
          <rect y={90 - m.signal * 90} width="18" height={m.signal * 90} rx="3" fill="var(--color-secondary)" />
          <text x="24" y={94 - m.signal * 90} fontSize="10" fill="currentColor">{level(m.signal)}</text>
        </g>
      </svg>
      </PauseOffscreen>
    </LabFrame>
  );
}

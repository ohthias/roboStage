"use client";

import { useState } from "react";
import { dutyToPwm8, squareWave } from "@/features/leagues/obr/bug/seguidor-de-linha/lib/pwm";
import { LabFrame, RangeField, Readout } from "@/features/leagues/obr/bug/shared/components/ui";

const CYCLES = 4;
const W = 340;
const HIGH = 30;
const LOW = 130;
const INITIAL = 50;

const pct = (v: number) => `${v.toLocaleString("pt-BR")}%`;

export function PwmLab() {
  const [duty, setDuty] = useState(INITIAL);
  const pwm = dutyToPwm8(duty);
  const points = squareWave(duty, CYCLES, W, HIGH, LOW);

  return (
    <LabFrame
      title="Desenhando pulsos"
      objective="Arraste o controle e observe a largura dos pulsos."
      onReset={() => setDuty(INITIAL)}
      legend="Em 0% o sinal fica baixo; em 100% fica alto. O valor de 8 bits é arredondado; ele não garante uma velocidade real do motor."
      controls={
        <div className="space-y-5">
          <RangeField label="Ciclo de trabalho" value={duty} min={0} max={100} step={1} onChange={setDuty} format={pct} />
          <dl>
            <Readout label="PWM (0–255)" value={pwm} tone="info" />
            <Readout label="Tempo ligado" value={`${pct(duty)} do período`} />
            <Readout label="Tempo desligado" value={`${pct(100 - duty)} do período`} />
          </dl>
          <p className="font-mono text-[11px] leading-5 text-base-content/60">
            analogWrite(pino, {pwm});
          </p>
        </div>
      }
    >
      <svg viewBox={`-10 0 ${W + 20} 170`} role="img" aria-labelledby="pwm-t pwm-d" className="h-auto w-full rounded-xl bg-[#16130f]">
        <title id="pwm-t">Osciloscópio didático</title>
        <desc id="pwm-d">{`Onda quadrada com ciclo de trabalho de ${duty} por cento, equivalente ao valor ${pwm} em 8 bits.`}</desc>
        {[0, 1, 2, 3, 4].map((i) => (
          <line key={i} x1={(i * W) / CYCLES} x2={(i * W) / CYCLES} y1="16" y2="146" stroke="#f3ecdc" strokeOpacity="0.12" strokeDasharray="3 4" />
        ))}
        <line x1="0" x2={W} y1={HIGH} y2={HIGH} stroke="#f3ecdc" strokeOpacity="0.15" />
        <line x1="0" x2={W} y1={LOW} y2={LOW} stroke="#f3ecdc" strokeOpacity="0.15" />
        <text x="2" y={HIGH - 6} fontSize="10" fill="#f3ecdc" opacity="0.7" fontFamily="ui-monospace, monospace">HIGH</text>
        <text x="2" y={LOW + 14} fontSize="10" fill="#f3ecdc" opacity="0.7" fontFamily="ui-monospace, monospace">LOW</text>
        <polyline points={points.join(" ")} fill="none" stroke="#fabd32" strokeWidth="3" strokeLinejoin="miter" />
        {duty > 0 && duty < 100 && (
          <g>
            <line x1="0" x2={(duty / 100) * (W / CYCLES)} y1={HIGH + 12} y2={HIGH + 12} stroke="#9be15d" strokeWidth="2" />
            <text x="4" y={HIGH + 26} fontSize="10" fill="#9be15d" fontFamily="ui-monospace, monospace">ligado</text>
          </g>
        )}
        <text x={W} y="162" textAnchor="end" fontSize="10" fill="#f3ecdc" opacity="0.7" fontFamily="ui-monospace, monospace">
          {`duty ${duty}% · PWM ${pwm}`}
        </text>
      </svg>
    </LabFrame>
  );
}

"use client";

import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import {
  ADC_MAX,
  blackness,
  calibrationStatus,
  classify,
  CLASSIFICATION_FEEDBACK,
  LOW_CONTRAST_FEEDBACK,
  threshold,
} from "@/features/leagues/obr/bug/seguidor-de-linha/lib/sensors";
import { LabFrame, RangeField, Readout } from "@/features/leagues/obr/bug/shared/components/ui";

const INITIAL = { white: 180, black: 840, reading: 620 };
const X = (v: number) => 10 + (v / ADC_MAX) * 340;

export function CalibrationLab() {
  const [s, setS] = useState(INITIAL);
  const cal = { white: s.white, black: s.black };
  const status = calibrationStatus(cal);
  const cls = classify(s.reading, cal);
  const thr = threshold(cal);
  const norm = blackness(s.reading, cal);
  const inverted = s.black < s.white;
  const surfaceLabel = cls === "white" ? "Branco" : cls === "black" ? "Preto" : cls === "threshold" ? "No limiar" : "Indefinida";

  return (
    <LabFrame
      id="calibracao-lab"
      title="Calibre seu sensor"
      objective="Ajuste as referências e uma leitura simulada. O sistema compara a leitura com os dois valores de referência. Quanto mais próxima de uma referência, mais compatível com aquela superfície."
      onReset={() => setS(INITIAL)}
      legend="Valores fictícios na escala 0–1023 do analogRead(). A polaridade depende do circuito; não copie o limiar para o seu robô sem medir."
      status={
        <div className="space-y-1 text-sm" aria-live="polite">
          <p className="font-semibold">{CLASSIFICATION_FEEDBACK[cls]}</p>
          {status === "low-contrast" && <p className="font-semibold text-warning">{LOW_CONTRAST_FEEDBACK}</p>}
        </div>
      }
      controls={
        <div className="space-y-5">
          <RangeField label="Leitura no branco" value={s.white} min={0} max={ADC_MAX} onChange={(v) => setS({ ...s, white: v })} tone="secondary" />
          <RangeField label="Leitura no preto" value={s.black} min={0} max={ADC_MAX} onChange={(v) => setS({ ...s, black: v })} tone="secondary" />
          <RangeField label="Simular leitura" value={s.reading} min={0} max={ADC_MAX} onChange={(v) => setS({ ...s, reading: v })} />
          <Button tone="outline" size="sm" iconLeft={<ArrowLeftRight size={14} />} onClick={() => setS({ ...s, white: s.black, black: s.white })}>
            Inverter polaridade
          </Button>
          <dl>
            <Readout label="Limiar calculado" value={status === "invalid" ? "—" : thr.toLocaleString("pt-BR")} />
            <Readout label="Contraste entre referências" value={Math.abs(s.black - s.white)} tone={status === "ok" ? "ok" : "warn"} />
            <Readout label="Superfície identificada" value={surfaceLabel} tone={cls === "invalid" ? "bad" : "info"} />
            <Readout label="Normalizado (0 branco · 1 preto)" value={norm === null ? "—" : norm.toFixed(2).replace(".", ",")} />
          </dl>
        </div>
      }
    >
      <svg viewBox="0 0 360 150" role="img" aria-labelledby="cal-t cal-d" className="h-auto w-full">
        <title id="cal-t">Escala de leitura de 0 a 1023</title>
        <desc id="cal-d">{`Branco em ${s.white}, preto em ${s.black}, limiar em ${thr}, leitura simulada em ${s.reading}. ${CLASSIFICATION_FEEDBACK[cls]}`}</desc>
        <defs>
          <linearGradient id="cal-grad" x1={inverted ? "1" : "0"} x2={inverted ? "0" : "1"}>
            <stop offset="0" stopColor="#f7f6f2" />
            <stop offset="1" stopColor="#141210" />
          </linearGradient>
        </defs>
        <rect x="10" y="60" width="340" height="22" rx="4" fill="url(#cal-grad)" stroke="currentColor" strokeOpacity="0.25" />
        {[0, 256, 512, 768, 1023].map((v) => (
          <g key={v}>
            <line x1={X(v)} x2={X(v)} y1="82" y2="88" stroke="currentColor" strokeOpacity="0.4" />
            <text x={X(v)} y="100" textAnchor="middle" fontSize="9" fontFamily="ui-monospace, monospace" fill="currentColor" opacity="0.55">{v}</text>
          </g>
        ))}
        {/* referências */}
        <g>
          <line x1={X(s.white)} x2={X(s.white)} y1="50" y2="92" stroke="var(--color-secondary)" strokeWidth="2.5" />
          <text x={X(s.white)} y="44" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--color-secondary)">B {s.white}</text>
          <line x1={X(s.black)} x2={X(s.black)} y1="50" y2="92" stroke="var(--color-secondary)" strokeWidth="2.5" />
          <text x={X(s.black)} y="44" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--color-secondary)">P {s.black}</text>
        </g>
        {status !== "invalid" && (
          <g>
            <line x1={X(thr)} x2={X(thr)} y1="56" y2="86" stroke="var(--color-accent)" strokeWidth="2" strokeDasharray="3 3" />
            <text x={X(thr)} y="120" textAnchor="middle" fontSize="9" fontFamily="ui-monospace, monospace" fill="currentColor">limiar {thr}</text>
          </g>
        )}
        {/* leitura */}
        <g transform={`translate(${X(s.reading)} 0)`}>
          <path d="M 0 56 l -7 -12 h 14 z" fill="var(--color-primary)" />
          <text y="24" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--color-primary)">{s.reading}</text>
          <line y1="58" y2="84" stroke="var(--color-primary)" strokeWidth="2" />
        </g>
        <text x="10" y="142" fontSize="10" fontFamily="ui-monospace, monospace" fill="currentColor" opacity="0.6">
          {inverted ? "polaridade invertida: preto lê menos que branco" : "preto lê mais que branco neste circuito"}
        </text>
      </svg>
    </LabFrame>
  );
}

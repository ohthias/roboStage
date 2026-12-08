"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleDot, FlaskConical, RotateCcw, SkipForward } from "lucide-react";
import { InlineAlert, ToolBadge, ToolButton, ToolSwitch } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import type { DataSource, ReferenceSurface, SensorConfig } from "../types";
import { COLOR_SWATCH } from "../lib/classify";
import type { SensorCalibration } from "../lib/calibration";
import { CAPTURE_MS, useSensorCalibration, type CalibrationStep, type CalibrationSurface } from "../hooks/useSensorCalibration";
import type { ReadingListener } from "../hooks/useSensorReadings";
import { NumberField, fmtNum } from "./ui";

type Props = {
  sensors: SensorConfig[];
  surfaces: ReferenceSurface[];
  subscribe: (l: ReadingListener) => () => void;
  source: DataSource;
  receiving: boolean;
  /** No modo de demonstração: põe o chão simulado na superfície pedida. */
  onSimulateSurface?: (s: CalibrationSurface) => void;
  onApply: (next: { sensors: SensorConfig[]; surfaces: ReferenceSurface[] }) => void;
};

const STEPS: { id: CalibrationStep; label: string }[] = [
  { id: "white", label: "Branco" },
  { id: "black", label: "Preto" },
  { id: "green", label: "Verde (opcional)" },
  { id: "review", label: "Revisar e aplicar" },
];

const SURFACE_TEXT: Record<CalibrationSurface, { title: string; body: string }> = {
  white: { title: "Posicione todos os sensores sobre o branco", body: "Use o branco da pista, na mesma altura em que o robô anda. Deixe o robô parado durante a captura." },
  black: { title: "Agora, todos os sensores sobre o preto", body: "Use a fita preta da linha. Se ela for estreita, capture um sensor de cada vez movendo o robô e repita a captura até cobrir todos, ou use um pedaço maior de fita." },
  green: { title: "Opcional: sensores sobre o verde", body: "Use o marcador verde da arena. Serve para ver se o verde se distingue do preto e do branco nos seus sensores." },
};

const qualityBadge = (q: SensorCalibration["quality"]) =>
  q === "good" ? <ToolBadge tone="success">Boa</ToolBadge> : q === "weak" ? <ToolBadge tone="warning">Pouca folga</ToolBadge> : <ToolBadge tone="secondary">Não separa</ToolBadge>;

const stat = (s: { mean: number; std: number } | null) => (s ? `${fmtNum(s.mean, 0)} ± ${fmtNum(s.std, 1)}` : "—");

/** Calibração guiada: branco → preto → verde (opcional) → revisar → aplicar. */
export function CalibrationWizard({ sensors, surfaces, subscribe, source, receiving, onSimulateSurface, onApply }: Props) {
  const cal = useSensorCalibration({ sensors, subscribe });
  const [registerGreen, setRegisterGreen] = useState(true);
  const [applied, setApplied] = useState(false);
  const rgbOnly = sensors.length > 0 && sensors.every((s) => s.readingType === "rgb");

  const goto = (step: CalibrationStep) => {
    setApplied(false);
    cal.setStep(step);
  };

  if (cal.step === "intro") {
    return (
      <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
        <div className="space-y-2">
          <p className="text-[15px] font-bold">Calibre os sensores em três passos</p>
          <ol className="list-decimal space-y-1 pl-5 text-[13px] text-base-content/75">
            <li>Capture leituras com os sensores sobre o branco.</li>
            <li>Capture sobre o preto (e, se quiser, sobre o verde).</li>
            <li>Revise os limites calculados para cada sensor e aplique.</li>
          </ol>
          <p className="text-[12px] text-base-content/55">Cada captura junta cerca de {CAPTURE_MS / 1000} s de leituras para calcular média, variação e intervalo de cada sensor. A inversão é detectada sozinha.</p>
          {!receiving && (
            <InlineAlert type="warning">{source === "demo" ? "Volte para o teste: a demonstração precisa estar rodando." : "Conecte o robô (ou use a demonstração) antes de calibrar."}</InlineAlert>
          )}
        </div>
        <ToolButton variant="primary" size="md" iconRight={<ArrowRight />} onClick={() => goto("white")} disabled={!receiving}>
          Começar calibração
        </ToolButton>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <nav aria-label="Etapas da calibração">
        <ol className="flex flex-wrap items-center gap-1.5 text-[12px]">
          {STEPS.map((s, i) => {
            const done = s.id !== "review" && !!cal.captures[s.id as CalibrationSurface];
            const current = s.id === cal.step;
            return (
              <li key={s.id} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => goto(s.id)}
                  disabled={!!cal.progress}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                    current ? "border-primary bg-primary/10 text-primary" : "border-base-300 bg-base-100 text-base-content/70 hover:border-base-content/30",
                  )}
                >
                  <span className={cn("grid size-4 place-items-center rounded-full text-[10px]", done ? "bg-success text-success-content" : "bg-base-200")}>{done ? <Check size={10} /> : i + 1}</span>
                  {s.label}
                </button>
                {i < STEPS.length - 1 && <span aria-hidden className="h-px w-3 bg-base-300" />}
              </li>
            );
          })}
        </ol>
      </nav>

      {cal.error && (
        <InlineAlert type="warning" onClose={cal.clearError}>
          {cal.error}
        </InlineAlert>
      )}

      {cal.step !== "review" ? (
        (() => {
          const surface = cal.step as CalibrationSurface;
          const text = SURFACE_TEXT[surface];
          const captured = cal.captures[surface];
          const busy = cal.progress?.surface === surface;
          const next: CalibrationStep = surface === "white" ? "black" : surface === "black" ? "green" : "review";
          return (
            <div className="grid gap-4 md:grid-cols-[auto_1fr]">
              <span aria-hidden className="hidden size-24 rounded-xl border border-base-content/20 md:block" style={{ background: COLOR_SWATCH[surface] }} />
              <div className="space-y-3">
                <div>
                  <p className="text-[15px] font-bold">{text.title}</p>
                  <p className="mt-1 max-w-xl text-[13px] text-base-content/70">{text.body}</p>
                </div>
                {source === "demo" && onSimulateSurface && (
                  <ToolButton size="sm" icon={<FlaskConical />} onClick={() => onSimulateSurface(surface)}>
                    Simular chão {surface === "white" ? "branco" : surface === "black" ? "preto" : "verde"}
                  </ToolButton>
                )}
                {busy && cal.progress ? (
                  <div className="space-y-1" role="status" aria-live="polite">
                    <progress className="progress progress-primary h-2 w-full max-w-md" value={cal.progress.progress * 100} max={100} />
                    <p className="text-[12px] text-base-content/60">Capturando… {cal.progress.samples} leituras</p>
                  </div>
                ) : captured ? (
                  <InlineAlert type="success" title={`${captured.samples} leituras capturadas`}>
                    {rgbOnly ? "Média de cor guardada para cada sensor." : "Média e variação calculadas para cada sensor."}
                  </InlineAlert>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {busy ? (
                    <ToolButton onClick={cal.cancelCapture}>Cancelar</ToolButton>
                  ) : (
                    <ToolButton variant={captured ? "outline" : "primary"} icon={captured ? <RotateCcw /> : <CircleDot />} onClick={() => cal.capture(surface)} disabled={!receiving}>
                      {captured ? "Capturar de novo" : "Capturar amostra"}
                    </ToolButton>
                  )}
                  {surface !== "white" && (
                    <ToolButton variant="ghost" icon={<ArrowLeft />} onClick={() => goto(surface === "black" ? "white" : "black")} disabled={busy}>
                      Voltar
                    </ToolButton>
                  )}
                  {surface === "green" && !captured && (
                    <ToolButton variant="ghost" icon={<SkipForward />} onClick={() => goto("review")} disabled={busy}>
                      Pular verde
                    </ToolButton>
                  )}
                  {captured && (
                    <ToolButton variant="primary" iconRight={<ArrowRight />} onClick={() => goto(next)} disabled={busy}>
                      Continuar
                    </ToolButton>
                  )}
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        <ReviewStep
          sensors={sensors}
          results={cal.results}
          hasGreen={!!cal.captures.green}
          ready={!!cal.captures.white && !!cal.captures.black}
          registerGreen={registerGreen}
          onRegisterGreen={setRegisterGreen}
          onOverride={cal.setOverride}
          applied={applied}
          onBack={() => goto(cal.captures.green ? "green" : "black")}
          onRestart={() => {
            setApplied(false);
            cal.reset();
          }}
          onApply={() => {
            onApply(cal.buildApplied(surfaces, registerGreen));
            setApplied(true);
          }}
        />
      )}
    </div>
  );
}

function ReviewStep({
  sensors,
  results,
  hasGreen,
  ready,
  registerGreen,
  onRegisterGreen,
  onOverride,
  applied,
  onBack,
  onRestart,
  onApply,
}: {
  sensors: SensorConfig[];
  results: SensorCalibration[];
  hasGreen: boolean;
  ready: boolean;
  registerGreen: boolean;
  onRegisterGreen: (v: boolean) => void;
  onOverride: (id: string, patch: Partial<Pick<SensorCalibration, "invert" | "min" | "max" | "threshold" | "band">>) => void;
  applied: boolean;
  onBack: () => void;
  onRestart: () => void;
  onApply: () => void;
}) {
  if (!ready) {
    return (
      <InlineAlert type="info" title="Faltam capturas" action={<ToolButton onClick={onBack}>Voltar</ToolButton>}>
        Capture o branco e o preto para calcular os limites.
      </InlineAlert>
    );
  }
  const byId = new Map(sensors.map((s) => [s.id, s]));
  const warnings = results.flatMap((r) => r.warnings.map((w) => ({ name: byId.get(r.sensorId)?.name ?? "Sensor", w })));
  const anyBad = results.some((r) => r.quality === "bad");

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-base-300">
        <table className="w-full min-w-[820px] border-collapse text-[12px]">
          <thead className="bg-base-200/80 text-left text-[10px] uppercase tracking-wider text-base-content/55">
            <tr>
              <th className="px-2 py-2 font-semibold">Sensor</th>
              <th className="px-2 py-2 font-semibold">Branco (média ± σ)</th>
              <th className="px-2 py-2 font-semibold">Preto (média ± σ)</th>
              {hasGreen && <th className="px-2 py-2 font-semibold">Verde</th>}
              <th className="px-2 py-2 font-semibold">No escuro</th>
              <th className="px-2 py-2 font-semibold">Inverter</th>
              <th className="px-2 py-2 font-semibold">Mín.</th>
              <th className="px-2 py-2 font-semibold">Máx.</th>
              <th className="px-2 py-2 font-semibold">Limiar</th>
              <th className="px-2 py-2 font-semibold">Faixa ±</th>
              <th className="px-2 py-2 font-semibold">Separação</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const s = byId.get(r.sensorId);
              if (!s) return null;
              const missing = !r.white || !r.black;
              return (
                <tr key={r.sensorId} className="border-t border-base-300 align-middle">
                  <td className="px-2 py-1.5">
                    <span className="font-semibold">{s.name}</span> <span className="font-mono text-base-content/50">{s.port}</span>
                  </td>
                  <td className="px-2 py-1.5 font-mono tabular-nums">{stat(r.white)}</td>
                  <td className="px-2 py-1.5 font-mono tabular-nums">{stat(r.black)}</td>
                  {hasGreen && (
                    <td className="px-2 py-1.5 font-mono tabular-nums">
                      {stat(r.green)}
                      {r.greenOverlaps.length > 0 && (
                        <ToolBadge tone="warning" className="ml-1">
                          ambíguo
                        </ToolBadge>
                      )}
                    </td>
                  )}
                  <td className="px-2 py-1.5">{r.increasesOnDark == null ? "—" : r.increasesOnDark ? "Sobe" : "Desce"}</td>
                  <td className="px-2 py-1.5">
                    <input type="checkbox" className="toggle toggle-primary toggle-xs" checked={r.invert} disabled={missing} onChange={(e) => onOverride(r.sensorId, { invert: e.target.checked })} aria-label={`Inverter ${s.name}`} />
                  </td>
                  <td className="px-2 py-1.5">
                    <NumberField value={r.min} disabled={missing} onValue={(min) => onOverride(r.sensorId, { min })} className="h-7 w-20 font-mono" aria-label={`Mínimo de ${s.name}`} />
                  </td>
                  <td className="px-2 py-1.5">
                    <NumberField value={r.max} disabled={missing} onValue={(max) => onOverride(r.sensorId, { max })} className="h-7 w-20 font-mono" aria-label={`Máximo de ${s.name}`} />
                  </td>
                  <td className="px-2 py-1.5">
                    <NumberField value={r.threshold} min={0} max={100} suffix="%" disabled={missing} onValue={(threshold) => onOverride(r.sensorId, { threshold })} className="h-7 w-20 font-mono" aria-label={`Limiar de ${s.name}`} />
                  </td>
                  <td className="px-2 py-1.5">
                    <NumberField value={r.band} min={0} max={50} suffix="%" disabled={missing} onValue={(band) => onOverride(r.sensorId, { band })} className="h-7 w-20 font-mono" aria-label={`Faixa intermediária de ${s.name}`} />
                  </td>
                  <td className="px-2 py-1.5">{missing ? <ToolBadge>Sem amostras</ToolBadge> : qualityBadge(r.quality)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {warnings.length > 0 && (
        <InlineAlert type={anyBad ? "error" : "warning"} title={anyBad ? "Há superfícies que não podem ser diferenciadas com confiabilidade" : "Atenção"}>
          <ul className="list-disc space-y-0.5 pl-4 text-[12px]">
            {warnings.map((x, i) => (
              <li key={i}>
                <strong>{x.name}:</strong> {x.w}
              </li>
            ))}
          </ul>
        </InlineAlert>
      )}

      {hasGreen && <ToolSwitch label="Cadastrar o verde como superfície de referência (identificação estimada)" checked={registerGreen} onChange={onRegisterGreen} className="max-w-xl" />}

      {applied && <InlineAlert type="success" title="Calibração aplicada">Limiares, faixas e inversões foram atualizados e salvos neste navegador.</InlineAlert>}

      <div className="flex flex-wrap gap-2">
        <ToolButton variant="ghost" icon={<ArrowLeft />} onClick={onBack}>
          Voltar
        </ToolButton>
        <ToolButton icon={<RotateCcw />} onClick={onRestart}>
          Recomeçar
        </ToolButton>
        <ToolButton variant="primary" icon={<Check />} onClick={onApply}>
          {applied ? "Aplicar de novo" : "Aplicar configurações sugeridas"}
        </ToolButton>
      </div>
    </div>
  );
}

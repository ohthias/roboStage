"use client";

import { useState } from "react";
import { Flag, Octagon, RotateCcw, SkipForward, TriangleAlert, Zap } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { cn } from "@/components/stage/lib";
import { LabFrame, RangeField, Readout } from "@/features/leagues/obr/bug/shared/components/ui";
import { useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";
import { canSkip, newTimeline, reachCheckpoint, registerFailure, skipSegment, timelinePoints, type Timeline } from "../lib/checkpoints";
import { finishOutcome } from "../lib/finish";
import { checkpointRate, finishBonus, SPECS } from "../lib/rules-2026";
import { roundScore, type RoundInput } from "../lib/score";

const fmt = (v: number, d = 2) => v.toFixed(d).replace(".", ",");

/* ===================================================== LINHA DO TEMPO */

export function CheckpointTimeline() {
  const [tiles, setTiles] = useState(4);
  const [tl, setTl] = useState<Timeline>(() => newTimeline([4, 4, 4]));
  const seg = tl.segments[tl.current];
  const finished = tl.current >= tl.segments.length;

  return (
    <LabFrame
      title="Linha do tempo da rodada"
      objective="Altere a quantidade de ladrilhos e simule tentativas fracassadas ou um checkpoint alcançado. Observe o total do segmento e a quantidade de falhas acumuladas."
      onReset={() => {
        setTiles(4);
        setTl(newTimeline([4, 4, 4]));
      }}
      legend="Exemplo didático com três segmentos; não inclui perigos nem chegada. A quantidade de ladrilhos é informada, não deduzida da geometria. Manual 2026 v1.0, pp. 26 e 44–47."
      status={
        <p className="text-sm" aria-live="polite">
          Uma falha modifica a tentativa, mas não permite ganhar novamente pontos de perigos já pontuados na mesma direção. Alcançar o checkpoint na primeira
          tentativa é mais vantajoso que repetir o trecho.
        </p>
      }
      controls={
        <div className="space-y-4">
          <RangeField
            label="Ladrilhos do segmento"
            value={seg?.tiles ?? tiles}
            min={1}
            max={8}
            onChange={(v) => {
              setTiles(v);
              if (!finished && seg.attempt === 1 && seg.status === "open") setTl({ ...tl, segments: tl.segments.map((x, i) => (i === tl.current ? { ...x, tiles: v } : x)) });
            }}
            format={(v) => `${v} ladrilhos`}
            hint="Ajustável enquanto o segmento está na 1ª tentativa."
          />
          <div className="grid grid-cols-1 gap-1.5">
            <Button tone="warning" size="sm" iconLeft={<TriangleAlert size={12} />} disabled={finished} onClick={() => setTl(registerFailure(tl))}>
              Registrar falha
            </Button>
            <Button tone="success" size="sm" iconLeft={<Flag size={12} />} disabled={finished} onClick={() => setTl(reachCheckpoint(tl))}>
              Alcançar checkpoint
            </Button>
            <Button tone="outline" size="sm" iconLeft={<SkipForward size={12} />} disabled={!canSkip(tl)} onClick={() => setTl(skipSegment(tl))}>
              Próximo segmento
            </Button>
            <Button tone="ghost" size="sm" iconLeft={<RotateCcw size={12} />} onClick={() => setTl(newTimeline([tiles, 4, 4]))}>
              Reiniciar exemplo
            </Button>
          </div>
          <dl>
            <Readout label="Tentativa atual" value={finished ? "—" : `${seg.attempt}ª (${checkpointRate(seg.attempt)} por ladrilho)`} />
            <Readout label="Falhas acumuladas" value={tl.failures} tone={tl.failures ? "warn" : undefined} />
            <Readout label="Pontos (partida + checkpoints)" value={timelinePoints(tl)} tone="info" />
          </dl>
        </div>
      }
    >
      <ol className="flex flex-wrap items-stretch gap-2" aria-label="Segmentos">
        <li className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/50 px-3 py-2 text-xs">
          <span className="block font-black">Partida</span>+5
        </li>
        {tl.segments.map((x, i) => (
          <li
            key={i}
            className={cn(
              "min-w-28 flex-1 rounded-tl-xl rounded-br-xl border px-3 py-2 text-xs",
              x.status === "reached" ? "border-success bg-success/10" : x.status === "skipped" ? "border-dashed border-base-300 opacity-60" : i === tl.current ? "border-primary bg-primary/5" : "border-base-300",
            )}
          >
            <span className="block font-black">Segmento {i + 1}</span>
            <span className="block">{x.tiles} ladrilhos · {x.attempt}ª tentativa</span>
            <span className="block font-mono">{x.status === "reached" ? `+${x.points}` : x.status === "skipped" ? "pulado (0)" : i === tl.current ? "em andamento" : "aguardando"}</span>
          </li>
        ))}
      </ol>
      <ul className="mt-4 max-h-40 space-y-1 overflow-y-auto text-xs text-base-content/75" aria-label="Registro da rodada">
        {tl.log.map((l) => (
          <li key={l.t} className="border-l-2 border-base-300 pl-2">{l.text}</li>
        ))}
      </ul>
    </LabFrame>
  );
}

/* ========================================================== CHEGADA */

type FinishMode = "idle" | "stopping" | "moved" | "passed";

export function FinishLab() {
  const [failures, setFailures] = useState(2);
  const [mode, setMode] = useState<FinishMode>("idle");
  const [stopped, setStopped] = useState(0);
  const running = mode === "stopping" && stopped < SPECS.finish.stopSeconds;
  const { ref } = useLoop<HTMLDivElement>(running, (dt) => setStopped((s) => Math.min(SPECS.finish.stopSeconds, s + dt)));
  const out = finishOutcome({ stoppedSeconds: stopped, moved: mode === "moved", passed: mode === "passed", failures });
  const robotX = mode === "passed" ? 300 : mode === "idle" ? 60 : 170;

  return (
    <LabFrame
      title="Cinco segundos"
      objective="Observe a aproximação do robô à faixa. Escolha uma decisão e acompanhe o cronômetro de imobilidade."
      onReset={() => {
        setFailures(2);
        setMode("idle");
        setStopped(0);
      }}
      legend={`Bônus = máximo entre zero e (60 − 5 × falhas), só com chegada válida. Faixa de ${SPECS.finish.stripeWidthMm} mm × ${SPECS.finish.stripeLengthMm} mm (manual, p. 37).`}
      status={<p className="text-sm font-semibold" aria-live="polite">{out.message || (mode === "stopping" ? "Robô parado sobre a faixa…" : "Escolha uma decisão.")}</p>}
      controls={
        <div ref={ref} className="space-y-4">
          <RangeField label="Falhas acumuladas" value={failures} min={0} max={14} onChange={setFailures} />
          <div className="grid grid-cols-1 gap-1.5">
            <Button tone="success" size="sm" iconLeft={<Octagon size={14} />} onClick={() => { setStopped(0); setMode("stopping"); }}>
              Parar na faixa
            </Button>
            <Button tone="warning" size="sm" iconLeft={<Zap size={14} />} onClick={() => { setStopped(0); setMode("passed"); }}>
              Passar direto
            </Button>
            <Button tone="outline" size="sm" disabled={mode !== "stopping" || stopped >= SPECS.finish.stopSeconds} onClick={() => setMode("moved")}>
              Interromper parada
            </Button>
          </div>
          <dl>
            <Readout label="Imóvel há" value={`${fmt(stopped, 1)} s / 5 s`} />
            <Readout label="Bônus se válida" value={finishBonus(failures, true)} />
            <Readout label="Bônus obtido" value={out.bonus} tone={out.valid ? "ok" : undefined} />
          </dl>
        </div>
      }
    >
      <svg viewBox="0 0 360 140" role="img" aria-labelledby="fin-t fin-d" className="h-auto w-full rounded-xl bg-[#fbfaf6]">
        <title id="fin-t">Chegada com faixa vermelha (vista superior)</title>
        <desc id="fin-d">{`Robô ${mode === "passed" ? "passou direto pela faixa" : mode === "idle" ? "se aproximando" : `sobre a faixa, parado há ${fmt(stopped, 1)} segundos`}.`}</desc>
        <rect x="0" y="62" width="360" height="6" fill="#141210" />
        <rect x="176" y="10" width="8" height="120" fill="#d32f2f" />
        <text x="190" y="22" fontSize="9" fill="#d32f2f" fontFamily="ui-monospace, monospace">faixa vermelha</text>
        <g transform={`translate(${robotX} 65)`} style={{ transition: "transform 900ms ease-out" }}>
          <rect x="-26" y="-20" width="36" height="40" rx="5" fill="#cf2a2a" stroke="#141210" />
          <rect x="8" y="-16" width="6" height="32" fill="#141210" />
        </g>
        <g transform="translate(300 110)">
          <circle r="22" fill="none" stroke="#e9e6dd" strokeWidth="6" />
          <circle r="22" fill="none" stroke={out.valid ? "#4f7a2a" : "#1e459f"} strokeWidth="6" strokeDasharray={`${(stopped / 5) * 138} 138`} transform="rotate(-90)" />
          <text textAnchor="middle" dy="4" fontSize="11" fontWeight="800" fill="#141210">{fmt(stopped, 1)}s</text>
        </g>
      </svg>
    </LabFrame>
  );
}

/* ======================================================== PONTUAÇÃO */

const SCORE0: RoundInput = { path: 100, failures: 2, finishValid: true, livesValid: 2, deadValid: true, surpriseValid: false };

export function RoundScoreLab() {
  const [i, setI] = useState<RoundInput>(SCORE0);
  const r = roundScore(i);
  const set = (p: Partial<RoundInput>) => {
    const next = { ...i, ...p };
    if (next.livesValid < 2) next.deadValid = false; // morta só depois de ambas as vivas
    setI(next);
  };

  return (
    <LabFrame
      title="O valor das suas decisões"
      objective="Experimente alterar a pontuação de percurso, as falhas, a chegada e os resgates válidos."
      onReset={() => setI(SCORE0)}
      legend="A calculadora ensina a relação entre parcelas e multiplicadores. Não valida todas as condições de arbitragem e não substitui o sistema oficial. Cálculo em inteiros, arredondado para cima."
      status={<p className="text-sm" aria-live="polite">{`(${r.path} + ${r.finish}) × ${fmt(r.multiplier, 3)} = ${fmt(r.raw, 3)} → ${r.total} pontos`}</p>}
      controls={
        <div className="space-y-4">
          <RangeField label="Pontos de trajeto (incluindo partida e checkpoints)" value={i.path} min={0} max={400} step={5} onChange={(v) => set({ path: v })} />
          <RangeField label="Número de falhas" value={i.failures} min={0} max={14} onChange={(v) => set({ failures: v })} tone="secondary" />
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
            Chegada válida
            <input type="checkbox" className="toggle toggle-sm toggle-primary" checked={i.finishValid} onChange={(e) => set({ finishValid: e.target.checked })} />
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Vivas resgatadas corretamente</legend>
            <div className="flex gap-1.5">
              {[0, 1, 2].map((n) => (
                <button key={n} type="button" aria-pressed={i.livesValid === n} onClick={() => set({ livesValid: n })} className={cn("min-h-9 min-w-11 rounded-tl-lg rounded-br-lg border px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-primary", i.livesValid === n ? "border-base-content bg-base-content text-base-100" : "border-base-300")}>
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
          <label className={cn("flex items-center justify-between gap-3 text-sm font-semibold", i.livesValid < 2 ? "cursor-not-allowed opacity-50" : "cursor-pointer")}>
            Morta entregue corretamente após ambas as vivas
            <input type="checkbox" className="toggle toggle-sm toggle-primary" disabled={i.livesValid < 2} checked={i.deadValid} onChange={(e) => set({ deadValid: e.target.checked })} />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
            Desafio Surpresa validado
            <input type="checkbox" className="toggle toggle-sm toggle-accent" checked={i.surpriseValid} onChange={(e) => set({ surpriseValid: e.target.checked })} />
          </label>
        </div>
      }
    >
      <dl className="grid gap-x-6 sm:grid-cols-2">
        <Readout label="Pontos de trajeto" value={r.path} />
        <Readout label="Bônus de chegada" value={r.finish} />
        <Readout label="Multiplicador de resgate" value={`×${fmt(r.rescueMultiplier, 3)}`} />
        <Readout label="Multiplicador surpresa" value={`×${fmt(r.surpriseMultiplier, 1)}`} />
        <Readout label="Resultado antes do arredondamento" value={fmt(r.raw, 3)} />
        <Readout label="Pontuação final" value={r.total} tone="info" />
      </dl>
      <p className="mt-4 text-xs text-base-content/65">Fatores aplicados: {r.factors.length ? r.factors.join(" · ") : "nenhum (×1)"}.</p>
      <div className="mt-4 rounded-tl-xl rounded-br-xl border border-dashed border-base-300 p-4 text-sm">
        <p className="font-black">Exemplo didático</p>
        <p className="mt-1 text-base-content/75">100 pontos de trajeto, duas falhas, chegada válida, duas vítimas vivas e uma morta resgatadas corretamente na ordem exigida, sem Desafio Surpresa.</p>
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-base-content/75">
          <li>Chegada: 60 − 2×5 = 50.</li>
          <li>Base: 100 + 50 = 150.</li>
          <li>Multiplicador: 2,197.</li>
          <li>Resultado: 329,55, arredondado para 330 pontos.</li>
          <li>Se também houver Desafio Surpresa validado: 494,325, arredondado para 495 pontos.</li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button tone="outline" size="xs" onClick={() => setI(SCORE0)}>Carregar exemplo (330)</Button>
          <Button tone="outline" size="xs" onClick={() => setI({ ...SCORE0, surpriseValid: true })}>Com Desafio Surpresa (495)</Button>
        </div>
      </div>
    </LabFrame>
  );
}

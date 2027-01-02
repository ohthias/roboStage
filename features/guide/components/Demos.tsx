"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Play, Plus, RotateCcw, X } from "lucide-react";
import { FlipNumber, MatchTimer, MissionScorer, ToolButton, cn, prefersReducedMotion, scoreTask, type Mission, type TaskValue } from "@robostage/stageui";

/* Demonstrações pequenas de /recursos e da home. Rodam no navegador; nada é salvo. */

const frame = "rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100";

/* ========================================================== PONTUADOR */

/** Duas missões reais da temporada, vindas do mesmo arquivo do pontuador. */
export function ScoreDemo({ missions }: { missions: Mission[] }) {
  const empty = () => missions.map((m) => Array.from({ length: 1 + (m["sub-mission"]?.length ?? 0) }, () => null as TaskValue));
  const [values, setValues] = useState(empty);
  const total = missions.reduce(
    (sum, m, i) => sum + scoreTask(m, values[i][0]) + (m["sub-mission"] ?? []).reduce((s, t, j) => s + scoreTask(t, values[i][j + 1]), 0),
    0,
  );
  return (
    <div className="space-y-3">
      <div className="stage-night flex items-center justify-between gap-4 rounded-tl-2xl rounded-br-2xl px-5 py-4 text-white">
        <p className="font-bold">Total da rodada</p>
        <span aria-hidden className="flex items-baseline gap-2">
          <FlipNumber value={total} minDigits={2} className="stage-display text-4xl" />
          <span className="text-sm text-white/75">pontos</span>
        </span>
        <span aria-live="polite" className="sr-only">
          {total} pontos
        </span>
      </div>
      {missions.map((m, i) => (
        <MissionScorer key={m.id} mission={m} values={values[i]} onChange={(j, v) => setValues((all) => all.map((row, r) => (r === i ? row.map((x, k) => (k === j ? v : x)) : row)))} />
      ))}
      {total > 0 && (
        <ToolButton icon={<RotateCcw />} onClick={() => setValues(empty)}>
          Zerar
        </ToolButton>
      )}
    </div>
  );
}

/* =============================================================== PROVA */

const QUESTION = {
  text: "Um motor gira uma engrenagem de 12 dentes, que move outra de 36 dentes presa à roda. O que acontece com a roda?",
  options: ["Gira 3 vezes mais rápido, com menos força", "Gira 3 vezes mais devagar, com mais força", "Gira na mesma velocidade do motor"],
  answer: 1,
  why: "36 ÷ 12 = 3. O motor dá três voltas para a roda dar uma, e o que se perde em velocidade vira força.",
};

export function ExamDemo() {
  const [picked, setPicked] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  return (
    <div className={cn(frame, "p-5")}>
      <fieldset disabled={sent}>
        <legend className="text-base font-bold leading-6">{QUESTION.text}</legend>
        <div className="mt-4 space-y-2">
          {QUESTION.options.map((o, i) => {
            const right = sent && i === QUESTION.answer;
            const wrong = sent && i === picked && !right;
            return (
              <label
                key={o}
                className={cn(
                  "flex min-h-12 items-center gap-3 rounded-tl-lg rounded-br-lg border px-4 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                  !sent && "cursor-pointer hover:border-base-content/50",
                  right ? "border-success bg-success/10" : wrong ? "border-error bg-error/10" : picked === i ? "border-base-content bg-base-200" : "border-base-300",
                )}
              >
                <input type="radio" name="demo-prova" checked={picked === i} onChange={() => setPicked(i)} className="size-4 shrink-0 accent-[var(--color-primary)]" />
                <span className="flex-1">{o}</span>
                {right && <Check size={17} aria-label="Resposta certa" className="shrink-0" />}
                {wrong && <X size={17} aria-label="Sua resposta" className="shrink-0" />}
              </label>
            );
          })}
        </div>
      </fieldset>
      <p aria-live="polite" className={cn("text-sm leading-6", sent && "mt-4")}>
        {sent && (
          <>
            <strong>{picked === QUESTION.answer ? "Certo." : "Ainda não."}</strong> {QUESTION.why}
          </>
        )}
      </p>
      <div className="mt-4">
        {sent ? (
          <ToolButton
            className="h-11"
            icon={<RotateCcw />}
            onClick={() => {
              setSent(false);
              setPicked(null);
            }}
          >
            Responder de novo
          </ToolButton>
        ) : (
          <ToolButton variant="primary" className="h-11" disabled={picked === null} onClick={() => setSent(true)}>
            Enviar resposta
          </ToolButton>
        )}
      </div>
    </div>
  );
}

/* =========================================================== SIMULADOR */

const TRACK = "M 30 150 H 120 C 175 150 165 50 220 50 H 250 C 305 50 295 150 350 150 H 440";
const BLOCKS = [
  { label: "Quando iniciar", color: "bg-accent text-accent-content" },
  { label: "Repetir até ver vermelho", color: "bg-secondary text-secondary-content" },
  { label: "Seguir a linha", color: "bg-secondary text-secondary-content", inner: true },
  { label: "Parar os motores", color: "bg-primary text-primary-content" },
];

/** Desenho do que o simulador faz: o programa anda junto com o robô. */
export function SimulatorDemo() {
  const path = useRef<SVGPathElement>(null);
  const robot = useRef<SVGGElement>(null);
  const raf = useRef(0);
  const [phase, setPhase] = useState<"idle" | "run" | "done">("idle");
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const place = (t: number) => {
    const p = path.current;
    if (!p || !robot.current) return;
    const len = p.getTotalLength();
    const a = p.getPointAtLength(t * len);
    const b = p.getPointAtLength(Math.min(len, t * len + 2));
    const angle = t >= 1 ? 0 : (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    robot.current.setAttribute("transform", `translate(${a.x} ${a.y}) rotate(${angle})`);
  };
  const run = () => {
    cancelAnimationFrame(raf.current);
    if (prefersReducedMotion()) {
      place(1);
      return setPhase("done");
    }
    setPhase("run");
    const start = performance.now();
    const frameOf = (now: number) => {
      const t = Math.min(1, (now - start) / 3600);
      place(t);
      if (t < 1) raf.current = requestAnimationFrame(frameOf);
      else setPhase("done");
    };
    raf.current = requestAnimationFrame(frameOf);
  };
  const active = phase === "run" ? [1, 2] : phase === "done" ? [3] : [];

  return (
    <div className={cn(frame, "grid gap-4 p-4 sm:grid-cols-[13rem_1fr] xl:grid-cols-1 xl:[&>ol]:order-last [&>*]:min-w-0")}>
      <ol aria-label="Programa do robô" className="space-y-1">
        {BLOCKS.map((b, i) => (
          <li key={b.label} className={cn("rounded-md px-3 py-2 text-sm font-semibold transition-[outline-color] outline-2 outline-offset-1", b.color, b.inner && "ml-4", active.includes(i) ? "outline-base-content" : "outline-transparent")}>
            {b.label}
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-3">
        <svg viewBox="0 0 480 200" role="img" aria-label="Pista com uma linha preta em curva e uma faixa vermelha no fim. O robô segue a linha e para na faixa." className="w-full rounded-tl-lg rounded-br-lg bg-white">
          <rect x="436" y="112" width="14" height="76" fill="#cf2a2a" />
          <path ref={path} d={TRACK} fill="none" stroke="#1a1a1a" strokeWidth="10" />
          <g ref={robot} transform="translate(30 150)">
            <rect x="-22" y="-19" width="30" height="7" rx="2" fill="#1a1a1a" />
            <rect x="-22" y="12" width="30" height="7" rx="2" fill="#1a1a1a" />
            <rect x="-24" y="-13" width="40" height="26" rx="5" fill="#1e459f" stroke="#1a1a1a" strokeWidth="2" />
            <circle cx="10" cy="0" r="4" fill="#fabd32" stroke="#1a1a1a" strokeWidth="1.5" />
          </g>
        </svg>
        <div className="flex flex-wrap items-center gap-3">
          <ToolButton variant="primary" className="h-11" icon={phase === "done" ? <RotateCcw /> : <Play />} disabled={phase === "run"} onClick={run}>
            {phase === "done" ? "Rodar de novo" : "Rodar programa"}
          </ToolButton>
          <p aria-live="polite" className="text-sm text-base-content/75">
            {phase === "done" ? "Parou na faixa vermelha." : ""}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================= LABTEST */

/** Marcar acerto e erro já responde a pergunta do treino: dá para confiar nesta saída? */
export function RunsDemo() {
  const [runs, setRuns] = useState<boolean[]>([true, false, true, true]);
  const ok = runs.filter(Boolean).length;
  const rate = runs.length ? Math.round((ok / runs.length) * 100) : 0;
  const full = runs.length >= 10;
  return (
    <div className={cn(frame, "p-5")}>
      <p className="font-bold">Saída 1: levar a carga até a área</p>
      <p className="text-sm text-base-content/75">Dados de exemplo. Registre as próximas tentativas.</p>
      <ol aria-label="Tentativas" className="mt-5 grid grid-cols-10 gap-1.5">
        {Array.from({ length: 10 }, (_, i) => (
          <li
            key={i}
            className={cn(
              "grid aspect-square place-items-center rounded-tl-md rounded-br-md",
              runs[i] === undefined ? "border border-dashed border-base-content/30" : runs[i] ? "bg-success text-success-content" : "bg-error text-error-content",
            )}
          >
            {runs[i] !== undefined && (runs[i] ? <Check size={15} aria-label="Acertou" /> : <X size={15} aria-label="Errou" />)}
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="mt-5 flex flex-wrap items-baseline gap-x-3">
        <span className="stage-display text-4xl tabular-nums">{rate}%</span>
        <span className="text-sm text-base-content/75">
          {ok} de {runs.length} tentativas deram certo
        </span>
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {full ? (
          <ToolButton className="h-11" icon={<RotateCcw />} onClick={() => setRuns([])}>
            Começar outra série
          </ToolButton>
        ) : (
          <>
            <ToolButton variant="primary" className="h-11" icon={<Plus />} onClick={() => setRuns((r) => [...r, true])}>
              Acertou
            </ToolButton>
            <ToolButton className="h-11" icon={<Plus />} onClick={() => setRuns((r) => [...r, false])}>
              Errou
            </ToolButton>
          </>
        )}
      </div>
    </div>
  );
}

export const TimerDemo = () => (
  <div className={cn(frame, "grid place-items-center p-5")}>
    <MatchTimer seconds={150} label="Round" />
  </div>
);

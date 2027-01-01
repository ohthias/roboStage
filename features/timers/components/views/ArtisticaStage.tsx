"use client";

import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { Check, Drama, Flag, Hammer, Hand, PackageOpen, RotateCcw, Sparkles, Undo2 } from "lucide-react";

import { TextLink } from "@/components/kit/TextLink";
import { playSound } from "@/lib/audio";
import { CompletionModal } from "@/features/timers/components/CompletionModal";
import { ConfirmModal } from "@/features/timers/components/ConfirmModal";
import { ControlBar } from "@/features/timers/components/ControlBar";
import { TimerShell, formatTimer, toggleFullscreen } from "@/features/timers/components/TimerShell";
import { Button, Kbd, Panel, cn } from "@robostage/stageui";
import {
  ART_COUNTDOWN_MS,
  ART_PHASE_LABEL,
  ART_RESTART_PENALTY,
  ART_SHOW_MAX_MS,
  ART_SHOW_MIN_MS,
  ART_STAGE_MS,
  artisticaReducer,
  artisticaSummary,
  initialArt,
  type ArtPhase,
} from "@/features/timers/lib/artistica";
import { updateArtistica, useArtistica } from "@/features/leagues/obr/artistica/hooks/useArtistica";
import { newId, type StageRun } from "@/features/leagues/obr/artistica/lib/store";

const sec = (ms: number) => Math.floor(ms / 1000);
const fmt = (ms: number) => formatTimer(sec(ms));

const STEPS: { phase: ArtPhase; label: string; icon: typeof Hammer }[] = [
  { phase: "setup", label: "Montagem", icon: Hammer },
  { phase: "show", label: "Apresentação", icon: Drama },
  { phase: "teardown", label: "Desmontagem", icon: PackageOpen },
];
const ORDER: ArtPhase[] = ["idle", "setup", "countdown", "show", "teardown", "done"];
const stepOf = (p: ArtPhase): ArtPhase => (p === "countdown" ? "show" : p);

/** De quem é esta passagem: ensaio de uma equipe ou apresentação de uma etapa. */
function useTarget() {
  const query = useSyncExternalStore(() => () => {}, () => window.location.search, () => "");
  const { state } = useArtistica();
  const q = new URLSearchParams(query);
  const project = state.projects.find((p) => p.id === q.get("equipe"));
  if (project) return { kind: "ensaio" as const, id: project.id, name: project.name || "Equipe sem nome", back: "/obr/artistica?papel=competidor" };
  const team = state.event?.teams.find((t) => t.id === q.get("etapa"));
  if (!team) return null;
  const stage = q.get("palco") === "2" ? ("palco2" as const) : ("palco1" as const);
  return { kind: "etapa" as const, id: team.id, stage, name: `${team.name} · Palco ${stage === "palco2" ? 2 : 1}`, back: "/obr/artistica?papel=organizador" };
}

function saveRun(target: NonNullable<ReturnType<typeof useTarget>>, run: StageRun) {
  updateArtistica((s) =>
    target.kind === "ensaio"
      ? { ...s, projects: s.projects.map((p) => (p.id === target.id ? { ...p, rehearsals: [...p.rehearsals, { ...run, id: newId() }] } : p)) }
      : { ...s, event: s.event && { ...s.event, teams: s.event.teams.map((t) => (t.id === target.id ? { ...t, runs: { ...t.runs, [target.stage]: run } } : t)) } },
  );
}

interface Props {
  backHref?: string;
}

export function ArtisticaStage({ backHref: menuHref = "/obr/timers" }: Props) {
  const target = useTarget();
  const backHref = target?.back ?? menuHref;
  const [state, dispatch] = useReducer(artisticaReducer, undefined, initialArt);
  const [muted, setMuted] = useState(false);
  const [showExit, setShowExit] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prevPhase = useRef<ArtPhase>(state.phase);

  const { phase, running, stageMs, showMs, restarts, interventions } = state;
  const sum = artisticaSummary(state);
  const stageSec = sec(stageMs);
  const showSec = sec(showMs);
  const countdownN = Math.ceil(state.countdownMs / 1000);

  /* ================= MOTOR ================= */
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => dispatch({ type: "TICK", now: Date.now() }), 200);
    return () => clearInterval(id);
  }, [running]);

  /* ================= SONS ================= */
  useEffect(() => {
    const before = prevPhase.current;
    prevPhase.current = phase;
    if (muted || before === phase) return;
    if (phase === "show") playSound("go");
    if (phase === "done") playSound("end");
  }, [phase, muted]);

  useEffect(() => {
    if (muted || phase !== "countdown") return;
    playSound("tick");
  }, [countdownN, phase, muted]);

  // Marcos: mínimo atingido, 30 s para o máximo, máximo estourado.
  useEffect(() => {
    if (muted || !running || phase !== "show") return;
    if (showSec === sec(ART_SHOW_MIN_MS)) playSound("go");
    if (showSec === sec(ART_SHOW_MAX_MS) - 30) playSound("warning");
    if (showSec === sec(ART_SHOW_MAX_MS)) playSound("end");
  }, [showSec, running, phase, muted]);

  useEffect(() => {
    if (muted || !running) return;
    if (stageSec === sec(ART_STAGE_MS) - 60) playSound("warning");
    if (stageSec === sec(ART_STAGE_MS)) playSound("end");
  }, [stageSec, running, muted]);

  /* ================= REGISTRO ================= */
  // Uma gravação por passagem: ao liberar o palco, e só se houve apresentação.
  const saved = useRef(false);
  useEffect(() => {
    if (phase === "idle") saved.current = false;
    if (phase !== "done" || saved.current || !target || showMs === 0) return;
    saved.current = true;
    saveRun(target, {
      at: Date.now(),
      showSec: sec(showMs),
      stageSec: sec(stageMs),
      restarts: restarts.length,
      interventions: artisticaSummary(state).interventions,
      overtime: artisticaSummary(state).overtimeBlocks,
    });
  }, [phase, target, showMs, stageMs, restarts, interventions, state]);

  /* ================= AÇÕES ================= */
  const goBack = useCallback(() => {
    window.location.href = backHref;
  }, [backHref]);

  const handleBack = useCallback(() => {
    if (running) setShowExit(true);
    else goBack();
  }, [running, goBack]);

  const reset = useCallback(() => {
    setDismissed(false);
    dispatch({ type: "RESET" });
  }, []);

  /** Ação principal de cada fase (botão grande e Enter). */
  const next = useCallback(() => {
    const now = Date.now();
    if (phase === "idle") dispatch({ type: "CALL", now });
    else if (phase === "setup") dispatch({ type: "START_SHOW", now });
    else if (phase === "countdown" || phase === "show") dispatch({ type: "END_SHOW" });
    else if (phase === "teardown") dispatch({ type: "CLEAN" });
  }, [phase]);

  const handleToggle = useCallback(() => {
    if (phase === "idle") return dispatch({ type: "CALL", now: Date.now() });
    if (phase === "done") return reset();
    dispatch(running ? { type: "PAUSE" } : { type: "RESUME", now: Date.now() });
  }, [phase, running, reset]);

  const handleFullscreen = useCallback(() => toggleFullscreen(containerRef.current), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        handleToggle();
      } else if (e.key === "Enter") {
        e.preventDefault();
        next();
      } else if (e.key.toLowerCase() === "r") {
        dispatch({ type: "RESTART" });
      } else if (e.key.toLowerCase() === "z") {
        dispatch({ type: "UNDO_RESTART" });
      } else if (e.key.toLowerCase() === "i") {
        dispatch({ type: "INTERVENTION" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleToggle, next]);

  const nextLabel: Record<ArtPhase, string> = {
    idle: "Equipe chamada · iniciar palco",
    setup: "3-2-1 · começar apresentação",
    countdown: "Encerrar apresentação",
    show: "Encerrar apresentação",
    teardown: "Palco limpo · parar",
    done: "Encerrado",
  };

  const showPct = Math.min(100, (showMs / ART_SHOW_MAX_MS) * 100);
  const minPct = (ART_SHOW_MIN_MS / ART_SHOW_MAX_MS) * 100;
  const stageLeftSec = sec(Math.max(0, sum.stageLeftMs));
  const showTone = sum.showOver
    ? "text-primary"
    : showMs >= ART_SHOW_MAX_MS - 30_000
      ? "text-warning"
      : showMs >= ART_SHOW_MIN_MS
        ? "text-success"
        : "text-base-content";

  const seg = (ms: number) => `${Math.min(100, (ms / ART_STAGE_MS) * 100)}%`;
  const phaseIdx = ORDER.indexOf(phase);

  return (
    <TimerShell
      containerRef={containerRef}
      kicker={target?.name ?? "Robótica Artística"}
      status={{
        tone: running ? "running" : phase === "done" ? "finished" : phase === "idle" ? "idle" : "paused",
        label: `${ART_PHASE_LABEL[phase]}${!running && phase !== "idle" && phase !== "done" ? " · pausado" : ""}`,
      }}
      onBack={handleBack}
      muted={muted}
      onToggleMute={() => setMuted((m) => !m)}
      onFullscreen={handleFullscreen}
      below={
        <div className="relative flex h-1.5 bg-base-300/70" aria-hidden>
          <div className="h-full bg-secondary transition-[width] duration-200" style={{ width: seg(state.setupMs) }} />
          <div className="h-full bg-success transition-[width] duration-200" style={{ width: seg(stageMs - state.setupMs - state.teardownMs) }} />
          <div className="h-full bg-accent transition-[width] duration-200" style={{ width: seg(state.teardownMs) }} />
        </div>
      }
    >
      <ConfirmModal
        isOpen={showExit}
        onCancel={() => setShowExit(false)}
        onConfirm={() => {
          setShowExit(false);
          goBack();
        }}
        message="O tempo de palco está correndo. Se você sair agora, o ensaio será perdido."
      />
      <CompletionModal
        isOpen={phase === "done" && !dismissed}
        title="Palco liberado"
        kicker={target && showMs > 0 ? `Salvo em ${target.name}` : "Fim do ensaio"}
        bannerLabel="Tempo de palco"
        bannerValue={fmt(stageMs)}
        subTitle={
          sum.stageOverMs > 0
            ? `Passou ${fmt(sum.stageOverMs)} dos 7 minutos de palco: a equipe seria penalizada.`
            : `Dentro dos 7 minutos de palco (sobraram ${fmt(sum.stageLeftMs)}).`
        }
        details={[
          { label: "Tempo de palco", value: `${fmt(stageMs)} / 7:00` },
          { label: "Montagem", value: fmt(state.setupMs) },
          {
            label: "Apresentação",
            value: `${fmt(showMs)}${sum.showUnder ? " · abaixo de 1:30" : sum.showOver ? " · acima de 5:00" : " · ok"}`,
          },
          { label: "Desmontagem", value: fmt(state.teardownMs) },
          { label: "Reinícios e intervenções", value: `${restarts.length} e ${sum.interventions}` },
          { label: "Descontos no palco", value: sum.showUnder || showMs === 0 ? "nota zero" : sum.penalty ? `−${sum.penalty} pts` : "nenhum" },
        ]}
        onReset={reset}
        onMenu={goBack}
        onClose={() => setDismissed(true)}
      />

      {/* contagem 3-2-1 em tela */}
      {phase === "countdown" && (
        <div className="pointer-events-none fixed inset-0 z-30 grid place-items-center bg-base-100/70 backdrop-blur-sm" aria-live="assertive">
          <span key={countdownN} className="stage-display animate-pop text-[12rem] leading-none text-primary sm:text-[16rem]">
            {Math.max(1, countdownN)}
          </span>
        </div>
      )}

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 pb-10 pt-2 sm:px-6 lg:flex-row lg:items-start lg:gap-12 lg:pt-8">
        {/* ===== RELÓGIOS ===== */}
        <section className="flex flex-1 flex-col items-center">
          <ol className="mb-6 flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em]">
            {STEPS.map(({ phase: p, label, icon: Icon }, i) => {
              const on = stepOf(phase) === p;
              const done = phaseIdx > ORDER.indexOf(p) && !on;
              return (
                <li key={p} className="flex items-center gap-2">
                  {i > 0 && <span className="text-base-content/30">→</span>}
                  <span
                    className={cn(
                      "flex items-center gap-1.5 rounded-tl-md rounded-br-md border px-3 py-1",
                      on
                        ? "stage-shadow-sm border-base-content bg-secondary text-secondary-content"
                        : done
                          ? "border-success/40 bg-success/10 text-success"
                          : "border-base-300 bg-base-100 text-base-content/50",
                    )}
                  >
                    {done ? <Check size={12} strokeWidth={3} /> : <Icon size={12} />} {label}
                  </span>
                </li>
              );
            })}
          </ol>

          {/* Apresentação */}
          <div className="stage-ink stage-shadow-lg w-full max-w-xl rounded-tl-[2rem] rounded-br-[2rem] rounded-tr-lg rounded-bl-lg bg-base-100 px-6 pb-6 pt-6">
            <div className="flex items-baseline justify-between">
              <p className="stage-kicker text-base-content/50">/ Apresentação · 1:30 a 5:00</p>
              {sum.penalty > 0 && (
                <span className="font-mono text-[11px] font-bold text-primary">−{sum.penalty} pts</span>
              )}
            </div>
            <div className={cn("stage-display mt-2 text-center text-[5.5rem] leading-none tabular-nums transition-colors sm:text-9xl", showTone)} aria-live="off">
              {fmt(showMs)}
            </div>
            <p className="mt-2 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-base-content/50">
              {phase === "idle" || phase === "setup"
                ? "começa depois do 3-2-1"
                : sum.showOver
                  ? `passou ${fmt(showMs - ART_SHOW_MAX_MS)} do máximo`
                  : showMs < ART_SHOW_MIN_MS
                    ? `faltam ${fmt(ART_SHOW_MIN_MS - showMs)} para o mínimo`
                    : `restam ${fmt(ART_SHOW_MAX_MS - showMs)} até o máximo`}
            </p>

            {/* trilha 0 → 5:00 com a faixa válida a partir de 1:30 */}
            <div className="relative mt-6">
              <div className="relative h-3 overflow-hidden rounded-full border border-base-content/15 bg-base-200">
                <div className="absolute inset-y-0 bg-success/15" style={{ left: `${minPct}%`, right: 0 }} aria-hidden />
                <div
                  className={cn("relative h-full rounded-full transition-[width] duration-200", sum.showOver ? "bg-primary" : showMs >= ART_SHOW_MIN_MS ? "bg-success" : "bg-base-content")}
                  style={{ width: `${showPct}%` }}
                />
                {restarts.map((at, i) => (
                  <span key={i} className="absolute inset-y-0 w-0.5 bg-primary" style={{ left: `${Math.min(100, (at / ART_SHOW_MAX_MS) * 100)}%` }} aria-hidden />
                ))}
              </div>
              <div className="relative mt-1.5 h-4 font-mono text-[10px] text-base-content/45">
                <span className="absolute left-0">0:00</span>
                <span className="absolute -translate-x-1/2" style={{ left: `${minPct}%` }}>
                  1:30 mín.
                </span>
                <span className="absolute right-0">5:00 máx.</span>
              </div>
            </div>
          </div>

          <ControlBar isRunning={running} onToggle={handleToggle} onReset={reset} onBack={handleBack} onFullscreen={handleFullscreen} isFullscreen />

          <div className="mt-6 flex w-full max-w-xl flex-col gap-3 sm:flex-row">
            <Button
              tone={phase === "show" || phase === "countdown" ? "ink" : "primary"}
              size="lg"
              className="flex-1"
              iconLeft={phase === "setup" ? <Sparkles size={20} /> : phase === "teardown" ? <Check size={20} /> : <Flag size={20} />}
              onClick={next}
              disabled={phase === "done"}
            >
              {nextLabel[phase]}
            </Button>
          </div>
          {(phase === "show" || phase === "countdown") && (
            <div className="mt-3 grid w-full max-w-xl grid-cols-2 gap-3">
              <Button tone="outline" iconLeft={<RotateCcw size={18} />} onClick={() => dispatch({ type: "RESTART" })} disabled={phase !== "show"}>
                Reinício{restarts.length ? ` · ${restarts.length}` : ""}
              </Button>
              <Button tone="outline" iconLeft={<Hand size={18} />} onClick={() => dispatch({ type: "INTERVENTION" })} disabled={phase !== "show"}>
                Intervenção{sum.interventions ? ` · ${sum.interventions}` : ""}
              </Button>
            </div>
          )}
        </section>

        {/* ===== PALCO ===== */}
        <aside className="w-full shrink-0 space-y-5 lg:w-[340px]">
          <div className="stage-ink stage-shadow rounded-tl-[1.75rem] rounded-br-[1.75rem] rounded-tr-lg rounded-bl-lg bg-base-100 p-5">
            <p className="stage-kicker text-base-content/50">/ Tempo de palco · 7:00</p>
            <div className="stage-night mt-3 rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm px-4 py-4 text-white">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-90">
                {sum.stageOverMs > 0 ? "Passou do limite" : "Restante"}
              </p>
              <p className={cn("stage-display text-5xl leading-tight tabular-nums", sum.stageOverMs > 0 ? "text-primary" : stageLeftSec <= 60 && phase !== "idle" ? "text-warning" : "")}>
                {sum.stageOverMs > 0 ? `+${fmt(sum.stageOverMs)}` : formatTimer(stageLeftSec)}
              </p>
              <p className="mt-1 font-mono text-[11px] opacity-90">usado {fmt(stageMs)}</p>
            </div>

            <dl className="mt-4 divide-y divide-dashed divide-base-300 text-sm">
              {[
                { label: "Montagem", value: fmt(state.setupMs), dot: "bg-secondary" },
                { label: "3-2-1 e apresentação", value: fmt(stageMs - state.setupMs - state.teardownMs), dot: "bg-success" },
                { label: "Desmontagem", value: fmt(state.teardownMs), dot: "bg-accent" },
              ].map((r) => (
                <div key={r.label} className="flex items-center justify-between py-1.5">
                  <dt className="flex items-center gap-2 text-base-content/65">
                    <span className={cn("size-2 rounded-full", r.dot)} aria-hidden /> {r.label}
                  </dt>
                  <dd className="font-mono font-bold tabular-nums">{r.value}</dd>
                </div>
              ))}
            </dl>

            {[
              { label: "Reinícios", list: restarts, undo: "UNDO_RESTART" as const },
              { label: "Intervenções", list: interventions, undo: "UNDO_INTERVENTION" as const },
            ].map(({ label, list, undo }) =>
              list.length > 0 ? (
                <div key={label} className="mt-3 flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0">
                    <b>{label}</b>{" "}
                    <span className="font-mono text-xs text-base-content/60">{list.map((at) => fmt(at)).join(", ")}</span>
                  </span>
                  <Button tone="ghost" size="sm" iconLeft={<Undo2 size={16} />} onClick={() => dispatch({ type: undo })} aria-label={`Desfazer: ${label}`}>
                    Desfazer
                  </Button>
                </div>
              ) : null,
            )}
          </div>

          {!target && (
            <p className="text-sm text-base-content/70">
              Esta passagem não será guardada.{" "}
              <TextLink href="/obr/artistica">Abra pela Central da Artística</TextLink> para salvar o ensaio.
            </p>
          )}

          <Panel title="Regras e atalhos" collapsible defaultOpen={false}>
            <ul className="list-disc space-y-1 pl-4 text-[13px] leading-relaxed">
              <li>7 min no palco, do chamado da equipe até o palco limpo.</li>
              <li>Apresentação de 1:30 a 5:00, contando os reinícios. Abaixo de 1:30, nota zero.</li>
              <li>−{ART_RESTART_PENALTY} pontos por reinício, por intervenção não planejada e por bloco completo de 10 s além do tempo.</li>
              <li>O reinício zera as intervenções anteriores e é avisado em voz alta por alguém no palco.</li>
              <li>Não conte o que não for responsabilidade da equipe: use Desfazer.</li>
              <li>Início indicado com a contagem 3-2-1 ({ART_COUNTDOWN_MS / 1000} s).</li>
            </ul>
            <p className="mt-3 text-xs text-base-content/60 [&_kbd]:text-base-content">
              <Kbd>Enter</Kbd> próxima etapa · <Kbd>Espaço</Kbd> pausar · <Kbd>R</Kbd> reinício · <Kbd>Z</Kbd> desfaz reinício · <Kbd>I</Kbd> intervenção
            </p>
          </Panel>
        </aside>
      </div>
    </TimerShell>
  );
}

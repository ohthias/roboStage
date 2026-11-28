"use client";

import { useEffect, useRef } from "react";
import { Expand, Pause, Play, RotateCcw, SkipBack, SkipForward, Star, X } from "lucide-react";
import { cn } from "@/components/stage";
import { fmtClock, OBR, sceneDuration, showDuration } from "@/features/quickbrick/stage-map/lib/stage";
import type { StageDoc } from "@/features/quickbrick/stage-map/lib/types";
import StageCanvas, { type ViewOptions } from "./StageCanvas";

const VIEW: ViewOptions = { grid: false, snap: false, trajectories: false, onion: false };
const noop = () => {};

/** Tempo corrido desde o início da apresentação, em segundos. */
export function showElapsed(doc: StageDoc, sceneIdx: number, t: number) {
  const before = doc.scenes.slice(0, sceneIdx).reduce((acc, s) => acc + sceneDuration(s), 0);
  return before + t * (doc.scenes[sceneIdx]?.frameDuration ?? 0);
}

/**
 * Modo ensaio: a apresentação inteira em tela cheia, com relógio da
 * apresentação, faixa de 1:30 a 5:00, roteiro da cena e nota do quadro.
 * O palco é só leitura; a reprodução é a mesma do editor.
 */
export default function Rehearsal({
  doc,
  docRef,
  sceneIdx,
  t,
  frameIdx,
  playing,
  togglePlay,
  goTo,
  onClose,
}: {
  doc: StageDoc;
  docRef: React.RefObject<StageDoc>;
  sceneIdx: number;
  t: number;
  frameIdx: number | null;
  playing: boolean;
  togglePlay: () => void;
  goTo: (scene: number, t: number) => void;
  onClose: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement | null>(null);
  const scene = doc.scenes[sceneIdx];
  const total = showDuration(doc);
  const elapsed = showElapsed(doc, sceneIdx, t);
  const frame = scene.frames[Math.min(scene.frames.length - 1, Math.round(t))];
  const scale = Math.max(OBR.maxTime, total) * 1.05;
  const pct = (s: number) => `${Math.min(100, (s / scale) * 100)}%`;
  const tone = elapsed > OBR.maxTime ? "text-error" : elapsed >= OBR.minTime ? "text-success" : "text-accent";
  const resources = doc.resources.filter((r) => frame?.resources.includes(r.id) && r.name.trim());

  // foco no painel (Esc e espaço funcionam sem clicar antes) e trava a rolagem
  useEffect(() => {
    root.current?.focus();
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prev;
      if (document.fullscreenElement) document.exitFullscreen().catch(noop);
    };
  }, []);

  const prevScene = () => goTo(Math.max(0, sceneIdx - (t < 0.5 ? 1 : 0)), 0);
  const nextScene = () => sceneIdx < doc.scenes.length - 1 && goTo(sceneIdx + 1, 0);

  return (
    <div
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Ensaio: ${doc.name}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        } else if (e.key === "ArrowRight" && e.shiftKey) nextScene();
        else if (e.key === "ArrowLeft" && e.shiftKey) prevScene();
      }}
      className="stage-night fixed inset-0 z-[70] flex flex-col outline-none"
    >
      {/* topo */}
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/10 px-5 py-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/45">Ensaio · {doc.name}</p>
          <p className="truncate text-lg font-black tracking-tight">
            Cena {sceneIdx + 1}/{doc.scenes.length} · {scene.name}
          </p>
        </div>
        <div className="ml-auto flex items-baseline gap-2">
          <span className={cn("font-mono text-5xl font-bold tabular-nums tracking-tight", tone)} role="timer" aria-live="off">
            {fmtClock(elapsed)}
          </span>
          <span className="font-mono text-sm text-white/45">/ {fmtClock(total)}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="grid size-9 place-items-center rounded-md text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Tela cheia"
            title="Tela cheia"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())?.catch(noop)}
          >
            <Expand size={18} />
          </button>
          <button
            type="button"
            className="grid size-9 place-items-center rounded-md text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Sair do ensaio (Esc)"
            title="Sair do ensaio (Esc)"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
      </header>

      {/* faixa de tempo: mínimo 1:30, máximo 5:00 */}
      <div className="relative mx-5 mt-3 h-2.5 rounded-full bg-white/10" aria-hidden>
        <div className="absolute inset-y-0 rounded-full bg-success/25" style={{ left: pct(OBR.minTime), width: `calc(${pct(OBR.maxTime)} - ${pct(OBR.minTime)})` }} />
        <div className="absolute inset-y-0 left-0 rounded-full bg-white/70" style={{ width: pct(elapsed) }} />
        {[
          { s: OBR.minTime, l: "1:30" },
          { s: OBR.maxTime, l: "5:00" },
        ].map((m) => (
          <span key={m.l} className="absolute -top-0.5 h-3.5 w-px bg-white/60" style={{ left: pct(m.s) }}>
            <span className="absolute left-1 top-3.5 font-mono text-[10px] text-white/50">{m.l}</span>
          </span>
        ))}
      </div>

      {/* palco + roteiro */}
      <div className="grid min-h-0 flex-1 gap-4 px-5 pb-3 pt-6 lg:grid-cols-[1fr_20rem]">
        <div className="pointer-events-none flex min-h-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.03] [&_svg]:h-full [&_svg]:max-h-full [&_svg]:w-auto [&_svg]:min-w-0">
          <StageCanvas
            doc={doc}
            docRef={docRef}
            live={noop}
            commit={noop}
            checkpoint={noop}
            sceneIdx={sceneIdx}
            t={t}
            frameIdx={frameIdx}
            tool="select"
            ink={{ color: "#000", width: 1 }}
            view={VIEW}
            selection={null}
            setSelection={noop}
            issues={[]}
            svgRef={svg}
          />
        </div>
        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto">
          {frame?.note && (
            <section className="rounded-lg bg-accent p-4 text-accent-content">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] opacity-70">Quadro {Math.round(t) + 1}</p>
              <p className="mt-1 text-lg font-bold leading-snug">{frame.note}</p>
            </section>
          )}
          {resources.length > 0 && (
            <section className="rounded-lg border border-white/10 p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">Recurso em cena</p>
              <ul className="mt-2 space-y-1">
                {resources.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 font-semibold">
                    <Star size={14} className="text-accent" /> {r.name}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="rounded-lg border border-white/10 p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">Roteiro da cena</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/80">{scene.notes.trim() || "Sem roteiro nesta cena."}</p>
          </section>
          <ol className="space-y-1 text-sm">
            {doc.scenes.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => goTo(i, 0)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left transition-colors",
                    i === sceneIdx ? "bg-white/15 font-bold" : "text-white/60 hover:bg-white/5",
                  )}
                >
                  <span className="truncate">
                    {i + 1}. {s.name}
                  </span>
                  <span className="font-mono text-xs text-white/45">{fmtClock(sceneDuration(s))}</span>
                </button>
              </li>
            ))}
          </ol>
        </aside>
      </div>

      {/* controles */}
      <footer className="flex items-center justify-center gap-2 border-t border-white/10 px-5 py-3">
        <button type="button" className="grid size-11 place-items-center rounded-md text-white/75 hover:bg-white/10" aria-label="Do começo" title="Do começo" onClick={() => goTo(0, 0)}>
          <RotateCcw size={20} />
        </button>
        <button type="button" className="grid size-11 place-items-center rounded-md text-white/75 hover:bg-white/10" aria-label="Cena anterior (Shift+←)" title="Cena anterior (Shift+←)" onClick={prevScene}>
          <SkipBack size={20} />
        </button>
        <button
          type="button"
          onClick={togglePlay}
          className="inline-flex h-12 min-w-36 items-center justify-center gap-2 rounded-tl-xl rounded-br-xl bg-primary px-6 text-base font-bold text-primary-content shadow-[4px_4px_0_0_rgb(0_0_0/0.5)] hover:bg-primary/90"
        >
          {playing ? <Pause size={20} /> : <Play size={20} />}
          {playing ? "Pausar" : elapsed > 0 ? "Continuar" : "Começar"}
        </button>
        <button
          type="button"
          className="grid size-11 place-items-center rounded-md text-white/75 hover:bg-white/10 disabled:opacity-30"
          aria-label="Próxima cena (Shift+→)"
          title="Próxima cena (Shift+→)"
          disabled={sceneIdx >= doc.scenes.length - 1}
          onClick={nextScene}
        >
          <SkipForward size={20} />
        </button>
        <span className="ml-3 hidden font-mono text-xs text-white/45 sm:inline">espaço toca/pausa · Esc sai</span>
      </footer>
    </div>
  );
}

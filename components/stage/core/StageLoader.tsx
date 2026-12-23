import type { CSSProperties } from "react";
import { cn } from "../lib";
import { Marquee } from "../decor/Marquee";
import { Gear, Sparkle } from "../decor/Stickers";
import { StickerTag } from "./Tag";

/* ------------------------------------------------------------------ */
/*  StageLoader — tela de carregamento com motion da Stage UI           */
/*  Só CSS (vale em loading.tsx, sem esperar hidratação): o cartão cai  */
/*  com quique, quatro teclas afundam em sequência perdendo a sombra    */
/*  dura, uma fita listrada corre na trilha e as frases trocam como um  */
/*  placar. Fundo com os halos e a grade de pontos da home; faixa em    */
/*  marquee embaixo.                                                    */
/*                                                                      */
/*  Movimento: tudo via motion-safe: / animate-* (respeitam data-motion */
/*  e o "reduzir movimento" do sistema). No modo leve, sem halos.       */
/* ------------------------------------------------------------------ */

const TILES = [
  "bg-primary",
  "bg-secondary",
  "bg-accent",
  "bg-base-content",
] as const;

export function StageLoader({
  kicker = "Carregando",
  title = "Abrindo",
  messages = ["Carregando…", "Quase lá…", "Preparando a tela…"],
  marquee = ["Treine", "Pontue", "Analise", "Organize"],
  label = "Carregando a página",
  badge = "Carregando",
  className,
}: {
  /** Linha mono acima do título ("/ DASHBOARD"). */
  kicker?: string;
  /** Linha antes da marca ("Abrindo"). */
  title?: string;
  /** Três frases que se revezam (a lista é ajustada para três). */
  messages?: string[];
  /** Palavras da faixa no rodapé. */
  marquee?: string[];
  /** Texto para leitores de tela. */
  label?: string;
  /** Selo inclinado no canto do cartão. */
  badge?: string;
  className?: string;
}) {
  const three = [0, 1, 2].map((i) => messages[i % Math.max(1, messages.length)] ?? "Carregando…");
  const ticker = [...three, three[0]];

  return (
    <main id="conteudo"
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn("relative isolate grid min-h-screen place-items-center overflow-hidden bg-base-100 px-6", className)}
    >
      <span className="sr-only">{label}</span>

      {/* Fundo: mesmos halos e grade da home (fora no modo leve). */}
      <div className="rs-background perf-lite:hidden" aria-hidden>
        <div className="rs-glow rs-glow-one" />
        <div className="rs-glow rs-glow-two" />
        <div className="rs-grid" />
      </div>
      <div className="stage-dots pointer-events-none absolute inset-0 -z-10 hidden opacity-60 perf-lite:block" aria-hidden />

      {/* Entra depois de um instante: carregamentos rápidos não piscam. */}
      <div
        className="relative w-[min(86vw,26rem)] motion-safe:[animation:stage-rise_0.45s_var(--ease-out)_140ms_both]"
        aria-hidden
      >
        {/* Enfeites */}
        <span className="absolute -left-6 -top-7 z-10 block motion-safe:animate-[spin_6s_linear_infinite]">
          <Gear size={56} tone="accent" />
        </span>
        <Sparkle size={30} tone="secondary" motion="float" className="absolute -bottom-5 -right-3 z-10" />

        {/* Cartão */}
        <div className="stage-paper stage-corner-lg stage-ink-strong stage-shadow-lg relative bg-base-100 px-7 pb-7 pt-8 motion-safe:animate-drop motion-safe:[animation-delay:140ms] sm:px-9">
          <StickerTag tone="primary" rotate={6} size="sm" className="absolute -right-3 -top-3 motion-safe:animate-wiggle">
            <span className="size-1.5 rounded-full bg-current motion-safe:animate-live" />
            {badge}
          </StickerTag>

          <p className="stage-kicker text-base-content/50">/ {kicker}</p>
          <p className="mt-3 text-sm font-semibold text-base-content/60">{title}</p>
          <p className="stage-display whitespace-nowrap text-[2.75rem] italic uppercase sm:text-5xl">
            Robo
            <span className="ml-1 inline-block -rotate-2 bg-primary px-2 text-primary-content motion-safe:[animation:stage-drop_0.6s_var(--ease-stage)_520ms_both]">
              Stage
            </span>
          </p>

          {/* Teclas que afundam em sequência */}
          <div className="mt-7 flex items-center gap-3">
            {TILES.map((tone, i) => (
              <span
                key={tone}
                className={cn(
                  "stage-corner-sm stage-ink-strong stage-shadow-sm size-9 motion-safe:[animation:stage-loader-press_1.6s_var(--ease-in-out)_infinite]",
                  tone,
                )}
                style={{ animationDelay: `${i * 0.18}s` } as CSSProperties}
              />
            ))}
          </div>

          {/* Trilha com fita listrada */}
          <div className="stage-corner-sm stage-ink-strong relative mt-6 h-3.5 overflow-hidden bg-base-200">
            <span className="absolute inset-y-0 left-0 w-2/5 bg-[repeating-linear-gradient(135deg,var(--color-primary)_0_6px,color-mix(in_oklab,var(--color-primary)_55%,var(--color-base-100))_6px_12px)] [background-size:24px_100%] motion-safe:[animation:stage-loader-sweep_1.4s_var(--ease-in-out)_infinite,stage-loader-stripes_0.6s_linear_infinite] motion-reduce:w-3/5" />
          </div>

          {/* Frases em revezamento (placar) */}
          <div className="mt-4 h-6 overflow-hidden font-mono text-sm text-base-content/70">
            <ul className="motion-safe:[animation:stage-loader-ticker_6s_var(--ease-stage)_infinite]">
              {ticker.map((m, i) => (
                <li key={i} className="flex h-6 items-center gap-2">
                  <span className="text-primary">▸</span>
                  {m}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Faixa no rodapé */}
      <div className="pointer-events-none absolute inset-x-[-4%] bottom-8 sm:bottom-12" aria-hidden>
        <Marquee items={marquee} tilt={-2} speed={38} tone="paper" />
      </div>
    </main>
  );
}

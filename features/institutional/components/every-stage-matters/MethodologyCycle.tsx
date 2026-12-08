"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, cn, toneFill, toneVar } from "@/components/stage";
import { STAGES } from "@/features/institutional/lib/every-stage-matters";
import { MethodologyStageDetails } from "./MethodologyStageDetails";
import { useCalmMotion } from "./use-calm-motion";

/*
  O ciclo das oito etapas.
  · As etapas são abas (role="tab"): clique, toque, setas, Home e End.
  · Todas as etapas se ligam entre si (a teia de fundo): o anel mostra o ciclo,
    mas nenhuma ordem é obrigatória. A etapa ativa acende as ligações dela.
  · Share → Discover ganha o arco "Evolve. Repeat.".
  · Desktop: diagrama + painel lateral. Celular: o mesmo diagrama, compacto,
    com Anterior/Próxima e o painel embaixo, sem rolagem horizontal.
*/

const SIZE = 520;
const C = SIZE / 2;
const R = 170;
const LABEL_R = 228;

const point = (i: number, r: number) => {
  const a = ((-90 + i * (360 / STAGES.length)) * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
};
const NODES = STAGES.map((_, i) => point(i, R));
const LABELS = STAGES.map((_, i) => point(i, LABEL_R));
const pct = (v: number) => `${(v / SIZE) * 100}%`;

/* arco externo de Share (7) para Discover (0) */
const share = point(STAGES.length - 1, R + 16);
const discover = point(0, R + 16);
const RETURN_ARC = `M${share.x} ${share.y} A ${R + 16} ${R + 16} 0 0 1 ${discover.x - 14} ${discover.y + 2}`;

export function MethodologyCycle() {
  const [active, setActive] = useState(0);
  const calm = useCalmMotion();
  // sem ":" e "«»" do useId: o id vai parar em url(#...)
  const uid = `esm${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const stage = STAGES[active];
  const n = STAGES.length;

  const select = (i: number, focus = false) => {
    const next = (i + n) % n;
    setActive(next);
    if (focus) tabs.current[next]?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const map: Record<string, number> = {
      ArrowRight: i + 1,
      ArrowDown: i + 1,
      ArrowLeft: i - 1,
      ArrowUp: i - 1,
      Home: 0,
      End: n - 1,
    };
    if (e.key in map) {
      e.preventDefault();
      select(map[e.key], true);
    }
  };

  const tabId = (i: number) => `${uid}-tab-${i}`;
  const panelId = `${uid}-panel`;

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
      {/* ---------------------------------------------------------- diagrama */}
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-4">
          <p className="stage-kicker text-base-content/50">/ Explore as etapas</p>
          <p className="font-mono text-xs text-base-content/50" aria-hidden="true">
            {stage.number} / {String(n).padStart(2, "0")}
          </p>
        </div>

        <div className="relative mx-auto mt-4 aspect-square w-full max-w-[520px] [container-type:inline-size]">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 h-full w-full overflow-visible" fill="none" aria-hidden="true">
            <defs>
              <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill="var(--color-accent)" />
              </marker>
            </defs>

            {/* teia: toda etapa se liga a todas (sem ordem obrigatória) */}
            {NODES.map((a, i) =>
              NODES.slice(i + 1).map((b, k) => {
                const j = i + 1 + k;
                const lit = i === active || j === active;
                if (lit) return null;
                return (
                  <line
                    key={`${i}-${j}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="currentColor"
                    strokeOpacity={0.06}
                    strokeWidth={1}
                  />
                );
              }),
            )}

            {/* anel do ciclo */}
            <polygon
              points={NODES.map((p) => `${p.x},${p.y}`).join(" ")}
              stroke="currentColor"
              strokeOpacity={0.28}
              strokeWidth={1.5}
              strokeDasharray="5 7"
            />

            {/* ligações da etapa ativa: refeitas a cada troca */}
            <g key={active} style={{ color: toneVar[stage.colorToken] }}>
              {NODES.map((b, j) => {
                if (j === active) return null;
                const a = NODES[active];
                const neighbor = j === (active + 1) % n || j === (active - 1 + n) % n;
                return (
                  <line
                    key={j}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    pathLength={1}
                    stroke="currentColor"
                    strokeOpacity={neighbor ? 0.9 : 0.35}
                    strokeWidth={neighbor ? 3 : 1.5}
                    strokeLinecap="round"
                    className={cn(!calm && "esm-draw")}
                    style={{ ["--esm-len" as string]: 1, ["--esm-delay" as string]: `${neighbor ? 0 : 120}ms` }}
                  />
                );
              })}
            </g>

            {/* Share → Discover: Evolve. Repeat. */}
            <g transform={`translate(0,-25)`}>
              <path
                d={RETURN_ARC}
                stroke="var(--color-accent)"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeDasharray="2 6"
                markerEnd={`url(#${uid}-arrow)`}
                className={cn(!calm && "esm-flow")}
              />
            </g>
          </svg>

          {/* assinatura no centro */}
          <div className="pointer-events-none absolute inset-[30%] flex flex-col items-center justify-center text-center">
            <p className="stage-display text-[clamp(0.9rem,3.6vw,1.6rem)] uppercase leading-none">Every Stage</p>
            <p className="stage-display text-[clamp(1.4rem,6.4vw,2.9rem)] uppercase italic leading-none text-primary">Matters.</p>
            <p className="mt-2 font-mono text-[clamp(0.6rem,2.2vw,0.8rem)] text-base-content/55">Evolve. Repeat.</p>
          </div>

          {/* etapas (abas) */}
          <div role="tablist" aria-label="Etapas da metodologia Every Stage Matters" aria-orientation="horizontal" className="absolute inset-0">
            {STAGES.map((s, i) => {
              const on = i === active;
              const node = NODES[i];
              const label = LABELS[i];
              return (
                <button
                  key={s.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  id={tabId(i)}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={panelId}
                  tabIndex={on ? 0 : -1}
                  onClick={() => select(i)}
                  onKeyDown={(e) => onKey(e, i)}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 rounded-full outline-none"
                  style={{ left: pct(node.x), top: pct(node.y) }}
                >
                  <span className="sr-only">
                    Etapa {s.number}: {s.name}, {s.translation}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "esm-motion relative flex size-10 items-center justify-center rounded-full border-2 font-mono text-xs font-bold transition-all duration-300 sm:size-14 sm:text-sm",
                      "group-focus-visible:ring-2 group-focus-visible:ring-primary group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-base-100",
                      on
                        ? cn(toneFill[s.colorToken], "scale-110 border-transparent stage-shadow-sm")
                        : "border-base-300 bg-base-100 text-base-content/75 group-hover:border-base-content/40 group-hover:text-base-content",
                    )}
                  >
                    {s.number}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute whitespace-nowrap text-[11px] font-bold transition-colors sm:text-sm",
                      on ? "text-base-content" : "text-base-content/60 group-hover:text-base-content",
                    )}
                    style={{
                      left: `calc(50% + ${((label.x - node.x) / SIZE) * 100}cqw)`,
                      top: `calc(50% + ${((label.y - node.y) / SIZE) * 100}cqw)`,
                      transform: "translate(-50%, -50%)",
                    }}
                  >
                    {s.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <Button tone="outline" size="sm" shape="rounded" onClick={() => select(active - 1)} iconLeft={<ArrowLeft size={16} aria-hidden />}>
            Anterior
          </Button>
          <p className="text-center text-xs text-base-content/50">Escolha qualquer etapa. Não existe ordem obrigatória.</p>
          <Button tone="outline" size="sm" shape="rounded" onClick={() => select(active + 1)} iconRight={<ArrowRight size={16} aria-hidden />}>
            Próxima
          </Button>
        </div>
        <p className="sr-only" aria-live="polite">
          Etapa {stage.number} de {String(n).padStart(2, "0")}: {stage.name}, {stage.translation}.
        </p>
      </div>

      {/* ------------------------------------------------------------ painel */}
      <div className="min-w-0 lg:sticky lg:top-28">
        <MethodologyStageDetails stage={stage} id={panelId} labelledBy={tabId(active)} animate={!calm} />
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Cpu, Eye, GitBranch, Pause, Play, RotateCcw, Cog } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { cn } from "@/components/stage/lib";
import { useAutoplay } from "@/features/leagues/obr/bug/shared/hooks/useLoop";

const STEPS = [
  { key: "perceber", label: "Perceber", text: "Os sensores coletam informações sobre a superfície.", data: "leituras: 180 · 210 · 760 · 820 · 190", icon: Eye },
  { key: "interpretar", label: "Interpretar", text: "O microcontrolador transforma leituras em informações úteis.", data: "linha à direita · erro = +1,2", icon: Cpu },
  { key: "decidir", label: "Decidir", text: "O algoritmo escolhe a correção necessária.", data: "correção u = +30", icon: GitBranch },
  { key: "agir", label: "Agir", text: "Os motores modificam a trajetória. O robô volta a observar o ambiente e o ciclo recomeça.", data: "PWM E 150 · D 90", icon: Cog },
] as const;

/** Ciclo de controle em malha fechada com avanço manual ou automático. */
export function ControlCycle() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useAutoplay(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setStep((s) => (s + 1) % STEPS.length);
    }, 1800);
    return () => clearInterval(id);
  }, [playing]);

  const current = STEPS[step];
  const radius = 120;
  const nodes = STEPS.map((_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 2;
    return { x: 170 + radius * Math.cos(a), y: 160 + radius * Math.sin(a) };
  });

  return (
    <div ref={wrap} className="not-prose my-10 overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100">
      <div className="border-b border-base-300 bg-base-200/50 px-5 py-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">Explore o ciclo de controle</p>
        <p className="mt-1 text-sm text-base-content/70">Avance uma etapa de cada vez e observe como uma leitura se transforma em movimento.</p>
      </div>
      <div className="grid items-center gap-6 p-5 md:grid-cols-[minmax(0,340px)_1fr]">
        <svg viewBox="0 0 340 320" role="img" aria-label={`Ciclo de controle. Etapa atual: ${current.label}.`} className="mx-auto h-auto w-full max-w-[340px]">
          <circle cx="170" cy="160" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="2" strokeDasharray="6 6" />
          {/* arco ativo */}
          <circle
            cx="170"
            cy="160"
            r={radius}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${(2 * Math.PI * radius) / 4} ${2 * Math.PI * radius}`}
            transform={`rotate(${-90 + step * 90 - 90} 170 160)`}
            className="motion-safe:transition-transform motion-safe:duration-500"
            style={{ transformOrigin: "170px 160px" }}
          />
          {/* seta de retorno */}
          <path d="M 70 92 A 120 120 0 0 1 120 50" fill="none" stroke="var(--color-secondary)" strokeWidth="2" markerEnd="url(#bug-arrow)" />
          <defs>
            <marker id="bug-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-secondary)" />
            </marker>
          </defs>
          {nodes.map((n, i) => {
            const on = i === step;
            return (
              <g key={STEPS[i].key} transform={`translate(${n.x} ${n.y})`}>
                <circle r={on ? 34 : 28} fill={on ? "var(--color-primary)" : "var(--color-base-200)"} stroke="var(--color-base-content)" strokeOpacity={on ? 0.9 : 0.25} strokeWidth="2" className="motion-safe:transition-all motion-safe:duration-300" />
                <text textAnchor="middle" dy="4" fontSize="11" fontWeight="800" fill={on ? "var(--color-primary-content)" : "var(--color-base-content)"}>
                  {STEPS[i].label}
                </text>
              </g>
            );
          })}
          <text x="170" y="156" textAnchor="middle" fontSize="10" fontFamily="ui-monospace, monospace" fill="currentColor" opacity="0.55">
            malha fechada
          </text>
          <text x="170" y="172" textAnchor="middle" fontSize="11" fontFamily="ui-monospace, monospace" fill="currentColor" fontWeight="700">
            {step + 1}/4
          </text>
        </svg>
        <div className="min-w-0">
          <ol className="space-y-2" aria-label="Etapas do ciclo">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const on = i === step;
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={() => {
                      setStep(i);
                      setPlaying(false);
                    }}
                    aria-current={on ? "step" : undefined}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-tl-xl rounded-br-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                      on ? "border-primary bg-primary/10" : "border-base-300 hover:border-base-content/30",
                    )}
                  >
                    <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-tl-md rounded-br-md", on ? "bg-primary text-primary-content" : "bg-base-200")}>
                      <Icon size={16} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-black">{s.label}.</span>
                      <span className="block text-sm leading-6 text-base-content/75">{s.text}</span>
                      {on && <span className="mt-1 inline-block rounded bg-base-content px-2 py-0.5 font-mono text-[11px] text-base-100">{s.data}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button tone="outline" size="sm" iconLeft={<ChevronLeft size={14} />} onClick={() => { setPlaying(false); setStep((s) => (s + STEPS.length - 1) % STEPS.length); }}>
              Etapa anterior
            </Button>
            <Button tone="outline" size="sm" iconRight={<ChevronRight size={14} />} onClick={() => { setPlaying(false); setStep((s) => (s + 1) % STEPS.length); }}>
              Próxima etapa
            </Button>
            <Button tone="ink" size="sm" iconLeft={playing ? <Pause size={14} /> : <Play size={14} />} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? "Pausar" : "Reproduzir"}
            </Button>
            <Button tone="ghost" size="sm" iconLeft={<RotateCcw size={14} />} onClick={() => { setPlaying(false); setStep(0); }}>
              Reiniciar
            </Button>
          </div>
          <p className="sr-only" aria-live="polite">
            Etapa {step + 1} de 4: {current.label}. {current.text}
          </p>
        </div>
      </div>
    </div>
  );
}

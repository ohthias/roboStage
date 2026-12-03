"use client";

import { useState } from "react";
import { Layers } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { cn } from "@/components/stage/lib";
import { useBugReducedMotion } from "@/features/leagues/obr/bug/shared/hooks/useLoop";

type PartId = "rodas" | "chassi" | "alimentacao" | "driver" | "micro" | "sensores";

const PARTS: { id: PartId; label: string; text: string }[] = [
  { id: "micro", label: "Microcontrolador", text: "Executa o programa e coordena os componentes. Uma placa Arduino Uno é uma possibilidade para experimentação." },
  { id: "sensores", label: "Sensores", text: "Observam a superfície e outras características do ambiente." },
  { id: "rodas", label: "Motores DC e rodas", text: "Produzem movimento e transferem força ao chão." },
  { id: "driver", label: "Driver de motores", text: "Controla a potência e o sentido de rotação dos motores. Uma ponte H é uma solução comum para motores DC." },
  { id: "alimentacao", label: "Alimentação", text: "Fornece energia adequada aos componentes." },
  { id: "chassi", label: "Chassi", text: "Sustenta os componentes, determina sua posição e influencia estabilidade e tração." },
];

/** Ordem de baixo para cima na vista explodida. */
const STACK: PartId[] = ["rodas", "chassi", "sensores", "alimentacao", "driver", "micro"];

const ISO = "translate(200 150) scale(1 0.55) rotate(-35)";

function Layer({ id }: { id: PartId }) {
  switch (id) {
    case "rodas":
      return (
        <g>
          <rect x="-58" y="-66" width="44" height="16" rx="4" fill="#1b150f" />
          <rect x="-58" y="50" width="44" height="16" rx="4" fill="#1b150f" />
          <rect x="-40" y="-50" width="14" height="22" fill="#b9b3a6" />
          <rect x="-40" y="28" width="14" height="22" fill="#b9b3a6" />
          <circle cx="60" cy="0" r="8" fill="#494234" />
        </g>
      );
    case "chassi":
      return <rect x="-70" y="-48" width="150" height="96" rx="12" fill="#cf2a2a" stroke="#1b150f" strokeWidth="2" />;
    case "sensores":
      return (
        <g>
          <rect x="76" y="-40" width="16" height="80" rx="3" fill="#1b150f" />
          {[-30, -15, 0, 15, 30].map((y) => (
            <circle key={y} cx="84" cy={y} r="4" fill="#fabd32" />
          ))}
        </g>
      );
    case "alimentacao":
      return <rect x="-62" y="-30" width="40" height="60" rx="4" fill="#e9e6dd" stroke="#1b150f" strokeWidth="1.5" />;
    case "driver":
      return (
        <g>
          <rect x="-16" y="-34" width="30" height="30" rx="3" fill="#4f7a2a" />
          <rect x="-10" y="-28" width="18" height="10" fill="#1b150f" />
        </g>
      );
    case "micro":
      return (
        <g>
          <rect x="-12" y="2" width="68" height="40" rx="3" fill="#1e459f" />
          <rect x="-8" y="6" width="12" height="10" fill="#d9d9d9" />
          <rect x="20" y="16" width="22" height="10" fill="#1b150f" />
        </g>
      );
  }
}

/** Vista explodida conceitual (não é diagrama elétrico). */
export function AssemblyExplorer() {
  const [selected, setSelected] = useState<PartId>("micro");
  const [exploded, setExploded] = useState(true);
  const reduce = useBugReducedMotion();
  const part = PARTS.find((p) => p.id === selected)!;

  return (
    <div className="not-prose my-10 overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300 bg-base-200/50 px-5 py-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">Explore a montagem</p>
          <p className="mt-1 text-sm text-base-content/70">Selecione cada componente para descobrir sua função.</p>
        </div>
        <Button tone="outline" size="sm" iconLeft={<Layers size={14} />} onClick={() => setExploded(!exploded)} aria-pressed={exploded}>
          {exploded ? "Montar" : "Separar camadas"}
        </Button>
      </div>
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_17rem]">
        <svg viewBox="0 0 400 330" role="img" aria-labelledby="asm-t asm-d" className="h-auto w-full">
          <title id="asm-t">Vista conceitual da estrutura do robô</title>
          <desc id="asm-d">{`Camadas, de baixo para cima: motores e rodas, chassi, sensores, alimentação, driver de motores e microcontrolador. Selecionado: ${part.label}.`}</desc>
          {STACK.map((id, i) => {
            const y = exploded ? 95 - i * 36 : 60 - i * 4;
            const on = id === selected;
            return (
              <g
                key={id}
                style={{ transform: `translateY(${y}px)`, transition: reduce ? undefined : "transform 400ms var(--ease-out, ease-out), opacity 200ms" }}
                opacity={on ? 1 : 0.55}
              >
                <g transform={ISO} onClick={() => setSelected(id)} className="cursor-pointer">
                  <Layer id={id} />
                  {on && <rect x="-80" y="-74" width="182" height="148" rx="14" fill="none" stroke="var(--color-accent)" strokeWidth="4" strokeDasharray="8 6" />}
                </g>
              </g>
            );
          })}
          <text x="12" y="318" fontSize="10" fontFamily="ui-monospace, monospace" fill="currentColor" opacity="0.6">
            vista conceitual da estrutura, não diagrama elétrico
          </text>
        </svg>
        <div className="min-w-0">
          <div role="radiogroup" aria-label="Componentes do robô" className="flex flex-wrap gap-1.5">
            {PARTS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={p.id === selected}
                onClick={() => setSelected(p.id)}
                className={cn(
                  "min-h-9 rounded-tl-lg rounded-br-lg border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  p.id === selected ? "border-base-content bg-base-content text-base-100" : "border-base-300 hover:border-primary hover:text-primary",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/40 p-4" aria-live="polite">
            <p className="font-black">{part.label}</p>
            <p className="mt-1 text-sm leading-6 text-base-content/75">{part.text}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

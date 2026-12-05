"use client";

import { useState } from "react";
import { Hourglass, Plus, Repeat, Timer as TimerIcon } from "lucide-react";

import { Button, Modal, cn } from "@/components/stage";
import { DurationInput } from "@/features/timers/components/multi/TimerSettingsModal";
import { formatDuration } from "@/features/timers/lib/multi/engine";
import { DURATION_SHORTCUTS, INTERVAL_SHORTCUTS } from "@/features/timers/lib/multi/presets";
import type { MultiKind, TimerTemplate } from "@/features/timers/lib/multi/types";

/* Criação rápida: um clique cria. Nome, cor e ajustes finos ficam para o menu do card. */

const chip =
  "min-h-11 rounded-tl-lg rounded-br-lg border-2 border-base-content/15 bg-base-100 px-3 text-sm font-bold transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-base-content hover:stage-shadow-sm focus-visible:outline-2 focus-visible:outline-primary motion-reduce:hover:translate-y-0";

function Section({ icon, title, hint, children }: { icon: React.ReactNode; title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="rounded-tl-xl rounded-br-xl border border-base-300 p-3 sm:p-4">
      <div className="mb-3 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-base-content text-base-100">{icon}</span>
        <div>
          <h3 className="font-black tracking-tight">{title}</h3>
          <p className="text-xs text-base-content/60">{hint}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export function AddTimerModal({
  open,
  onClose,
  onAdd,
  remaining,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (tpl: Partial<TimerTemplate> & { kind: MultiKind }) => void;
  remaining: number;
}) {
  const [custom, setCustom] = useState<null | "countdown" | "interval">(null);
  const [ms, setMs] = useState(90_000);

  const add = (tpl: Partial<TimerTemplate> & { kind: MultiKind }) => {
    onAdd(tpl);
    setCustom(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setCustom(null);
        onClose();
      }}
      title="Adicionar timer"
      kicker={`Restam ${remaining} ${remaining === 1 ? "vaga" : "vagas"}`}
      icon={<Plus size={20} />}
      size="md"
      sticker={false}
    >
      <div className="space-y-3">
        <Section icon={<TimerIcon size={18} />} title="Cronômetro" hint="Contagem progressiva, com voltas.">
          <Button data-autofocus className="w-full sm:w-auto" iconLeft={<Plus size={16} />} onClick={() => add({ kind: "stopwatch" })}>
            Criar cronômetro
          </Button>
        </Section>

        <Section icon={<Hourglass size={18} />} title="Contagem regressiva" hint="Escolha a duração e pronto.">
          <div className="flex flex-wrap gap-2">
            {DURATION_SHORTCUTS.map((d) => (
              <button key={d} type="button" className={chip} onClick={() => add({ kind: "countdown", durationMs: d })}>
                {formatDuration(d)}
              </button>
            ))}
            <button type="button" className={cn(chip, custom === "countdown" && "border-base-content")} aria-expanded={custom === "countdown"} onClick={() => setCustom(custom === "countdown" ? null : "countdown")}>
              Outro…
            </button>
          </div>
          {custom === "countdown" && (
            <div className="mt-3 space-y-3">
              <DurationInput label="Duração" value={ms} onChange={setMs} />
              <Button tone="ink" size="sm" onClick={() => add({ kind: "countdown", durationMs: ms })}>
                Criar com {formatDuration(ms)}
              </Button>
            </div>
          )}
        </Section>

        <Section icon={<Repeat size={18} />} title="Repetição" hint="Contagem que se repete, com descanso opcional.">
          <div className="flex flex-wrap gap-2">
            {INTERVAL_SHORTCUTS.map((p) => (
              <button
                key={p.label}
                type="button"
                className={chip}
                onClick={() => add({ kind: "interval", durationMs: p.durationMs, repeat: { count: p.count, restMs: p.restMs } })}
              >
                {p.label}
              </button>
            ))}
            <button type="button" className={cn(chip, custom === "interval" && "border-base-content")} aria-expanded={custom === "interval"} onClick={() => setCustom(custom === "interval" ? null : "interval")}>
              Outro…
            </button>
          </div>
          {custom === "interval" && (
            <div className="mt-3 space-y-3">
              <DurationInput label="Duração de cada repetição" value={ms} onChange={setMs} />
              <Button tone="ink" size="sm" onClick={() => add({ kind: "interval", durationMs: ms, repeat: { count: 5, restMs: 0 } })}>
                Criar 5 × {formatDuration(ms)}
              </Button>
            </div>
          )}
        </Section>

        <p className="text-xs text-base-content/50">Nome e cor saem sozinhos. Ajuste depois no menu ⋮ do card.</p>
      </div>
    </Modal>
  );
}

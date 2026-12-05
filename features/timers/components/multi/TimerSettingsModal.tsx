"use client";

import { useState } from "react";
import { Settings2 } from "lucide-react";

import { Button, Field, Input, Modal, PillChoice, Stepper, SwitchRow, cn } from "@/components/stage";
import { COLOR_META } from "@/features/timers/lib/multi/colors";
import { COLORS, KIND_LABEL, formatDuration } from "@/features/timers/lib/multi/engine";
import { DURATION_SHORTCUTS, REST_SHORTCUTS, WARN_SHORTCUTS } from "@/features/timers/lib/multi/presets";
import type { MultiKind, MultiTimer, TimerTemplate } from "@/features/timers/lib/multi/types";

/* Configurações de um timer: abre sob demanda, nada fica fixo no card. */

const MAX_MS = 24 * 60 * 60 * 1000 - 1000;

/** Minutos + segundos, sem digitação obrigatória (os atalhos preenchem). */
export function DurationInput({ value, onChange, label }: { value: number; onChange: (ms: number) => void; label: string }) {
  const totalSec = Math.round(value / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const set = (mm: number, ss: number) => onChange(Math.min(MAX_MS, Math.max(1000, (Math.max(0, mm) * 60 + Math.max(0, Math.min(59, ss))) * 1000)));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-base-content/80">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {DURATION_SHORTCUTS.map((ms) => (
          <button
            key={ms}
            type="button"
            onClick={() => onChange(ms)}
            aria-pressed={value === ms}
            className={cn(
              "min-h-10 rounded-tl-lg rounded-br-lg border px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
              value === ms ? "stage-shadow-sm border-base-content bg-accent text-accent-content" : "border-base-300 bg-base-100 hover:border-primary/40",
            )}
          >
            {formatDuration(ms)}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={1439}
          value={m}
          onChange={(e) => set(Number(e.target.value) || 0, s)}
          aria-label={`${label}: minutos`}
          className="w-24"
        />
        <span className="text-sm text-base-content/60">min</span>
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={59}
          value={s}
          onChange={(e) => set(m, Number(e.target.value) || 0)}
          aria-label={`${label}: segundos`}
          className="w-24"
        />
        <span className="text-sm text-base-content/60">s</span>
      </div>
    </fieldset>
  );
}

function Chips({ options, value, onChange, label, format }: { options: number[]; value: number; onChange: (v: number) => void; label: string; format: (v: number) => string }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-base-content/80">{label}</p>
      <PillChoice size="sm" tone="ink" label={label} value={value} onChange={onChange} options={options.map((v) => ({ value: v, label: format(v) }))} />
    </div>
  );
}

type Draft = TimerTemplate;

export function TimerSettingsModal({
  timer,
  onClose,
  onSave,
}: {
  timer: MultiTimer;
  onClose: () => void;
  onSave: (patch: Partial<TimerTemplate>, reset: boolean) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => ({
    name: timer.name,
    color: timer.color,
    kind: timer.kind,
    durationMs: timer.durationMs || 60_000,
    repeat: { ...timer.repeat, count: timer.kind === "interval" ? timer.repeat.count : 5 },
    sound: { ...timer.sound },
  }));
  const set = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));

  const timingChanged =
    draft.kind !== timer.kind ||
    (draft.kind !== "stopwatch" && draft.durationMs !== timer.durationMs) ||
    (draft.kind === "interval" && (draft.repeat.count !== timer.repeat.count || draft.repeat.restMs !== timer.repeat.restMs));
  const willReset = timingChanged && timer.status !== "idle";

  const save = () => {
    onSave(
      {
        ...draft,
        name: draft.name.trim().slice(0, 40) || timer.name,
        durationMs: draft.kind === "stopwatch" ? 0 : draft.durationMs,
        repeat: draft.kind === "interval" ? draft.repeat : { count: 1, restMs: 0 },
      },
      timingChanged,
    );
    onClose();
  };

  const continuous = draft.repeat.count === 0;

  return (
    <Modal
      open
      onClose={onClose}
      title="Configurações do timer"
      kicker={timer.name}
      icon={<Settings2 size={20} />}
      iconTone="ink"
      size="md"
      sticker={false}
      footer={
        <>
          {willReset && <p className="mr-auto self-center text-xs font-semibold text-base-content/70 sm:text-sm">Salvar reinicia este timer.</p>}
          <Button tone="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save}>Salvar</Button>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field label="Nome">
          <Input value={draft.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} data-autofocus />
        </Field>

        <div>
          <p className="mb-1.5 text-sm font-semibold text-base-content/80">Cor</p>
          <div role="radiogroup" aria-label="Cor" className="flex flex-wrap gap-2">
            {COLORS.map((col) => (
              <button
                key={col}
                type="button"
                role="radio"
                aria-checked={draft.color === col}
                aria-label={COLOR_META[col].label}
                title={COLOR_META[col].label}
                onClick={() => set({ color: col })}
                className={cn(
                  "size-9 rounded-full border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  COLOR_META[col].dot,
                  draft.color === col ? "scale-110 border-base-content" : "border-transparent hover:scale-105",
                )}
              />
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-semibold text-base-content/80">Tipo</p>
          <PillChoice<MultiKind>
            label="Tipo"
            tone="secondary"
            value={draft.kind}
            onChange={(kind) => set({ kind, sound: { ...draft.sound, warnAtMs: kind === "stopwatch" ? 0 : draft.sound.warnAtMs || 10_000 } })}
            options={(Object.keys(KIND_LABEL) as MultiKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))}
          />
        </div>

        {draft.kind !== "stopwatch" && (
          <DurationInput label={draft.kind === "interval" ? "Duração de cada repetição" : "Duração"} value={draft.durationMs} onChange={(durationMs) => set({ durationMs })} />
        )}

        {draft.kind === "interval" && (
          <div className="space-y-3 rounded-tl-xl rounded-br-xl border border-base-300 p-3">
            <SwitchRow label="Repetição contínua" description="Repete até você pausar." checked={continuous} onChange={(v) => set({ repeat: { ...draft.repeat, count: v ? 0 : 5 } })} />
            {!continuous && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">Repetições</span>
                <Stepper label="Repetições" value={draft.repeat.count} min={1} max={99} onChange={(count) => set({ repeat: { ...draft.repeat, count } })} />
              </div>
            )}
            <Chips label="Descanso entre repetições" options={REST_SHORTCUTS} value={draft.repeat.restMs} onChange={(restMs) => set({ repeat: { ...draft.repeat, restMs } })} format={(v) => (v ? formatDuration(v) : "Sem descanso")} />
          </div>
        )}

        <div className="space-y-2 rounded-tl-xl rounded-br-xl border border-base-300 p-3">
          <SwitchRow label="Sons deste timer" checked={draft.sound.enabled} onChange={(enabled) => set({ sound: { ...draft.sound, enabled } })} />
          {draft.kind !== "stopwatch" && draft.sound.enabled && (
            <Chips
              label="Aviso de tempo restante"
              options={WARN_SHORTCUTS.filter((v) => v < draft.durationMs)}
              value={draft.sound.warnAtMs}
              onChange={(warnAtMs) => set({ sound: { ...draft.sound, warnAtMs } })}
              format={(v) => (v ? `Faltando ${formatDuration(v)}` : "Sem aviso")}
            />
          )}
        </div>
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}

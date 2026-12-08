"use client";

import { useId, useState } from "react";
import { ChevronDown, Settings2, X } from "lucide-react";

import { IconButton, Segmented, ToolInput, ToolSwitch, cn } from "@/components/stage";
import { kit } from "@/components/stage/tool/kit-classes";

import type { CycleConfig, CyclePrefs, TestMode, TestType } from "../types";
import type { WakeLockState } from "../hooks/useWakeLock";
import {
  DURATION_PRESETS_MS,
  LIMITS,
  REPETITION_PRESETS,
  TEST_MODES,
  TEST_TYPES,
  clamp,
  formatClock,
  formatDuration,
  modeSummary,
  parseSecondsInput,
  secondsInputValue,
  testTypeLabel,
} from "../lib/presets";

const chip =
  "inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40 disabled:pointer-events-none";
const chipOn = "border-primary/40 bg-primary/10 text-primary";
const chipOff = "border-base-300 bg-base-100 text-base-content/70 hover:border-base-content/30";

/**
 * Configurações rápidas, recolhíveis e todas opcionais: nada aqui impede
 * iniciar um teste livre. Durante um teste ficam travadas (valem para o
 * próximo).
 */
export function QuickSettings({
  config,
  onChange,
  prefs,
  onPrefs,
  locked,
  wakeLock,
}: {
  config: CycleConfig;
  onChange: (patch: Partial<CycleConfig>) => void;
  prefs: CyclePrefs;
  onPrefs: (patch: Partial<CyclePrefs>) => void;
  locked: boolean;
  wakeLock: WakeLockState;
}) {
  const open = prefs.settingsOpen;
  const bodyId = useId();
  const ids = { name: useId(), target: useId(), pilot: useId(), version: useId(), notes: useId(), duration: useId(), reps: useId() };

  const summary = [
    testTypeLabel(config.type),
    modeSummary(config),
    config.targetMs != null ? `meta ${formatDuration(config.targetMs)}` : null,
    config.pilot ? config.pilot : null,
    config.robotVersion ? config.robotVersion : null,
  ].filter(Boolean);

  return (
    <section className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => onPrefs({ settingsOpen: !open })}
        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-base-content/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <Settings2 className="size-4 shrink-0 text-base-content/55" />
        <span className="shrink-0 text-[13px] font-bold">Configurações rápidas</span>
        <span className="min-w-0 flex-1 truncate text-xs text-base-content/50">{summary.join(" · ")}</span>
        <span className="hidden shrink-0 text-[11px] text-base-content/40 sm:inline">opcional</span>
        <ChevronDown className={cn("size-4 shrink-0 text-base-content/45 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div id={bodyId} className="space-y-4 border-t border-base-300 p-3 sm:p-4">
          {locked && <p className="rounded-md bg-base-200 px-3 py-2 text-xs text-base-content/65">Teste em andamento: as mudanças ficam disponíveis no próximo teste.</p>}

          <fieldset disabled={locked} className="grid gap-4 disabled:opacity-60 lg:grid-cols-2">
            <div className="grid gap-1 lg:col-span-2">
              <label htmlFor={ids.name} className={kit.label}>
                Nome do teste
              </label>
              <ToolInput
                id={ids.name}
                value={config.name}
                maxLength={LIMITS.textMax}
                placeholder="Gerado automaticamente (ex.: Intake · 05/12 14:30)"
                onChange={(e) => onChange({ name: e.target.value })}
                className="h-9"
              />
            </div>

            <div className="grid gap-1.5 lg:col-span-2">
              <span className={kit.label}>Tipo de teste</span>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tipo de teste">
                {TEST_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    role="radio"
                    aria-checked={config.type === t.value}
                    title={t.hint}
                    onClick={() => onChange({ type: t.value as TestType })}
                    className={cn(chip, config.type === t.value ? chipOn : chipOff)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-1.5 lg:col-span-2">
              <span className={kit.label}>Modalidade</span>
              <div className="flex flex-wrap items-center gap-2">
                <Segmented<TestMode>
                  label="Modalidade"
                  value={config.mode}
                  onChange={(mode) => onChange({ mode })}
                  options={TEST_MODES.map((m) => ({ value: m.value, label: m.label, title: m.hint }))}
                />
                <span className="text-xs text-base-content/50">{TEST_MODES.find((m) => m.value === config.mode)?.hint}</span>
              </div>
              {config.mode === "time" && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {DURATION_PRESETS_MS.map((ms) => (
                    <button key={ms} type="button" aria-pressed={config.durationMs === ms} onClick={() => onChange({ durationMs: ms })} className={cn(chip, config.durationMs === ms ? chipOn : chipOff)}>
                      {ms < 60_000 ? `${ms / 1000} s` : `${ms / 60_000} min`}
                    </button>
                  ))}
                  <CommitInput
                    id={ids.duration}
                    label="Duração personalizada (m:ss ou segundos)"
                    value={secondsInputValue(config.durationMs)}
                    active={!DURATION_PRESETS_MS.includes(config.durationMs as (typeof DURATION_PRESETS_MS)[number])}
                    placeholder="Personalizado"
                    suffix={formatClock(config.durationMs, false)}
                    onCommit={(text) => {
                      const ms = parseSecondsInput(text);
                      if (ms != null) onChange({ durationMs: clamp(ms, LIMITS.minDurationMs, LIMITS.maxDurationMs) });
                    }}
                  />
                </div>
              )}
              {config.mode === "reps" && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {REPETITION_PRESETS.map((n) => (
                    <button key={n} type="button" aria-pressed={config.repetitions === n} onClick={() => onChange({ repetitions: n })} className={cn(chip, config.repetitions === n ? chipOn : chipOff)}>
                      {n}
                    </button>
                  ))}
                  <CommitInput
                    id={ids.reps}
                    label="Quantidade personalizada de tentativas"
                    inputMode="numeric"
                    value={String(config.repetitions)}
                    active={!REPETITION_PRESETS.includes(config.repetitions as (typeof REPETITION_PRESETS)[number])}
                    placeholder="Personalizado"
                    suffix="tent."
                    onCommit={(text) => {
                      const n = Math.round(Number(text.replace(",", ".")));
                      if (Number.isFinite(n) && n > 0) onChange({ repetitions: clamp(n, LIMITS.minReps, LIMITS.maxReps) });
                    }}
                  />
                </div>
              )}
            </div>

            <div className="grid gap-1">
              <label htmlFor={ids.target} className={kit.label}>
                Meta de tempo por ciclo
              </label>
              <div className="flex items-center gap-1">
                <CommitInput
                  id={ids.target}
                  label=""
                  value={secondsInputValue(config.targetMs)}
                  placeholder="Sem meta (ex.: 12 ou 1:05)"
                  suffix="s"
                  className="h-9 w-full"
                  onCommit={(text) => {
                    if (!text.trim()) return onChange({ targetMs: null });
                    const ms = parseSecondsInput(text);
                    if (ms != null && ms > 0) onChange({ targetMs: clamp(ms, LIMITS.minTargetMs, LIMITS.maxTargetMs) });
                  }}
                />
                {config.targetMs != null && <IconButton label="Remover meta" icon={<X />} onClick={() => onChange({ targetMs: null })} />}
              </div>
            </div>

            <div className="grid gap-1">
              <label htmlFor={ids.pilot} className={kit.label}>
                Piloto
              </label>
              <ToolInput id={ids.pilot} value={config.pilot} maxLength={LIMITS.textMax} placeholder="Opcional" onChange={(e) => onChange({ pilot: e.target.value })} className="h-9" />
            </div>

            <div className="grid gap-1">
              <label htmlFor={ids.version} className={kit.label}>
                Versão do robô ou programação
              </label>
              <ToolInput
                id={ids.version}
                value={config.robotVersion}
                maxLength={LIMITS.textMax}
                placeholder="Ex.: garra v3 · TeleOp 1.4"
                onChange={(e) => onChange({ robotVersion: e.target.value })}
                className="h-9"
              />
            </div>

            <div className="grid gap-1">
              <label htmlFor={ids.notes} className={kit.label}>
                Observações
              </label>
              <textarea
                id={ids.notes}
                value={config.notes}
                maxLength={LIMITS.notesMax}
                rows={2}
                placeholder="Condições do teste, bateria, campo…"
                onChange={(e) => onChange({ notes: e.target.value })}
                className={cn(kit.field, "min-h-9 w-full resize-y py-1.5")}
              />
            </div>
          </fieldset>

          <div className="grid gap-x-6 border-t border-base-300 pt-3 sm:grid-cols-2">
            <ToolSwitch label="Sons" checked={prefs.sound} onChange={(sound) => onPrefs({ sound })} />
            <div>
              <ToolSwitch label="Manter a tela ligada durante o teste" checked={prefs.wakeLock} onChange={(v) => onPrefs({ wakeLock: v })} />
              {prefs.wakeLock && wakeLock === "unsupported" && <p className="text-[11px] text-base-content/50">Este navegador não permite manter a tela ligada.</p>}
              {prefs.wakeLock && wakeLock === "error" && <p className="text-[11px] text-base-content/50">O navegador recusou manter a tela ligada (economia de bateria?).</p>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** Campo de texto que só aplica ao sair ou apertar Enter (aceita "1:30", "90", "12,5"). */
function CommitInput({
  id,
  label,
  value,
  onCommit,
  placeholder,
  suffix,
  active,
  inputMode = "decimal",
  className,
}: {
  id: string;
  label: string;
  value: string;
  onCommit: (text: string) => void;
  placeholder?: string;
  suffix?: string;
  active?: boolean;
  inputMode?: "decimal" | "numeric";
  className?: string;
}) {
  // Enquanto edita, vale o rascunho; fora do foco, sempre o valor salvo.
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value;
  const showValue = draft != null || active !== false;
  return (
    <>
      {label && (
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
      )}
      <ToolInput
        id={id}
        inputMode={inputMode}
        value={showValue ? text : ""}
        placeholder={placeholder}
        suffix={showValue ? suffix : undefined}
        onFocus={() => setDraft(active === false ? "" : value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (text.trim() && text !== value) onCommit(text);
          else if (!text.trim() && active !== false) onCommit("");
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className={cn("h-8 w-36", active && "border-primary/50", className)}
      />
    </>
  );
}

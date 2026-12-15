"use client";

// Editores das partes estruturadas de uma tentativa (itens, cenas, eventos,
// critérios, partida e ciclos). Cada motor monta a tela com os que usa.

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Flag, Minus, Pause, Play, Plus, RotateCcw, Timer, Trash2, X } from "lucide-react";
import { IconButton, InlineAlert, ToolBadge, ToolButton } from "@/components/stage/tool/Tool";
import { Kbd } from "@/components/stage/core/Typography";
import type {
  CycleItem,
  EventResult,
  EventStatus,
  ItemResult,
  ProtocolDefinition,
  RulesetDefinition,
  SceneResult,
  SettingListItem,
} from "@/features/labtest/core/types";
import { asNumber } from "@/features/labtest/core/validation";
import {
  createIdle,
  currentAttemptMs,
  pauseSession,
  registerAttempt,
  resumeSession,
  startSession,
} from "@/features/leagues/ftc/cycle-test/lib/session";
import { DEFAULT_CONFIG, formatClock } from "@/features/leagues/ftc/cycle-test/lib/presets";
import type { LiveSession } from "@/features/leagues/ftc/cycle-test/types";
import { cycleSessionToImport, listCycleTestSessions } from "@/features/labtest/integrations/cycle-test";

const fmtSec = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} s`;

/** Campo numérico curto que aceita vazio (= sem dado). */
export function NumberBox({
  value,
  onChange,
  unit,
  label,
  min = 0,
  max,
  step = "any",
  className = "w-28",
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  unit?: string;
  label: string;
  min?: number;
  max?: number;
  step?: number | "any";
  className?: string;
}) {
  return (
    <label className={`input input-sm flex items-center gap-1 ${className}`}>
      <input
        type="number"
        inputMode="decimal"
        aria-label={label}
        className="min-w-0 grow"
        min={min}
        max={max}
        step={step}
        value={value === null || value === undefined ? "" : value}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      />
      {unit && <span className="text-[11px] text-base-content/45">{unit}</span>}
    </label>
  );
}

/** Contador − n +. */
export function Stepper({
  value,
  onChange,
  label,
  max = 999,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
  max?: number;
}) {
  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
      <IconButton size="xs" label={`Diminuir ${label}`} icon={<Minus />} onClick={() => onChange(Math.max(0, value - 1))} disabled={value <= 0} />
      <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <IconButton size="xs" label={`Aumentar ${label}`} icon={<Plus />} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} />
    </div>
  );
}

/* ------------------------------------------------------------- itens */

export function ItemsEditor({
  mode,
  list,
  value,
  onChange,
}: {
  mode: "checklist" | "movement" | "interaction";
  list: SettingListItem[];
  value: ItemResult[];
  onChange: (v: ItemResult[]) => void;
}) {
  const get = (id: string) => value.find((v) => v.itemId === id) ?? { itemId: id, done: false };
  const patch = (id: string, p: Partial<ItemResult>) =>
    onChange(list.map((item) => (item.id === id ? { ...get(id), ...p } : get(item.id))));
  return (
    <ul className="divide-y divide-base-300 rounded-lg border border-base-300 bg-base-100">
      {list.map((item) => {
        const r = get(item.id);
        return (
          <li key={item.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                className="checkbox checkbox-sm checkbox-primary"
                checked={r.done}
                onChange={(e) => patch(item.id, { done: e.target.checked })}
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{String(item.name)}</span>
                {mode === "interaction" && item.expected ? (
                  <span className="block text-xs text-base-content/50">Esperado: {String(item.expected)}</span>
                ) : null}
                {mode === "movement" && item.robot ? (
                  <span className="block text-xs text-base-content/50">{String(item.robot)}</span>
                ) : null}
              </span>
            </label>
            {mode === "movement" && (
              <NumberBox label={`Erro de posição em ${String(item.name)}`} unit="cm" value={r.error} onChange={(v) => patch(item.id, { error: v })} />
            )}
            {mode === "interaction" && (
              <NumberBox label={`Atraso em ${String(item.name)}`} unit="s" value={r.delaySec} onChange={(v) => patch(item.id, { delaySec: v })} />
            )}
            {mode !== "checklist" && (
              <label className="flex items-center gap-1.5 text-xs text-base-content/65">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs checkbox-error"
                  checked={r.failure === true}
                  onChange={(e) => patch(item.id, { failure: e.target.checked })}
                />
                Falhou
              </label>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------- cenas */

export function ScenesEditor({
  mode,
  list,
  value,
  onChange,
}: {
  mode: "single" | "all";
  list: SettingListItem[];
  value: SceneResult[];
  onChange: (v: SceneResult[]) => void;
}) {
  const blank = (sceneId: string): SceneResult => ({
    sceneId,
    actualSec: null,
    actionsDone: null,
    completed: false,
    failures: 0,
    interventions: 0,
  });
  const shown = mode === "single" ? value.slice(0, 1) : list.map((s) => value.find((v) => v.sceneId === s.id) ?? blank(s.id));
  const patch = (sceneId: string, p: Partial<SceneResult>) => {
    if (mode === "single") return onChange([{ ...(value[0] ?? blank(sceneId)), ...p, sceneId }]);
    onChange(shown.map((s) => (s.sceneId === sceneId ? { ...s, ...p } : s)));
  };

  return (
    <div className="flex flex-col gap-3">
      {mode === "single" && (
        <select
          aria-label="Cena ensaiada"
          className="select select-sm w-full sm:w-80"
          value={value[0]?.sceneId ?? ""}
          onChange={(e) => onChange(e.target.value ? [{ ...(value[0] ?? blank(e.target.value)), sceneId: e.target.value }] : [])}
        >
          <option value="">Escolha a cena…</option>
          {list.map((s) => (
            <option key={s.id} value={s.id}>
              {String(s.name)}
            </option>
          ))}
        </select>
      )}
      {shown.map((scene) => {
        const def = list.find((s) => s.id === scene.sceneId);
        if (!def) return null;
        const expected = asNumber(def.expectedSec);
        const planned = asNumber(def.plannedActions);
        return (
          <fieldset key={scene.sceneId} className="rounded-lg border border-base-300 bg-base-100 p-3">
            <legend className="px-1 text-sm font-semibold">{String(def.name)}</legend>
            <p className="mb-2 text-xs text-base-content/50">
              Prevista: {fmtSec(expected)}
              {planned !== null && ` · ${planned} ações previstas`}
              {def.robots ? ` · ${String(def.robots)}` : ""}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm checkbox-primary"
                  checked={scene.completed}
                  onChange={(e) => patch(scene.sceneId, { completed: e.target.checked })}
                />
                Concluída
              </label>
              <span className="flex items-center gap-2 text-xs text-base-content/60">
                Duração real
                <NumberBox label={`Duração real de ${String(def.name)}`} unit="s" value={scene.actualSec} onChange={(v) => patch(scene.sceneId, { actualSec: v })} />
              </span>
              {planned !== null && (
                <span className="flex items-center gap-2 text-xs text-base-content/60">
                  Ações feitas
                  <Stepper label="ações realizadas" value={scene.actionsDone ?? 0} max={999} onChange={(v) => patch(scene.sceneId, { actionsDone: v })} />
                </span>
              )}
              <span className="flex items-center gap-2 text-xs text-base-content/60">
                Falhas
                <Stepper label="falhas" value={scene.failures} onChange={(v) => patch(scene.sceneId, { failures: v })} />
              </span>
              <span className="flex items-center gap-2 text-xs text-base-content/60">
                Intervenções
                <Stepper label="intervenções" value={scene.interventions} onChange={(v) => patch(scene.sceneId, { interventions: v })} />
              </span>
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------- cronômetro simples */

/** Relógio da tentativa (marca instantes em segundos desde o início). */
export type Clock = ReturnType<typeof useElapsed>;
export function useElapsed() {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(id);
  }, [startedAt]);
  const elapsed = startedAt === null ? 0 : Math.max(0, now - startedAt) / 1000;
  return {
    running: startedAt !== null,
    elapsed,
    start: () => {
      const t = performance.now();
      setStartedAt(t);
      setNow(t);
    },
    reset: () => setStartedAt(null),
    mark: () => (startedAt === null ? null : Math.round(((performance.now() - startedAt) / 1000) * 100) / 100),
  };
}

/* ------------------------------------------------------------ eventos */

const STATUS_META: Record<EventStatus, { label: string; short: string; tone: "success" | "warning" | "error" | "neutral" }> = {
  ok: { label: "No tempo", short: "OK", tone: "success" },
  early: { label: "Antecipado", short: "Antes", tone: "warning" },
  late: { label: "Atrasado", short: "Atraso", tone: "warning" },
  missed: { label: "Não executado", short: "Não fez", tone: "error" },
  wrong: { label: "Incorreto", short: "Errado", tone: "error" },
};
export const EVENT_STATUS_ORDER: EventStatus[] = ["ok", "early", "late", "missed", "wrong"];

/** Status de um evento: a marcação rápida vale; sem ela, sai do instante. */
export function eventStatus(e: EventResult | undefined, expected: number | null, tolerance: number): EventStatus | null {
  if (!e) return null;
  if (e.status) return e.status;
  if (e.actualSec === null || expected === null) return null;
  const d = e.actualSec - expected;
  return Math.abs(d) <= tolerance ? "ok" : d < 0 ? "early" : "late";
}

export function EventsEditor({
  list,
  value,
  onChange,
  tolerance,
  statuses = false,
  clock: shared,
}: {
  list: SettingListItem[];
  value: EventResult[];
  onChange: (v: EventResult[]) => void;
  tolerance: number;
  /** Marcação rápida (no tempo, antecipado, atrasado, não executado, incorreto). */
  statuses?: boolean;
  /** Relógio compartilhado com o resto da tela (ensaio geral). */
  clock?: Clock;
}) {
  const own = useElapsed();
  const clock = shared ?? own;
  const byId = new Map(value.map((v) => [v.eventId, v]));
  const write = (id: string, p: Partial<EventResult>) =>
    onChange(
      list.map((e) => {
        const cur = byId.get(e.id) ?? { eventId: e.id, actualSec: null, status: null };
        return e.id === id ? { ...cur, ...p, eventId: e.id } : cur;
      }),
    );
  const sorted = [...list].sort((a, b) => (asNumber(a.expectedSec) ?? 0) - (asNumber(b.expectedSec) ?? 0));
  const nextPending = sorted.find((e) => {
    const r = byId.get(e.id);
    return !r || (r.actualSec === null && !r.status);
  });
  const marked = sorted.filter((e) => eventStatus(byId.get(e.id), asNumber(e.expectedSec), tolerance)).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-base-300 bg-base-200/40 px-3 py-2">
        {!shared && (
          <>
            <Timer className="size-4 text-base-content/50" />
            <span className="font-mono text-lg font-bold tabular-nums">{clock.elapsed.toFixed(1)} s</span>
            {!clock.running && (
              <ToolButton size="sm" variant="primary" icon={<Play />} onClick={clock.start}>
                Iniciar ensaio
              </ToolButton>
            )}
          </>
        )}
        {clock.running && (
          <>
            <ToolButton
              size="sm"
              variant="primary"
              icon={<Flag />}
              disabled={!nextPending}
              onClick={() => nextPending && write(nextPending.id, { actualSec: clock.mark(), status: null })}
            >
              {nextPending ? `Aconteceu agora: “${String(nextPending.name)}”` : "Todos marcados"}
            </ToolButton>
            {!shared && (
              <ToolButton size="sm" icon={<RotateCcw />} onClick={clock.reset}>
                Zerar relógio
              </ToolButton>
            )}
          </>
        )}
        {shared && !clock.running && (
          <span className="text-xs text-base-content/55">Comece o roteiro ao vivo para marcar pelo relógio — ou marque só o status.</span>
        )}
        <span className="ml-auto text-xs text-base-content/50">
          {marked}/{list.length} marcados · tolerância ±{tolerance} s
        </span>
      </div>
      <ul className="divide-y divide-base-300 rounded-lg border border-base-300 bg-base-100">
        {sorted.map((event) => {
          const r = byId.get(event.id);
          const actual = r?.actualSec ?? null;
          const expected = asNumber(event.expectedSec);
          const error = actual !== null && expected !== null ? actual - expected : null;
          const status = eventStatus(r, expected, tolerance);
          return (
            <li key={event.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 ${event.id === nextPending?.id && clock.running ? "bg-primary/5" : ""}`}>
              <span className="min-w-0 flex-1 basis-48">
                <span className="block text-sm font-medium">{String(event.name)}</span>
                <span className="block text-xs text-base-content/50">
                  Previsto: {fmtSec(expected)}
                  {actual !== null && ` · real ${fmtSec(actual)}`}
                  {error !== null && ` (${error > 0 ? "+" : ""}${error.toFixed(1)} s)`}
                </span>
              </span>
              {statuses ? (
                <span className="flex flex-wrap gap-1" role="radiogroup" aria-label={`Como saiu ${String(event.name)}`}>
                  {EVENT_STATUS_ORDER.map((st) => {
                    const on = r?.status === st;
                    const meta = STATUS_META[st];
                    return (
                      <button
                        key={st}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        title={meta.label}
                        onClick={() => write(event.id, { status: on ? null : st })}
                        className={`min-h-8 rounded-md border px-2 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                          on
                            ? meta.tone === "success"
                              ? "border-success bg-success/15 text-success"
                              : meta.tone === "warning"
                                ? "border-warning bg-warning/15 text-warning-content"
                                : "border-error bg-error/10 text-error"
                            : "border-base-300 text-base-content/60 hover:border-base-content/30"
                        }`}
                      >
                        {meta.short}
                      </button>
                    );
                  })}
                </span>
              ) : (
                <NumberBox label={`Instante real de ${String(event.name)}`} unit="s" value={actual} onChange={(v) => write(event.id, { actualSec: v })} />
              )}
              <span className="w-24 text-right text-xs">
                {status ? (
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      STATUS_META[status].tone === "success"
                        ? "bg-success/15 text-success"
                        : STATUS_META[status].tone === "warning"
                          ? "bg-warning/20 text-warning-content"
                          : "bg-error/10 text-error"
                    }`}
                  >
                    {STATUS_META[status].label}
                  </span>
                ) : (
                  <span className="text-base-content/40">sem marcação</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-base-content/50">
        Evento sem marcação fica como “sem dado”, e não como erro. {statuses && "A marcação rápida vale mais que o instante do relógio."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------- critérios */

export function ScoresEditor({
  list,
  value,
  onChange,
}: {
  list: SettingListItem[];
  value: Record<string, number | null>;
  onChange: (v: Record<string, number | null>) => void;
}) {
  return (
    <ul className="divide-y divide-base-300 rounded-lg border border-base-300 bg-base-100">
      {list.map((c) => {
        const max = asNumber(c.max) ?? 5;
        const v = value[c.id] ?? null;
        return (
          <li key={c.id} className="grid gap-2 px-3 py-2.5 sm:grid-cols-[1fr_16rem_3rem] sm:items-center">
            <span className="text-sm font-medium">
              {String(c.name)}
              {asNumber(c.weight) !== null && asNumber(c.weight) !== 1 && (
                <span className="ml-1.5 text-xs text-base-content/45">peso {String(c.weight)}</span>
              )}
            </span>
            <input
              type="range"
              aria-label={`Nota de ${String(c.name)}`}
              min={0}
              max={max}
              step={max <= 10 ? 1 : 0.5}
              className="range range-xs range-primary"
              value={v ?? 0}
              onChange={(e) => onChange({ ...value, [c.id]: Number(e.target.value) })}
            />
            <span className="text-right font-mono text-sm tabular-nums">
              {v === null ? (
                <button type="button" className="text-xs text-primary hover:underline" onClick={() => onChange({ ...value, [c.id]: 0 })}>
                  avaliar
                </button>
              ) : (
                `${v}/${max}`
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------- partida */

export function MatchEditor({
  ruleset,
  value,
  onChange,
}: {
  ruleset: RulesetDefinition;
  value: Record<string, number | boolean>;
  onChange: (v: Record<string, number | boolean>) => void;
}) {
  // Prévia: o servidor recalcula o placar com o mesmo regulamento.
  const score = useMemo(() => ruleset.score(value), [ruleset, value]);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-base-300 bg-base-200/40 px-3 py-2 text-sm">
        <span className="font-semibold">{ruleset.name}</span>
        <span className="text-base-content/50">{ruleset.season}</span>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {ruleset.phases.map((p) => (
            <ToolBadge key={p.id}>
              {p.label} {Math.floor(p.durationSec / 60)}:{String(p.durationSec % 60).padStart(2, "0")}
            </ToolBadge>
          ))}
        </span>
      </div>
      {ruleset.phases
        .filter((phase) => ruleset.elements.some((e) => e.phase === phase.id))
        .map((phase) => (
          <fieldset key={phase.id} className="rounded-lg border border-base-300 bg-base-100 p-3">
            <legend className="px-1 text-sm font-semibold">
              {phase.label}
              <span className="ml-2 font-mono text-xs text-base-content/55">{score.byPhase[phase.id] ?? 0} pts</span>
            </legend>
            <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {ruleset.elements
                .filter((e) => e.phase === phase.id)
                .map((el) => (
                  <li key={el.key} className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className={`block text-sm ${el.penalty ? "text-error" : ""}`}>{el.label}</span>
                      {el.description && <span className="block text-[11px] text-base-content/45">{el.description}</span>}
                    </span>
                    <Stepper
                      label={el.label}
                      max={el.max}
                      value={typeof value[el.key] === "number" ? (value[el.key] as number) : 0}
                      onChange={(v) => onChange({ ...value, [el.key]: v })}
                    />
                  </li>
                ))}
            </ul>
          </fieldset>
        ))}
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-lg bg-primary/8 px-4 py-3">
        <span className="text-sm text-base-content/60">Pontuação da aliança</span>
        <span className="text-2xl font-black tabular-nums">{score.total}</span>
        {score.penalties > 0 && <span className="text-sm text-error">{score.penalties} pts em faltas para o adversário</span>}
        {ruleset.reference && (
          <a href={ruleset.reference} target="_blank" rel="noreferrer" className="ml-auto text-xs text-primary hover:underline">
            Manual da temporada
          </a>
        )}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- ciclos */

const idleLive = () => createIdle({ ...DEFAULT_CONFIG, name: "LabTest" }, "labtest");
let cycleSeq = 0;

export function CyclesEditor({
  protocol,
  stages,
  value,
  onChange,
  onSource,
  targetSec,
}: {
  protocol: ProtocolDefinition;
  stages: SettingListItem[];
  value: CycleItem[];
  onChange: (v: CycleItem[]) => void;
  onSource: (source: "manual" | "cycle-test") => void;
  targetSec: number | null;
}) {
  // Mesmo relógio do Cycle Test (tempo ativo, pausas, toque duplo ignorado):
  // as funções puras de `cycle-test/lib/session.ts`, sem um segundo cronômetro.
  const [live, setLive] = useState<LiveSession>(idleLive);
  const [now, setNow] = useState(0);
  const liveRef = useRef(live);
  const valueRef = useRef(value);
  useEffect(() => {
    liveRef.current = live;
    valueRef.current = value;
  });
  const clock = { live, now };
  const apply = (fn: (l: LiveSession, t: number) => LiveSession) => {
    const t = performance.now();
    setLive(fn(liveRef.current, t));
    setNow(t);
  };
  const [importOpen, setImportOpen] = useState(false);
  const [sessions, setSessions] = useState<ReturnType<typeof listCycleTestSessions>>([]);
  const failureIds = useMemo(() => new Set(protocol.failureTypes.map((f) => f.id)), [protocol]);

  useEffect(() => {
    if (live.status !== "running") return;
    const id = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(id);
  }, [live.status]);

  const register = (status: "success" | "failure") => {
    const t = performance.now();
    const result = registerAttempt(liveRef.current, status, t, `c${cycleSeq++}`);
    if (result.kind !== "ok") return;
    liveRef.current = result.live;
    setLive(result.live);
    setNow(t);
    onChange([...valueRef.current, { durationSec: Math.round(result.attempt.durationMs) / 1000, success: status === "success" }]);
  };
  const patch = (index: number, p: Partial<CycleItem>) =>
    onChange(value.map((c, i) => (i === index ? { ...c, ...p } : c)));
  const running = clock.live.status === "running";

  // Atalhos durante a sessão: Espaço = sucesso, F = falha.
  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /input|textarea|select/i.test(target.tagName)) return;
      if (e.code === "Space") {
        e.preventDefault();
        register("success");
      } else if (e.key.toLowerCase() === "f") {
        register("failure");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-base-300 bg-base-200/40 px-3 py-2">
        <Timer className="size-4 text-base-content/50" />
        <span className="font-mono text-lg font-bold tabular-nums">
          {formatClock(clock.live.status === "idle" ? 0 : currentAttemptMs(clock.live, clock.now))}
        </span>
        {clock.live.status === "idle" ? (
          <ToolButton size="sm" variant="primary" icon={<Play />} onClick={() => apply((l, t) => startSession(l, t, new Date()))}>
            Iniciar cronômetro
          </ToolButton>
        ) : (
          <>
            <ToolButton size="sm" variant="primary" disabled={!running} onClick={() => register("success")}>
              Ciclo ok <Kbd>Espaço</Kbd>
            </ToolButton>
            <ToolButton size="sm" variant="danger" disabled={!running} onClick={() => register("failure")}>
              Falhou <Kbd>F</Kbd>
            </ToolButton>
            {running ? (
              <IconButton label="Pausar" icon={<Pause />} onClick={() => apply(pauseSession)} />
            ) : (
              <IconButton label="Retomar" icon={<Play />} onClick={() => apply(resumeSession)} />
            )}
            <IconButton label="Parar cronômetro" icon={<X />} onClick={() => apply(() => idleLive())} />
          </>
        )}
        <span className="ml-auto flex flex-wrap gap-2">
          <ToolButton size="sm" icon={<Plus />} onClick={() => onChange([...value, { durationSec: targetSec ?? 10, success: true }])}>
            Ciclo manual
          </ToolButton>
          {protocol.features.includes("cycle-test-import") && (
            <ToolButton
              size="sm"
              icon={<Download />}
              onClick={() => {
                setSessions(listCycleTestSessions());
                setImportOpen((o) => !o);
              }}
            >
              Importar do Cycle Test
            </ToolButton>
          )}
        </span>
      </div>

      {importOpen && (
        <div className="rounded-lg border border-base-300 bg-base-100 p-3">
          {sessions.length === 0 ? (
            <p className="text-sm text-base-content/60">
              Nenhuma sessão do Cycle Test salva neste aparelho. Elas ficam no navegador em que foram cronometradas.
            </p>
          ) : (
            <ul className="divide-y divide-base-300">
              {sessions.slice(0, 10).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{s.name}</span>
                    <span className="text-xs text-base-content/50">
                      {new Date(s.endedAt).toLocaleString("pt-BR")} · {s.attempts.length} tentativas
                    </span>
                  </span>
                  <ToolButton
                    size="xs"
                    onClick={() => {
                      const imported = cycleSessionToImport(s, failureIds);
                      onChange([...value, ...imported.cycles]);
                      onSource("cycle-test");
                      setImportOpen(false);
                    }}
                  >
                    Importar
                  </ToolButton>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {value.length === 0 ? (
        <InlineAlert type="info">
          Cronometre os ciclos aqui, adicione manualmente ou importe uma sessão do Cycle Test.
        </InlineAlert>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>#</th>
                <th>Duração</th>
                <th>Resultado</th>
                {stages.map((s) => (
                  <th key={s.id}>{String(s.name)}</th>
                ))}
                <th className="sr-only">Remover</th>
              </tr>
            </thead>
            <tbody>
              {value.map((c, i) => (
                <tr key={i}>
                  <td className="font-mono text-xs">{i + 1}</td>
                  <td>
                    <NumberBox label={`Duração do ciclo ${i + 1}`} unit="s" value={c.durationSec} className="w-24" onChange={(v) => patch(i, { durationSec: v ?? 0 })} />
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Resultado do ciclo ${i + 1}`}
                        className="select select-xs"
                        value={c.success ? "ok" : "fail"}
                        onChange={(e) => patch(i, { success: e.target.value === "ok", failure: e.target.value === "ok" ? null : c.failure })}
                      >
                        <option value="ok">Ok</option>
                        <option value="fail">Falhou</option>
                      </select>
                      {!c.success && (
                        <select
                          aria-label={`Falha do ciclo ${i + 1}`}
                          className="select select-xs"
                          value={c.failure ?? ""}
                          onChange={(e) => patch(i, { failure: e.target.value || null })}
                        >
                          <option value="">Tipo de falha…</option>
                          {protocol.failureTypes.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </td>
                  {stages.map((s) => (
                    <td key={s.id}>
                      <NumberBox
                        label={`${String(s.name)} no ciclo ${i + 1}`}
                        unit="s"
                        className="w-20"
                        value={c.stages?.[s.id] ?? null}
                        onChange={(v) => patch(i, { stages: { ...(c.stages ?? {}), [s.id]: v } })}
                      />
                    </td>
                  ))}
                  <td>
                    <IconButton size="xs" label={`Remover ciclo ${i + 1}`} icon={<Trash2 />} variant="danger" onClick={() => onChange(value.filter((_, j) => j !== i))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

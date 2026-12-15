"use client";

// Telas de execução ao vivo do Competitivo: missões do catálogo (rápido ou
// detalhado), cooperação, contadores do TeleOp, botões do treino de
// objetivos, roteiro de cenas e cronômetro por fases. Pensadas para marcar
// com um toque durante o treino, sem formulário no meio do caminho.

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, CircleCheck, CircleX, Flag, Hand, Minus, Pause, Play, RotateCcw, SkipForward, Square, TriangleAlert } from "lucide-react";
import { ToolBadge, ToolButton } from "@/components/stage/tool/Tool";
import type {
  CycleItem,
  FailureTypeDef,
  FllMissionAnswer,
  MissionResult,
  ParticipantResult,
  RulesetDefinition,
  SceneResult,
  SettingListItem,
} from "@/features/labtest/core/types";
import { asNumber } from "@/features/labtest/core/validation";
import {
  scoreSnapshotMission,
  snapshotMissionMax,
  type CatalogSnapshot,
  type ChallengeMission,
} from "@/features/labtest/competitions/fll/catalog";
import { scoreObjective, type FEMission } from "@/features/labtest/lib/future-edition";
import { LegacyMissionControls } from "@/features/labtest/components/new/LegacyMissionControls";
import type { LegacyMission } from "@/features/labtest/hooks/useCreateTest";
import FeMissionCard from "@/features/scoring/future-edition/components/MissionCard";
import type { Mission as FeScoringMission } from "@/features/scoring/future-edition/types";
import { NumberBox, type Clock } from "./ProtocolParts";

const clockText = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Ignora atalhos quando o foco está num campo de texto. */
export const typingTarget = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/* ======================================================== missões */

const MISSION_STATUS: { value: NonNullable<MissionResult["status"]>; label: string; cls: string }[] = [
  { value: "success", label: "Deu certo", cls: "border-success bg-success/15 text-success" },
  { value: "partial", label: "Parcial", cls: "border-warning bg-warning/20 text-warning-content" },
  { value: "failure", label: "Falhou", cls: "border-error bg-error/10 text-error" },
  { value: "skipped", label: "Não fez", cls: "border-base-content/30 bg-base-200 text-base-content/70" },
];

export function blankMissions(catalog: CatalogSnapshot): MissionResult[] {
  return catalog.missions.map((m) => ({ missionId: m.id, status: null, answer: null, objectives: null, points: null, failure: null }));
}

function MissionDetail({
  catalog,
  result,
  onChange,
}: {
  catalog: CatalogSnapshot;
  result: MissionResult;
  onChange: (p: Partial<MissionResult>) => void;
}) {
  if (catalog.source === "fll-challenge") {
    const mission = catalog.missions.find((m) => m.id === result.missionId) as ChallengeMission;
    const answer: FllMissionAnswer = result.answer ?? { value: 0, subAnswers: {} };
    return (
      <LegacyMissionControls
        mission={mission as unknown as LegacyMission}
        value={answer.value}
        subAnswers={answer.subAnswers}
        onChange={(value) => onChange({ answer: { ...answer, value } })}
        onSubChange={(sub, v) => onChange({ answer: { ...answer, subAnswers: { ...answer.subAnswers, [sub]: v } } })}
      />
    );
  }
  const mission = catalog.missions.find((m) => m.id === result.missionId) as FEMission;
  const values = result.objectives ?? {};
  return (
    <FeMissionCard
      mission={mission as unknown as FeScoringMission}
      values={values}
      objectiveScores={mission.objectives.map((o) => ({ id: o.id, score: scoreObjective(o, values[o.id]) }))}
      missionScore={scoreSnapshotMission(catalog, mission.id, { objectives: values }) ?? 0}
      onChange={(id, v) => onChange({ objectives: { ...values, [id]: v } })}
    />
  );
}

export function MissionsEditor({
  catalog,
  detail,
  failureTypes,
  value,
  onChange,
}: {
  catalog: CatalogSnapshot;
  detail: "quick" | "detailed";
  failureTypes: FailureTypeDef[];
  value: MissionResult[];
  onChange: (v: MissionResult[]) => void;
}) {
  const [open, setOpen] = useState<string | null>(catalog.missions.length === 1 ? catalog.missions[0].id : null);
  const rows = catalog.missions.map((m) => value.find((v) => v.missionId === m.id) ?? blankMissions(catalog).find((b) => b.missionId === m.id)!);
  const patch = (id: string, p: Partial<MissionResult>) => onChange(rows.map((r) => (r.missionId === id ? { ...r, ...p } : r)));
  const total = rows.reduce((s, r) => s + (detail === "detailed" ? (scoreSnapshotMission(catalog, r.missionId, r) ?? 0) : 0), 0);
  const max = catalog.missions.reduce((s, m) => s + (snapshotMissionMax(catalog, m.id) ?? 0), 0);

  return (
    <div className="flex flex-col gap-2">
      {detail === "detailed" && (
        <p className="text-sm">
          <span className="font-mono text-2xl font-bold tabular-nums">{total}</span>
          <span className="text-base-content/55"> / {max} pts pelo pontuador oficial</span>
        </p>
      )}
      <ol className="flex flex-col gap-2">
        {rows.map((r, i) => {
          const m = catalog.missions.find((x) => x.id === r.missionId)!;
          const code = "code" in m ? m.code : m.id;
          const name = "title" in m ? m.title : m.name;
          const pts = detail === "detailed" ? scoreSnapshotMission(catalog, r.missionId, r) : null;
          const expanded = detail === "detailed" && open === r.missionId;
          return (
            <li key={r.missionId} className="rounded-lg border border-base-300 bg-base-100">
              <div className="flex flex-wrap items-center gap-2 px-3 py-2">
                {rows.length > 1 && <span className="w-5 text-right font-mono text-xs text-base-content/45">{i + 1}</span>}
                <span className="min-w-0 flex-1 basis-40">
                  <span className="font-mono text-[11px] text-base-content/50">{code}</span>{" "}
                  <span className="text-sm font-semibold">{name}</span>
                </span>
                <span className="flex flex-wrap gap-1" role="radiogroup" aria-label={`Como saiu ${code}`}>
                  {MISSION_STATUS.map((st) => {
                    const on = r.status === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => patch(r.missionId, { status: on ? null : st.value, failure: st.value === "success" ? null : r.failure })}
                        className={`min-h-9 rounded-md border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                          on ? st.cls : "border-base-300 text-base-content/60 hover:border-base-content/30"
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </span>
                {detail === "detailed" && (
                  <button
                    type="button"
                    className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-semibold text-primary hover:bg-primary/5"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : r.missionId)}
                  >
                    {pts ?? 0} pts {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                  </button>
                )}
              </div>
              {(r.status === "failure" || r.status === "partial") && failureTypes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-base-300 px-3 py-2">
                  <span className="text-[11px] text-base-content/55">Por quê?</span>
                  {failureTypes.map((f) => {
                    const on = r.failure === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => patch(r.missionId, { failure: on ? null : f.id })}
                        className={`rounded-full border px-2 py-0.5 text-[11px] ${on ? "border-error bg-error/10 text-error" : "border-base-300 text-base-content/60"}`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              )}
              {expanded && (
                <div className="border-t border-base-300 p-3">
                  <MissionDetail catalog={catalog} result={r} onChange={(p) => patch(r.missionId, p)} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-base-content/50">
        {detail === "quick"
          ? "Registro rápido: só como a missão saiu. Troque para o detalhado para pontuar critério a critério."
          : "Os pontos são recalculados no servidor com as regras copiadas na criação do teste."}
      </p>
    </div>
  );
}

/* ======================================================== cooperação */

export function ParticipantsEditor({
  people,
  duties,
  value,
  onChange,
}: {
  people: SettingListItem[];
  duties: SettingListItem[];
  value: ParticipantResult[];
  onChange: (v: ParticipantResult[]) => void;
}) {
  const rows = people.map(
    (p) => value.find((v) => v.participantId === p.id) ?? { participantId: p.id, done: [], waitSec: null, points: null, failure: false },
  );
  const patch = (id: string, p: Partial<ParticipantResult>) => onChange(rows.map((r) => (r.participantId === id ? { ...r, ...p } : r)));
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {rows.map((r) => {
        const person = people.find((p) => p.id === r.participantId)!;
        const own = duties.filter((d) => d.dono === person.id);
        const list = own.length ? own : duties.filter((d) => !d.dono);
        return (
          <fieldset key={r.participantId} className="rounded-lg border border-base-300 bg-base-100 p-3">
            <legend className="px-1 text-sm font-semibold">{String(person.name)}</legend>
            {list.length === 0 ? (
              <p className="text-xs text-base-content/50">Nenhuma responsabilidade atribuída.</p>
            ) : (
              <ul className="mb-3 flex flex-col gap-1">
                {list.map((d) => {
                  const on = r.done.includes(d.id);
                  return (
                    <li key={d.id}>
                      <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded px-1.5 text-sm hover:bg-base-200">
                        <input
                          type="checkbox"
                          className="checkbox checkbox-sm checkbox-primary"
                          checked={on}
                          onChange={() => patch(r.participantId, { done: on ? r.done.filter((x) => x !== d.id) : [...r.done, d.id] })}
                        />
                        <span className="min-w-0 flex-1">{String(d.name)}</span>
                        {d.regiao ? <span className="text-[11px] text-base-content/45">{String(d.regiao)}</span> : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-base-content/60">
              <span className="flex items-center gap-2">
                Tempo parado
                <NumberBox label={`Tempo parado de ${String(person.name)}`} unit="s" value={r.waitSec} onChange={(v) => patch(r.participantId, { waitSec: v })} />
              </span>
              <span className="flex items-center gap-2">
                Pontos
                <NumberBox label={`Pontos de ${String(person.name)}`} unit="pts" value={r.points} onChange={(v) => patch(r.participantId, { points: v })} />
              </span>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs checkbox-error"
                  checked={r.failure === true}
                  onChange={(e) => patch(r.participantId, { failure: e.target.checked })}
                />
                Teve falha
              </label>
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}

/* ======================================================== cronômetro */

/** Cronômetro regressivo (ou progressivo sem limite) com pausa. */
export function useCountdown(limitSec: number | null) {
  const [acc, setAcc] = useState(0);
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (since === null) return;
    const id = window.setInterval(() => {
      const t = performance.now();
      // Ao bater o limite, o relógio para sozinho.
      if (limitSec && acc + (t - since) / 1000 >= limitSec) {
        setAcc(limitSec);
        setSince(null);
        return;
      }
      setNow(t);
    }, 100);
    return () => window.clearInterval(id);
  }, [since, acc, limitSec]);
  const raw = acc + (since === null ? 0 : Math.max(0, now - since) / 1000);
  const elapsed = limitSec ? Math.min(raw, limitSec) : raw;
  const over = limitSec !== null && raw >= limitSec;
  return {
    running: since !== null,
    elapsed,
    remaining: limitSec ? Math.max(0, limitSec - elapsed) : null,
    done: over,
    start: () => {
      const t = performance.now();
      setSince(t);
      setNow(t);
    },
    pause: () => {
      setAcc((a) => a + (since === null ? 0 : (performance.now() - since) / 1000));
      setSince(null);
    },
    reset: () => {
      setAcc(0);
      setSince(null);
    },
  };
}

/* ======================================================== fases da partida */

export function PhaseTimer({
  ruleset,
  only,
  onElapsed,
}: {
  ruleset: RulesetDefinition;
  /** Só estas fases (ex.: AUTO no treino de autônomo). */
  only?: string[];
  onElapsed?: (sec: number) => void;
}) {
  const phases = ruleset.phases.filter((p) => !only || only.includes(p.id));
  const total = phases.reduce((s, p) => s + p.durationSec, 0);
  const t = useCountdown(total);
  const ends = phases.map((_, i) => phases.slice(0, i + 1).reduce((sum, p) => sum + p.durationSec, 0));
  const currentIdx = ends.findIndex((end) => t.elapsed < end);
  const current = phases[currentIdx >= 0 ? currentIdx : phases.length - 1];
  const phaseEnd = phases.slice(0, phases.indexOf(current) + 1).reduce((s, p) => s + p.durationSec, 0);
  const reported = useRef<number | null>(null);
  useEffect(() => {
    if (!onElapsed || t.running || t.elapsed === 0 || reported.current === t.elapsed) return;
    reported.current = t.elapsed;
    onElapsed(Math.round(t.elapsed * 10) / 10);
  }, [t.running, t.elapsed, onElapsed]);

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-base-300 bg-base-100 p-3">
      <div aria-live="off">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">{t.done ? "Fim" : current.label}</p>
        <p className="font-mono text-4xl font-bold tabular-nums leading-none">{clockText(t.done ? 0 : phaseEnd - t.elapsed)}</p>
      </div>
      <ol className="flex flex-1 gap-1" aria-label="Fases">
        {phases.map((p) => (
          <li
            key={p.id}
            style={{ flexGrow: p.durationSec }}
            className={`h-2 rounded-full ${p === current && !t.done ? "bg-primary" : phases.indexOf(p) < phases.indexOf(current) || t.done ? "bg-primary/40" : "bg-base-300"}`}
            title={`${p.label} · ${p.durationSec} s`}
          />
        ))}
      </ol>
      <div className="flex gap-1.5">
        {t.running ? (
          <ToolButton size="sm" icon={<Pause />} onClick={t.pause}>
            Pausar
          </ToolButton>
        ) : (
          <ToolButton size="sm" variant="primary" icon={<Play />} disabled={t.done} onClick={t.start}>
            {t.elapsed > 0 ? "Continuar" : "Iniciar"}
          </ToolButton>
        )}
        <ToolButton size="sm" icon={<RotateCcw />} onClick={t.reset} disabled={t.elapsed === 0}>
          Zerar
        </ToolButton>
      </div>
      <p className="w-full text-[11px] text-base-content/45">
        Fases de {ruleset.name} ({ruleset.season}). Ao pausar, o tempo vai para a tentativa.
      </p>
    </div>
  );
}

/* ======================================================== TeleOp */

export function CountersBoard({
  list,
  durationSec,
  value,
  onChange,
  onTime,
}: {
  list: SettingListItem[];
  durationSec: number;
  value: Record<string, number>;
  onChange: (v: Record<string, number>) => void;
  onTime: (sec: number) => void;
}) {
  const t = useCountdown(durationSec);
  const latest = useRef({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
  });
  const bump = (id: string, d: number) => {
    const { value: v, onChange: set } = latest.current;
    set({ ...v, [id]: Math.max(0, (v[id] ?? 0) + d) });
  };
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !t.running) onTime(Math.round(t.elapsed * 10) / 10);
    wasRunning.current = t.running;
  }, [t.running, t.elapsed, onTime]);

  // 1–8 somam no contador correspondente (com o treino rodando ou não).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= list.length) {
        e.preventDefault();
        bump(list[n - 1].id, 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [list]);

  const tone = (kind: unknown) =>
    kind === "erro" ? "border-error/40 bg-error/5 text-error" : kind === "ciclo" ? "border-info/40 bg-info/5" : "border-base-300 bg-base-100";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
        <p className={`font-mono text-5xl font-bold tabular-nums leading-none ${t.remaining !== null && t.remaining <= 10 && t.running ? "text-error" : ""}`}>
          {clockText(t.remaining ?? t.elapsed)}
        </p>
        <div className="flex gap-1.5">
          {t.running ? (
            <ToolButton size="md" icon={<Pause />} onClick={t.pause}>
              Pausar
            </ToolButton>
          ) : (
            <ToolButton size="md" variant="primary" icon={<Play />} disabled={t.done} onClick={t.start}>
              {t.elapsed > 0 ? "Continuar" : "Começar treino"}
            </ToolButton>
          )}
          <ToolButton size="md" icon={<RotateCcw />} disabled={t.elapsed === 0} onClick={t.reset}>
            Zerar
          </ToolButton>
        </div>
        {t.done && <ToolBadge tone="success">Tempo encerrado — revise e salve</ToolBadge>}
      </div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {list.map((c, i) => (
          <li key={c.id} className={`flex flex-col overflow-hidden rounded-xl border ${tone(c.kind)}`}>
            <button
              type="button"
              onClick={() => bump(c.id, 1)}
              className="flex min-h-28 flex-1 flex-col items-center justify-center gap-1 p-3 transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-primary"
              aria-label={`Somar 1 em ${String(c.name)} (tecla ${i + 1})`}
            >
              <span className="font-mono text-5xl font-bold tabular-nums leading-none">{value[c.id] ?? 0}</span>
              <span className="text-center text-xs font-semibold">{String(c.name)}</span>
            </button>
            <div className="flex items-center justify-between border-t border-current/15 px-2 py-1 text-[11px] text-base-content/55">
              <kbd className="font-mono">{i + 1}</kbd>
              <button type="button" className="inline-flex min-h-7 items-center gap-1 rounded px-1.5 hover:bg-base-200" onClick={() => bump(c.id, -1)} aria-label={`Tirar 1 de ${String(c.name)}`}>
                <Minus className="size-3" /> corrigir
              </button>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-xs text-base-content/50">Toque no contador ou use as teclas 1 a {list.length}. Ao pausar, o tempo do treino vai para a tentativa.</p>
    </div>
  );
}

/* ======================================================== treino de objetivos */

export function DrillButtons({
  value,
  onChange,
  failureTypes,
  limitSec,
}: {
  value: CycleItem[];
  onChange: (v: CycleItem[]) => void;
  failureTypes: FailureTypeDef[];
  limitSec: number | null;
}) {
  const t = useCountdown(limitSec);
  const lastMark = useRef(0);
  const mark = (success: boolean) => {
    if (!t.running) t.start();
    const at = t.elapsed;
    const durationSec = Math.max(0.1, Math.round((at - lastMark.current) * 10) / 10);
    lastMark.current = at;
    onChange([...value, { durationSec, success, failure: null }].slice(0, 200));
  };
  const last = value[value.length - 1];
  const ok = value.filter((c) => c.success).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey || t.done) return;
      if (e.key === "s" || e.key === "S") (e.preventDefault(), mark(true));
      if (e.key === "f" || e.key === "F") (e.preventDefault(), mark(false));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-mono text-4xl font-bold tabular-nums">{clockText(t.remaining ?? t.elapsed)}</p>
        <p className="text-sm text-base-content/65">
          <span className="font-semibold text-success">{ok}</span> certo(s) ·{" "}
          <span className="font-semibold text-error">{value.length - ok}</span> falha(s)
        </p>
        {t.running ? (
          <ToolButton size="sm" icon={<Pause />} onClick={t.pause}>
            Pausar
          </ToolButton>
        ) : (
          t.elapsed > 0 && !t.done && (
            <ToolButton size="sm" icon={<Play />} onClick={t.start}>
              Continuar
            </ToolButton>
          )
        )}
        {t.done && <ToolBadge tone="warning">Limite de tempo atingido</ToolBadge>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={t.done}
          onClick={() => mark(true)}
          className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-success bg-success/10 text-success transition-transform active:scale-[0.98] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <CircleCheck className="size-9" />
          <span className="text-lg font-bold">Deu certo</span>
          <kbd className="font-mono text-[11px] opacity-70">S</kbd>
        </button>
        <button
          type="button"
          disabled={t.done}
          onClick={() => mark(false)}
          className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-error bg-error/10 text-error transition-transform active:scale-[0.98] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <CircleX className="size-9" />
          <span className="text-lg font-bold">Falhou</span>
          <kbd className="font-mono text-[11px] opacity-70">F</kbd>
        </button>
      </div>
      {last && !last.success && failureTypes.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-error/30 bg-error/5 px-3 py-2">
          <span className="text-xs text-base-content/65">Motivo da última falha:</span>
          {failureTypes.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={last.failure === f.id}
              onClick={() => onChange(value.map((c, i) => (i === value.length - 1 ? { ...c, failure: c.failure === f.id ? null : f.id } : c)))}
              className={`rounded-full border px-2 py-0.5 text-[11px] ${last.failure === f.id ? "border-error bg-error/15 text-error" : "border-base-300 text-base-content/60"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      {value.length > 0 && (
        <ol className="flex flex-wrap gap-1" aria-label="Repetições">
          {value.map((c, i) => (
            <li
              key={i}
              title={`#${i + 1} · ${c.durationSec} s`}
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${c.success ? "bg-success/15 text-success" : "bg-error/10 text-error"}`}
            >
              {c.durationSec.toFixed(1)}
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs text-base-content/50">
        O relógio começa no primeiro toque. Cada toque fecha uma repetição com o tempo desde a anterior. Errou o toque? Use Desfazer.
      </p>
    </div>
  );
}

/* ======================================================== roteiro de cenas */

export function SceneRunner({
  list,
  clock,
  value,
  onChange,
  onTotal,
}: {
  list: SettingListItem[];
  clock: Clock;
  value: SceneResult[];
  onChange: (v: SceneResult[]) => void;
  onTotal: (sec: number) => void;
}) {
  const rows = list.map(
    (s) => value.find((v) => v.sceneId === s.id) ?? { sceneId: s.id, actualSec: null, actionsDone: null, completed: false, failures: 0, interventions: 0 },
  );
  const [startOf, setStartOf] = useState(0);
  const currentIndex = rows.findIndex((r) => r.actualSec === null);
  const current = currentIndex >= 0 ? list[currentIndex] : null;
  const patch = (id: string, p: Partial<SceneResult>) => onChange(rows.map((r) => (r.sceneId === id ? { ...r, ...p } : r)));

  const next = () => {
    if (!current) return;
    const at = clock.mark() ?? 0;
    patch(current.id, { actualSec: Math.round((at - startOf) * 10) / 10, completed: true });
    setStartOf(at);
    if (currentIndex === list.length - 1) onTotal(Math.round(at * 10) / 10);
  };
  const expected = current ? asNumber(current.expectedSec) : null;
  const inScene = clock.running ? clock.elapsed - startOf : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-base-300 bg-base-100 p-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Apresentação</p>
          <p className="font-mono text-4xl font-bold tabular-nums leading-none">{clockText(clock.elapsed)}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
            {current ? `Cena ${currentIndex + 1} de ${list.length}` : "Todas as cenas passaram"}
          </p>
          <p className="truncate text-lg font-bold">{current ? String(current.name) : "Fim"}</p>
          {current && clock.running && (
            <p className={`font-mono text-sm tabular-nums ${expected !== null && inScene > expected ? "text-warning-content" : "text-base-content/60"}`}>
              {clockText(inScene)}
              {expected !== null && ` / ${clockText(expected)} previstos`}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {!clock.running ? (
            <ToolButton size="md" variant="primary" icon={<Play />} disabled={!current} onClick={() => (clock.start(), setStartOf(0))}>
              Começar
            </ToolButton>
          ) : (
            <ToolButton size="md" variant="primary" icon={currentIndex === list.length - 1 ? <Square /> : <SkipForward />} disabled={!current} onClick={next}>
              {currentIndex === list.length - 1 ? "Encerrar" : "Próxima cena"}
            </ToolButton>
          )}
          {current && clock.running && (
            <>
              <ToolButton size="md" icon={<TriangleAlert />} onClick={() => patch(current.id, { failures: (rows[currentIndex].failures ?? 0) + 1 })}>
                Falha
              </ToolButton>
              <ToolButton size="md" icon={<Hand />} onClick={() => patch(current.id, { interventions: (rows[currentIndex].interventions ?? 0) + 1 })}>
                Intervenção
              </ToolButton>
            </>
          )}
        </div>
      </div>
      <ol className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r, i) => {
          const def = list[i];
          return (
            <li
              key={r.sceneId}
              className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs ${i === currentIndex && clock.running ? "border-primary bg-primary/5" : "border-base-300"}`}
            >
              <span className="w-4 font-mono text-base-content/45">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{String(def.name)}</span>
              {r.failures > 0 && <span className="text-error">{r.failures}×falha</span>}
              {r.interventions > 0 && <span className="text-warning-content">{r.interventions}×int.</span>}
              <span className="font-mono tabular-nums text-base-content/60">{r.actualSec !== null ? `${r.actualSec.toFixed(1)} s` : "—"}</span>
              {r.actualSec !== null && (
                <button
                  type="button"
                  className="text-[10px] text-base-content/50 underline"
                  onClick={() => patch(r.sceneId, { actualSec: null, completed: false })}
                  aria-label={`Marcar de novo ${String(def.name)}`}
                >
                  refazer
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <p className="flex items-center gap-1.5 text-xs text-base-content/50">
        <Flag className="size-3.5" /> “Próxima cena” fecha a duração da cena atual. Depois do ensaio, ajuste o que precisar nas cenas abaixo.
      </p>
    </div>
  );
}



"use client";

import { useMemo, useState } from "react";
import { Check, Download, ListChecks, Map as MapIcon, RotateCcw, X } from "lucide-react";
import {
  IconButton,
  Panel,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolScope,
  ToolSelect,
  useToolConfirm,
} from "@/components/stage";
import { useToast } from "@/components/providers/ToastContext";
import { useChangeNotifier } from "@/lib/hooks/useChangeNotifier";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import {
  CHALLENGES,
  CHALLENGE_BY_ID,
  PRIORITIES,
  RULES_VERSION,
  STATUSES,
  START_POINTS,
  applyArenaCounts,
  effectiveStatus,
  estimate,
  sanitizeRows,
  statusFromRate,
  successRate,
  type ChallengeDef,
  type ChallengePriority,
  type ChallengeRow,
  type ChallengeStatus,
} from "@/features/quickbrick/obr-resgate/lib/challenges";
import {
  sameJson,
  sanitizeContributions,
  sanitizeLinks,
  totalContributions,
  withSynced,
  type ChallengeCounts,
  type LabTestLink,
  type SyncPayload,
} from "@/features/quickbrick/obr-resgate/lib/labtest-sync";
import { ArenaSourceDialog } from "./ArenaSourceDialog";
import { LabTestSync } from "./LabTestSync";

type Data = { rows?: unknown; arenaSource?: string | null; labtest?: unknown; contributions?: unknown };

const STATUS_CLASS: Record<ChallengeStatus, string> = {
  "nao-testado": "bg-base-200 text-base-content/60",
  instavel: "bg-error/15 text-error",
  ajuste: "bg-warning/20 text-base-content",
  confiavel: "bg-success/15 text-success",
};

const statusLabel = (id: ChallengeStatus) => STATUSES.find((s) => s.id === id)?.label ?? "";
const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
const fmtFactor = (n: number) => `×${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;

function pointsLabel(def: ChallengeDef) {
  if (def.kind === "finish") return `até ${def.points}`;
  if (def.factor) return fmtFactor(def.factor);
  return def.points === 0 ? "0" : `${def.points} cada`;
}

function rateColor(r: number | null) {
  if (r === null) return "bg-base-300";
  return r >= 0.85 ? "bg-success" : r >= 0.5 ? "bg-warning" : "bg-error";
}

const numberField =
  "h-7 rounded-md border border-transparent bg-transparent px-1 tabular-nums hover:border-base-300 focus:border-primary focus:outline-none";

/**
 * Tabela de Desafios (OBR Resgate): um desafio da rodada por linha, com os
 * pontos do manual, a quantidade na arena e a taxa de acerto nos treinos.
 */
export function ChallengeTable({
  notebookId,
  initial,
  onChange,
}: {
  notebookId: string;
  initial: Data;
  onChange: (data: {
    rows: ChallengeRow[];
    arenaSource: string | null;
    labtest: LabTestLink[];
    contributions: Record<string, ChallengeCounts>;
  }) => void;
}) {
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const [rows, setRows] = useState<ChallengeRow[]>(() => sanitizeRows(initial.rows));
  const [arenaSource, setArenaSource] = useState<string | null>(initial.arenaSource ?? null);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [hideAbsent, setHideAbsent] = useState(false);
  const [labtest, setLabtest] = useState<LabTestLink[]>(() => sanitizeLinks(initial.labtest));
  /** Tentativas vindas de cada teste do LabTest (à parte do que foi digitado). */
  const [contributions, setContributions] = useState<Record<string, ChallengeCounts>>(() =>
    sanitizeContributions(initial.contributions, sanitizeLinks(initial.labtest)),
  );

  const snapshot = useMemo(
    () => ({ rows, arenaSource, labtest, contributions }),
    [rows, arenaSource, labtest, contributions],
  );
  useChangeNotifier(snapshot, onChange);

  const synced = useMemo(() => totalContributions(contributions), [contributions]);
  /** Manual + LabTest: é o que vale para taxa, status e estimativa. */
  const combined = useMemo(() => withSynced(rows, synced), [rows, synced]);
  const combinedById = useMemo(() => new Map(combined.map((r) => [r.id, r])), [combined]);

  const handleSynced = (payloads: SyncPayload[], links: LabTestLink[]) => {
    setContributions((cur) => {
      const next = { ...cur };
      for (const p of payloads) next[p.testId] = p.challenges;
      return sameJson(next, cur) ? cur : next;
    });
    setLabtest((cur) => (sameJson(cur, links) ? cur : links));
  };
  const handleUnlink = (testId: string) => {
    setLabtest((cur) => cur.filter((l) => l.testId !== testId));
    setContributions((cur) => {
      const next = { ...cur };
      delete next[testId];
      return next;
    });
  };

  const est = useMemo(() => estimate(combined), [combined]);
  const present = combined.filter((r) => r.count > 0);
  const tested = present.filter((r) => r.attempts > 0).length;
  const reliable = present.filter((r) => effectiveStatus(r) === "confiavel").length;

  const patch = (id: string, p: Partial<ChallengeRow>) =>
    setRows((list) =>
      list.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...p };
        next.successes = Math.min(next.successes, next.attempts);
        return next;
      }),
    );

  /** Um toque = uma tentativa. */
  const logAttempt = (row: ChallengeRow, ok: boolean) =>
    patch(row.id, { attempts: row.attempts + 1, successes: row.successes + (ok ? 1 : 0) });

  const resetAttempts = async () => {
    const ok = await confirm({
      title: "Zerar as tentativas digitadas?",
      message: labtest.length
        ? "As tentativas registradas aqui e os status voltam ao começo. As do LabTest ficam até você desvincular o teste."
        : "Tentativas, acertos e status voltam ao começo. Quantidades, prioridades e notas ficam.",
      confirmLabel: "Zerar",
      intent: "danger",
    });
    if (!ok) return;
    setRows((list) => list.map((r) => ({ ...r, attempts: 0, successes: 0, status: null })));
  };

  const exportCsv = () => {
    const head = [
      "Desafio",
      "Pontos",
      "Na rodada",
      "Tentativas (aqui)",
      "Acertos (aqui)",
      "Tentativas (LabTest)",
      "Acertos (LabTest)",
      "Taxa",
      "Status",
      "Prioridade",
      "Notas",
    ];
    const lines = rows.map((r) => {
      const def = CHALLENGE_BY_ID.get(r.id)!;
      const total = combinedById.get(r.id) ?? r;
      return [
        def.label,
        pointsLabel(def),
        r.count,
        r.attempts,
        r.successes,
        synced[r.id]?.attempts ?? 0,
        synced[r.id]?.successes ?? 0,
        pct(successRate(total)),
        statusLabel(effectiveStatus(total)),
        PRIORITIES.find((p) => p.id === r.priority)?.label ?? "",
        r.notes,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(";");
    });
    download(
      new Blob(["﻿" + [head.join(";"), ...lines].join("\n")], { type: "text/csv;charset=utf-8" }),
      "desafios-obr-resgate.csv",
    );
  };

  const shown = hideAbsent ? rows.filter((r) => r.count > 0) : rows;

  return (
    <ToolScope className="space-y-4">
      {dialog}
      {sourceOpen && (
        <ArenaSourceDialog
          open
          notebookId={notebookId}
          title="Puxar quantidades da arena"
          description="Interseções, gaps, obstáculos, gangorras, rampas, lombadas, passagens e chegada são contados na arena escolhida. Tentativas e notas não mudam."
          onClose={() => setSourceOpen(false)}
          onPick={({ arena, source }) => {
            setRows((list) => applyArenaCounts(list, arena));
            setArenaSource(source);
            addToast(`Quantidades de “${source}” aplicadas.`, "success");
          }}
        />
      )}

      <LabTestSync target="desafios" links={labtest} onSynced={handleSynced} onUnlink={handleUnlink} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Máximo teórico"
          value={fmt(est.totalMax)}
          hint={`(${fmt(est.pathMax)} + ${fmt(est.finishMax)}) ${fmtFactor(est.multiplierMax)}`}
        />
        <Stat
          label="Esperado pelos treinos"
          value={fmt(est.totalExpected)}
          hint={est.untested ? `${est.untested} desafio(s) sem tentativas contam 0` : "com a taxa de acerto de cada desafio"}
          accent
        />
        <Stat label="Desafios testados" value={`${tested}/${present.length}`} unit="" hint={`${reliable} confiáveis`} />
        <div className="rounded-lg border border-base-300 bg-base-100 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Onde a equipe perde pontos</p>
          {tested === 0 ? (
            <p className="mt-2 text-sm text-base-content/55">Registre tentativas para ver.</p>
          ) : (
            <ol className="mt-1.5 space-y-0.5 text-sm">
              {est.gaps.slice(0, 3).map((g) => (
                <li key={g.id} className="flex justify-between gap-2">
                  <span className="truncate">{g.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-error">−{fmt(g.lost)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <Panel
        icon={<ListChecks />}
        title={
          <span className="flex items-center gap-2">
            Desafios da rodada <ToolBadge>{present.length}</ToolBadge>
          </span>
        }
        padded={false}
        actions={
          <div className="flex items-center gap-1">
            <ToolButton size="xs" icon={<MapIcon />} onClick={() => setSourceOpen(true)}>
              Puxar da arena
            </ToolButton>
            <ToolButton size="xs" variant="ghost" onClick={() => setHideAbsent((v) => !v)}>
              {hideAbsent ? "Mostrar todos" : "Só os da rodada"}
            </ToolButton>
            <IconButton size="xs" label="Baixar CSV" icon={<Download />} onClick={exportCsv} />
            <IconButton size="xs" label="Zerar tentativas" icon={<RotateCcw />} onClick={() => void resetAttempts()} />
          </div>
        }
        footer={
          <p className="mr-auto text-[11px] text-base-content/50">
            {RULES_VERSION}. A partida vale {START_POINTS} pts; checkpoints não entram na estimativa.
            {arenaSource ? ` Quantidades de: ${arenaSource}.` : ""} Não substitui o pontuador oficial.
          </p>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-base-200/70 text-[11px] uppercase tracking-wider text-base-content/55">
              <tr>
                <th className="px-3 py-2 font-semibold">Desafio</th>
                <th className="px-2 py-2 font-semibold">Pontos</th>
                <th className="px-2 py-2 font-semibold">Na rodada</th>
                <th className="px-2 py-2 font-semibold">Treino (acertos/tentativas)</th>
                <th className="px-2 py-2 font-semibold">Taxa</th>
                <th className="px-2 py-2 font-semibold">Status</th>
                <th className="px-2 py-2 font-semibold">Prioridade</th>
                <th className="px-3 py-2 font-semibold">Notas</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => {
                const def = CHALLENGE_BY_ID.get(row.id) ?? CHALLENGES[0];
                const total = combinedById.get(row.id) ?? row;
                const fromLab = synced[row.id];
                const rate = successRate(total);
                const status = effectiveStatus(total);
                return (
                  <tr key={row.id} className={`border-t border-base-300/70 align-middle ${row.count === 0 ? "opacity-55" : ""}`}>
                    <td className="px-3 py-2">
                      <p className="font-semibold">{def.label}</p>
                      <p className="text-[11px] text-base-content/50">{def.hint}</p>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 tabular-nums text-base-content/70">{pointsLabel(def)}</td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        aria-label={`Quantidade de ${def.label}`}
                        min={0}
                        max={def.max}
                        value={row.count}
                        onChange={(e) => patch(row.id, { count: Math.max(0, Math.min(def.max, Number(e.target.value) || 0)) })}
                        className="h-8 w-16 rounded-md border border-base-300 bg-base-100 px-2 text-sm tabular-nums focus:border-primary focus:outline-none"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Acerto em ${def.label}`}
                          title="Registrar acerto"
                          onClick={() => logAttempt(row, true)}
                          className="grid size-7 place-items-center rounded-md border border-success/40 text-success transition hover:bg-success hover:text-success-content"
                        >
                          <Check className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Falha em ${def.label}`}
                          title="Registrar falha"
                          onClick={() => logAttempt(row, false)}
                          className="grid size-7 place-items-center rounded-md border border-error/40 text-error transition hover:bg-error hover:text-error-content"
                        >
                          <X className="size-3.5" />
                        </button>
                        <span className="ml-1 flex items-center whitespace-nowrap text-xs text-base-content/65">
                          <input
                            type="number"
                            aria-label={`Acertos em ${def.label}`}
                            min={0}
                            max={row.attempts}
                            value={row.successes}
                            onChange={(e) => patch(row.id, { successes: Math.max(0, Number(e.target.value) || 0) })}
                            className={`${numberField} w-12 text-right`}
                          />
                          /
                          <input
                            type="number"
                            aria-label={`Tentativas em ${def.label}`}
                            min={0}
                            value={row.attempts}
                            onChange={(e) => patch(row.id, { attempts: Math.max(0, Number(e.target.value) || 0) })}
                            className={`${numberField} w-12`}
                          />
                        </span>
                      </div>
                      {fromLab && (
                        <p
                          className="mt-0.5 pl-16 text-[11px] font-semibold tabular-nums text-primary"
                          title="Somado dos testes vinculados do LabTest"
                        >
                          + {fromLab.successes}/{fromLab.attempts} do LabTest
                        </p>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex w-24 items-center gap-2">
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-base-200">
                          <span className={`block h-full rounded-full ${rateColor(rate)}`} style={{ width: `${(rate ?? 0) * 100}%` }} />
                        </span>
                        <span className="w-9 text-right text-xs font-semibold tabular-nums">{pct(rate)}</span>
                      </div>
                    </td>
                    <td className="px-2 py-2">
                      <ToolSelect
                        aria-label={`Status de ${def.label}`}
                        value={row.status ?? "auto"}
                        onChange={(e) =>
                          patch(row.id, { status: e.target.value === "auto" ? null : (e.target.value as ChallengeStatus) })
                        }
                        title={row.status ? "Escolhido pela equipe" : "Automático: segue a taxa de acerto"}
                        className={`h-7 w-36 border-transparent text-xs font-semibold ${STATUS_CLASS[status]}`}
                      >
                        <option value="auto">Auto · {statusLabel(statusFromRate(total))}</option>
                        {STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </ToolSelect>
                    </td>
                    <td className="px-2 py-2">
                      <ToolSelect
                        aria-label={`Prioridade de ${def.label}`}
                        value={row.priority}
                        onChange={(e) => patch(row.id, { priority: e.target.value as ChallengePriority })}
                        className="h-7 w-24 text-xs"
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </ToolSelect>
                    </td>
                    <td className="px-3 py-2">
                      <ToolInput
                        aria-label={`Notas de ${def.label}`}
                        value={row.notes}
                        maxLength={500}
                        placeholder="Estratégia, ajuste, sensor…"
                        onChange={(e) => patch(row.id, { notes: e.target.value })}
                        className="h-7 min-w-44 text-xs"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </ToolScope>
  );
}

function Stat({
  label,
  value,
  hint,
  unit = "pts",
  accent,
}: {
  label: string;
  value: string;
  hint?: string;
  unit?: string;
  accent?: boolean;
}) {
  return (
    <div className={`rounded-lg border p-3 ${accent ? "border-[#6d28d9]/40 bg-[#6d28d9]/5" : "border-base-300 bg-base-100"}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">{label}</p>
      <p className="mt-1 text-3xl font-black leading-none tabular-nums">
        {value}
        {unit && <span className="ml-1 text-sm font-bold text-base-content/45">{unit}</span>}
      </p>
      {hint && <p className="mt-1.5 text-[11px] text-base-content/55">{hint}</p>}
    </div>
  );
}

"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/components/stage";
import { int, timeIn } from "@/features/quickscout/lib/format";
import { projectMatch } from "@/features/quickscout/lib/calculations/projections";
import { teamsOf } from "@/features/quickscout/lib/matches";
import type { AllianceScore, EventAnalytics, QsMatch } from "@/features/quickscout/lib/types";
import { AllianceMark, DerivedBadge, OfficialBadge } from "../shared/Bits";

function TeamNums({ m, side, highlight, onOpen }: { m: QsMatch; side: "red" | "blue"; highlight?: number; onOpen?: (n: number) => void }) {
  return (
    <span className="flex flex-wrap gap-x-2 gap-y-0.5">
      {m[side].teams.map((t) => (
        <button
          key={t.team}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen?.(t.team);
          }}
          className={cn(
            "font-mono text-sm tabular-nums hover:underline",
            t.team === highlight && "rounded-sm bg-base-content px-1 font-bold text-base-100",
            (!t.onField || t.noShow) && "line-through opacity-50",
          )}
          title={[t.surrogate && "substituta", t.noShow && "não compareceu", t.dq && "desclassificada"].filter(Boolean).join(", ") || undefined}
        >
          {t.team}
          {t.surrogate && <sup aria-label="substituta">*</sup>}
          {t.dq && <sup aria-label="desclassificada">DQ</sup>}
        </button>
      ))}
    </span>
  );
}

/** Linha compacta de partida: número, horário, alianças e placar (ou projeção marcada). */
export function MatchRow({
  m,
  tz,
  highlight,
  analytics,
  onOpen,
  onTeam,
  selected,
}: {
  m: QsMatch;
  tz?: string;
  highlight?: number;
  analytics?: EventAnalytics | null;
  onOpen?: (m: QsMatch) => void;
  onTeam?: (n: number) => void;
  selected?: boolean;
}) {
  const proj = !m.played ? projectMatch(teamsOf(m, "red"), teamsOf(m, "blue"), analytics) : null;
  const win = m.winner;
  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen?.(m)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen?.(m))}
        className={cn("grid cursor-pointer grid-cols-[3.5rem_1fr_auto] items-center gap-3 border-b border-base-300 px-3 py-2.5 hover:bg-base-200/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary", selected && "bg-secondary/5")}
        aria-label={`Partida ${m.key}`}
      >
        <div>
          <p className="font-mono text-sm font-black">{m.key}</p>
          <p className="font-mono text-[11px] text-base-content/55">{timeIn(m.actualUtc ?? m.scheduledUtc, tz)}</p>
        </div>
        <div className="grid gap-1">
          <div className="flex items-center gap-2">
            <AllianceMark side="red" label={false} />
            <TeamNums m={m} side="red" highlight={highlight} onOpen={onTeam} />
          </div>
          <div className="flex items-center gap-2">
            <AllianceMark side="blue" label={false} />
            <TeamNums m={m} side="blue" highlight={highlight} onOpen={onTeam} />
          </div>
        </div>
        <div className="text-right font-mono tabular-nums">
          {m.played ? (
            <>
              <p className={cn("text-sm", win === "red" ? "font-black text-error" : "text-base-content/70")}>{int(m.red.score.total)}</p>
              <p className={cn("text-sm", win === "blue" ? "font-black text-info" : "text-base-content/70")}>{int(m.blue.score.total)}</p>
            </>
          ) : proj ? (
            <p className="text-[11px] leading-tight text-base-content/55" title="Projeção estatística calculada pelo QuickScout — não é resultado">
              proj.
              <br />
              {Math.round(proj.red)}×{Math.round(proj.blue)}
            </p>
          ) : (
            <p className="text-[11px] text-base-content/45">a jogar</p>
          )}
        </div>
      </div>
    </li>
  );
}

const PERIODS: { key: keyof AllianceScore; label: string }[] = [
  { key: "auto", label: "Autônomo" },
  { key: "teleop", label: "TeleOp" },
  { key: "endgame", label: "Endgame" },
  { key: "foul", label: "Faltas recebidas" },
  { key: "noFoul", label: "Sem faltas" },
  { key: "total", label: "Total" },
];

/** Detalhe de partida: períodos, faltas, detalhamento da temporada, navegação anterior/próxima. */
export function MatchDetail({
  m,
  tz,
  analytics,
  onPrev,
  onNext,
  onClose,
  onTeam,
  highlight,
}: {
  m: QsMatch;
  tz?: string;
  analytics?: EventAnalytics | null;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
  onTeam?: (n: number) => void;
  highlight?: number;
}) {
  const proj = !m.played ? projectMatch(teamsOf(m, "red"), teamsOf(m, "blue"), analytics) : null;
  const details = [...new Set([...(m.red.score.details ?? []), ...(m.blue.score.details ?? [])].map((d) => d.key))];
  return (
    <section aria-label={`Detalhes da partida ${m.key}`} className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={onPrev} disabled={!onPrev} className="btn btn-ghost btn-sm btn-square" aria-label="Partida anterior">
            <ChevronLeft className="size-4" />
          </button>
          <h3 className="font-mono text-lg font-black">{m.key}</h3>
          <button type="button" onClick={onNext} disabled={!onNext} className="btn btn-ghost btn-sm btn-square" aria-label="Próxima partida">
            <ChevronRight className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          {m.played ? <OfficialBadge /> : proj ? <DerivedBadge short /> : null}
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm btn-square" aria-label="Fechar detalhes">
            <X className="size-4" />
          </button>
        </div>
      </div>
      <p className="mt-1 text-xs text-base-content/60">
        {m.description}
        {m.field ? ` · Campo ${m.field}` : ""} · programada {timeIn(m.scheduledUtc, tz)}
        {m.actualUtc ? ` · começou ${timeIn(m.actualUtc, tz)}` : ""}
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {(["red", "blue"] as const).map((side) => (
          <div key={side} className={cn("rounded-lg border p-3", side === "red" ? "border-error/40" : "border-info/40", m.winner === side && "ring-2 ring-offset-1 ring-offset-base-100", m.winner === side && (side === "red" ? "ring-error" : "ring-info"))}>
            <div className="flex items-center justify-between">
              <AllianceMark side={side} />
              {m.winner === side && <span className="text-xs font-bold">Vitória</span>}
              {m.winner === "tie" && <span className="text-xs font-bold">Empate</span>}
            </div>
            <div className="mt-1">
              <TeamNums m={m} side={side} highlight={highlight} onOpen={onTeam} />
            </div>
            {m.played ? (
              <dl className="mt-2 grid gap-y-1 text-sm">
                {PERIODS.map((p) => (
                  <div key={p.key} className={cn("flex justify-between gap-2", p.key === "total" && "border-t border-base-300 pt-1 font-bold")}>
                    <dt className="text-base-content/60">{p.label}</dt>
                    <dd className="font-mono tabular-nums">{int(m[side].score[p.key] as number | undefined)}</dd>
                  </div>
                ))}
              </dl>
            ) : proj ? (
              <p className="mt-2 font-mono text-2xl font-black tabular-nums text-base-content/70">
                ~{Math.round(side === "red" ? proj.red : proj.blue)} <span className="text-xs font-normal">pts projetados</span>
              </p>
            ) : (
              <p className="mt-2 text-sm text-base-content/55">Sem dados suficientes para projeção.</p>
            )}
          </div>
        ))}
      </div>

      {m.played && details.length > 0 && (
        <table className="mt-3 w-full text-sm">
          <caption className="mb-1 text-left text-xs font-semibold text-base-content/60">Detalhamento da temporada</caption>
          <thead>
            <tr className="text-xs text-base-content/55">
              <th className="text-left font-normal">Item</th>
              <th className="text-right font-normal">Vermelha</th>
              <th className="text-right font-normal">Azul</th>
            </tr>
          </thead>
          <tbody>
            {details.map((k) => {
              const r = m.red.score.details?.find((d) => d.key === k);
              const b = m.blue.score.details?.find((d) => d.key === k);
              return (
                <tr key={k} className="border-t border-base-300">
                  <td>{r?.label ?? b?.label}</td>
                  <td className="text-right font-mono">{int(r?.value)}</td>
                  <td className="text-right font-mono">{int(b?.value)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {proj && (
        <p className="mt-3 text-xs text-base-content/60">
          Chance estimada da vermelha: <b>{Math.round(proj.redWinProb * 100)}%</b>. Projeção baseada em OPR (±{Math.round(proj.spread)} pts); não é resultado oficial.
        </p>
      )}
    </section>
  );
}

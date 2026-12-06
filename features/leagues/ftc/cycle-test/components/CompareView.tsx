"use client";

import { useMemo, type ReactNode } from "react";
import { GitCompareArrows, TriangleAlert, X } from "lucide-react";

import { IconButton, InlineAlert, cn } from "@/components/stage";

import type { CycleSession, SessionStats } from "../types";
import { formatDelta, formatDuration, formatNumber, formatPercent, modeSummary, testTypeLabel } from "../lib/presets";
import { compareSessions } from "../lib/stats";

type Row = { label: string; a: string; b: string; diff?: ReactNode; group: "Velocidade" | "Confiabilidade" | "Produtividade" | "Consistência" };

/** Diferença colorida: verde quando o valor de B é melhor naquele eixo, vermelho quando pior. */
function Diff({ value, text, betterWhen }: { value: number | null; text: string; betterWhen: "lower" | "higher" }) {
  if (value == null || !Number.isFinite(value)) return <span className="text-base-content/40">—</span>;
  const good = betterWhen === "lower" ? value < 0 : value > 0;
  const neutral = Math.abs(value) < 1e-9;
  return <span className={cn("font-mono text-xs font-bold tabular-nums", neutral ? "text-base-content/50" : good ? "text-success" : "text-error")}>{text}</span>;
}

/**
 * Duas sessões lado a lado. A mais antiga é A (referência). Velocidade,
 * confiabilidade e consistência aparecem separadas: a ferramenta não declara
 * qual versão é "melhor".
 */
export function CompareView({ a, b, onClose }: { a: CycleSession; b: CycleSession; onClose: () => void }) {
  const cmp = useMemo(() => compareSessions(a, b), [a, b]);
  const { a: sa, b: sb } = cmp;
  const t = (v: number | null) => formatDuration(v);

  const rows: Row[] = [
    { group: "Velocidade", label: "Tempo médio", a: t(sa.mean), b: t(sb.mean), diff: <Diff value={cmp.meanPct} text={cmp.meanPct == null ? "—" : `${cmp.meanPct > 0 ? "+" : cmp.meanPct < 0 ? "−" : "±"}${formatPercent(Math.abs(cmp.meanPct), 1)}`} betterWhen="lower" /> },
    { group: "Velocidade", label: "Mediana", a: t(sa.median), b: t(sb.median) },
    { group: "Velocidade", label: "Melhor tempo", a: t(sa.best), b: t(sb.best), diff: <Diff value={cmp.bestDiff} text={formatDelta(cmp.bestDiff)} betterWhen="lower" /> },
    { group: "Confiabilidade", label: "Tentativas", a: String(sa.total), b: String(sb.total) },
    {
      group: "Confiabilidade",
      label: "Taxa de sucesso",
      a: formatPercent(sa.successRate),
      b: formatPercent(sb.successRate),
      diff: <Diff value={cmp.successRatePp} text={cmp.successRatePp == null ? "—" : `${cmp.successRatePp > 0 ? "+" : cmp.successRatePp < 0 ? "−" : "±"}${formatNumber(Math.abs(cmp.successRatePp), 1)} p.p.`} betterWhen="higher" />,
    },
    {
      group: "Produtividade",
      label: "Ciclos por minuto",
      a: formatNumber(sa.perMinute, 2),
      b: formatNumber(sb.perMinute, 2),
      diff: <Diff value={cmp.perMinuteDiff} text={cmp.perMinuteDiff == null ? "—" : `${cmp.perMinuteDiff > 0 ? "+" : cmp.perMinuteDiff < 0 ? "−" : "±"}${formatNumber(Math.abs(cmp.perMinuteDiff), 2)}`} betterWhen="higher" />,
    },
    { group: "Produtividade", label: "Tempo ativo", a: t(sa.activeMs), b: t(sb.activeMs) },
    { group: "Consistência", label: "Desvio-padrão", a: t(sa.stdDev), b: t(sb.stdDev) },
    {
      group: "Consistência",
      label: "Variação (CV)",
      a: formatPercent(sa.cv, 1),
      b: formatPercent(sb.cv, 1),
      diff: <Diff value={cmp.cvPp} text={cmp.cvPp == null ? "—" : `${cmp.cvPp > 0 ? "+" : cmp.cvPp < 0 ? "−" : "±"}${formatNumber(Math.abs(cmp.cvPp), 1)} p.p.`} betterWhen="lower" />,
    },
  ];

  return (
    <section aria-label="Comparação de sessões" className="overflow-hidden rounded-lg border-2 border-primary/30 bg-base-100">
      <header className="flex items-center gap-2 border-b border-base-300 px-3 py-2">
        <GitCompareArrows className="size-4 text-primary" />
        <h3 className="flex-1 text-[13px] font-bold">Comparação</h3>
        <IconButton label="Fechar comparação" icon={<X />} size="xs" onClick={onClose} />
      </header>

      <div className="space-y-3 p-3">
        <div className="grid grid-cols-2 gap-2">
          <SessionHead tag="A" session={a} stats={sa} />
          <SessionHead tag="B" session={b} stats={sb} />
        </div>

        {cmp.differences.length > 0 && (
          <InlineAlert type="warning" title="Configurações diferentes">
            {cmp.differences.join(" ")} Compare com cuidado.
          </InlineAlert>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[26rem] text-[13px]">
            <thead>
              <tr className="text-left text-[10px] font-semibold uppercase tracking-wider text-base-content/50">
                <th className="py-1.5 pr-2 font-semibold">Indicador</th>
                <th className="px-2 py-1.5 text-right font-semibold">A</th>
                <th className="px-2 py-1.5 text-right font-semibold">B</th>
                <th className="py-1.5 pl-2 text-right font-semibold">B − A</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.label} className={cn("border-t border-base-300", i > 0 && rows[i - 1].group !== r.group && "border-t-2")}>
                  <td className="py-1.5 pr-2">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-base-content/40">{i === 0 || rows[i - 1].group !== r.group ? r.group : ""}</span>
                    {r.label}
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono font-semibold tabular-nums">{r.a}</td>
                  <td className="px-2 py-1.5 text-right font-mono font-semibold tabular-nums">{r.b}</td>
                  <td className="py-1.5 pl-2 text-right">{r.diff ?? <span className="text-base-content/30">·</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="space-y-1 rounded-md bg-base-200/60 p-3 text-[13px] leading-relaxed">
          {cmp.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        <p className="flex items-start gap-1.5 text-[11px] text-base-content/50">
          <TriangleAlert className="mt-px size-3.5 shrink-0" />
          Menor tempo não quer dizer versão melhor: olhe velocidade, confiabilidade e consistência juntas, e repita o teste antes de decidir.
        </p>
      </div>
    </section>
  );
}

function SessionHead({ tag, session, stats }: { tag: "A" | "B"; session: CycleSession; stats: SessionStats }) {
  return (
    <div className="min-w-0 rounded-md border border-base-300 p-2">
      <p className="flex items-center gap-1.5">
        <span className={cn("grid size-5 shrink-0 place-items-center rounded text-[11px] font-black", tag === "A" ? "bg-base-content text-base-100" : "bg-primary text-primary-content")}>{tag}</span>
        <span className="truncate text-[13px] font-bold">{session.name}</span>
      </p>
      <p className="mt-1 truncate text-[11px] text-base-content/55">
        {new Date(session.startedAt).toLocaleDateString("pt-BR")} · {testTypeLabel(session.config.type)} · {modeSummary(session.config)}
        {session.config.robotVersion ? ` · ${session.config.robotVersion}` : ""} · {stats.total} tent.
      </p>
    </div>
  );
}

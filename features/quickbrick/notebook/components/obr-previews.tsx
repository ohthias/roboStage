"use client";

/** Diagramas da OBR Resgate só para ver: blocos nos Documentos e dossiê. */
import ArenaMap from "@/features/labtest/components/obr/ArenaMap";
import { readArena } from "@/features/quickbrick/obr-resgate/lib/arena";
import { CHALLENGE_BY_ID, STATUSES, effectiveStatus, sanitizeRows, successRate } from "@/features/quickbrick/obr-resgate/lib/challenges";
import { heatByTile, sanitizeFailures, summarizeFailures } from "@/features/quickbrick/obr-resgate/lib/failures";
import { sanitizeLinks, sanitizeContributions, totalContributions, withSynced } from "@/features/quickbrick/obr-resgate/lib/labtest-sync";
import { nationalResult, sanitizeNational } from "@/features/quickbrick/obr-resgate/lib/national-score";
import { SEARCHES, SLOTS, clock, sanitizePlan } from "@/features/quickbrick/obr-resgate/lib/round-plan";

export type ObrKind = "arena-resgate" | "mapa-falhas" | "desafios-resgate" | "plano-rodada" | "nota-nacional";
type Raw = Record<string, unknown>;
const cell = "border-b border-base-300 px-2 py-1.5 text-left text-sm";
const n = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const Note = ({ children }: { children: string }) => <p className="p-4 text-center text-sm text-base-content/75">{children}</p>;

export default function ObrPreview({ kind, data }: { kind: ObrKind; data: Raw }) {
  if (kind === "arena-resgate" || kind === "mapa-falhas") {
    const arena = readArena(data.arena);
    const failures = kind === "mapa-falhas" ? sanitizeFailures(data.failures) : null;
    if (!arena) return <Note>{failures ? summarizeFailures(data.failures) : "Arena ainda não montada."}</Note>;
    return (
      <div className="p-3">
        <ArenaMap arena={arena} heat={failures ? heatByTile(failures) : undefined} className="mx-auto max-h-[32rem]" label={failures ? "Mapa de falhas da arena" : `Arena ${arena.name}`} />
        {failures && <p className="mt-2 text-center text-sm">{summarizeFailures(data.failures).replaceAll(" · ", ", ")}</p>}
      </div>
    );
  }
  if (kind === "desafios-resgate") {
    const links = sanitizeLinks(data.links);
    const rows = withSynced(sanitizeRows(data.rows), totalContributions(sanitizeContributions(data.contributions, links))).filter((r) => r.count > 0);
    if (!rows.length) return <Note>Sem treinos registrados.</Note>;
    return (
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {["Desafio", "Na arena", "Acerto", "Situação"].map((h) => (
              <th key={h} className={`${cell} font-semibold`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const rate = successRate(r);
            return (
              <tr key={r.id}>
                <td className={cell}>{CHALLENGE_BY_ID.get(r.id)?.label ?? r.id}</td>
                <td className={`${cell} tabular-nums`}>{r.count}</td>
                <td className={`${cell} tabular-nums`}>{r.attempts && rate !== null ? `${r.successes} de ${r.attempts}` : "–"}</td>
                <td className={cell}>{STATUSES.find((s) => s.id === effectiveStatus(r))?.label}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }
  if (kind === "plano-rodada") {
    const p = sanitizePlan(data);
    return (
      <div className="space-y-3 p-3 text-sm">
        <p>{SLOTS.map((s) => `${s.label} ${clock(p.seconds[s.id])}`).join(", ")}.</p>
        <p>{`Na sala: ${SEARCHES.find((s) => s.id === p.search)?.label.toLowerCase()}. Sair quando faltar ${clock(p.leaveAt)}.`}</p>
        {p.recovery.some((s) => s.trim()) && (
          <div>
            <p className="font-bold">Depois de uma falha</p>
            <ol className="list-decimal pl-5">{p.recovery.filter((s) => s.trim()).map((s, i) => <li key={i}>{s}</li>)}</ol>
          </div>
        )}
        {p.fallback && <p className="whitespace-pre-line">{p.fallback}</p>}
      </div>
    );
  }
  const s = sanitizeNational(data);
  const r = nationalResult(s);
  return (
    <dl className="grid gap-x-6 gap-y-2 p-3 text-sm sm:grid-cols-2">
      {[
        ...s.rounds.map((x, i) => [`Rodada ${i + 1}`, x.points === null ? "–" : `${n(x.points)} pontos${r.dropped === i ? ", descartada" : ""}`]),
        ["Desafio técnico", n(s.technical)],
        ["Pôster", n(s.poster)],
        ["Relatório", n(r.report)],
        ["Nota final", n(r.final)],
      ].map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3 border-b border-base-300 py-1">
          <dt>{k}</dt>
          <dd className="font-bold tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

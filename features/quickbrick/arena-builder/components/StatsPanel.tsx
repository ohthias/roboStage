import { Check as Tick, ChevronRight, CircleAlert, Info, TriangleAlert } from "lucide-react";
import { cn } from "@robostage/stageui";
import type { Analysis, Check, Level } from "@/features/quickbrick/arena-builder/lib/analysis";
import { withRescue } from "@/features/quickbrick/arena-builder/lib/analysis";

const ICON: Record<Level, React.ReactNode> = {
  ok: <Tick className="mt-0.5 size-4 shrink-0 text-success" aria-label="Certo" />,
  warn: <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[color-mix(in_oklab,var(--color-warning)_65%,var(--color-base-content))]" aria-label="Aviso" />,
  error: <CircleAlert className="mt-0.5 size-4 shrink-0 text-error" aria-label="Erro" />,
  info: <Info className="mt-0.5 size-4 shrink-0 text-base-content/50" aria-label="Observação" />,
};
const ORDER: Record<Level, number> = { error: 0, warn: 1, info: 2, ok: 3 };

function Row({ c, focused, onShow }: { c: Check; focused?: string | null; onShow?: (c: Check) => void }) {
  const can = !!onShow && !!c.cells?.length && c.level !== "ok";
  const on = focused === c.text;
  const body = (
    <>
      {ICON[c.level]}
      <span className="min-w-0 flex-1">
        {c.text}
        {can && <span className="ml-1 font-semibold text-primary underline underline-offset-2">{on ? "Tirar destaque" : "Ver no mapa"}</span>}
      </span>
    </>
  );
  const box = "flex w-full items-start gap-2 px-4 py-1.5 text-left text-sm leading-relaxed";
  return (
    <li>
      {can ? (
        <button type="button" onClick={() => onShow!(c)} aria-pressed={on} className={cn(box, "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary", on ? "bg-error/10" : "hover:bg-base-200")}>
          {body}
        </button>
      ) : (
        <div className={box}>{body}</div>
      )}
    </li>
  );
}

const summary = "flex cursor-pointer select-none list-none items-center gap-1.5 px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary";

/** Conferência da arena: o que falta primeiro, pontuação e o resto recolhido. */
export default function StatsPanel({ path, rescue, focused, onShow }: { path: Analysis; rescue: Check[]; /** texto da checagem destacada no mapa */ focused?: string | null; onShow?: (c: Check) => void }) {
  const all = [...path.checks, ...rescue];
  const problems = all.filter((c) => c.level === "error" || c.level === "warn").sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  const rest = all.filter((c) => c.level === "info" || c.level === "ok").sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  const errors = problems.filter((c) => c.level === "error").length;
  const empty = path.tileCount === 0;

  return (
    <section aria-label="Conferência" className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
      <div className="px-4 pt-3">
        <h2 className={cn("font-bold", !problems.length && "text-success")} role="status">
          {empty ? "Arena vazia" : !problems.length ? "Arena pronta" : errors ? `Falta${errors > 1 ? "m" : ""} ${errors} ${errors > 1 ? "itens" : "item"}` : `Pronta, com ${problems.length} ${problems.length > 1 ? "avisos" : "aviso"}`}
        </h2>
        {empty && <p className="mt-1 text-sm leading-relaxed text-base-content/70">Ponha a partida e use Traçar linha para chegar até a fita prata. Depois ligue a fita preta à chegada.</p>}
      </div>
      {!empty && problems.length > 0 && (
        <ul className="pt-1">
          {problems.map((c) => (
            <Row key={c.text} c={c} focused={focused} onShow={onShow} />
          ))}
        </ul>
      )}
      <dl className="mt-3 grid grid-cols-2 border-t border-base-300">
        <div className="px-4 py-3">
          <dt className="text-xs text-base-content/60">Percurso, no máximo</dt>
          <dd className="text-2xl font-black tabular-nums tracking-tight">{path.total}</dd>
        </div>
        <div className="border-l border-base-300 px-4 py-3">
          <dt className="text-xs text-base-content/60">Com as três vítimas</dt>
          <dd className="text-2xl font-black tabular-nums tracking-tight">{withRescue(path.total)}</dd>
        </div>
      </dl>
      <details className="group border-t border-base-300">
        <summary className={summary}>
          <ChevronRight className="size-4 transition-transform group-open:rotate-90" />
          De onde vêm os pontos
        </summary>
        <table className="w-full text-sm">
          <tbody>
            {path.score
              .filter((l) => l.count > 0)
              .map((l) => (
                <tr key={l.label} className="border-t border-base-300/70">
                  <td className="px-4 py-1.5">{l.label}</td>
                  <td className="py-1.5 text-right tabular-nums text-base-content/60">{`${l.count} × ${l.each}`}</td>
                  <td className="px-4 py-1.5 text-right font-semibold tabular-nums">{l.points}</td>
                </tr>
              ))}
          </tbody>
        </table>
        <p className="px-4 py-2 text-xs leading-relaxed text-base-content/60">Cada elemento superado uma vez, sem falha. Partida, checkpoints e Desafio Surpresa não entram.</p>
      </details>
      <details className="group border-t border-base-300">
        <summary className={summary}>
          <ChevronRight className="size-4 transition-transform group-open:rotate-90" />
          O que já foi conferido
        </summary>
        <ul className="pb-2">
          {rest.map((c) => (
            <Row key={c.text} c={c} focused={focused} onShow={onShow} />
          ))}
        </ul>
      </details>
    </section>
  );
}

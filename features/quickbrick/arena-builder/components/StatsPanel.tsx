import { CheckCircle2, ChevronRight, Crosshair, Info, ShieldCheck } from "lucide-react";
import { ToolBadge, cn } from "@/components/stage";
import type { Analysis, Check, Level } from "@/features/quickbrick/arena-builder/lib/analysis";

const ICON: Record<Level, string> = { ok: "✓", warn: "!", error: "✕", info: "i" };
const STYLE: Record<Level, string> = {
  ok: "bg-success/20 text-success",
  warn: "bg-warning/25 text-[color-mix(in_oklab,var(--color-warning)_55%,var(--color-base-content))]",
  error: "bg-error/20 text-error",
  info: "bg-info/20 text-info",
};
const ORDER: Record<Level, number> = { error: 0, warn: 1, info: 2, ok: 3 };

type Item = Check & { area: "percurso" | "sala" };

function Row({ c, focused, onShow }: { c: Item; focused?: string | null; onShow?: (c: Check) => void }) {
  const can = !!onShow && !!c.cells?.length && c.level !== "ok";
  const on = focused === c.text;
  const body = (
    <>
      <span className={cn("mt-px inline-flex size-4 shrink-0 items-center justify-center rounded text-[10px] font-bold", STYLE[c.level])} aria-label={c.level}>
        {ICON[c.level]}
      </span>
      <span className="flex-1 text-base-content/80">
        {c.area === "sala" && <span className="mr-1 font-semibold text-base-content/50">Sala:</span>}
        {c.text}
      </span>
      {can && (
        <Crosshair aria-hidden className={cn("mt-px size-3.5 shrink-0 transition-opacity", on ? "text-error opacity-100" : "opacity-40 group-hover:opacity-80")} />
      )}
    </>
  );
  return (
    <li>
      {can ? (
        <button
          type="button"
          onClick={() => onShow!(c)}
          aria-pressed={on}
          title={on ? "Tirar o destaque" : "Mostrar no mapa"}
          className={cn(
            "group flex w-full items-start gap-2 rounded-md px-1.5 py-1.5 text-left text-xs leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-primary",
            on ? "bg-error/10" : "hover:bg-base-content/[0.05]",
          )}
        >
          {body}
        </button>
      ) : (
        <div className="flex items-start gap-2 px-1.5 py-1.5 text-xs leading-snug">{body}</div>
      )}
    </li>
  );
}

/**
 * Verificação da arena: pontuação máxima, só os problemas em destaque
 * (clicáveis, apontam no mapa) e o resto recolhido.
 */
export default function StatsPanel({
  path,
  rescue,
  focused,
  onShow,
}: {
  path: Analysis;
  rescue: Check[];
  /** texto da checagem destacada no mapa */
  focused?: string | null;
  onShow?: (c: Check) => void;
}) {
  const all: Item[] = [
    ...path.checks.map((c) => ({ ...c, area: "percurso" as const })),
    ...rescue.map((c) => ({ ...c, area: "sala" as const })),
  ];
  const problems = all.filter((c) => c.level === "error" || c.level === "warn").sort((a, b) => ORDER[a.level] - ORDER[b.level]);
  const notes = all.filter((c) => c.level === "info");
  const oks = all.filter((c) => c.level === "ok");
  const errors = all.filter((c) => c.level === "error").length;
  const warns = all.filter((c) => c.level === "warn").length;

  return (
    <section aria-label="Verificação" className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
      <header className="flex items-end justify-between gap-3 border-b border-base-300 p-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Pontuação máxima</p>
          <p className="text-3xl font-black tabular-nums leading-none tracking-tight text-primary">
            {path.total}
            <span className="ml-1 text-xs font-semibold text-base-content/45">pts</span>
          </p>
        </div>
        {errors > 0 ? (
          <ToolBadge tone="primary" dot>
            {errors} erro{errors > 1 ? "s" : ""}
          </ToolBadge>
        ) : warns > 0 ? (
          <ToolBadge tone="warning" dot>
            {warns} aviso{warns > 1 ? "s" : ""}
          </ToolBadge>
        ) : (
          <ToolBadge tone="success" dot>
            Arena válida
          </ToolBadge>
        )}
      </header>

      <div className="p-2">
        {problems.length === 0 ? (
          <p className="flex items-start gap-2 rounded-md bg-success/10 px-2.5 py-2 text-xs leading-snug text-success">
            <ShieldCheck className="size-4 shrink-0" />
            Nenhum erro ou aviso: a arena segue as regras checadas.
          </p>
        ) : (
          <>
            <p className="px-1.5 pb-1 text-[11px] text-base-content/50">
              {problems.some((c) => c.cells?.length) ? "Clique para ver no mapa." : "Para corrigir:"}
            </p>
            <ul className="flex flex-col">
              {problems.map((c, i) => (
                <Row key={i} c={c} focused={focused} onShow={onShow} />
              ))}
            </ul>
          </>
        )}
      </div>

      {notes.length > 0 && (
        <details className="group border-t border-base-300">
          <summary className="flex cursor-pointer select-none items-center gap-1.5 px-3 py-2 text-[12px] font-semibold text-base-content/65 hover:text-base-content">
            <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" />
            <Info className="size-3.5 text-info" />
            {notes.length} {notes.length === 1 ? "observação" : "observações"}
          </summary>
          <ul className="flex flex-col px-2 pb-2">
            {notes.map((c, i) => (
              <Row key={i} c={c} focused={focused} onShow={onShow} />
            ))}
          </ul>
        </details>
      )}

      <details className="group border-t border-base-300">
        <summary className="flex cursor-pointer select-none items-center gap-1.5 px-3 py-2 text-[12px] font-semibold text-base-content/65 hover:text-base-content">
          <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" />
          <CheckCircle2 className="size-3.5 text-success" />
          {oks.length} {oks.length === 1 ? "checagem" : "checagens"} ok
        </summary>
        <ul className="flex flex-col px-2 pb-2">
          {oks.map((c, i) => (
            <Row key={i} c={c} />
          ))}
        </ul>
      </details>

      <details className="group border-t border-base-300">
        <summary className="flex cursor-pointer select-none items-center gap-1.5 px-3 py-2 text-[12px] font-semibold text-base-content/65 hover:text-base-content">
          <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" />
          Pontos por item
        </summary>
        <table className="w-full text-[12px]">
          <tbody>
            {path.score.map((l) => (
              <tr key={l.label} className="border-t border-base-300/70">
                <td className="px-3 py-1.5 text-base-content/75">{l.label}</td>
                <td className="px-2 py-1.5 text-right font-mono text-[11px] text-base-content/45">
                  {l.count} × {l.each}
                </td>
                <td className="px-3 py-1.5 text-right font-mono font-bold tabular-nums">{l.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t border-base-300 bg-base-200/40 px-3 py-2 text-[11px] leading-4 text-base-content/55">
          Cada perigo superado uma vez, sem falhas de progresso. Multiplicadores do resgate não entram.
        </p>
      </details>
    </section>
  );
}

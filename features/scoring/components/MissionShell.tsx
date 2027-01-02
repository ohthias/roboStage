import type { ReactNode } from "react";
import { Starburst, cn } from "@robostage/stageui";

export const missionAnchor = (id: string) => `missao-${id}`;

/** O cartão de uma missão: código, nome, selo de pontos e as perguntas. Usado por todos os pontuadores. */
export function MissionShell({ id, name, total, unit = "PTS", showPoints = true, scored = total !== 0, totalLabel, gated, gatedText, icon, media, children }: {
  /** Código na placa ("M01") e na âncora do resumo. */
  id: string;
  name: string;
  total: number | string;
  unit?: string;
  showPoints?: boolean;
  /** Destaca o cartão. Por padrão, quando há pontos. */
  scored?: boolean;
  /** Leitura do selo, quando ele não é uma soma de pontos. */
  totalLabel?: string;
  gated?: boolean;
  gatedText?: string;
  icon?: ReactNode;
  media?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article
      id={missionAnchor(id)}
      className={cn(
        "stage-paper relative flex h-full scroll-mt-[calc(var(--stage-nav-h)+7.5rem)] flex-col rounded-2xl border bg-base-100 p-5 transition-[border-color,box-shadow] duration-300",
        gated
          ? "border-warning/60"
          : scored
            ? "border-primary/40 shadow-[4px_4px_0_0_var(--color-primary)]"
            : "border-base-300 hover:border-primary/30",
      )}
    >
      {showPoints && (
        <div
          className="absolute -right-4 -top-5 z-10 transition-transform duration-300"
          style={{ rotate: scored ? "8deg" : "0deg" }}
          role="img"
          aria-label={totalLabel ?? `${total} ${unit === "PTS" ? "pontos nesta missão" : unit}`}
        >
          <Starburst size={60} tone={scored ? "accent" : "paper"} shadow={false}>
            <span className="text-xl leading-none tabular-nums">
              {total}
              <span className="block text-[0.55rem] tracking-widest">{unit}</span>
            </span>
          </Starburst>
        </div>
      )}

      <header className={cn("flex items-start gap-3", showPoints && "pr-12")}>
        <span className="grid size-10 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-secondary font-mono text-sm font-bold tracking-wider text-secondary-content">
          {id}
        </span>
        <h3 className="text-lg font-black uppercase leading-tight tracking-tight">{name}</h3>
        {icon}
      </header>

      {gated && gatedText && (
        <p role="alert" className="mt-4 rounded-tl-lg rounded-br-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs">
          {gatedText}
        </p>
      )}

      <div className="mt-4 flex flex-1 flex-col gap-4 sm:flex-row">
        {media}
        <div className="min-w-0 flex-1 space-y-3">{children}</div>
      </div>
    </article>
  );
}

/** Uma pergunta da missão: o texto, os pontos à direita e a resposta embaixo. */
export function MissionQuestion({ label, points, note, unmet, first, children }: {
  label: ReactNode;
  /** "+10" */
  points?: ReactNode;
  note?: ReactNode;
  /** Por que a resposta ainda não vale. */
  unmet?: string | null;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-2", !first && "border-t border-dashed border-base-300 pt-3")}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm leading-snug text-base-content/80">{label}</p>
        {points !== undefined && <span className="shrink-0 font-mono text-[11px] font-bold text-base-content/60">{points}</span>}
      </div>
      {note && <p className="text-xs leading-5 text-base-content/65">{note}</p>}
      {unmet && (
        <p className="text-xs font-semibold text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]">{unmet}</p>
      )}
      {children}
    </div>
  );
}

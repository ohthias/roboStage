// Moldura comum dos blocos de análise do Anatix — mesma caixa do Panel do kit
// ferramenta e dos gráficos do LabTest (borda fina, cabeçalho com divisória).
import { BarChart3 } from "lucide-react";

export function AnatixPanel({
  title,
  hint,
  actions,
  children,
  className = "",
}: {
  title: string;
  hint?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex min-w-0 flex-col overflow-hidden rounded-lg border border-base-300 bg-base-100 motion-safe:animate-rise ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-3 py-2.5">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-bold leading-tight">{title}</h3>
          {hint && <p className="truncate text-[11px] text-base-content/55">{hint}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
      </header>
      <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">{children}</div>
    </section>
  );
}

export function AnatixEmpty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-base-300 px-4 py-8 text-center text-xs text-base-content/55">
      <BarChart3 className="size-5 text-base-content/25" />
      {children}
    </div>
  );
}

/** Legenda: texto na cor de texto; a cor da série fica só no marcador. */
export const legendText = (value: unknown) => <span className="text-base-content/70">{String(value)}</span>;

/**
 * .BUG — peças visuais comuns aos laboratórios (sem estado: funcionam em
 * Server e Client Components). Compostas com os tokens e o Button da Stage UI.
 */
import type { ReactNode } from "react";
import { FlaskConical, Info, RotateCcw } from "lucide-react";
import { Button } from "@robostage/stageui/core/Button";
import { cn } from "@robostage/stageui/lib";
import { ToolRange } from "@/components/kit";

/** Moldura padrão de laboratório: título, objetivo, área, controles e legenda. */
export function LabFrame({
  id,
  title,
  objective,
  onReset,
  children,
  controls,
  status,
  legend,
  className,
}: {
  id?: string;
  title: string;
  objective: ReactNode;
  onReset?: () => void;
  children: ReactNode;
  controls?: ReactNode;
  status?: ReactNode;
  legend?: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-label={`Laboratório .BUG — ${title}`}
      className={cn(
        "bug-lab not-prose relative my-10 scroll-mt-28 overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 shadow-[6px_6px_0_0_var(--color-secondary)]",
        className,
      )}
    >
      <header className="grid items-start gap-3 border-b sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4 border-base-300 bg-base-200/50 px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">
            <FlaskConical size={14} aria-hidden /> Laboratório .BUG
          </p>
          <h4 className="mt-1 text-xl font-black tracking-tight">{title}</h4>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-base-content/70">{objective}</p>
        </div>
        {onReset && (
          <Button tone="outline" size="sm" className="justify-self-start" iconLeft={<RotateCcw size={14} />} onClick={onReset}>
            Reiniciar
          </Button>
        )}
      </header>
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 p-4 sm:p-6">{children}</div>
        {controls && <div className="min-w-0 border-t border-base-300 bg-base-100 p-4 sm:p-5 lg:border-l lg:border-t-0">{controls}</div>}
      </div>
      {status && <div className="border-t border-base-300 px-5 py-3 sm:px-6">{status}</div>}
      {legend && (
        <footer className="flex items-start gap-2 border-t border-dashed border-base-300 bg-base-200/30 px-5 py-3 text-xs leading-5 text-base-content/60 sm:px-6">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
          <span>{legend}</span>
        </footer>
      )}
    </section>
  );
}

/** Slider rotulado com valor visível (input nativo: teclado e leitor de tela). */
export function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (v) => String(v),
  hint,
  tone = "primary",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
  tone?: "primary" | "secondary" | "accent";
}) {
  const toneCls = { primary: "range-primary", secondary: "range-secondary", accent: "range-accent" }[tone];
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-base-content/85">{label}</span>
        <output className="font-mono text-xs font-bold tabular-nums">{format(value)}</output>
      </span>
      <ToolRange
        className={cn("mt-2 w-full", toneCls)}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <span className="mt-1 block text-[11px] leading-4 text-base-content/55">{hint}</span>}
    </label>
  );
}

/** Rótulo + valor em linha (indicadores dos laboratórios). */
export function Readout({ label, value, tone }: { label: string; value: ReactNode; tone?: "ok" | "warn" | "bad" | "info" }) {
  const toneCls = { ok: "text-success", warn: "text-warning", bad: "text-error", info: "text-secondary" };
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-base-300 py-1.5 last:border-0">
      <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-base-content/55">{label}</dt>
      <dd className={cn("text-right text-sm font-bold tabular-nums", tone && toneCls[tone])}>{value}</dd>
    </div>
  );
}

/** Grupo de botões de escolha exclusiva (aria-pressed), acessível por teclado. */
export function ChoiceGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-base-content/85">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.value)}
              className={cn(
                "min-h-9 rounded-tl-lg rounded-br-lg border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                on ? "border-base-content bg-base-content text-base-100" : "border-base-300 bg-base-100 hover:border-primary hover:text-primary",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

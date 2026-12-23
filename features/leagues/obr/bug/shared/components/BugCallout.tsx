import type { ReactNode } from "react";
import { Bug, Code2, Coffee, FlaskConical, HandHelping, Lightbulb, OctagonAlert, Rocket, Sparkles, Wrench } from "lucide-react";
import { cn } from "@/components/stage/lib";

/**
 * Blocos narrativos da .BUG. Cada tipo tem ícone, rótulo em texto (não só cor)
 * e um tom semântico do tema.
 */
const META = {
  calma: { label: "Calma aê!", icon: Coffee, bar: "border-l-info", chip: "bg-info text-info-content" },
  importante: { label: "Importante!", icon: OctagonAlert, bar: "border-l-error", chip: "bg-error text-error-content" },
  lembre: { label: "Lembre-se", icon: Lightbulb, bar: "border-l-warning", chip: "bg-warning text-warning-content" },
  pratica: { label: "Na prática", icon: Wrench, bar: "border-l-success", chip: "bg-success text-success-content" },
  isa: { label: "Programando com a Isa", icon: Code2, bar: "border-l-secondary", chip: "bg-secondary text-secondary-content" },
  julia: { label: "Experimentando com a Julia", icon: FlaskConical, bar: "border-l-accent", chip: "bg-accent text-accent-content" },
  sam: { label: "Ajudando Sam", icon: HandHelping, bar: "border-l-info", chip: "bg-info text-info-content" },
  alex: { label: "Desafio do Alex", icon: Rocket, bar: "border-l-primary", chip: "bg-primary text-primary-content" },
  bug: { label: "Vish, deu BUG!", icon: Bug, bar: "border-l-primary", chip: "bg-primary text-primary-content" },
  pensamentos: { label: "Pensamentos explosivos", icon: Sparkles, bar: "border-l-accent", chip: "bg-accent text-accent-content" },
} as const;

export type BugCalloutType = keyof typeof META;

export function BugCallout({
  type,
  title,
  children,
  className,
}: {
  type: BugCalloutType;
  /** Subtítulo depois do rótulo (ex.: "O que o sensor está lendo?"). */
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const m = META[type];
  const Icon = m.icon;
  return (
    <div
      role="note"
      aria-label={m.label}
      className={cn(
        "not-prose stage-paper my-8 rounded-tl-2xl rounded-br-2xl border border-l-4 border-base-300 bg-base-100 p-5 sm:p-6",
        m.bar,
        className,
      )}
    >
      <p className="flex flex-wrap items-center gap-2">
        <span className={cn("stage-noise inline-flex items-center gap-1.5 rounded-tl-md rounded-br-md px-2 py-1 text-xs font-black", m.chip)}>
          <Icon size={14} aria-hidden /> {m.label}
        </span>
        {title && <span className="font-black tracking-tight">{title}</span>}
      </p>
      <div className="mt-3 space-y-3 text-[15px] leading-7 text-base-content/80">{children}</div>
    </div>
  );
}

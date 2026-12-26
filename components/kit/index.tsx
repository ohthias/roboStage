import type { ComponentProps, HTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { LoaderCircle } from "lucide-react";
import { cn, type Tone } from "@robostage/stageui/lib";
import { ToolBadge, ToolSelect } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";

export { toolButton, toolGroup, toolMenuPanel, toolMenuTitle } from "./classes";
export type { ToolSize, ToolVariant } from "./classes";

/* ------------------------------------------------------------------ */
/*  Complementos do kit ferramenta da Stage UI (@robostage/stageui).    */
/*  Só entra aqui o que o pacote ainda não tem. Quando uma versão nova  */
/*  trouxer a peça, troque o import e apague a daqui.                   */
/* ------------------------------------------------------------------ */

/* ============================================================ CAMPOS */

/** Classes de largura e posição: ficam na moldura, para a seta acompanhar o campo. */
const LAYOUT =
  /^(?:[a-z0-9-]+:|\[[^\]]+\]:)*-?(?:w|min-w|max-w|flex|grow|shrink|basis|m[trblxyse]?|col|row|self|justify-self|order|hidden|block|absolute|relative|top|right|bottom|left|inset|z)(?:-|$)/;

/** `ToolSelect` que aceita largura e margem no `className`. */
export function ToolSelectBox({ className, ref, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & Pick<ComponentProps<"select">, "ref">) {
  const all = (className ?? "").split(/\s+/).filter(Boolean);
  const frame = all.filter((c) => LAYOUT.test(c));
  const field = all.filter((c) => !LAYOUT.test(c));
  // O pacote repassa as props ao <select>, inclusive `ref` (React 19), mas não a declara no tipo.
  const select = { ...rest, ref } as SelectHTMLAttributes<HTMLSelectElement>;
  return (
    <span className={cn("block w-full min-w-0", frame.join(" "))}>
      <ToolSelect {...select} className={field.join(" ")} />
    </span>
  );
}

export function ToolTextarea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea {...rest} className={cn(kit.field, "min-h-16 w-full py-2 leading-relaxed", className)} />;
}

type ToggleTone = "primary" | "secondary" | "accent" | "success" | "warning" | "error";
type CheckProps = Omit<ComponentProps<"input">, "type" | "size"> & { size?: "xs" | "sm"; tone?: ToggleTone };

// Nomes completos: o Tailwind só gera a classe que encontra escrita.
const CHECK_TONE: Record<ToggleTone, string> = {
  primary: "checkbox-primary",
  secondary: "checkbox-secondary",
  accent: "checkbox-accent",
  success: "checkbox-success",
  warning: "checkbox-warning",
  error: "checkbox-error",
};
const SWITCH_TONE: Record<ToggleTone, string> = {
  primary: "toggle-primary",
  secondary: "toggle-secondary",
  accent: "toggle-accent",
  success: "toggle-success",
  warning: "toggle-warning",
  error: "toggle-error",
};

export function ToolCheckbox({ size = "sm", tone = "primary", className, ...rest }: CheckProps) {
  return <input {...rest} type="checkbox" className={cn("checkbox shrink-0 rounded-[5px]", size === "xs" ? "checkbox-xs" : "checkbox-sm", CHECK_TONE[tone], className)} />;
}

export function ToolRadio({ size = "sm", className, ...rest }: Omit<CheckProps, "tone">) {
  return <input {...rest} type="radio" className={cn("radio radio-primary shrink-0", size === "xs" ? "radio-xs" : "radio-sm", className)} />;
}

/** Só o interruptor. Com rótulo ao lado, prefira o `ToolSwitch` do pacote. */
export function ToolToggle({ size = "xs", tone = "primary", className, ...rest }: CheckProps) {
  return <input {...rest} type="checkbox" className={cn("toggle shrink-0", size === "xs" ? "toggle-xs" : "toggle-sm", SWITCH_TONE[tone], className)} />;
}

export function ToolRange({ className, ...rest }: Omit<ComponentProps<"input">, "type">) {
  return <input {...rest} type="range" className={cn("range range-primary range-xs w-full", className)} />;
}

/* ====================================================== INDICADORES */

export function ToolSpinner({ size = "sm", className, ...rest }: HTMLAttributes<HTMLSpanElement> & { size?: "xs" | "sm" | "md" | "lg" }) {
  const px = { xs: "size-3.5!", sm: "size-4!", md: "size-5!", lg: "size-8!" }[size];
  return (
    <span aria-hidden={rest["aria-label"] ? undefined : true} {...rest} className={cn("inline-grid shrink-0 place-items-center", className)}>
      <LoaderCircle className={cn("animate-spin", px)} />
    </span>
  );
}

const PROGRESS_TONE = {
  primary: "text-primary",
  secondary: "text-secondary",
  accent: "text-accent",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
} as const;

export function ToolProgress({ tone = "primary", className, ...rest }: ComponentProps<"progress"> & { tone?: keyof typeof PROGRESS_TONE }) {
  return <progress {...rest} className={cn("progress h-1.5 w-full rounded-sm", PROGRESS_TONE[tone], className)} />;
}

export type ToolTagTone = Tone | "error" | "outline";

/** `ToolBadge` com tom de erro, contorno e atributos HTML (dica, cor em linha). */
export function ToolTag({ tone = "ink", className, children, ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: ToolTagTone }) {
  const badge = (
    <ToolBadge
      tone={tone === "error" || tone === "outline" ? "ink" : tone}
      className={cn(tone === "error" && "bg-error/10 text-error", tone === "outline" && "border border-base-300 bg-transparent", className)}
    >
      {children}
    </ToolBadge>
  );
  return Object.keys(rest).length ? (
    <span {...rest} className="inline-flex max-w-full">
      {badge}
    </span>
  ) : (
    badge
  );
}

/* ============================================================ TABELA */

/** Tabela escrita à mão com o visual do `DataTable` (use o `DataTable` quando os dados forem simples). */
export function ToolTable({ dense, striped, sticky, className, ...rest }: ComponentProps<"table"> & { dense?: boolean; striped?: boolean; sticky?: boolean }) {
  return (
    <table
      {...rest}
      className={cn(
        "w-full border-collapse text-left text-[13px] tabular-nums",
        "[&_thead_:is(th,td)]:h-8 [&_thead_:is(th,td)]:border-b [&_thead_:is(th,td)]:border-base-300 [&_thead_:is(th,td)]:bg-base-200 [&_thead_:is(th,td)]:text-[11px] [&_thead_:is(th,td)]:font-semibold [&_thead_:is(th,td)]:uppercase [&_thead_:is(th,td)]:tracking-wider [&_thead_:is(th,td)]:text-base-content/60",
        "[&_tbody_tr]:border-b [&_tbody_tr]:border-base-300/70 [&_tbody_tr:last-child]:border-0",
        dense ? "[&_:is(th,td)]:px-2 [&_tbody_:is(th,td)]:py-1" : "[&_:is(th,td)]:px-3 [&_tbody_:is(th,td)]:py-2",
        striped && "[&_tbody_tr:nth-child(even)]:bg-base-content/[0.025]",
        sticky && "[&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10",
        className,
      )}
    />
  );
}

/* ============================================================ GRUPOS */

/** Conjunto de campos com legenda. */
export function ToolFieldset({ className, ...rest }: ComponentProps<"fieldset">) {
  return <fieldset {...rest} className={cn("flex min-w-0 flex-col gap-1.5", className)} />;
}

export function ToolLegend({ className, ...rest }: ComponentProps<"legend">) {
  return <legend {...rest} className={cn("mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/60", className)} />;
}

/** Linha de botões no pé de um formulário ou diálogo. */
export function ToolActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mt-4 flex flex-wrap justify-end gap-2 border-t border-base-300 pt-3", className)}>{children}</div>;
}

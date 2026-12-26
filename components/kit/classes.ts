import { cn } from "@robostage/stageui/lib";
import { kit } from "@robostage/stageui/tool/kit-classes";

/* ------------------------------------------------------------------ */
/*  Classes do kit ferramenta para o que não pode virar um componente   */
/*  da Stage UI: links, <summary>, <label> e botões do Clerk com cara   */
/*  de ToolButton, menus e painéis. Tudo sai dos tokens do pacote.      */
/* ------------------------------------------------------------------ */

export type ToolVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ToolSize = "xs" | "sm" | "md" | "lg";

const VARIANT: Record<ToolVariant, string> = {
  primary: cn(kit.primary, "rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm"),
  secondary: kit.secondary,
  outline: "hover:border-base-content/30",
  ghost: kit.ghost,
  danger: "text-error hover:border-error hover:bg-error hover:text-error-content",
};

const SIZE: Record<ToolSize, string> = {
  xs: kit.xs,
  sm: kit.sm,
  md: "h-9 gap-2 px-3.5 text-sm [&_svg]:size-4",
  lg: "h-11 gap-2 px-5 text-base [&_svg]:size-5",
};

const SQUARE: Record<ToolSize, string> = { xs: "size-7 px-0", sm: "size-8 px-0", md: "size-9 px-0", lg: "size-11 px-0" };

/** Aparência do `ToolButton` para elementos que não são `<button>`. */
export function toolButton({
  variant = "outline",
  size = "sm",
  square,
  active,
  className,
}: {
  variant?: ToolVariant;
  size?: ToolSize;
  /** Só ícone. */
  square?: boolean;
  active?: boolean;
  className?: string;
} = {}) {
  return cn(kit.btn, "cursor-pointer", VARIANT[variant], SIZE[size], square && SQUARE[size], active && kit.soft, className);
}

/** Caixa que junta botões de uma mesma escolha (o trilho do `Segmented`). */
export const toolGroup = "inline-flex max-w-full items-center gap-0.5 rounded-md border border-base-300 bg-base-200/60 p-0.5";

/**
 * Lista de ações suspensa (o painel do `ToolMenu`), para menus com conteúdo próprio.
 * Sem `flex`/`grid`: um `display` aqui venceria o `display: none` do dropdown fechado,
 * e o menu invisível continuaria capturando cliques.
 */
export const toolMenuPanel = cn(
  "space-y-0.5 rounded-lg border border-base-300 bg-base-100 p-1 text-[13px] text-base-content shadow-lg",
  "[&_li>:is(button,a,label)]:flex [&_li>:is(button,a,label)]:w-full [&_li>:is(button,a,label)]:cursor-pointer [&_li>:is(button,a,label)]:items-center [&_li>:is(button,a,label)]:gap-2",
  "[&_li>:is(button,a,label)]:rounded-md [&_li>:is(button,a,label)]:px-2 [&_li>:is(button,a,label)]:py-1.5 [&_li>:is(button,a,label)]:text-left",
  "[&_li>:is(button,a,label):hover]:bg-base-content/[0.06] [&_li>:is(button,a,label):focus-visible]:outline-2 [&_li>:is(button,a,label):focus-visible]:outline-primary",
  "[&_li>button:disabled]:pointer-events-none [&_li>button:disabled]:opacity-40",
);

/** Título de grupo dentro de um menu. */
export const toolMenuTitle = "px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/50";

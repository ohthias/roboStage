/* ------------------------------------------------------------------ */
/*  Classes do kit ferramenta para telas que ainda montam botões e      */
/*  campos à mão (editores grandes do QuickBrick). Mesma aparência do   */
/*  ToolButton / ToolInput. Variantes usam `!` para vencer a base sem   */
/*  depender da ordem do CSS.                                           */
/* ------------------------------------------------------------------ */

export const kit = {
  /** Botão contornado (base). Combine com um tamanho e, se quiser, uma variante. */
  btn: "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-md border border-base-300 bg-base-100 font-semibold transition-colors hover:bg-base-200/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-40",
  xs: "h-7 gap-1 px-2 text-xs [&_svg]:size-3.5",
  sm: "h-8 gap-1.5 px-2.5 text-[13px] [&_svg]:size-4",
  square: "aspect-square px-0!",
  ghost: "border-transparent! bg-transparent! hover:bg-base-content/[0.06]!",
  primary: "border-transparent! bg-primary! text-primary-content! hover:bg-primary/90!",
  secondary: "border-transparent! bg-secondary! text-secondary-content! hover:bg-secondary/90!",
  soft: "border-primary/40! bg-primary/10! text-primary! hover:bg-primary/15!",
  /** Campo de texto, select e textarea. */
  field:
    "rounded-md border border-base-300 bg-base-100 px-2.5 text-[13px] transition-colors placeholder:text-base-content/40 hover:border-base-content/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50",
  /** Rótulo em cima do campo (substitui o floating-label do daisyUI). */
  label: "flex flex-col gap-1 text-[11px] font-semibold text-base-content/60",
  /** Caixa de painel e seu corpo. */
  panel: "rounded-lg border border-base-300 bg-base-100",
  /** Título de grupo dentro do painel. */
  section: "mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50",
  badge: "inline-flex h-5 items-center gap-1 rounded px-1.5 text-[11px] font-semibold",
} as const;

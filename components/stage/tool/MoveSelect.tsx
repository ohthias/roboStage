import { cn } from "../lib";

/**
 * MoveSelect — "Mover para…" ao lado de itens que se arrastam com o mouse.
 * É a alternativa para teclado, leitor de tela e toque (WCAG 2.5.7): arrastar
 * nunca pode ser o único jeito.
 */
export function MoveSelect<T extends string>({
  label,
  options,
  onMove,
  className,
}: {
  /** O que será movido ("Mover Missão 05 para"). */
  label: string;
  /** Destinos possíveis, sem o lugar atual. */
  options: { value: T; label: string }[];
  onMove: (to: T) => void;
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      value=""
      data-html2canvas-ignore
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => e.target.value && onMove(e.target.value as T)}
      className={cn("h-6 cursor-pointer rounded border border-base-300 bg-base-100 px-1 text-[11px] font-semibold text-base-content", className)}
    >
      <option value="">Mover…</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

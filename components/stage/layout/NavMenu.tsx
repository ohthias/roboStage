"use client";

import Link from "@/components/stage/core/StageLink";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../lib";
import { StickerTag } from "../core/Tag";
import { AnimatePresence, motion } from "../core/lazy-motion";

/* ------------------------------------------------------------------ */
/*  Peças de navegação do site (vitrine).                              */
/*                                                                    */
/*  navLinkClass  pílula da barra: hover vermelho suave, ativo cheio   */
/*  NavBadge      selo "Novo" / "Atualizado"                           */
/*  NavMenu       gatilho + painel (desktop). Padrão disclosure:       */
/*                Esc, clique fora, Tab para fora e setas.            */
/*  NavRow        linha com ícone, título e descrição (painel/drawer)  */
/*  NavDisclosure grupo recolhível do drawer (celular)                 */
/* ------------------------------------------------------------------ */

export type NavBadgeKind = "new" | "update";

export function navLinkClass(active?: boolean, className?: string) {
  return cn(
    "relative inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ease-out",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    active ? "bg-primary/[0.06] text-primary" : "text-base-content/70 hover:bg-primary/10 hover:text-primary",
    className,
  );
}

/** Converte as flags `new`/`update` dos dados de navegação no selo certo. */
export function navBadgeOf(item: { new?: boolean; update?: boolean }): NavBadgeKind | undefined {
  if (item.new) return "new";
  if (item.update) return "update";
  return undefined;
}

export function NavBadge({ kind, floating, className }: { kind: NavBadgeKind; floating?: boolean; className?: string }) {
  return (
    <StickerTag
      size="sm"
      tone={kind === "new" ? "primary" : "secondary"}
      rotate={floating ? 4 : 0}
      shadow={floating}
      className={cn("px-1.5 py-px text-[9px] tracking-widest", floating && "pointer-events-none absolute -right-2 -top-2.5 z-10", className)}
    >
      {kind === "new" ? "Novo" : "Atualizado"}
    </StickerTag>
  );
}

export type NavRowItem = {
  href: string;
  label: ReactNode;
  description?: ReactNode;
  /** Ícone já renderizado (lucide, logo de competição…). */
  icon?: ReactNode;
  active?: boolean;
  badge?: NavBadgeKind;
};

/** Linha de navegação com ícone em caixa, título e descrição. */
export function NavRow({ item, onNavigate, className }: { item: NavRowItem; onNavigate?: () => void; className?: string }) {
  const { href, label, description, icon, active, badge } = item;
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex gap-3 rounded-tl-xl rounded-br-xl px-2.5 py-2 transition-colors duration-200",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        description ? "items-start" : "items-center",
        active ? "bg-primary/10" : "hover:bg-base-200/80",
        className,
      )}
    >
      {icon && (
        <span
          aria-hidden="true"
          className={cn(
            "grid min-h-9 min-w-9 shrink-0 place-items-center rounded-tl-lg rounded-br-lg transition-colors duration-200 [&_svg]:size-[18px]",
            active
              ? "bg-primary text-primary-content"
              : "bg-base-200 text-base-content/70 group-hover:bg-primary/10 group-hover:text-primary",
          )}
        >
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2">
          <span className={cn("font-semibold leading-tight", active && "text-primary")}>{label}</span>
          {badge && <NavBadge kind={badge} />}
        </span>
        {description && <span className="mt-0.5 text-xs leading-snug text-base-content/60">{description}</span>}
      </span>
    </Link>
  );
}

/** Foca o próximo/anterior link do painel com as setas. */
function moveFocus(container: HTMLElement | null, dir: 1 | -1) {
  const links = [...(container?.querySelectorAll<HTMLElement>("a[href]") ?? [])];
  if (!links.length) return;
  const i = links.indexOf(document.activeElement as HTMLElement);
  links[(i + dir + links.length) % links.length]?.focus();
}

/**
 * NavMenu — botão da barra que abre um painel de links.
 * Fecha com Esc, clique fora, ao sair com Tab ou ao escolher um link.
 */
export function NavMenu({
  label,
  icon,
  items,
  title,
  active,
  badge,
  align = "start",
  width = "w-80",
  className,
}: {
  label: ReactNode;
  icon?: ReactNode;
  items: NavRowItem[];
  /** Título do painel, no estilo kicker ("/ Temporadas"). */
  title?: string;
  active?: boolean;
  badge?: NavBadgeKind;
  align?: "start" | "end";
  width?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      requestAnimationFrame(() => moveFocus(panel.current, 1));
    } else if (e.key === "ArrowUp" && open) {
      e.preventDefault();
      moveFocus(panel.current, -1);
    }
  };

  return (
    <div
      ref={root}
      className={cn("relative", className)}
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        // Só Tab para fora: clique fora já é tratado pelo pointerdown.
        const next = e.relatedTarget as Node | null;
        if (open && next && !root.current?.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={navLinkClass(active || open)}
      >
        {icon}
        <span>{label}</span>
        <ChevronDown size={14} aria-hidden="true" className={cn("opacity-60 transition-transform duration-200", open && "rotate-180")} />
        {badge && <NavBadge kind={badge} floating />}
      </button>

      {open && (
        <div
          ref={panel}
          id={id}
          className={cn(
            "stage-paper absolute top-full z-50 mt-2 max-w-[calc(100vw-2rem)] origin-top animate-pop",
            "rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-2 shadow-xl",
            align === "end" ? "right-0" : "left-0",
            width,
          )}
        >
          {title && <p className="stage-kicker px-2.5 pb-2 pt-1.5 text-base-content/45">/ {title}</p>}
          <ul className="space-y-0.5">
            {items.map((item) => (
              <li key={item.href}>
                <NavRow item={item} onNavigate={() => setOpen(false)} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Grupo recolhível do drawer do celular. Abre sozinho quando contém a página atual. */
export function NavDisclosure({
  label,
  icon,
  badge,
  active,
  defaultOpen,
  children,
}: {
  label: ReactNode;
  icon?: ReactNode;
  badge?: NavBadgeKind;
  active?: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const id = useId();
  return (
    <div
      className={cn(
        "rounded-xl border transition-all duration-200",
        open ? "border-base-300 bg-base-200/40 shadow-[4px_4px_0_0_var(--color-primary)]" : "border-transparent hover:bg-base-200/40",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-left text-base font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        {icon && <span className={cn("shrink-0", active ? "text-primary" : "text-base-content/60")}>{icon}</span>}
        <span className={cn(active && "text-primary")}>{label}</span>
        {badge && <NavBadge kind={badge} />}
        <ChevronDown size={16} aria-hidden="true" className={cn("ml-auto opacity-50 transition-transform duration-200", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="px-1.5 pb-2">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

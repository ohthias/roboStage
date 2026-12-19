"use client";

import Link from "@/components/stage/core/StageLink";
import { useEffect, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";
import { cn } from "../lib";
import { ButtonLink } from "../core/Button";
import { Logo } from "./Brand";
import { navLinkClass } from "./NavMenu";
import { originOf, switchThemeWithBubble } from "../core/theme-transition";

/* ------------------------------------------------------------------ */
/*  Navbar — barra fixa do site: logo, links com hover vermelho        */
/*  suave, alternador de tema e CTA com sombra dura.                   */
/* ------------------------------------------------------------------ */

export type NavLink = { label: string; href: string; active?: boolean };

const THEMES = { light: "lightScheme", dark: "darkScheme" } as const;

function themeStore(kind: "local" | "session"): Storage | null {
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

/* O tema vive no atributo data-theme do <html>; o botão só o observa. */
function subscribeTheme(onChange: () => void) {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
const isDarkTheme = () => document.documentElement.dataset.theme === THEMES.dark;

/**
 * Alternador claro/escuro. Na montagem, reaplica o tema salvo em `storage`
 * (padrão: localStorage) na chave `storageKey`.
 */
export function ThemeToggle({
  className,
  storage = "local",
  storageKey = "theme",
}: {
  className?: string;
  storage?: "local" | "session";
  storageKey?: string;
}) {
  const dark = useSyncExternalStore(subscribeTheme, isDarkTheme, () => false);
  useEffect(() => {
    const saved = themeStore(storage)?.getItem(storageKey);
    if (saved === THEMES.light || saved === THEMES.dark) document.documentElement.dataset.theme = saved;
  }, [storage, storageKey]);
  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    const next = dark ? THEMES.light : THEMES.dark;
    themeStore(storage)?.setItem(storageKey, next);
    // O tema novo cresce em bolha a partir do botão (core/theme-transition.ts).
    void switchThemeWithBubble(() => {
      document.documentElement.dataset.theme = next;
    }, originOf(event.currentTarget));
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Usar tema claro" : "Usar tema escuro"}
      aria-pressed={dark}
      className={cn("btn btn-circle btn-ghost btn-sm rounded-full! text-base-content/70 hover:text-base-content", className)}
    >
      {/* key: o ícone novo entra com um "pop", como a bolha estourando. */}
      <span key={dark ? "sun" : "moon"} className="inline-flex motion-safe:animate-[stage-theme-pop_420ms_cubic-bezier(0.34,1.56,0.64,1)]">
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </span>
    </button>
  );
}

export function Navbar({
  links,
  cta = { label: "Cadastre-se", href: "/sign-up" },
  extra,
  className,
}: {
  links: NavLink[];
  cta?: { label: string; href: string } | null;
  extra?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <header
      className={cn(
        "stage-paper sticky top-0 z-40 border-b border-base-300/70 bg-base-100/80 backdrop-blur-md supports-[backdrop-filter]:bg-base-100/70 perf-lite:bg-base-100",
        className,
      )}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn btn-square btn-ghost btn-sm xl:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Abrir menu"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Logo logoSize="xl" redirectIndex />
        </div>

        <ul className="hidden flex-1 items-center justify-center gap-0.5 xl:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={l.active ? "page" : undefined}
                className={navLinkClass(l.active, "px-2.5")}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          {extra}
          <ThemeToggle />
          {cta && (
            <ButtonLink href={cta.href} size="sm" iconRight={<ArrowUpRight size={14} />} className="hidden sm:inline-flex">
              {cta.label}
            </ButtonLink>
          )}
        </div>
      </nav>

      {open && (
        <div className="border-t border-base-300 bg-base-100 px-5 py-4 xl:hidden animate-pop">
          <ul className="space-y-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-4 py-3 text-base font-semibold transition hover:bg-base-200/60 hover:shadow-[4px_4px_0_var(--color-primary)]"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          {cta && (
            <ButtonLink href={cta.href} className="mt-4 w-full">
              {cta.label}
            </ButtonLink>
          )}
        </div>
      )}
    </header>
  );
}

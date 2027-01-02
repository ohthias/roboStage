"use client";

import { Compass, Ellipsis, ExternalLink, Keyboard, LogOut } from "lucide-react";
import Link from "next/link";
import { useClerk } from "@clerk/nextjs";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import type { PinDTO } from "@/features/stagebook/types/pins";
import { PinnedSection } from "@/features/stagebook/components/pinned-nav";
import { DESKTOP_QUERY, setDrawer } from "../lib/drawer";
import { openShortcuts } from "../lib/shortcuts";
import { openDashboardTour } from "../tour/tour-events";
import {
  HOME_LINK,
  SETTINGS_LINK,
  TOOLS_LINK,
  findActiveNav,
  handTools,
  toNavContext,
  visibleMoreLinks,
  type NavContext,
  type NavItem,
} from "../nav-model";
import { ShellMenu } from "./shell-menu";

/**
 * Fecha o drawer apenas no mobile. No desktop o checkbox controla
 * recolher/expandir a sidebar, então não mexemos nele.
 */
export function closeDrawerOnMobile() {
  if (typeof window === "undefined") return;
  if (window.matchMedia(DESKTOP_QUERY).matches) return;
  setDrawer(false);
}

/** O href do item que representa a página atual (um só, o mais específico). */
function useActiveHref(context: NavContext) {
  const pathname = usePathname();
  const query = useSearchParams();
  return { pathname, activeHref: findActiveNav(pathname, query, context)?.item.href ?? null };
}

/**
 * Linha da barra. Expandida: ícone + rótulo. Recolhida: só o ícone,
 * centralizado. O rótulo vai em `data-tip` e é exibido pelo
 * <SidebarTooltips /> (tooltip flutuante, não cortado pela rolagem).
 */
export const ROW =
  "group relative flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:is-drawer-close:justify-center lg:is-drawer-close:px-0";

function NavRow({
  item,
  activeHref,
  className = "",
}: {
  item: NavItem;
  activeHref: string | null;
  className?: string;
}) {
  const active = item.href === activeHref;
  const { Icon } = item;
  if (item.external) {
    return (
      <li data-tip={item.label} className={className}>
        <a
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${item.label} (abre em nova aba)`}
          className={`${ROW} text-base-content/80 hover:bg-base-300/50 hover:text-base-content`}
        >
          <Icon className="size-[18px] shrink-0 text-base-content/60 group-hover:text-primary" strokeWidth={1.8} />
          <span className="min-w-0 truncate lg:is-drawer-close:hidden">{item.label}</span>
          <ExternalLink className="ml-auto size-3.5 shrink-0 text-base-content/50 lg:is-drawer-close:hidden" aria-hidden="true" />
        </a>
      </li>
    );
  }
  return (
    <li data-tip={item.label} className={className}>
      <Link
        href={item.href}
        onClick={closeDrawerOnMobile}
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
        className={`${ROW} ${
          active
            ? "bg-base-100 font-semibold text-base-content shadow-sm"
            : "text-base-content/80 hover:bg-base-300/50 hover:text-base-content"
        }`}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute -left-3 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-primary lg:is-drawer-close:-left-2"
          />
        )}
        <Icon
          className={`size-[18px] shrink-0 ${active ? "text-primary" : "text-base-content/60 group-hover:text-base-content/80"}`}
          strokeWidth={active ? 2.2 : 1.8}
        />
        <span className="min-w-0 truncate lg:is-drawer-close:hidden">{item.label}</span>
      </Link>
    </li>
  );
}

const Heading = ({ children, id }: { children: string; id: string }) => (
  <h2 id={id} className="mb-1 px-2.5 text-xs font-semibold text-base-content/70 lg:is-drawer-close:sr-only">
    {children}
  </h2>
);

/**
 * Corpo da barra: a bancada, as poucas ferramentas à mão e
 * os fixados. O resto está em "Todas as ferramentas"; se a página aberta não
 * está pendurada, ela aparece em "Aberta agora" para ninguém se perder.
 */
export function NavLinks({
  pins = [],
  activeTeamId = null,
  context,
}: {
  pins?: PinDTO[];
  activeTeamId?: string | null;
  context?: NavContext;
}) {
  const ctx = context ?? toNavContext(activeTeamId);
  const pathname = usePathname();
  const query = useSearchParams();
  const active = findActiveNav(pathname, query, ctx);
  const activeHref = active?.item.href ?? null;
  const tools = handTools(ctx);
  const visiting = active?.group && !tools.some((t) => t.href === activeHref) ? active.item : null;

  // Fecha o drawer após qualquer navegação no mobile (inclusive voltar/avançar).
  useEffect(() => {
    closeDrawerOnMobile();
  }, [pathname]);

  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-5 py-3">
      <ul>
        <NavRow item={HOME_LINK} activeHref={activeHref} />
      </ul>
      {visiting && (
        <div>
          <Heading id="nav-aberta">Aberta agora</Heading>
          <ul aria-labelledby="nav-aberta">
            <NavRow item={visiting} activeHref={activeHref} />
          </ul>
        </div>
      )}
      <div data-tour="tools">
        <Heading id="nav-mao">À mão</Heading>
        <ul aria-labelledby="nav-mao" className="flex flex-col gap-0.5">
          {tools.map((item) => (
            <NavRow key={item.href} item={item} activeHref={activeHref} />
          ))}
        </ul>
        <ul className="mt-2 border-t border-base-content/15 pt-2">
          <NavRow item={TOOLS_LINK} activeHref={activeHref} />
        </ul>
      </div>
      <PinnedSection pins={pins} pathname={pathname} onNavigate={closeDrawerOnMobile} />
    </nav>
  );
}

/** Rodapé fixo: Configurações + "Mais" (moderação, site, tour, atalhos, sair). */
export function NavFooter({ activeTeamId = null, context }: { activeTeamId?: string | null; context?: NavContext }) {
  const ctx = context ?? toNavContext(activeTeamId);
  const { activeHref } = useActiveHref(ctx);
  const { signOut } = useClerk();
  // Moderação só para quem modera.
  const moreLinks = visibleMoreLinks(ctx);
  const moreActive = moreLinks.some((l) => l.href === activeHref);

  return (
    <ul className="flex flex-col gap-0.5 lg:is-drawer-open:flex-row lg:is-drawer-open:items-center">
      <NavRow item={SETTINGS_LINK} activeHref={activeHref} className="lg:is-drawer-open:flex-1" />
      <li data-tip="Mais">
        <ShellMenu
          label="Mais opções"
          className="dropdown-top dropdown-end w-full lg:is-drawer-close:dropdown-right lg:is-drawer-close:dropdown-end"
          triggerClassName={`${ROW} lg:is-drawer-open:w-9 lg:is-drawer-open:justify-center lg:is-drawer-open:px-0 ${
            moreActive ? "text-primary" : "text-base-content/55 hover:bg-base-300/50 hover:text-base-content"
          }`}
          panelClassName="mb-2 w-56 rounded-xl border border-base-300 bg-base-100 p-1.5 shadow-xl lg:is-drawer-close:bottom-0 lg:is-drawer-close:left-full lg:is-drawer-close:top-auto lg:is-drawer-close:m-0 lg:is-drawer-close:ml-4"
          trigger={
            <>
              <Ellipsis className="size-[18px] shrink-0" />
              <span className="lg:hidden">Mais</span>
            </>
          }
        >
          {(close) => (
            <ul>
              {moreLinks.map(({ href, label, Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => {
                      close();
                      closeDrawerOnMobile();
                    }}
                    aria-current={href === activeHref ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-base-200 ${
                      href === activeHref ? "font-semibold text-primary" : "text-base-content/75"
                    }`}
                  >
                    <Icon className="size-4 shrink-0 opacity-70" />
                    {label}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    closeDrawerOnMobile();
                    // Espera o drawer do celular fechar antes de medir os alvos.
                    window.setTimeout(openDashboardTour, 250);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-base-content/75 hover:bg-base-200"
                >
                  <Compass className="size-4 shrink-0 opacity-70" />
                  Rever tour do painel
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    closeDrawerOnMobile();
                    openShortcuts();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-base-content/75 hover:bg-base-200"
                >
                  <Keyboard className="size-4 shrink-0 opacity-70" />
                  Atalhos de teclado
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    closeDrawerOnMobile();
                    void signOut({ redirectUrl: "/" });
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-base-content/75 hover:bg-base-200"
                >
                  <LogOut className="size-4 shrink-0 opacity-70" />
                  Sair da conta
                </button>
              </li>
            </ul>
          )}
        </ShellMenu>
      </li>
    </ul>
  );
}

"use client";

import { ChevronDown, Compass, Ellipsis, Keyboard, LogOut, Radio } from "lucide-react";
import Link from "next/link";
import { useClerk } from "@clerk/nextjs";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { PinDTO } from "@/features/stagebook/types/pins";
import { PinnedSection } from "@/features/stagebook/components/pinned-nav";
import { PERSONA_META } from "@/features/stagebook/lib/persona";
import { DESKTOP_QUERY, setDrawer } from "../lib/drawer";
import { openShortcuts } from "../lib/shortcuts";
import { openDashboardTour } from "../tour/tour-events";
import {
  HOME_LINK,
  MORE_LINKS,
  SETTINGS_LINK,
  findActiveNav,
  navGroups,
  toNavContext,
  type NavContext,
  type NavGroup,
  type NavItem,
} from "../nav-model";
import { ToolBadge } from "@robostage/stageui/tool/Tool";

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
          className={`${ROW} text-base-content/60 hover:bg-base-300/50 hover:text-base-content`}
        >
          <Icon className="size-[18px] shrink-0 text-base-content/45 group-hover:text-primary" strokeWidth={1.8} />
          <span className="min-w-0 truncate lg:is-drawer-close:hidden">{item.label}</span>
          <ToolBadge tone="primary" className="h-4 px-1 text-[10px] ml-auto lg:is-drawer-close:hidden">ao vivo</ToolBadge>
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
            : "text-base-content/60 hover:bg-base-300/50 hover:text-base-content"
        }`}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute -left-3 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-primary lg:is-drawer-close:-left-2"
          />
        )}
        <Icon
          className={`size-[18px] shrink-0 ${active ? "text-primary" : "text-base-content/45 group-hover:text-base-content/80"}`}
          strokeWidth={active ? 2.2 : 1.8}
        />
        <span className="min-w-0 truncate lg:is-drawer-close:hidden">
          {item.label}
        </span>
      </Link>
    </li>
  );
}

const GROUPS_KEY = "engrena:nav-groups";

/**
 * Grupo expansível. Recolhida (só ícones), a barra mostra todos os itens com
 * um divisor no lugar do título, para nada ficar escondido atrás de um clique.
 */
function NavGroupBlock({
  group,
  activeHref,
  open,
  onToggle,
}: {
  group: NavGroup;
  activeHref: string | null;
  open: boolean;
  onToggle: () => void;
}) {
  const hasActive = group.items.some((item) => item.href === activeHref);
  const listId = `nav-group-${group.id}`;
  return (
    <div data-tour-group={group.id}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={listId}
        className="group mb-1 flex h-7 w-full items-center gap-2 rounded-md px-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-base-content/45 transition-colors hover:text-base-content/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:is-drawer-close:hidden"
      >
        <group.Icon
          className={`size-3.5 shrink-0 ${group.accent ? "text-[#D96936] motion-safe:transition-transform motion-safe:duration-500 group-hover:rotate-90" : ""}`}
          strokeWidth={2.2}
        />
        <span className="flex-1">{group.label}</span>
        {group.defaultClosed && !open && (
          <span className="rounded-full bg-base-300/70 px-1.5 text-[10px] font-medium tracking-normal text-base-content/50">
            {group.items.length}
          </span>
        )}
        {!open && hasActive && (
          <span className="size-1.5 rounded-full bg-primary">
            <span className="sr-only">contém a página atual</span>
          </span>
        )}
        <ChevronDown className={`size-3.5 transition-transform duration-200 ${open ? "" : "-rotate-90"}`} />
      </button>
      <div aria-hidden="true" className="mx-auto mb-1 hidden h-px w-6 bg-base-300 lg:is-drawer-close:block" />
      <ul id={listId} className={`flex-col gap-0.5 ${open ? "flex" : "hidden"} lg:is-drawer-close:flex`}>
        {group.items.map((item) => (
          <NavRow key={item.href} item={item} activeHref={activeHref} />
        ))}
      </ul>
    </div>
  );
}

/**
 * Corpo da barra: início, grupos e fixados. Com `context.persona`, os grupos
 * seguem o tipo de conta (ver nav-model) e o resto fica em "Mais recursos".
 */
export function NavLinks({
  pins = [],
  showliveUrl = null,
  activeTeamId = null,
  context,
}: {
  pins?: PinDTO[];
  showliveUrl?: string | null;
  activeTeamId?: string | null;
  context?: NavContext;
}) {
  const ctx = context ?? toNavContext(activeTeamId);
  const { pathname, activeHref } = useActiveHref(ctx);
  const groups = navGroups(ctx);
  // O ShowLive já está no grupo Eventos quando a persona o coloca lá.
  const showliveInGroups = groups.some((g) => g.items.some((i) => i.external));
  // Grupos abertos por padrão (os `defaultClosed`, fechados). A lista guarda
  // os que a pessoa inverteu e fica lembrada no navegador.
  const [closed, setClosed] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(GROUPS_KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o storage só no cliente, depois da hidratação
      if (Array.isArray(saved)) setClosed(saved.filter((v): v is string => typeof v === "string"));
    } catch {
      /* navegação privada ou valor inválido: segue com tudo aberto */
    }
  }, []);

  const toggle = (id: string) =>
    setClosed((prev) => {
      const next = prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id];
      try {
        localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
      } catch {
        /* sem armazenamento: só não lembra */
      }
      return next;
    });

  // Fecha o drawer após qualquer navegação no mobile (inclusive voltar/avançar).
  useEffect(() => {
    closeDrawerOnMobile();
  }, [pathname]);

  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-4 py-3">
      <ul className="flex flex-col gap-0.5">
        <NavRow item={HOME_LINK} activeHref={activeHref} />
      </ul>
      {groups.map((group) => (
        <NavGroupBlock
          key={group.id}
          group={group}
          activeHref={activeHref}
          // A página atual nunca fica escondida num grupo fechado.
          open={
            (group.defaultClosed ? closed.includes(group.id) : !closed.includes(group.id)) ||
            group.items.some((i) => i.href === activeHref)
          }
          onToggle={() => toggle(group.id)}
        />
      ))}
      {showliveUrl && !showliveInGroups && (
        <ul className="-mt-3 flex flex-col gap-0.5">
          <li data-tip="ShowLive">
            <a
              href={showliveUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="ShowLive (abre em nova aba)"
              className={`${ROW} text-base-content/60 hover:bg-base-300/50 hover:text-base-content`}
            >
              <Radio
                className="size-[18px] shrink-0 text-base-content/45 group-hover:text-primary"
                strokeWidth={1.8}
              />
              <span className="min-w-0 truncate lg:is-drawer-close:hidden">
                ShowLive
              </span>
              <ToolBadge tone="primary" className="h-4 px-1 text-[10px] ml-auto lg:is-drawer-close:hidden">
                ao vivo
              </ToolBadge>
            </a>
          </li>
        </ul>
      )}
      <PinnedSection
        pins={pins}
        pathname={pathname}
        onNavigate={closeDrawerOnMobile}
      />
      {ctx.persona && (
        <Link
          href="/dashboard/settings?tab=perfil"
          onClick={closeDrawerOnMobile}
          title="O menu segue o tipo da sua conta. Troque em Configurações › Meus dados."
          className="mx-2.5 -mt-1 rounded text-[11px] leading-4 text-base-content/40 transition-colors hover:text-base-content/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:is-drawer-close:hidden"
        >
          Menu organizado para{" "}
          <span className="font-medium text-base-content/55">{PERSONA_META[ctx.persona].label}</span>
        </Link>
      )}
    </nav>
  );
}

function closeMenus() {
  (document.activeElement as HTMLElement | null)?.blur();
}

/** Rodapé fixo: Configurações + "Mais" (ligas, tags, notícias, site). */
export function NavFooter({ activeTeamId = null, context }: { activeTeamId?: string | null; context?: NavContext }) {
  const ctx = context ?? toNavContext(activeTeamId);
  const { activeHref } = useActiveHref(ctx);
  const { signOut } = useClerk();
  // Se a persona já tem o link na barra (ex.: Ligas no Explorar), ele acende lá, não no "Mais".
  const inSidebar = navGroups(ctx).some((g) => g.items.some((i) => i.href === activeHref));
  const moreActive = !inSidebar && MORE_LINKS.some((l) => l.href === activeHref);

  return (
    <ul className="flex flex-col gap-0.5 lg:is-drawer-open:flex-row lg:is-drawer-open:items-center">
      <NavRow
        item={SETTINGS_LINK}
        activeHref={activeHref}
        className="lg:is-drawer-open:flex-1"
      />
      <li data-tip="Mais">
        <div className="dropdown dropdown-top dropdown-end w-full lg:is-drawer-close:dropdown-right lg:is-drawer-close:dropdown-end">
          <div
            tabIndex={0}
            role="button"
            aria-label="Mais opções"
            className={`${ROW} lg:is-drawer-open:w-9 lg:is-drawer-open:justify-center lg:is-drawer-open:px-0 ${
              moreActive
                ? "text-primary"
                : "text-base-content/55 hover:bg-base-300/50 hover:text-base-content"
            }`}
          >
            <Ellipsis className="size-[18px] shrink-0" />
            <span className="lg:hidden">Mais</span>
          </div>
          <ul
            tabIndex={0}
            className="dropdown-content z-50 mb-2 w-56 rounded-xl border border-base-300 bg-base-100 p-1.5 shadow-xl lg:is-drawer-close:bottom-0 lg:is-drawer-close:left-full lg:is-drawer-close:top-auto lg:is-drawer-close:m-0 lg:is-drawer-close:ml-4"
          >
            {MORE_LINKS.map(({ href, label, Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => {
                    closeMenus();
                    closeDrawerOnMobile();
                  }}
                  aria-current={href === activeHref ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-base-200 ${
                    href === activeHref
                      ? "font-semibold text-primary"
                      : "text-base-content/75"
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
                  closeMenus();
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
                  closeMenus();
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
                  closeMenus();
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
        </div>
      </li>
    </ul>
  );
}

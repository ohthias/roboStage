import type { ReactNode } from "react";
import { UserAvatar, UserButton } from "@clerk/nextjs";
import {
  NavFooter,
  NavLinks,
} from "@/features/stagebook/shell/components/nav-links";
import { SidebarTooltips } from "@/features/stagebook/shell/components/sidebar-tooltips";
import Logo from "@/components/stage/layout/Logo";
import {
  BookCopyIcon,
  BookMarkedIcon,
  CalendarDays,
  EllipsisVertical,
  FoldersIcon,
  Lock,
  Menu,
  PanelLeft,
  X,
} from "lucide-react";
import { ThemeController } from "@/components/providers/ThemeController";
import { SidebarSpaceSwitcher } from "@/features/stagebook/components/sidebar-space-switcher";
import { getPinsForScope } from "@/features/stagebook/lib/pins-core";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NotificationsBell } from "@/features/stagebook/components/notifications-bell";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import {
  listMyTeams,
  canCurrentUserCreateTeam,
} from "@/features/stagebook/actions/teams";
import { listUnreadNotifications } from "@/features/stagebook/actions/notifications";
import { getUserPreferences } from "@/features/stagebook/actions/preferences";
import {
  LayoutPrefsProvider,
  SidebarPosition,
} from "@/features/stagebook/components/layout-prefs";
import Link from "next/link";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import { requireOnboardingComplete } from "@/features/onboarding/lib/status";
import { ButtonLink } from "@/components/stage";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Para antes das consultas do sidebar se o onboarding não estiver completo.
  await requireOnboardingComplete();

  const [scope, teams, notifications, canCreateTeam, prefs] = await Promise.all(
    [
      resolveStagebookScope(),
      listMyTeams(),
      listUnreadNotifications(),
      canCurrentUserCreateTeam(),
      getUserPreferences(),
    ],
  );
  const activeTeamId = scope.type === "team" ? scope.teamId : null;
  const activeTeam = teams.find((t) => t.id === activeTeamId) ?? null;
  const [pins, me] = await Promise.all([
    getPinsForScope(scope).catch(() => []),
    db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, scope.userId))
      .limit(1)
      .then((rows) => rows[0] ?? null),
  ]);

  return (
    <div
      className="drawer lg:drawer-open"
      data-theme="labtest"
      data-layout-locked={prefs.layoutLocked || undefined}
    >
      <input id="lt-drawer" type="checkbox" className="drawer-toggle" />
      <SidebarPosition
        expanded={prefs.sidebarExpanded}
        locked={prefs.layoutLocked}
      />

      <div className="drawer-content flex min-h-screen min-w-0 flex-col bg-base-100">
        {/* Navbar */}
        <div className="navbar sticky top-0 z-20 min-h-14 flex-nowrap gap-1 border-b border-base-300 bg-base-100/90 px-2 backdrop-blur perf-lite:bg-base-100 sm:gap-2 sm:px-4">
          <div className="flex-none lg:hidden">
            <label
              htmlFor="lt-drawer"
              aria-label="Abrir menu"
              className="btn btn-square btn-ghost btn-sm sm:btn-md"
            >
              <Menu size={20} />
            </label>
          </div>

          {/* Espaço ativo (no celular a troca fica no menu lateral). */}
          <label
            htmlFor="lt-drawer"
            className="min-w-0 cursor-pointer truncate px-2 text-xs font-medium text-base-content/70 lg:hidden"
          >
            {activeTeam ? activeTeam.name : "Espaço pessoal"}
          </label>

          {/* Desktop: espaço / seção atual */}
          <div className="hidden min-w-0 px-2 lg:block">
            <span className="truncate text-xs font-medium text-base-content/70">
              {activeTeam ? activeTeam.name : "Espaço pessoal"}
            </span>
          </div>

          <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
            {/* Atalhos visíveis a partir de sm */}
            <ButtonLink
              href="/dashboard/diario"
              size="sm" shape="square" flat tone="ghost" texture
              className="hidden sm:inline-flex"
              title="Abrir seu diário"
              aria-label="Diário"
              iconLeft={<BookCopyIcon size={18} />}
            />
            <ButtonLink
              href="/dashboard/calendar"
              size="sm" shape="square" flat tone="ghost" texture
              className="hidden sm:inline-flex"
              title="Abrir seu calendário"
              aria-label="Calendário"
              iconLeft={<CalendarDays size={18} />}
            />
            <ButtonLink
              href="/dashboard/folders"
              size="sm" shape="square" flat tone="ghost" texture
              className="hidden sm:inline-flex"
              title="Abrir suas pastas"
              aria-label="Pastas"
              iconLeft={<FoldersIcon size={18} />}
            />
            {/* Atalhos agrupados no mobile */}
            <div className="dropdown dropdown-end shrink-0 sm:hidden">
              <div
                tabIndex={0}
                role="button"
                aria-label="Mais opções"
                className="btn btn-ghost btn-sm btn-square"
              >
                <EllipsisVertical size={18} />
              </div>
              <ul
                tabIndex={0}
                className="menu dropdown-content z-50 mt-2 w-48 rounded-box border border-base-300 bg-base-100 p-2 shadow-lg"
              >
                <li>
                  <Link href="/dashboard/diario">
                    <BookMarkedIcon size={16} />
                    Diário
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard/calendar">
                    <CalendarDays size={16} />
                    Calendário
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard/folders">
                    <FoldersIcon size={16} />
                    Pastas
                  </Link>
                </li>
              </ul>
            </div>
            <div className="hidden shrink-0 items-center gap-1 sm:flex">
              <NotificationsBell initialNotifications={notifications} />
              <ThemeController />
            </div>
            <div className="flex shrink-0 items-center">
              <Link
                href="/dashboard/settings"
                title="Gerenciar conta"
                aria-label="Gerenciar conta"
              >
                <UserAvatar />
              </Link>
            </div>
          </div>
        </div>

        <main className="mx-auto w-full min-w-0 flex-1">
          <LayoutPrefsProvider
            value={{
              locked: prefs.layoutLocked,
              sidebarExpanded: prefs.sidebarExpanded,
            }}
          >
            {children}
          </LayoutPrefsProvider>
        </main>
      </div>

      {/* Sidebar */}
      <div className="drawer-side z-30 lg:is-drawer-close:overflow-x-visible lg:is-drawer-close:overflow-y-visible">
        <label
          htmlFor="lt-drawer"
          aria-label="Fechar menu"
          className="drawer-overlay"
        />

        <aside
          id="lt-sidebar"
          className="stage-paper flex h-full min-h-full w-72 max-w-[85vw] flex-col border-r border-base-300 bg-base-200 lg:max-w-none lg:is-drawer-close:w-14 lg:is-drawer-close:overflow-x-visible lg:is-drawer-close:overflow-y-visible lg:is-drawer-open:w-64"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-base-300 px-4 lg:is-drawer-close:justify-center lg:is-drawer-close:px-2 lg:is-drawer-open:px-5">
            <div className="lg:is-drawer-close:hidden">
              <Logo logoSize="sm" />
            </div>

            {/* Fechar (mobile) */}
            <label
              htmlFor="lt-drawer"
              aria-label="Fechar menu"
              className="btn btn-square btn-ghost btn-sm lg:hidden"
            >
              <X className="size-4" />
            </label>

            {/* Recolher/expandir (desktop) */}
            {prefs.layoutLocked ? (
              <span
                data-tip="Menu travado — altere em Configurações"
                className="hidden size-8 items-center justify-center text-base-content/35 lg:inline-flex"
              >
                <Lock className="size-3.5" aria-label="Menu travado" />
              </span>
            ) : (
              <label
                htmlFor="lt-drawer"
                aria-label="Recolher ou expandir menu"
                data-tip="Expandir menu"
                className="btn btn-square btn-ghost hidden transition-all duration-150 hover:bg-base-300/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 lg:inline-flex"
              >
                <PanelLeft className="size-4" />
              </label>
            )}
          </div>

          {/* Troca de espaço (pessoal ↔ equipes) */}
          <div className="shrink-0 px-3 pt-3 lg:is-drawer-close:px-2">
            <SidebarSpaceSwitcher
              teams={teams.map((t) => ({
                id: t.id,
                name: t.name,
                role: t.role,
                imageUrl: t.imageUrl,
              }))}
              activeTeamId={activeTeamId}
              canCreateTeam={canCreateTeam}
              userName={me?.name ?? null}
            />
          </div>

          {/* Rola em todos os modos: assim nada vaza por cima do rodapé quando
              falta altura. Recolhida, a barra de rolagem fica oculta e os
              tooltips são flutuantes (SidebarTooltips), então não são cortados. */}
          <div className="w-full min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 lg:is-drawer-close:px-2 lg:is-drawer-close:[scrollbar-width:none] lg:is-drawer-close:[&::-webkit-scrollbar]:hidden">
            <NavLinks
              pins={pins}
              showliveUrl={prefs.showliveEnabled ? SHOWLIVE_URL : null}
            />
          </div>

          {/* Rodapé: Configurações + Mais */}
          <div className="shrink-0 border-t border-base-300/70 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:is-drawer-close:px-2">
            <NavFooter />
          </div>

          <SidebarTooltips rootId="lt-sidebar" />
        </aside>
      </div>
    </div>
  );
}

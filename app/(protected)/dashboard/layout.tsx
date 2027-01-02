import { Suspense, type ReactNode } from "react";
import { describeError } from "@/lib/security/log";
import { UserAvatar } from "@clerk/nextjs";
import {
  NavFooter,
  NavLinks,
} from "@/features/stagebook/shell/components/nav-links";
import { MobileDrawerKeyboard, SidebarToggle } from "@/features/stagebook/shell/components/sidebar-toggle";
import { DashboardShortcuts } from "@/features/stagebook/shell/components/dashboard-shortcuts";
import { SidebarTooltips } from "@/features/stagebook/shell/components/sidebar-tooltips";
import { Logo } from "@robostage/stageui/layout/Brand";
import { Lock, Menu, PanelLeft, X } from "lucide-react";
import { NavBreadcrumb } from "@/features/stagebook/shell/components/nav-breadcrumb";
import { MobileBar } from "@/features/stagebook/shell/components/mobile-bar";
import { ThemeController } from "@/components/providers/ThemeController";
import { SidebarSpaceSwitcher } from "@/features/stagebook/components/sidebar-space-switcher";
import { getPinsForScope } from "@/features/stagebook/lib/pins-core";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NotificationsBell } from "@/features/stagebook/components/notifications-bell";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { deliverDueReminders } from "@/features/stagebook/calendar/lib/planning.server";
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
import { EngrenaSearch } from "@/features/engrena/shared/components/engrena-search";
import { QuickCreateMenu } from "@/features/engrena/shared/components/quick-create";
import { AccountAccessProvider } from "@/features/account/components/AccountAccess";
import { isTrustReviewer } from "@/features/trust/lib/access.server";
import { MinorAccountProvider } from "@/features/trust/components/DataGuard";
import { isMinorBand } from "@/features/account/lib/age";
import { BenchSettings } from "@/features/bench/components/bench-settings";
import { benchContext } from "@/features/bench/lib/prefs.server";
import { PERSONA_META } from "@/features/stagebook/lib/persona";
import { loadNavCompetition } from "@/features/stagebook/shell/lib/nav-context.server";
import type { NavContext } from "@/features/stagebook/shell/nav-model";
import { canSeeModeration } from "@/features/emotions/lib/access";
import { DashboardTour } from "@/features/stagebook/shell/tour/dashboard-tour";
import { resolveTourMode } from "@/features/stagebook/shell/tour/tour-model";
import { getDashboardTourSeenVersion } from "@/features/stagebook/shell/tour/tour-state.server";
import { toolButton } from "@/components/kit";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Para antes das consultas do sidebar se o onboarding não estiver completo.
  await requireOnboardingComplete();

  // Lembretes de eventos vencidos viram notificações antes de o sino carregar.
  // Leve (só eventos com lembrete) e nunca derruba o painel.
  // Só o sino espera por eles; o resto do painel carrega ao mesmo tempo.
  const loadNotifications = async () => {
    await resolveStagebookScope()
      .then((s) => deliverDueReminders(s))
      .catch((error) => console.error("[calendar] lembretes:", describeError(error)));
    return listUnreadNotifications();
  };

  const [scope, teams, notifications, canCreateTeam, prefs] = await Promise.all(
    [
      resolveStagebookScope(),
      listMyTeams(),
      loadNotifications(),
      canCurrentUserCreateTeam(),
      getUserPreferences(),
    ],
  );
  const activeTeamId = scope.type === "team" ? scope.teamId : null;
  const activeTeam = teams.find((t) => t.id === activeTeamId) ?? null;
  const spaceLabel = activeTeam ? activeTeam.name : "Espaço pessoal";
  const [pins, me, competition, tourSeenVersion, { access, bench }, moderator, reviewer] = await Promise.all([
    getPinsForScope(scope).catch(() => []),
    db
      .select({
        name: users.name,
        onboardingCompletedAt: users.onboardingCompletedAt,
        ageBand: users.ageBand,
      })
      .from(users)
      .where(eq(users.id, scope.userId))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    loadNavCompetition(scope),
    getDashboardTourSeenVersion(scope.userId),
    benchContext(scope),
    canSeeModeration(scope.userId),
    isTrustReviewer(scope.userId),
  ]);

  // O tipo de conta decide o que a conta usa e a função principal; as funções ligadas completam a barra.
  const { persona, capabilities, examsEnabled } = access;
  const showliveUrl = prefs.showliveEnabled || bench.hooks.includes("showlive") ? SHOWLIVE_URL : null;
  const navContext: NavContext = { activeTeamId, persona, hooks: bench.hooks, competition, showliveUrl, examsEnabled, canModerate: moderator || reviewer };

  // Tour do painel: conta nova → boas-vindas; quem já usava → o que mudou.
  const tourMode = resolveTourMode({
    seenVersion: tourSeenVersion,
    onboardingCompletedAt: me?.onboardingCompletedAt,
  });

  return (
    <AccountAccessProvider value={capabilities}>
    <MinorAccountProvider value={isMinorBand(me?.ageBand)}>
    <div
      className="dash-shell drawer lg:drawer-open"
      data-theme="labtest"
      data-layout-locked={prefs.layoutLocked || undefined}
    >
      {/* Só guarda o estado do drawer; quem recebe foco são os SidebarToggle. */}
      <input id="lt-drawer" type="checkbox" className="drawer-toggle" tabIndex={-1} aria-hidden="true" />
      <MobileDrawerKeyboard />
      <SidebarPosition
        expanded={prefs.sidebarExpanded}
        locked={prefs.layoutLocked}
      />

      {/* Barra lateral antes do conteúdo, na ordem em que se vê: o Tab e o
          leitor de tela passavam pela página inteira antes de chegar ao menu.
          Quem quer ir direto à página usa "Pular para o conteúdo". */}
      <div className="drawer-side z-30 lg:is-drawer-close:overflow-x-visible no-scrollbar lg:is-drawer-close:overflow-y-visible ">
        <label
          htmlFor="lt-drawer"
          aria-hidden="true"
          className="drawer-overlay"
        />

        <aside
          id="lt-sidebar"
          aria-label="Menu do painel"
          tabIndex={-1}
          className="stage-paper flex h-full min-h-full w-72 max-w-[85vw] flex-col border-r border-base-300 bg-base-200 lg:max-w-none lg:is-drawer-close:w-14 lg:is-drawer-close:overflow-x-visible lg:is-drawer-close:overflow-y-visible lg:is-drawer-open:w-64"
        >
          <div className="flex h-[var(--dash-nav-h)] shrink-0 items-center justify-between border-b border-base-300 px-4 lg:is-drawer-close:justify-center lg:is-drawer-close:px-2 lg:is-drawer-open:px-5">
            <div className="lg:is-drawer-close:hidden">
              <Logo logoSize="sm" />
            </div>

            {/* Fechar (mobile) */}
            <SidebarToggle label="Fechar menu" className={toolButton({ variant: "ghost", square: true, className: "lg:hidden" })}>
              <X className="size-4" />
            </SidebarToggle>

            {/* Recolher/expandir (desktop) */}
            {prefs.layoutLocked ? (
              <span
                data-tip="Menu travado — altere em Configurações"
                className="hidden size-8 items-center justify-center text-base-content/35 lg:inline-flex"
              >
                <Lock className="size-3.5" aria-label="Menu travado" />
              </span>
            ) : (
              <SidebarToggle
                label="Menu expandido"
                data-tip="Expandir menu"
                className={toolButton({ variant: "ghost", size: "md", square: true, className: "hidden transition-all duration-150 lg:inline-flex" })}
              >
                <PanelLeft className="size-4" />
              </SidebarToggle>
            )}
          </div>

          {/* Troca de espaço (pessoal ↔ equipes) */}
          <div className="shrink-0 px-3 pt-3 lg:is-drawer-close:px-2" data-tour="space">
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
          <div className="shrink-0 px-3 pt-2 lg:is-drawer-close:px-2" data-tour="mode">
            <BenchSettings trigger="sidebar" persona={persona} on={bench.extras.map((f) => f.id)} blocks={bench.blocks} inTeam={activeTeamId !== null} />
          </div>

          {/* A barra tem sempre a altura da janela (fixa no desktop, ver
              dashboard-shell.css). Só esta parte rola, então o rodapé fica
              sempre visível e nada sobra em branco embaixo. Recolhida, a
              barra de rolagem fica oculta e os tooltips são flutuantes
              (SidebarTooltips), então não são cortados. */}
          <div data-tour="nav" className="w-full min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 lg:is-drawer-close:px-2 lg:is-drawer-close:[scrollbar-width:none] lg:is-drawer-close:[&::-webkit-scrollbar]:hidden">
            <Suspense fallback={null}>
              <NavLinks
                pins={pins}
                activeTeamId={activeTeamId}
                context={navContext}
              />
            </Suspense>
          </div>

          {/* Rodapé: Configurações + Mais */}
          <div data-tour="footer" className="shrink-0 border-t border-base-300/70 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:is-drawer-close:px-2">
            <Suspense fallback={null}>
              <NavFooter activeTeamId={activeTeamId} context={navContext} />
            </Suspense>
          </div>

          <SidebarTooltips rootId="lt-sidebar" />
        </aside>
      </div>

      <div className="drawer-content flex min-h-screen min-w-0 flex-col bg-base-100">
        {/* Navbar (fixa: ver dashboard-shell.css) */}
        <header className="dash-topbar navbar z-20 h-[var(--dash-nav-h)] min-h-[var(--dash-nav-h)] flex-nowrap gap-1 border-b border-base-300 bg-base-100/90 px-2 backdrop-blur perf-lite:bg-base-100 sm:gap-2 sm:px-4">
          <div className="flex-none lg:hidden" data-tour="menu-button">
            <SidebarToggle label="Menu do painel" className={toolButton({ variant: "ghost", square: true, className: "sm:size-9" })}>
              <Menu size={20} />
            </SidebarToggle>
          </div>

          {/* Espaço ativo (no celular a troca fica no menu lateral). */}
          <label
            htmlFor="lt-drawer"
            className="min-w-0 cursor-pointer truncate px-2 text-xs font-medium text-base-content/70 lg:hidden"
          >
            {spaceLabel}
          </label>

          {/* Desktop: espaço › seção › página, no mesmo mapa da barra lateral. */}
          <div className="hidden min-w-0 shrink px-2 lg:block" data-tour="breadcrumb">
            <Suspense fallback={<span className="text-xs font-medium text-base-content/55">{spaceLabel}</span>}>
              <NavBreadcrumb spaceLabel={spaceLabel} activeTeamId={activeTeamId} context={navContext} />
            </Suspense>
          </div>

          {/* Busca unificada do Engrena (Ctrl/Cmd + K) e criação rápida. */}
          <div className="flex min-w-0 shrink-0 items-center gap-1 lg:ml-2" data-tour="search">
            <EngrenaSearch />
            <QuickCreateMenu order={bench.create} />
          </div>

          <div className="ml-auto flex min-w-0 shrink-0 items-center gap-1 sm:gap-2">
            <div className="flex shrink-0 items-center gap-1" data-tour="alerts">
              <NotificationsBell initialNotifications={notifications} />
              <ThemeController className="max-sm:hidden" />
            </div>
            <div className="flex shrink-0 items-center" data-tour="account">
              <Link
                href="/dashboard/settings"
                title={persona ? `Gerenciar conta · ${PERSONA_META[persona].label}` : "Gerenciar conta"}
                aria-label={persona ? `Gerenciar conta (${PERSONA_META[persona].label})` : "Gerenciar conta"}
              >
                <UserAvatar />
              </Link>
            </div>
          </div>
        </header>

        {/* Área das páginas: cada página usa PageShell (largura e respiro
            padrão) ou, se ocupa a tela toda, dash-screen / dash-fill. */}
        <main id="conteudo" className="w-full min-w-0 flex-1">
          <LayoutPrefsProvider
            value={{
              locked: prefs.layoutLocked,
              sidebarExpanded: prefs.sidebarExpanded,
            }}
          >
            {children}
          </LayoutPrefsProvider>
        </main>
        <Suspense fallback={null}>
          <MobileBar context={navContext} />
        </Suspense>
      </div>

      <DashboardShortcuts />
      <DashboardTour initialMode={tourMode} context={navContext} userName={me?.name ?? null} />
    </div>
    </MinorAccountProvider>
    </AccountAccessProvider>
  );
}

"use client";

import { useMemo, useState } from "react";
import { LinkPendingOverlay } from "@robostage/stageui/core/LinkPending";
import Link from "@robostage/stageui/core/StageLink";
import { useParams, usePathname } from "next/navigation";
import { LayoutDashboard, Menu, Presentation, Rocket } from "lucide-react";
import { Show, UserAvatar } from "@clerk/nextjs";

import {
  ButtonLink,
  Logo,
  NavDisclosure,
  NavMenu,
  NavRow,
  NavBadge,
  Sheet,
  cn,
  navBadgeOf,
  navLinkClass,
  type NavRowItem,
} from "@robostage/stageui";
import { CompetitionLogo, hasCompetitionLogo } from "@/features/leagues/shared/components/CompetitionLogo";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import { ThemeController } from "@/components/providers/ThemeController";
import {
  buildNavModel,
  competitionOptions,
  isActivePath,
  isLinkActive,
  isGroupActive,
  mostSpecificActive,
  type NavGroup,
  type NavItem,
} from "@/features/leagues/shared/lib/nav-model";
import { IconButton } from "@robostage/stageui/tool/Tool";

/*
  Navbar do site, na Stage UI.

  O conteúdo vem de `buildNavModel` (features/leagues/shared/lib/nav-model):
  uma lista de entradas `link` | `group` que serve aos dois layouts.
  - Desktop (xl+): links em pílula, com ícone só a partir de 2xl (abaixo disso não cabem), + `NavMenu` para cada grupo.
  - Celular: `Sheet` lateral com `NavDisclosure` por grupo.
  As peças visuais são genéricas e moram em @robostage/stageui/layout/NavMenu.
*/

const EVENT_URL = `${SHOWLIVE_URL}/entrar`;

function toRow(item: NavItem, pathname: string, active = isActivePath(pathname, item.href)): NavRowItem {
  const Icon = item.icon;
  return {
    href: item.href,
    label: item.label,
    description: item.description,
    icon: Icon ? <Icon size={18} /> : undefined,
    active,
    badge: navBadgeOf(item),
  };
}

function competitionRows(): NavRowItem[] {
  return competitionOptions().map((c) => ({
    href: c.href,
    label: c.full,
    description: c.label,
    icon: hasCompetitionLogo(c.key) ? (
      <CompetitionLogo competition={c.key} className="h-6 px-1" />
    ) : (
      <c.icon size={18} />
    ),
  }));
}

export function Navbar() {
  const params = useParams();
  const pathname = usePathname() ?? "/";
  // Guarda em que página o drawer foi aberto: trocar de página (link,
  // voltar/avançar do navegador) já o fecha, sem efeito.
  const [drawerOpenAt, setDrawerOpenAt] = useState<string | null>(null);
  const drawerOpen = drawerOpenAt === pathname;

  const competicao = typeof params?.competicao === "string" ? params.competicao : undefined;
  const model = useMemo(() => buildNavModel(competicao), [competicao]);
  const competitions = useMemo(() => competitionRows(), []);

  const isCompetitionRoute = Boolean(model.competition);
  // Posição da barra:
  // - home ("/"): fixa e sobreposta ao hero de tela cheia (que já ocupa
  //   100svh e centraliza o conteúdo, então nada fica por baixo);
  // - demais páginas: sticky no fluxo, ocupando os seus 4rem.
  // Nos dois casos a barra fica em z-40, acima do conteúdo (barras grudadas
  // da página usam z-10..30) e abaixo de modais/sheets (z-50+). Sem z-index
  // o backdrop-blur criava um contexto próprio e os menus suspensos (NavMenu)
  // eram pintados por trás do conteúdo seguinte.
  // A altura fica em --stage-nav-h (stage.css) para quem gruda abaixo dela.
  const isIndexPage = pathname === "/";
  const homeActive = pathname === model.homeHref;

  const closeDrawer = () => setDrawerOpenAt(null);
  // Num grupo, só o item mais específico fica ativo (`/fll/docs` não acende
  // junto com `/fll/docs/missions-guide`).
  const groupRows = (group: NavGroup) => {
    const current = mostSpecificActive(pathname, group.items.map((item) => item.href));
    return group.items.map((item) => toRow(item, pathname, item.href === current));
  };

  return (
    <>
      <header
        data-site-nav=""
        className={cn(
          "stage-paper top-0 z-40 h-16 shrink-0 border-b border-base-300/70 bg-base-100/85 backdrop-blur-md supports-[backdrop-filter]:bg-base-100/75 perf-lite:bg-base-100",
          isIndexPage ? "fixed inset-x-0" : "sticky",
        )}
      >
        <div className="flex h-full items-center gap-3 px-4 sm:px-6 xl:gap-2 xl:px-4 2xl:gap-3 2xl:px-8">
          {/* Marca + contexto */}
          <div className="flex min-w-0 flex-1 items-center gap-2 xl:flex-none">
            <IconButton
              label="Abrir menu principal"
              icon={<Menu className="size-5!" />}
              onClick={() => setDrawerOpenAt(pathname)}
              aria-expanded={drawerOpen}
              className="xl:hidden"
            />

            <Logo logoSize="lg" redirectIndex />

            <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-base-300 sm:block" />

            {isCompetitionRoute ? (
              <Link
                href={model.homeHref}
                aria-current={homeActive ? "page" : undefined}
                title={`Ir para a página inicial da ${model.fullName}`}
                className={cn(
                  "stage-corner-sm hidden px-2 py-1 font-mono text-xs font-bold uppercase tracking-[0.15em] transition-colors sm:inline-flex",
                  homeActive
                    ? "cursor-default bg-base-200 text-base-content/60"
                    : "bg-primary text-primary-content hover:bg-primary/90",
                )}
              >
                {model.label}
              </Link>
            ) : (
              <NavMenu
                label="Competições"
                title="Escolha uma competição"
                items={competitions}
                className="hidden sm:block"
              />
            )}
          </div>

          {/* Navegação desktop */}
          <nav aria-label="Navegação principal" className="hidden flex-1 items-center justify-center xl:flex 2xl:gap-1">
            {model.entries.map((entry) => {
              if (entry.kind === "group") {
                const { group } = entry;
                const Icon = group.icon;
                return (
                  <NavMenu
                    key={entry.key}
                    label={group.label}
                    icon={Icon ? <Icon size={16} className="hidden 2xl:block" /> : undefined}
                    title={group.title}
                    items={groupRows(group)}
                    active={isGroupActive(pathname, group)}
                    badge={navBadgeOf(group)}
                    width={group.title ? "w-64" : "w-80"}
                  />
                );
              }
              const { item } = entry;
              const Icon = item.icon;
              const active = isLinkActive(pathname, item.href, model.entries);
              const badge = navBadgeOf(item);
              return (
                <Link
                  key={entry.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={navLinkClass(active)}
                >
                  {Icon && <Icon size={16} className="hidden shrink-0 2xl:block" />}
                  <span>{item.label}</span>
                  {badge && <NavBadge kind={badge} floating />}
                </Link>
              );
            })}
          </nav>

          {/* Ações */}
          <div className="flex items-center gap-2">
            <ThemeController />
            <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-base-300 xl:block" />
            {/* A turma chega pelo celular: este botão fica visível em qualquer largura. */}
            <ButtonLink href="/aula" tone="secondary" size="sm" iconLeft={<Presentation size={15} aria-hidden />} className="whitespace-nowrap">
              Entrar na aula
            </ButtonLink>
            <ButtonLink
              href={EVENT_URL}
              tone="outline"
              size="sm"
              iconLeft={<Rocket size={15} aria-hidden />}
              aria-label="Acessar evento"
              title="Acessar evento"
              className="hidden xl:inline-flex"
            >
              {/* Nas competições o menu é mais longo: o texto só cabe em telas bem largas. */}
              <span className={cn("whitespace-nowrap", isCompetitionRoute && "hidden min-[1700px]:inline")}>Acessar evento</span>
            </ButtonLink>
            <div className="hidden items-center gap-2 xl:flex">
              <Show when="signed-in">
                <Link
                  href="/dashboard"
                  aria-label="Abrir seu dashboard"
                  className="relative rounded-full border border-base-300 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[3px_3px_0_0_var(--color-base-content)]"
                >
                  <UserAvatar component="button" />
                  <LinkPendingOverlay />
                </Link>
              </Show>
              <Show when="signed-out">
                <ButtonLink href="/sign-in" tone="ghost" size="sm" shape="rounded">
                  Entrar
                </ButtonLink>
                <ButtonLink href="/sign-up" size="sm">
                  Criar conta
                </ButtonLink>
              </Show>
            </div>
          </div>
        </div>
      </header>

      {/* Menu do celular (fora do header: o backdrop-blur prenderia o `fixed`). */}
      <Sheet
        open={drawerOpen}
        onClose={closeDrawer}
        side="left"
        title={isCompetitionRoute ? model.label : "Menu"}
        description={isCompetitionRoute ? model.fullName : "Ferramentas e plataformas do RoboStage"}
        footer={
          <div className="flex w-full flex-col gap-2">
            <Show when="signed-in">
              <ButtonLink href="/dashboard" onClick={closeDrawer} iconLeft={<LayoutDashboard size={16} />} className="w-full">
                Acessar seu dashboard
              </ButtonLink>
            </Show>
            <Show when="signed-out">
              <div className="grid grid-cols-2 gap-2">
                <ButtonLink href="/sign-in" onClick={closeDrawer} tone="outline" size="sm">
                  Entrar
                </ButtonLink>
                <ButtonLink href="/sign-up" onClick={closeDrawer} size="sm">
                  Criar conta
                </ButtonLink>
              </div>
            </Show>
            <ButtonLink href={EVENT_URL} tone="ghost" size="sm" shape="rounded" iconLeft={<Rocket size={15} />}>
              Acessar evento
            </ButtonLink>
          </div>
        }
      >
        <nav aria-label="Navegação principal" className="space-y-2">
          {isCompetitionRoute ? (
            <NavRow
              item={{
                href: model.homeHref,
                label: `Início da ${model.label}`,
                active: homeActive,
                icon: hasCompetitionLogo(model.competition!) ? (
                  <CompetitionLogo competition={model.competition!} className="h-6 px-1" />
                ) : undefined,
              }}
              onNavigate={closeDrawer}
            />
          ) : (
            <NavDisclosure label="Competições">
              <ul className="space-y-0.5">
                {competitions.map((row) => (
                  <li key={row.href}>
                    <NavRow item={row} onNavigate={closeDrawer} />
                  </li>
                ))}
              </ul>
            </NavDisclosure>
          )}

          {model.entries.map((entry) => {
            if (entry.kind === "link") {
              return <NavRow key={entry.key} item={toRow(entry.item, pathname)} onNavigate={closeDrawer} />;
            }
            const { group } = entry;
            const Icon = group.icon;
            const active = isGroupActive(pathname, group);
            return (
              <NavDisclosure
                key={entry.key}
                label={group.label}
                icon={Icon ? <Icon size={18} /> : undefined}
                badge={navBadgeOf(group)}
                active={active}
                defaultOpen={active}
              >
                {group.title && <p className="stage-kicker px-2.5 pb-1 pt-1 text-base-content/45">/ {group.title}</p>}
                <ul className="space-y-0.5">
                  {groupRows(group).map((row) => (
                    <li key={row.href}>
                      <NavRow item={row} onNavigate={closeDrawer} />
                    </li>
                  ))}
                </ul>
              </NavDisclosure>
            );
          })}
        </nav>
      </Sheet>
    </>
  );
}
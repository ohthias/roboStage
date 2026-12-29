"use client";

import { useMemo, useState } from "react";
import { LinkPendingOverlay } from "@robostage/stageui/core/LinkPending";
import Link from "@robostage/stageui/core/StageLink";
import { useParams, usePathname } from "next/navigation";
import { LayoutDashboard, LayoutGrid, Menu, Presentation, Rocket, Trophy } from "lucide-react";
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
  siteEntries,
  isActivePath,
  isLinkActive,
  isGroupActive,
  mostSpecificActive,
  type NavEntry,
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

/** As competições para escolher, menos a que já está aberta. */
function competitionRows(current?: string): NavRowItem[] {
  return competitionOptions()
    .filter((c) => c.key !== current)
    .map((c) => ({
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
  const competitions = useMemo(() => competitionRows(model.competition), [model.competition]);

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
    const current = mostSpecificActive(
      pathname,
      group.items.map((item) => item.href),
    );
    return group.items.map((item) => toRow(item, pathname, item.href === current));
  };

  const drawerEntries = (entries: NavEntry[]) =>
    entries.map((entry) => {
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
    });

  const competitionPicker = (
    <NavDisclosure label={isCompetitionRoute ? "Trocar de competição" : "Competições"} icon={<Trophy size={18} />}>
      <ul className="space-y-0.5">
        {competitions.map((row) => (
          <li key={row.href}>
            <NavRow item={row} onNavigate={closeDrawer} />
          </li>
        ))}
      </ul>
    </NavDisclosure>
  );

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
              className="max-xl:-ml-2 max-xl:size-10 xl:hidden"
            />

            <Logo logoSize="lg" redirectIndex />

            <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-base-300 xl:mx-0 2xl:mx-1 sm:block" />

            {isCompetitionRoute ? (
              <div className="hidden items-center sm:flex">
                <Link
                  href={model.homeHref}
                  aria-current={homeActive ? "page" : undefined}
                  title={`Ir para a página inicial da ${model.fullName}`}
                  className={cn(
                    "stage-corner-sm px-2 py-1 font-mono text-xs font-bold uppercase tracking-[0.15em] transition-colors inline-flex",
                    homeActive
                      ? "cursor-default bg-base-200 text-base-content/60"
                      : "bg-primary text-primary-content hover:bg-primary/90",
                  )}
                >
                  {model.label}
                </Link>
                {/* Trocar de competição sem voltar à página inicial. */}
                <NavMenu
                  label={<span className="sr-only">Trocar de competição</span>}
                  title="Trocar de competição"
                  items={competitions}
                  className="[&>button]:gap-0 [&>button]:px-1.5"
                />
              </div>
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
          <nav aria-label="Navegação principal" className="hidden flex-1 justify-center xl:flex">
            <ul className="flex items-center 2xl:gap-1">
              {model.entries.map((entry) => {
                if (entry.kind === "group") {
                  const { group } = entry;
                  const Icon = group.icon;
                  return (
                    <li key={entry.key}>
                      <NavMenu
                        label={group.label}
                        icon={Icon ? <Icon size={16} className="hidden 2xl:block" /> : undefined}
                        title={group.title}
                        items={groupRows(group)}
                        active={isGroupActive(pathname, group)}
                        badge={navBadgeOf(group)}
                        width={group.title ? "w-64" : "w-80"}
                      />
                    </li>
                  );
                }
                const { item } = entry;
                const Icon = item.icon;
                const active = isLinkActive(pathname, item.href, model.entries);
                const badge = navBadgeOf(item);
                return (
                  <li key={entry.key}>
                    <Link href={item.href} aria-current={active ? "page" : undefined} className={navLinkClass(active)}>
                      {Icon && <Icon size={16} className="hidden shrink-0 2xl:block" />}
                      <span>{item.label}</span>
                      {badge && <NavBadge kind={badge} floating />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Ações */}
          <div className="flex items-center gap-2">
            <ThemeController className="max-xl:size-10" />
            <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-base-300 xl:mx-0 2xl:mx-1 xl:block" />
            {/* A turma chega pelo celular: este botão fica visível em qualquer largura. */}
            <ButtonLink
              href="/aula"
              tone="secondary"
              size="sm"
              iconLeft={<Presentation size={15} aria-hidden />}
              className="whitespace-nowrap"
              aria-label="Entrar na aula"
            >
              {/* Em celular bem estreito o texto inteiro cobria o logo. */}
              <span className="min-[360px]:hidden">Aula</span>
              <span className="hidden min-[360px]:inline">Entrar na aula</span>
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
              <span className={cn("whitespace-nowrap", isCompetitionRoute && "hidden min-[1700px]:inline")}>
                Acessar evento
              </span>
            </ButtonLink>
            {/* Largura mínima igual à de "Entrar" + "Criar conta": o login carrega
                depois da página, e sem isso o menu do meio pulava para o lado. */}
            <div className="hidden min-w-41 items-center justify-end gap-2 xl:flex">
              <Show when="signed-in">
                <Link
                  href="/dashboard"
                  className="relative inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border border-base-300 pl-1 pr-3.5 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[3px_3px_0_0_var(--color-base-content)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span aria-hidden="true" className="size-7 shrink-0">
                    <UserAvatar component="span" />
                  </span>
                  Meu painel
                  <LinkPendingOverlay />
                </Link>
              </Show>
              <Show when="signed-out">
                <ButtonLink href="/sign-in" prefetch={false} tone="ghost" size="sm" shape="rounded">
                  Entrar
                </ButtonLink>
                <ButtonLink href="/sign-up" prefetch={false} size="sm">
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
              <ButtonLink
                href="/dashboard"
                onClick={closeDrawer}
                iconLeft={<LayoutDashboard size={16} />}
                className="w-full"
              >
                Meu painel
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
            competitionPicker
          )}

          {drawerEntries(model.entries)}

          {/* Dentro de uma competição, o resto do site ficava fora do menu do celular. */}
          {isCompetitionRoute && (
            <div className="space-y-2 border-t border-base-300 pt-2">
              {competitionPicker}
              <NavDisclosure label="Mais do RoboStage" icon={<LayoutGrid size={18} />}>
                <ul className="space-y-0.5">
                  {siteEntries()
                    .flatMap((entry) => (entry.kind === "link" ? [entry.item] : entry.group.items))
                    .map(({ description: _, ...item }) => (
                      <li key={item.href}>
                        <NavRow item={toRow(item, pathname)} onNavigate={closeDrawer} />
                      </li>
                    ))}
                </ul>
              </NavDisclosure>
            </div>
          )}
        </nav>
      </Sheet>
    </>
  );
}

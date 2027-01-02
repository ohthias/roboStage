import type { ComponentType } from "react";
import { Trophy } from "lucide-react";
import { COMPETICOES } from "./competicoes";
import { NAVIGATION, NAVIGATION_MAIN_LINKS, NAVIGATION_MAIN_MENUS, type NavMenuGroup } from "./navigation";

/*
  Modelo de navegação do site, sem JSX.

  A Navbar desenhava o mesmo conteúdo duas vezes (desktop e drawer) e cada
  contexto tinha um formato: Pontuador com temporadas, itens diretos da
  competição, links da home e grupos de menu. Aqui tudo vira uma lista
  ordenada de entradas — `link` ou `group` — que desktop e celular percorrem
  igual. O Pontuador com temporadas é só mais um grupo.
*/

export type NavIcon = ComponentType<{ size?: number; className?: string }>;

export type NavItem = {
  href: string;
  label: string;
  icon?: NavIcon;
  description?: string;
  new?: boolean;
  update?: boolean;
};

export type NavGroup = {
  key: string;
  label: string;
  icon?: NavIcon;
  /** Título dentro do painel ("Temporadas"). */
  title?: string;
  /** Prefixo que também marca o grupo como ativo (ex.: `/fll/score`). */
  matchHref?: string;
  new?: boolean;
  update?: boolean;
  items: NavItem[];
};

export type NavEntry =
  | { kind: "link"; key: string; item: NavItem }
  | { kind: "group"; key: string; group: NavGroup };

export type CompetitionKey = keyof typeof NAVIGATION;

export type NavModel = {
  /** Competição da rota, já resolvida (sigla desconhecida cai na FLL, como antes). */
  competition?: CompetitionKey;
  /** Sigla exibida ao lado do logo ("FLL"); vazia fora de competição. */
  label: string;
  /** Nome por extenso ("FIRST LEGO League"); vazio fora de competição. */
  fullName: string;
  homeHref: string;
  entries: NavEntry[];
};

export type CompetitionOption = {
  key: CompetitionKey;
  label: string;
  full: string;
  href: string;
  icon: NavIcon;
};

const isCompetitionKey = (key: string): key is CompetitionKey => Object.prototype.hasOwnProperty.call(NAVIGATION, key);

/** Ativo quando é a própria página ou uma subpágina dela. */
/**
 * `path` relativo vira `/{competicao}/{path}`; começando com "/" é um endereço
 * do site, fora da competição (ex.: o Anatix da OBR mora em `/anatix`).
 */
export function competitionHref(base: string, path: string) {
  return path.startsWith("/") ? path : `${base}/${path}`;
}

export function isActivePath(pathname: string | null | undefined, href: string) {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Dos `hrefs` ativos para `pathname`, o mais específico (o mais longo).
 * Num mesmo menu, `/fll/docs` e `/fll/docs/missions-guide` casam juntos por
 * prefixo; só o segundo deve aparecer como a página atual.
 */
export function mostSpecificActive(pathname: string | null | undefined, hrefs: readonly string[]) {
  let best: string | undefined;
  for (const href of hrefs) {
    if (isActivePath(pathname, href) && (!best || href.length > best.length)) best = href;
  }
  return best;
}

export function isGroupActive(pathname: string | null | undefined, group: NavGroup) {
  if (group.matchHref && isActivePath(pathname, group.matchHref)) return true;
  return group.items.some((item) => isActivePath(pathname, item.href));
}

/**
 * Um link solto (ex.: QuickBrick) só acende se nenhum menu tiver a página como
 * item próprio: o Criador de cenas fica em `/quickbrick`, mas é da Artística.
 */
export function isLinkActive(pathname: string | null | undefined, href: string, entries: readonly NavEntry[]) {
  if (!isActivePath(pathname, href)) return false;
  return !entries.some((e) => e.kind === "group" && e.group.items.some((i) => i.href.length > href.length && isActivePath(pathname, i.href)));
}

export function competitionOptions(): CompetitionOption[] {
  return (Object.keys(NAVIGATION) as CompetitionKey[]).map((key) => ({
    key,
    label: NAVIGATION[key].label,
    full: COMPETICOES[key]?.full ?? NAVIGATION[key].label,
    href: `/${key}`,
    icon: ("icon" in NAVIGATION[key] ? NAVIGATION[key].icon : Trophy) as NavIcon,
  }));
}

function competitionEntries(key: CompetitionKey, base: string): NavEntry[] {
  const nav = NAVIGATION[key];
  const entries: NavEntry[] = [];

  if (nav.scorePath) {
    const scoreHref = `${base}/${nav.scorePath}`;
    const seasons = "seasons" in nav ? nav.seasons : [];

    if (seasons.length) {
      entries.push({
        kind: "group",
        key: "score",
        group: {
          key: "score",
          label: "Pontuador",
          icon: Trophy,
          title: "Temporadas",
          matchHref: scoreHref,
          items: seasons.map((season) => ({
            href: `${scoreHref}/${season.key}`,
            label: season.name,
            icon: season.icon,
            description: season.period,
          })),
        },
      });
    } else {
      entries.push({
        kind: "link",
        key: "score",
        item: { href: scoreHref, label: "Pontuador", icon: Trophy },
      });
    }
  }

  for (const option of nav.options ?? []) {
    entries.push({
      kind: "link",
      key: option.path,
      item: {
        href: competitionHref(base, option.path),
        label: option.nome,
        icon: option.icon,
        new: "new" in option ? option.new : undefined,
        update: option.update,
      },
    });
  }

  const menus: NavMenuGroup[] = nav.menus ?? [];
  for (const menu of menus) {
    entries.push({
      kind: "group",
      key: menu.key,
      group: {
        key: menu.key,
        label: menu.label,
        icon: menu.icon,
        matchHref: menu.matchPath ? competitionHref(base, menu.matchPath) : undefined,
        new: menu.new,
        update: menu.update,
        items: menu.items.map(({ path, nome, ...item }) => ({
          ...item,
          label: nome,
          href: competitionHref(base, path),
        })),
      },
    });
  }

  return entries;
}

/** Entradas do site fora das competições (também no menu do celular, dentro delas). */
export function siteEntries(): NavEntry[] {
  return [
    ...NAVIGATION_MAIN_LINKS.map<NavEntry>((link) => ({
      kind: "link",
      key: link.href,
      item: {
        href: link.href,
        label: link.label,
        icon: "icon" in link ? link.icon : undefined,
        new: link.new,
        update: "update" in link ? link.update : undefined,
      },
    })),
    ...NAVIGATION_MAIN_MENUS.map<NavEntry>(({ items, ...group }) => ({
      kind: "group",
      key: group.key,
      group: {
        ...group,
        items: items.map(({ nome, ...item }) => ({ ...item, label: nome })),
      },
    })),
  ];
}

/** Resolve a navegação a partir do parâmetro `competicao` da rota. */
export function buildNavModel(competicao?: string | null): NavModel {
  if (!competicao) {
    return { label: "", fullName: "", homeHref: "/", entries: siteEntries() };
  }

  const key: CompetitionKey = isCompetitionKey(competicao) ? competicao : "fll";
  return {
    competition: key,
    label: NAVIGATION[key].label,
    fullName: COMPETICOES[key]?.full ?? NAVIGATION[key].label,
    homeHref: `/${competicao}`,
    entries: competitionEntries(key, `/${competicao}`),
  };
}

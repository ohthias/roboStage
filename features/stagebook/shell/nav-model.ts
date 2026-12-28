/**
 * Mapa de navegação do /dashboard — fonte única para a barra lateral
 * (nav-links.tsx), o caminho na navbar (nav-breadcrumb.tsx) e os atalhos da
 * navbar (nav-shortcuts.tsx). Sem JSX: só dados e as regras de "página ativa".
 *
 * Tipo de conta: cada persona (`users.personaType`) vê a barra numa ordem
 * própria, com os grupos que importam para ela no topo. O que a conta PODE usar
 * mas não é prioridade fica em "Mais recursos", recolhido; o que ela NÃO pode
 * usar não aparece (quem decide é `accountCapabilities`). Sem persona, a barra é a
 * padrão. Os atalhos da navbar e o menu "Criar" seguem a mesma persona.
 *
 * Regra de ativo: entre todos os itens, acende só o que casa com a URL de
 * forma mais específica. Assim, em /dashboard/team/:id?tab=legado acende o
 * Legado e não também "Equipe"; em /dashboard/folders acende Documentos.
 */
import {
  Archive,
  Bell,
  CalendarDays,
  CalendarSearch,
  Cog,
  Compass,
  Cuboid,
  Earth,
  FileText,
  Flag,
  FlaskConical,
  Folder,
  FolderKanban,
  Gavel,
  Gauge,
  GraduationCap,
  Library,
  ListChecks,
  NotebookText,
  Home,
  KanbanSquare,
  Lightbulb,
  ListTodo,
  LayoutGrid,
  Network,
  Newspaper,
  NotebookPen,
  Paperclip,
  Radio,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Timer,
  Trophy,
  Users,
  Workflow,
  Wrench,
  ClipboardCheck,
  type LucideIcon,
} from "lucide-react";
import { TEACHING_AREAS, accountCapabilities, type AccountCapabilities, type TeachingAreas } from "@/features/account/lib/capabilities";
import type { PersonaType } from "@/features/stagebook/lib/persona";

export type NavItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** Outras rotas que pertencem a este item (ex.: pastas → Documentos). */
  match?: string[];
  /** Só acende na própria rota, não nas filhas (raízes como /dashboard). */
  exact?: boolean;
  /** Abre fora do painel, em nova aba (ShowLive). */
  external?: boolean;
  /** Exige permissão para moderar relatos. */
  moderatorOnly?: boolean;
};

export type NavGroup = {
  id: string;
  label: string;
  Icon: LucideIcon;
  accent?: boolean;
  /** Começa recolhido (o "Mais recursos" das personas). */
  defaultClosed?: boolean;
  items: NavItem[];
};

/** Competição principal da conta, para os atalhos da arena e de explorar. */
export type NavCompetition = { key: "fll" | "ftc" | "obr" | "wro" | "frc"; label: string };

/** O que a barra precisa saber da conta. Sem persona = barra padrão. */
export type NavContext = {
  activeTeamId: string | null;
  persona?: PersonaType | null;
  /** Opção "Criar provas e simulados" da conta. */
  examsEnabled?: boolean;
  /** Áreas de ensino publicadas (os testes ligam para conferir o menu pronto). */
  teaching?: TeachingAreas;
  competition?: NavCompetition | null;
  showliveUrl?: string | null;
  canModerate?: boolean;
};

/** Aceita o formato antigo (só o id da equipe ativa) e o contexto completo. */
export function toNavContext(ctx: NavContext | string | null | undefined): NavContext {
  if (ctx && typeof ctx === "object") return ctx;
  return { activeTeamId: ctx ?? null };
}

export const contextCapabilities = (ctx: NavContext): AccountCapabilities => accountCapabilities(ctx.persona, { examsEnabled: ctx.examsEnabled });

export const HOME_LINK: NavItem = { href: "/dashboard", label: "Início", Icon: Home, exact: true };

export const SETTINGS_LINK: NavItem = { href: "/dashboard/settings", label: "Configurações", Icon: Settings };

/** Raramente usados: ficam atrás do "Mais", no rodapé da barra. */
export const MORE_LINKS: NavItem[] = [
  { href: "/dashboard/leagues", label: "Ligas e competições", Icon: Trophy },
  { href: "/news", label: "NECTA", Icon: Newspaper },
  { href: "/dashboard/moderacao", label: "Moderação", Icon: ShieldCheck, moderatorOnly: true },
  { href: "/", label: "Voltar ao site", Icon: Earth, exact: true },
];

export function visibleMoreLinks(input: NavContext | string | null): NavItem[] {
  const ctx = toNavContext(input);
  return MORE_LINKS.filter((item) => !item.moderatorOnly || ctx.canModerate);
}

/* ------------------------------------------------------------------ */
/*  Catálogo de itens                                                  */
/* ------------------------------------------------------------------ */

type ItemKey =
  | "bancada" | "projetos" | "documentos" | "thinklab" | "acervo"
  | "kanban" | "tarefas" | "calendario" | "tags" | "ciclos"
  | "trama" | "rastro" | "decisoes"
  | "equipe" | "legado" | "notificacoes"
  | "labtest" | "quickbrick" | "diario"
  | "eventos" | "provas" | "simulados" | "questoes" | "planos" | "minhas-provas";

function catalog(ctx: NavContext): Record<ItemKey, NavItem | null> {
  const can = contextCapabilities(ctx);
  const teaching = ctx.teaching ?? TEACHING_AREAS;
  const only = (ok: boolean, item: NavItem) => (ok ? item : null);
  return {
    bancada: { href: "/dashboard/engrena", label: "Bancada", Icon: Wrench, exact: true },
    projetos: { href: "/dashboard/engrena/projetos", label: "Projetos", Icon: FolderKanban },
    documentos: { href: "/dashboard/documents", label: "Documentos", Icon: FileText, match: ["/dashboard/folders"] },
    thinklab: { href: "/dashboard/thinklab", label: "ThinkLab", Icon: Lightbulb },
    acervo: { href: "/dashboard/engrena/acervo", label: "Acervo", Icon: Paperclip },
    kanban: { href: "/dashboard/kanban", label: "Kanban", Icon: KanbanSquare },
    tarefas: { href: "/dashboard/engrena/tarefas", label: "Minhas tarefas", Icon: ListTodo },
    calendario: { href: "/dashboard/calendar", label: "Calendário", Icon: CalendarDays },
    eventos: { href: "/news?categoria=eventos#lista", label: "Eventos de robótica", Icon: CalendarSearch },
    tags: { href: "/dashboard/labels", label: "Tags e metas", Icon: Flag },
    ciclos: { href: "/dashboard/engrena/ciclos", label: "Ciclos", Icon: RefreshCcw },
    trama: { href: "/dashboard/engrena/trama", label: "Trama", Icon: Network },
    rastro: { href: "/dashboard/engrena/rastro", label: "Rastro", Icon: Workflow },
    decisoes: { href: "/dashboard/engrena/decisoes", label: "Decisões", Icon: Gavel },
    equipe: { href: "/dashboard/team", label: "Visão geral", Icon: Users },
    // O Legado é da equipe: só aparece com uma equipe ativa.
    legado: ctx.activeTeamId
      ? { href: `/dashboard/team/${ctx.activeTeamId}?tab=legado`, label: "Legado", Icon: Archive }
      : null,
    notificacoes: { href: "/dashboard/engrena/notificacoes", label: "Notificações", Icon: Bell },
    labtest: only(can.labtest, { href: "/dashboard/labtest", label: "LabTest", Icon: FlaskConical }),
    quickbrick: only(can.quickbrick, { href: "/dashboard/quickbrick", label: "QuickBrick", Icon: Cuboid }),
    diario: { href: "/dashboard/diario", label: "Diário de bordo", Icon: NotebookPen },
    provas: only(can["exams.create"] && teaching.exams, { href: "/dashboard/ensino/provas", label: "Provas", Icon: ClipboardCheck }),
    simulados: only(can["exams.create"] && teaching.mocks, { href: "/dashboard/ensino/simulados", label: "Simulados", Icon: ListChecks }),
    questoes: only(can["exams.create"] && teaching.questions, { href: "/dashboard/ensino/questoes", label: "Banco de questões", Icon: Library }),
    planos: only(can.planning && teaching.plans, { href: "/dashboard/ensino/planos", label: "Planos", Icon: NotebookText }),
    "minhas-provas": only(can["exams.answer"] && teaching.myExams, { href: "/dashboard/minhas-provas", label: "Minhas provas", Icon: GraduationCap }),
  };
}

type GroupSpec = Omit<NavGroup, "items"> & { items: (ItemKey | NavItem)[] };

/** Barra padrão (conta sem persona): a mesma de antes. */
const DEFAULT_LAYOUT: GroupSpec[] = [
  { id: "engrena", label: "Engrena", Icon: Cog, accent: true, items: ["bancada", "projetos", "documentos", "thinklab", "acervo"] },
  { id: "planejamento", label: "Planejamento", Icon: CalendarDays, items: ["kanban", "tarefas", "calendario", "eventos", "tags", "ciclos"] },
  { id: "conhecimento", label: "Conhecimento", Icon: Network, items: ["trama", "rastro", "decisoes"] },
  { id: "equipe", label: "Equipe", Icon: Users, items: ["equipe", "legado", "notificacoes"] },
  { id: "ferramentas", label: "Ferramentas", Icon: Cuboid, items: ["labtest", "quickbrick", "diario"] },
];

/** Páginas públicas da competição usadas na arena (organizador) e em explorar. */
function competitionLinks(c: NavCompetition) {
  const rubric =
    c.key === "fll"
      ? { href: "/fll/rubric", label: "Rubricas", Icon: ClipboardCheck }
      : c.key === "obr"
        ? { href: "/obr/artistica", label: "Central da Artística", Icon: ClipboardCheck }
        : c.key === "wro" || c.key === "frc"
          ? { href: `/${c.key}/docs`, label: "Regras e documentos", Icon: FileText }
          : { href: "/ftc/arena", label: "Arena e regras", Icon: LayoutGrid };
  return {
    page: { href: `/${c.key}`, label: `Página da ${c.label}`, Icon: Trophy, exact: true },
    score: { href: `/${c.key}/score`, label: "Pontuador", Icon: Gauge },
    timers: { href: `/${c.key}/timers`, label: "Cronômetros", Icon: Timer },
    rubric,
  } satisfies Record<string, NavItem>;
}

const LEAGUES_LINK: NavItem = { href: "/dashboard/leagues", label: "Ligas e competições", Icon: Trophy };
const NEWS_LINK: NavItem = { href: "/news", label: "NECTA", Icon: Newspaper };

/** Grupos de cada persona, na ordem das prioridades da home (ver home-dashboard-por-conta). */
function personaLayout(persona: PersonaType, ctx: NavContext): GroupSpec[] {
  const comp = ctx.competition ? competitionLinks(ctx.competition) : null;
  const teamGroup: GroupSpec = { id: "equipe", label: "Equipe", Icon: Users, items: ["equipe", "legado", "notificacoes"] };
  // Some sozinho enquanto as áreas não existem ou a conta não cria provas.
  const teaching: GroupSpec = { id: "ensino", label: "Ensino", Icon: GraduationCap, items: ["provas", "simulados", "questoes", "planos"] };

  switch (persona) {
    // Professor: a aula, o material e a agenda. Sem ferramentas de robô.
    case "professor":
      return [
        teaching,
        { id: "engrena", label: "Engrena", Icon: Cog, accent: true, items: ["documentos", "projetos", "bancada", "thinklab", "acervo"] },
        { id: "planejamento", label: "Planejamento", Icon: CalendarDays, items: ["calendario", "eventos", "tarefas"] },
        ...(ctx.activeTeamId ? [teamGroup] : []),
      ];

    // Competidor: "o que eu faço hoje" e o treino do robô.
    case "competidor":
      return [
        { id: "meu-dia", label: "Meu dia", Icon: Sun, items: ["tarefas", "minhas-provas", "calendario", "diario"] },
        { id: "treino", label: "Treino", Icon: FlaskConical, items: ["labtest", "quickbrick", "thinklab"] },
        { ...teamGroup, items: ["equipe", "legado", "kanban", "notificacoes"] },
        { id: "engrena", label: "Engrena", Icon: Cog, accent: true, items: ["documentos", "projetos", "bancada", "acervo"] },
      ];

    // Mentor/técnico: a saúde da equipe e o planejamento.
    case "mentor_tecnico":
      return [
        teamGroup,
        { id: "planejamento", label: "Planejamento", Icon: CalendarDays, items: ["kanban", "calendario", "tags", "ciclos", "tarefas", "eventos"] },
        { id: "ferramentas", label: "Ferramentas", Icon: Cuboid, items: ["labtest", "quickbrick", "diario"] },
        { ...teaching, items: [...teaching.items, "minhas-provas"] },
        { id: "engrena", label: "Engrena", Icon: Cog, accent: true, items: ["bancada", "projetos", "documentos", "thinklab", "acervo"] },
        { id: "conhecimento", label: "Conhecimento", Icon: Network, items: ["trama", "rastro", "decisoes"] },
      ];

    // Organizador: o evento e a arena.
    case "organizador":
      return [
        {
          id: "eventos",
          label: "Eventos",
          Icon: Radio,
          items: [
            ...(ctx.showliveUrl ? [{ href: ctx.showliveUrl, label: "ShowLive", Icon: Radio, external: true }] : []),
            "eventos",
            "calendario",
            ...(comp ? [comp.score, comp.timers, comp.rubric] : [LEAGUES_LINK]),
          ],
        },
        { id: "organizacao", label: "Organização", Icon: ListTodo, items: ["kanban", "tarefas", "tags", "ciclos"] },
        { id: "engrena", label: "Engrena", Icon: Cog, accent: true, items: ["documentos", "projetos", "acervo", "bancada"] },
        ...(ctx.activeTeamId ? [teamGroup] : []),
      ];

    // Entusiasta: descobrir e experimentar, sem cobrança.
    case "entusiasta":
      return [
        {
          id: "explorar",
          label: "Explorar",
          Icon: Compass,
          items: [LEAGUES_LINK, ...(comp ? [comp.page, comp.score] : []), NEWS_LINK],
        },
        { id: "criar", label: "Criar e testar", Icon: Sparkles, items: ["quickbrick", "thinklab", "labtest", "documentos", "diario", "provas", "simulados", "questoes", "planos"] },
        ...(ctx.activeTeamId ? [teamGroup] : []),
      ];
  }
}

function resolveGroups(specs: GroupSpec[], ctx: NavContext, withRest: boolean): NavGroup[] {
  const items = catalog(ctx);
  const used = new Set<ItemKey>();
  const groups = specs.map((spec) => ({
    ...spec,
    items: spec.items.flatMap((entry) => {
      if (typeof entry !== "string") return [entry];
      used.add(entry);
      return items[entry] ? [items[entry]!] : [];
    }),
  }));
  if (withRest) {
    const rest = (Object.keys(items) as ItemKey[]).filter((k) => !used.has(k) && items[k]).map((k) => items[k]!);
    if (rest.length) groups.push({ id: "mais", label: "Mais recursos", Icon: LayoutGrid, defaultClosed: true, items: rest });
  }
  return groups.filter((g) => g.items.length > 0);
}

/**
 * Grupos da barra lateral para a conta. Os nomes que as pessoas já conhecem
 * (Documentos, Kanban, Calendário) continuam; a identidade do Engrena aparece
 * onde agrega significado (Bancada, Trama, Rastro, Legado).
 */
export function navGroups(input: NavContext | string | null): NavGroup[] {
  const ctx = toNavContext(input);
  if (!ctx.persona) return resolveGroups(DEFAULT_LAYOUT, ctx, false);
  return resolveGroups(personaLayout(ctx.persona, ctx), ctx, true);
}

/**
 * Atalhos da navbar: o que se abre o tempo todo, de qualquer seção. Mesmos
 * ícones e rótulos da barra lateral, para os dois lugares falarem a mesma língua.
 */
export const NAVBAR_SHORTCUTS: NavItem[] = [
  { href: "/dashboard/diario", label: "Diário de bordo", Icon: NotebookPen },
  { href: "/dashboard/calendar", label: "Calendário", Icon: CalendarDays },
  { href: "/dashboard/folders", label: "Pastas", Icon: Folder },
];

/** Atalhos da navbar de cada persona (3, como o padrão). */
export function navbarShortcuts(input: NavContext | string | null): NavItem[] {
  const ctx = toNavContext(input);
  const items = catalog(ctx);
  const comp = ctx.competition ? competitionLinks(ctx.competition) : null;
  const folders = NAVBAR_SHORTCUTS[2];
  switch (ctx.persona) {
    case "professor":
      // Provas e Banco de questões entram na frente quando existirem.
      return [items.provas, items.questoes, items.calendario, items.documentos, items.tarefas].filter((i) => i !== null).slice(0, 3);
    case "competidor":
      return [items.tarefas!, items.calendario!, items.diario!];
    case "mentor_tecnico":
      return [items.calendario!, items.kanban!, items.tags!];
    case "organizador":
      return [
        ...(ctx.showliveUrl ? [{ href: ctx.showliveUrl, label: "ShowLive", Icon: Radio, external: true }] : []),
        items.calendario!,
        comp ? comp.score : items.kanban!,
      ];
    case "entusiasta":
      return [LEAGUES_LINK, items.calendario!, folders];
    default:
      return NAVBAR_SHORTCUTS;
  }
}

/** Ordem do menu "Criar" por persona (ids de QUICK_CREATE). O que não está na lista vem depois. */
export const QUICK_CREATE_ORDER: Record<PersonaType, string[]> = {
  competidor: ["journal", "test", "document", "thinklab"],
  professor: ["exam", "mock", "question", "plan", "document", "event", "project", "board"],
  mentor_tecnico: ["milestone", "board", "event", "test", "document"],
  organizador: ["event", "board", "document", "project"],
  entusiasta: ["document", "thinklab", "test", "journal"],
};

/* ------------------------------------------------------------------ */
/*  Página ativa                                                       */
/* ------------------------------------------------------------------ */

type Query = { get(name: string): string | null } | null | undefined;

/**
 * Quão bem um href casa com a URL atual: 0 = não casa. Quanto maior, mais
 * específico (caminho mais longo; a query conta como um nível a mais).
 */
export function matchScore(href: string, pathname: string, query?: Query, exact = false): number {
  const [path, qs] = href.split("?");
  const samePath = pathname === path;
  const childPath = !exact && path !== "/" && pathname.startsWith(`${path}/`);
  if (!samePath && !childPath) return 0;
  if (qs) {
    const wanted = new URLSearchParams(qs);
    for (const [key, value] of wanted) {
      if (query?.get(key) !== value) return 0;
    }
    return path.length + 1000;
  }
  return path.length + (samePath ? 1 : 0);
}

function itemScore(item: NavItem, pathname: string, query?: Query): number {
  return Math.max(
    matchScore(item.href, pathname, query, item.exact),
    ...(item.match ?? []).map((m) => matchScore(m, pathname, query)),
  );
}

export type ActiveNav = { group: NavGroup | null; item: NavItem } | null;

/** O item (e o grupo dele) que representa a página atual. */
export function findActiveNav(
  pathname: string,
  query: Query,
  context: NavContext | string | null,
): ActiveNav {
  const ctx = toNavContext(context);
  const candidates: { group: NavGroup | null; item: NavItem }[] = [
    { group: null, item: HOME_LINK },
    ...navGroups(ctx)
      .flatMap((group) => group.items.map((item) => ({ group, item })))
      .filter(({ item }) => !item.external),
    { group: null, item: SETTINGS_LINK },
    ...visibleMoreLinks(ctx)
      .filter((l) => l.href.startsWith("/dashboard"))
      .map((item) => ({ group: null, item })),
  ];
  let best: ActiveNav = null;
  let bestScore = 0;
  for (const c of candidates) {
    const score = itemScore(c.item, pathname, query);
    if (score > bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

/** Atalhos da navbar não usam a regra global: cada um acende na própria rota. */
export const isShortcutActive = (item: NavItem, pathname: string) =>
  !item.external && itemScore(item, pathname) > 0;

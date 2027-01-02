/**
 * Mapa de navegação do /dashboard: fonte única para a barra lateral
 * (nav-links.tsx), o caminho na navbar (nav-breadcrumb.tsx), a barra do celular
 * (mobile-bar.tsx) e a página de ferramentas. Sem JSX: só dados e regras.
 *
 * - `navGroups`: TODAS as ferramentas que a conta usa, agrupadas pelo que se faz
 *   com elas. Os grupos são os mesmos em qualquer conta.
 * - `handTools`: as poucas que ficam "à mão" na barra. Saem do perfil e das
 *   funções ligadas (features/bench/lib/profile.ts) ou do que a pessoa pendurou.
 * - O que a conta não pode usar não aparece (`accountCapabilities`).
 *
 * Regra de ativo: entre todos os itens, acende só o que casa com a URL de
 * forma mais específica. Assim, em /dashboard/team/:id?tab=legado acende o
 * Legado e não também a equipe; em /dashboard/folders acende Documentos.
 */
import {
  Activity,
  Archive,
  Bell,
  CalendarDays,
  CalendarSearch,
  ClipboardCheck,
  Cuboid,
  Earth,
  FileText,
  Flag,
  FlaskConical,
  FolderKanban,
  Gauge,
  Gavel,
  GraduationCap,
  Home,
  KanbanSquare,
  LayoutGrid,
  Library,
  Lightbulb,
  ListChecks,
  ListTodo,
  Network,
  Newspaper,
  NotebookPen,
  NotebookText,
  Paperclip,
  Radio,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Timer,
  Trophy,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { TEACHING_AREAS, accountCapabilities, type AccountCapabilities, type TeachingAreas } from "@/features/account/lib/capabilities";
import { resolveBench, type ToolKey } from "@/features/bench/lib/profile";
import type { PersonaType } from "@/features/stagebook/lib/persona";

export type NavItem = {
  /** Chave da ferramenta (para pendurar e tirar da barra). */
  key?: ToolKey;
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
  items: NavItem[];
};

/** Competição principal da conta, para os atalhos da arena e de explorar. */
export type NavCompetition = { key: "fll" | "ftc" | "obr" | "wro" | "frc"; label: string };

/** O que a barra precisa saber da conta. */
export type NavContext = {
  activeTeamId: string | null;
  persona?: PersonaType | null;
  /** Ferramentas à mão. Sem elas, valem as do perfil. */
  hooks?: ToolKey[];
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

export const HOME_LINK: NavItem = { href: "/dashboard", label: "Bancada", Icon: Home, exact: true };

export const TOOLS_LINK: NavItem = { href: "/dashboard/ferramentas", label: "Todas as ferramentas", Icon: LayoutGrid };

export const SETTINGS_LINK: NavItem = { href: "/dashboard/settings", label: "Configurações", Icon: Settings };

/** Raramente usados: ficam atrás do "Mais", no rodapé da barra. */
export const MORE_LINKS: NavItem[] = [
  { href: "/dashboard/moderacao", label: "Moderação", Icon: ShieldCheck, moderatorOnly: true },
  { href: "/", label: "Voltar ao site", Icon: Earth, exact: true },
];

export function visibleMoreLinks(input: NavContext | string | null): NavItem[] {
  const ctx = toNavContext(input);
  return MORE_LINKS.filter((item) => !item.moderatorOnly || ctx.canModerate);
}

/* ------------------------------------------------------------------ */
/*  Catálogo de ferramentas                                            */
/* ------------------------------------------------------------------ */

/** Avaliação (ou regras) da competição: cada liga tem a sua página. */
function rubricOf(c: NavCompetition): NavItem {
  if (c.key === "fll") return { href: "/fll/rubric", label: "Rubricas", Icon: ClipboardCheck };
  if (c.key === "obr") return { href: "/obr/artistica", label: "Central da Artística", Icon: ClipboardCheck };
  if (c.key === "ftc") return { href: "/ftc/arena", label: "Arena e regras", Icon: LayoutGrid };
  return { href: `/${c.key}/docs`, label: "Regras e documentos", Icon: FileText };
}

function catalog(ctx: NavContext): Record<ToolKey, NavItem | null> {
  const can = contextCapabilities(ctx);
  const teaching = ctx.teaching ?? TEACHING_AREAS;
  const comp = ctx.competition ?? null;
  const only = (ok: boolean, item: NavItem) => (ok ? item : null);
  const items: Record<ToolKey, NavItem | null> = {
    labtest: only(can.labtest, { href: "/dashboard/labtest", label: "LabTest", Icon: FlaskConical }),
    anatix: only(can.labtest, { href: "/dashboard/labtest/anatix", label: "Anatix", Icon: Activity }),
    quickbrick: only(can.quickbrick, { href: "/dashboard/quickbrick", label: "QuickBrick", Icon: Cuboid }),
    pontuador: comp && { href: `/${comp.key}/score`, label: "Pontuador", Icon: Gauge },
    cronometros: comp && { href: `/${comp.key}/timers`, label: "Cronômetros", Icon: Timer },

    tarefas: { href: "/dashboard/engrena/tarefas", label: "Minhas tarefas", Icon: ListTodo },
    kanban: { href: "/dashboard/kanban", label: "Kanban", Icon: KanbanSquare },
    calendario: { href: "/dashboard/calendar", label: "Calendário", Icon: CalendarDays },
    tags: { href: "/dashboard/labels", label: "Tags e metas", Icon: Flag },
    ciclos: { href: "/dashboard/engrena/ciclos", label: "Ciclos", Icon: RefreshCcw },

    documentos: { href: "/dashboard/documents", label: "Documentos", Icon: FileText, match: ["/dashboard/folders"] },
    diario: { href: "/dashboard/diario", label: "Diário de bordo", Icon: NotebookPen },
    thinklab: { href: "/dashboard/thinklab", label: "ThinkLab", Icon: Lightbulb },
    projetos: { href: "/dashboard/engrena/projetos", label: "Projetos", Icon: FolderKanban },
    acervo: { href: "/dashboard/engrena/acervo", label: "Acervo", Icon: Paperclip },

    trama: { href: "/dashboard/engrena/trama", label: "Trama", Icon: Network },
    rastro: { href: "/dashboard/engrena/rastro", label: "Rastro", Icon: Workflow },
    decisoes: { href: "/dashboard/engrena/decisoes", label: "Decisões", Icon: Gavel },

    planos: only(can.planning && teaching.plans, { href: "/dashboard/ensino/planos", label: "Planos", Icon: NotebookText, match: ["/dashboard/ensino/montar"] }),
    provas: only(can["exams.create"] && teaching.exams, { href: "/dashboard/ensino/provas", label: "Provas", Icon: ClipboardCheck }),
    simulados: only(can["exams.create"] && teaching.mocks, { href: "/dashboard/ensino/simulados", label: "Simulados", Icon: ListChecks }),
    questoes: only(can["exams.create"] && teaching.questions, { href: "/dashboard/ensino/questoes", label: "Banco de questões", Icon: Library }),
    "minhas-provas": only(can["exams.answer"] && teaching.myExams, { href: "/dashboard/minhas-provas", label: "Minhas provas", Icon: GraduationCap }),

    equipe: { href: "/dashboard/team", label: ctx.activeTeamId ? "Equipe" : "Equipes", Icon: Users },
    // O Legado é da equipe: só aparece com uma equipe ativa.
    legado: ctx.activeTeamId ? { href: `/dashboard/team/${ctx.activeTeamId}?tab=legado`, label: "Legado", Icon: Archive } : null,
    notificacoes: { href: "/dashboard/engrena/notificacoes", label: "Notificações", Icon: Bell },

    showlive: ctx.showliveUrl ? { href: ctx.showliveUrl, label: "ShowLive", Icon: Radio, external: true } : null,
    eventos: { href: "/news?categoria=eventos#lista", label: "Eventos de robótica", Icon: CalendarSearch },
    ligas: { href: "/dashboard/leagues", label: "Ligas e competições", Icon: Trophy },
    competicao: comp && { href: `/${comp.key}`, label: `Página da ${comp.label}`, Icon: Trophy, exact: true },
    rubricas: comp && rubricOf(comp),
    necta: { href: "/news", label: "NECTA", Icon: Newspaper },
  };
  for (const [key, item] of Object.entries(items)) if (item) item.key = key as ToolKey;
  return items;
}

/** O que se faz com cada ferramenta. Ferramenta nova entra em `TOOL_KEYS`, no catálogo e aqui. */
const GROUPS: { id: string; label: string; items: ToolKey[] }[] = [
  { id: "testar", label: "Construir e testar", items: ["labtest", "anatix", "quickbrick", "pontuador", "cronometros"] },
  { id: "planejar", label: "Planejar", items: ["tarefas", "kanban", "calendario", "tags", "ciclos"] },
  { id: "registrar", label: "Registrar", items: ["documentos", "diario", "thinklab", "projetos", "acervo"] },
  { id: "entender", label: "Entender o caminho", items: ["trama", "rastro", "decisoes"] },
  { id: "ensino", label: "Ensinar e estudar", items: ["planos", "provas", "simulados", "questoes", "minhas-provas"] },
  { id: "equipe", label: "Equipe", items: ["equipe", "legado", "notificacoes"] },
  { id: "eventos", label: "Eventos e competições", items: ["showlive", "eventos", "ligas", "competicao", "rubricas", "necta"] },
];

/** Todas as ferramentas da conta, por finalidade. */
export function navGroups(input: NavContext | string | null): NavGroup[] {
  const items = catalog(toNavContext(input));
  return GROUPS.map((g) => ({ id: g.id, label: g.label, items: g.items.flatMap((k) => items[k] ?? []) })).filter((g) => g.items.length > 0);
}

/** As ferramentas à mão: as que a pessoa pendurou ou, sem escolha, as do perfil. */
export function handTools(input: NavContext | string | null): NavItem[] {
  const ctx = toNavContext(input);
  const items = catalog(ctx);
  return (ctx.hooks ?? resolveBench(ctx.persona, undefined, contextCapabilities(ctx)).hooks).flatMap((k) => items[k] ?? []);
}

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
    { group: null, item: TOOLS_LINK },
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

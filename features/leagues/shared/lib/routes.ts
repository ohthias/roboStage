/**
 * Lista ÚNICA das rotas públicas do site. Daqui saem:
 * - o `sitemap.ts` (só URLs que existem de verdade);
 * - o `proxy.ts` (quem precisa de login);
 * - as guardas de rota de `app/(public)/[competicao]` (`route-guard.ts`), que
 *   devolvem 404 de verdade quando a página não existe para aquela competição
 *   (antes `/obr/quickbrick/heatmap` ou `/fll/score/qualquer-coisa` abriam com
 *   status 200 e conteúdo errado: o "soft 404").
 *
 * O teste `tests/routes.test.ts` confere este arquivo contra as pastas do `app/`.
 *
 * Sem dependências de servidor nem de React: o `proxy.ts` roda no edge.
 */
import type { FllSeason, League } from "@/types/league";
import { COMPETICOES } from "./competicoes";

export type Competicao = League;

export const COMPETITION_KEYS = Object.keys(COMPETICOES) as Competicao[];

/**
 * `true` só para as chaves cadastradas. `key in COMPETICOES` também aceitava
 * `constructor`, `toString`, `__proto__`… (herdados de Object): `/constructor`
 * passava pela guarda do layout e quebrava a página com erro 500.
 */
export function isCompetitionKey(value: unknown): value is Competicao {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(COMPETICOES, value);
}

/** Páginas institucionais, fora das competições (entram no sitemap). */
export const SITE_PAGES = [
  "/",
  "/about",
  "/anatix",
  "/assets",
  "/aula",
  "/changelog",
  "/denunciar",
  "/engrena",
  "/equipe",
  "/faz-parte",
  "/faz-parte/emocoes",
  "/faz-parte/relatos",
  "/faz-parte/relatos/enviar",
  "/faz-parte/pausa",
  "/faz-parte/alem-do-trofeu",
  "/faz-parte/conversa",
  "/faz-parte/sobre",
  "/every-stage-matters",
  "/help",
  "/labtest",
  "/legal",
  "/licences",
  "/news",
  "/prova",
  "/recursos",
  "/roadmap",
  "/robostage-canopy",
  "/roboticar",
  "/showlive",
  "/sponsors",
  "/torque",
  "/torque/palavras",
  "/torque/turma",
] as const;

/** Temporadas com pontuador próprio (`/fll/score/{season}`). */
export const FLL_SCORE_SEASONS = ["bioglow", "unearthed", "submerged", "masterpiece"] as const satisfies readonly FllSeason[];

/**
 * Temporadas com pontuador em cada competição. Espelha `WRO_SEASONS` e
 * `FRC_SEASONS` (que têm textos da tela); os testes garantem que batem.
 */
export const SCORE_SEASONS: Partial<Record<Competicao, readonly string[]>> = {
  fll: FLL_SCORE_SEASONS,
  wro: ["2027", "2026", "2025", "2024"],
  frc: ["rebuilt", "reefscape", "crescendo"],
};

/** Temporadas das ferramentas sazonais do QuickBrick (SWOT, tabela de missões). */
export const FLL_QUICKBRICK_SEASONS = ["bioglow", "unearthed", "submerged"] as const satisfies readonly FllSeason[];

/**
 * Modos de timer por competição. Espelha `TIMERS_BY_COMPETITION`
 * (features/timers/lib/config.ts, que tem ícones e não pode vir para o edge);
 * o teste de rotas garante que os dois batem.
 */
export const TIMER_MODES: Record<Competicao, readonly string[]> = {
  fll: ["robot-game", "judging", "custom"],
  ftc: ["match", "pomodoro", "multi", "custom"],
  obr: ["round", "artistica", "pomodoro", "custom"],
  wro: ["robomission", "warehouse", "robosports", "innovators", "custom"],
  frc: ["match", "pomodoro", "multi", "custom"],
};

const ALL: readonly Competicao[] = COMPETITION_KEYS;
const FLL = ["fll"] as const;
const FTC = ["ftc"] as const;
const OBR = ["obr"] as const;

/** Valores aceitos por um parâmetro dinâmico; `"any"` = a própria página valida. */
type ParamRule = readonly string[] | ((competition: Competicao) => readonly string[]) | "any";

export type CompetitionRoute = {
  /** Competições em que a página existe. */
  leagues: readonly Competicao[];
  /** Regras dos segmentos dinâmicos (`[season]`, `[mode]`…). */
  params?: Record<string, ParamRule>;
  /** Fica fora do sitemap (redirects e páginas com parâmetros livres). */
  noindex?: boolean;
  /** Só estas competições entram no sitemap (página igual nas três, com uma URL canônica). */
  sitemapLeagues?: readonly Competicao[];
};

/**
 * Todas as páginas de `app/(public)/[competicao]`, relativas a `/{competicao}`
 * ("" é a home), escritas como no sistema de arquivos (sem route groups).
 */
export const COMPETITION_ROUTES = {
  "": { leagues: ALL },
  docs: { leagues: ALL },
  "docs/missions-guide": { leagues: FLL },
  // A OBR tem modelos próprios; a da FTC repete a da FLL, que é a URL canônica.
  "docs/quickdoc": { leagues: ALL, sitemapLeagues: ["fll", "obr"] },
  cheklist: { leagues: ALL },
  recall: { leagues: ALL },
  timers: { leagues: ALL },
  "timers/[mode]": { leagues: ALL, params: { mode: (c) => TIMER_MODES[c] } },
  score: { leagues: ALL },
  "score/[season]": { leagues: ["fll", "wro", "frc"], params: { season: (c) => SCORE_SEASONS[c] ?? [] } },

  // FLL
  anatix: { leagues: FLL },
  begins: { leagues: FLL },
  explore: { leagues: FLL },
  "empathy-map": { leagues: FLL },
  rubric: { leagues: FLL },
  "partiu-mesa": { leagues: FLL },
  "future-edition": { leagues: FLL },
  "future-edition/score": { leagues: FLL },
  "future-edition/rubric": { leagues: FLL },

  // FTC e FRC
  "cycle-test": { leagues: ["ftc", "frc"] },

  // FTC
  arena: { leagues: FTC },
  awards: { leagues: FTC },
  // Rota antiga: redireciona para quickbrick/alliance-strategy.
  estrategia: { leagues: FTC, noindex: true },
  scouting: { leagues: FTC },
  "scouting/[season]/compare": { leagues: FTC, params: { season: "any" }, noindex: true },
  "scouting/[season]/event/[eventCode]": { leagues: FTC, params: { season: "any", eventCode: "any" }, noindex: true },
  "scouting/[season]/team/[teamNumber]": { leagues: FTC, params: { season: "any", teamNumber: "any" }, noindex: true },

  // OBR
  artistica: { leagues: OBR },
  "artistica/rubric": { leagues: OBR },
  "resgate/seguidor-de-linha": { leagues: OBR },
  "resgate/desafios": { leagues: OBR },
  simulador: { leagues: OBR },
  teorica: { leagues: OBR },
  "teorica/provas": { leagues: OBR },
  "teorica/testes": { leagues: OBR },

  // QuickBrick Studio
  quickbrick: { leagues: ALL },
  "quickbrick/matriz-de-risco": { leagues: ALL },
  "quickbrick/matriz-swot": { leagues: ALL },
  "quickbrick/matriz-swot/[season]": { leagues: FLL, params: { season: FLL_QUICKBRICK_SEASONS } },
  "quickbrick/estrategia": { leagues: FLL },
  "quickbrick/heatmap": { leagues: FLL },
  "quickbrick/sharks-simulator": { leagues: FLL },
  // A raiz só redireciona para o hub do QuickBrick.
  "quickbrick/tabela-de-missoes": { leagues: FLL, noindex: true },
  "quickbrick/tabela-de-missoes/[season]": { leagues: FLL, params: { season: FLL_QUICKBRICK_SEASONS } },
  "quickbrick/criador-de-arenas": { leagues: OBR },
  "quickbrick/criador-de-robos": { leagues: OBR },
  "quickbrick/design-de-palcos": { leagues: OBR },
  "quickbrick/mapa-de-palco": { leagues: OBR },
  "quickbrick/simulador-de-engrenagens": { leagues: OBR },
  "quickbrick/reflectlab": { leagues: OBR },
  "quickbrick/gamepad": { leagues: FTC },
  "quickbrick/debug-deck": { leagues: FTC },
  "quickbrick/alliance-strategy": { leagues: FTC },
} as const satisfies Record<string, CompetitionRoute>;

export type CompetitionRoutePattern = keyof typeof COMPETITION_ROUTES;

const ROUTE_ENTRIES = Object.entries(COMPETITION_ROUTES) as [CompetitionRoutePattern, CompetitionRoute][];

function paramValues(rule: ParamRule, competition: Competicao): readonly string[] | "any" {
  if (rule === "any") return "any";
  return typeof rule === "function" ? rule(competition) : rule;
}

/** A página `pattern` existe para `competition` com estes parâmetros? */
export function isCompetitionRouteAllowed(
  competition: string,
  pattern: CompetitionRoutePattern,
  params: Record<string, string | string[] | undefined> = {},
): boolean {
  if (!isCompetitionKey(competition)) return false;
  const route: CompetitionRoute = COMPETITION_ROUTES[pattern];
  if (!route.leagues.includes(competition)) return false;

  for (const [name, rule] of Object.entries(route.params ?? {})) {
    const raw = params[name];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value === undefined) continue; // a guarda está acima do segmento
    const allowed = paramValues(rule, competition);
    if (allowed !== "any" && !allowed.includes(value)) return false;
  }
  return true;
}

/**
 * Casa um caminho concreto (`/fll/score/bioglow`) com o registro. Devolve
 * `false` para caminhos de competição que não existem — útil para checar
 * links internos.
 */
export function isKnownCompetitionPath(pathname: string): boolean {
  const [competition, ...rest] = pathname.split("?")[0].split("#")[0].split("/").filter(Boolean);
  if (!isCompetitionKey(competition)) return false;

  return ROUTE_ENTRIES.some(([pattern]) => {
    const segments = pattern ? pattern.split("/") : [];
    if (segments.length !== rest.length) return false;
    const params: Record<string, string> = {};
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (seg.startsWith("[") && seg.endsWith("]")) params[seg.slice(1, -1)] = decodeURIComponent(rest[i]);
      else if (seg !== rest[i]) return false;
    }
    return isCompetitionRouteAllowed(competition, pattern, params);
  });
}

/** Expande um padrão em URLs concretas (só quando os parâmetros são uma lista fechada). */
function expandPattern(pattern: string, route: CompetitionRoute, competition: Competicao): string[] {
  let paths = [pattern];
  for (const seg of pattern.split("/")) {
    if (!seg.startsWith("[")) continue;
    const rule = route.params?.[seg.slice(1, -1)];
    const values = rule ? paramValues(rule, competition) : "any";
    if (values === "any") return [];
    paths = paths.flatMap((p) => values.map((v) => p.replace(seg, v)));
  }
  return paths;
}

/**
 * Páginas de cada competição, relativas a `/{competicao}` ("" é a home), já
 * com os parâmetros expandidos. Só entra o que a página aceita para aquela
 * competição e o que pode ser indexado.
 */
export const COMPETITION_PAGES: Record<Competicao, readonly string[]> = Object.fromEntries(
  COMPETITION_KEYS.map((competition) => [
    competition,
    ROUTE_ENTRIES.filter(
      ([, route]) =>
        route.leagues.includes(competition) &&
        !route.noindex &&
        (route.sitemapLeagues ?? route.leagues).includes(competition),
    ).flatMap(
      ([pattern, route]) => expandPattern(pattern, route, competition),
    ),
  ]),
) as unknown as Record<Competicao, readonly string[]>;

/** Todas as URLs estáticas públicas, para o sitemap. */
export function publicSitemapPaths(): string[] {
  return [
    ...SITE_PAGES,
    ...COMPETITION_KEYS.flatMap((competition) =>
      COMPETITION_PAGES[competition].map((page) => (page ? `/${competition}/${page}` : `/${competition}`)),
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* Login (proxy.ts)                                                    */
/* ------------------------------------------------------------------ */

/**
 * Áreas que exigem login. O resto do site é público: antes o proxy tinha uma
 * lista de rotas públicas e mandava QUALQUER outra URL para o /sign-in —
 * inclusive endereços digitados errado (`/fl`, `/sobre`), que deveriam dar
 * 404. Agora quem não existe chega na página 404 com status 404.
 */
export const PROTECTED_PREFIXES: readonly string[] = ["/dashboard", "/conta", "/apresentar"];

/** APIs abertas; as demais rotas em `/api` exigem login. */
export const PUBLIC_API_PREFIXES: readonly string[] = [
  // Imagens de aula: a rota só entrega as que estão na versão publicada.
  "/api/aula",
  "/api/cron", // protegida pelo segredo CRON_SECRET
  "/api/data",
  // Capa dos relatos: a rota confere se o relato está publicado (ou se é de quem pede).
  "/api/faz-parte/cover",
  "/api/every-emotions-together/cover", // endereço antigo, mesma conferência
  "/api/legal",
  // Abre um .io do Studio sem guardar nada; tem limite próprio por endereço.
  "/api/quickbrick/abrir",
  "/api/quickscout",
  "/api/torque", // só devolve a resposta no fim da partida
  "/api/revalidate", // protegida pelo segredo NEWS_REVALIDATE_SECRET
  "/api/webhooks", // protegida pela assinatura do Clerk
];

const matchesPrefix = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

/** `true` quando a rota exige sessão (proxy manda para o login ou devolve 401). */
export function requiresAuth(pathname: string): boolean {
  if (matchesPrefix(pathname, "/api") || matchesPrefix(pathname, "/trpc")) {
    return !PUBLIC_API_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
  }
  return PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

/** Inverso de `requiresAuth`, mantido para quem já usava o nome antigo. */
export function isPublicPath(pathname: string): boolean {
  return !requiresAuth(pathname);
}

/**
 * Estações da Bancada: um "perfil" por liga ativa (Ligas e competições).
 *
 * Cada estação diz o que a liga libera na plataforma (LabTest, CalibraBot,
 * Anatix, QuickBrick, modelos de documento) e na arena (pontuador,
 * cronômetros, rubricas, simuladores), no nível de acesso que a liga e a
 * relação da pessoa com ela permitem. Puro (sem banco nem React): o servidor
 * monta e o cliente só desenha. Os números (testes, cadernos) entram depois,
 * em `bancada.server.ts`.
 *
 * As fontes de verdade continuam onde estão:
 * - níveis por liga: `features/stagebook/lib/league-features.ts`;
 * - protocolos de quem acompanha: `features/labtest/competitions/access.ts`;
 * - identidade (cor, sigla, modalidade): `features/stagebook/leagues/lib/identity.ts`;
 * - modelos de documento: `features/stagebook/editor/league-templates.ts`.
 */
import { canOpenHref, type AccountCapabilities } from "@/features/account/lib/capabilities";
import { getLeagueAccess, type AccessLevel, type FeatureId } from "@/features/stagebook/lib/league-features";
import { identityOf } from "@/features/stagebook/leagues/lib/identity";
import { competitionOf } from "@/features/stagebook/leagues/lib/implemented";
import { modalitiesForLeague } from "@/features/labtest/competitions/registry";
import { protocolsFor, type LeagueAccess as CompetitiveLevel } from "@/features/labtest/competitions/access";
import { MODALITY_LIBRARY, calibrabotHref } from "@/features/labtest/lib/calibra-libraries";
import { KIND_TEMPLATES, templateKindOf } from "@/features/stagebook/editor/league-template-kinds";

import { RELATION_ORDER, type Station, type StationKey, type StationLeague, type StationRelation, type StationTool } from "./station-types";

export * from "./station-types";

/* ------------------------------------------------------------------ */
/*  Arena: ferramentas públicas de cada liga (as mais usadas no treino) */
/* ------------------------------------------------------------------ */

type ArenaDef = Omit<StationTool, "level" | "external">;

const ARENA: Record<StationKey, ArenaDef[]> = {
  fll: [
    { id: "score", label: "Pontuador", hint: "Pontuação oficial da temporada, missão por missão.", href: "/fll/score" },
    { id: "timers", label: "Timers", hint: "Cronômetros para treinar no ritmo dos 2:30 da mesa.", href: "/fll/timers" },
    { id: "partiu-mesa", label: "Partiu Mesa!", hint: "Simulador de saídas para medir o desempenho do robô.", href: "/fll/partiu-mesa" },
    { id: "rubric", label: "Rubricas", hint: "Avaliação interativa do projeto, do robô e dos Core Values.", href: "/fll/rubric" },
    { id: "missions", label: "Guia de Missões", hint: "As missões da temporada explicadas.", href: "/fll/docs/missions-guide" },
    { id: "checklist", label: "Confia, mas confira!", hint: "Checklist de preparação e pós-evento.", href: "/fll/cheklist" },
  ],
  "fll-future": [
    { id: "score", label: "Pontuador", hint: "Pontuação das partidas da Future Edition.", href: "/fll/future-edition/score" },
    { id: "rubric", label: "Rubricas", hint: "Avaliação do projeto e do design de engenharia.", href: "/fll/future-edition/rubric" },
    { id: "timers", label: "Timers", hint: "Cronômetros de partida para os treinos.", href: "/fll/timers" },
    { id: "docs", label: "Documentações", hint: "Manuais e documentos da temporada.", href: "/fll/docs" },
  ],
  ftc: [
    { id: "score", label: "Pontuador", hint: "AUTO, TELEOP, FLOWERS e faltas, com histórico de tentativas.", href: "/ftc/score" },
    { id: "timers", label: "Timers", hint: "Cada etapa da partida no tempo da competição.", href: "/ftc/timers" },
    { id: "arena", label: "Arena BIOBUZZ", hint: "Elementos da arena e como pontuar em cada um.", href: "/ftc/arena" },
    { id: "scouting", label: "QuickScout", hint: "Encontre, analise e compare equipes do evento.", href: "/ftc/scouting" },
    { id: "cycle-test", label: "Cycle Test", hint: "Cronometre ciclos, registre falhas e compare tentativas.", href: "/ftc/cycle-test" },
    { id: "awards", label: "Award Explorer", hint: "Os prêmios e os critérios de cada um.", href: "/ftc/awards" },
  ],
  "obr-resgate": [
    { id: "score", label: "Pontuador", hint: "Perigos, checkpoints, vítimas e chegada, com cronômetro de round.", href: "/obr/score" },
    { id: "timers", label: "Timers", hint: "Cronometre calibração, rounds e desafios.", href: "/obr/timers" },
    { id: "line", label: ".BUG: Seguidor de Linha", hint: "Aprenda e ajuste seguidores de linha.", href: "/obr/resgate/seguidor-de-linha" },
    { id: "challenges", label: ".BUG: Desafios", hint: "Soluções para os obstáculos da arena.", href: "/obr/resgate/desafios" },
    { id: "theory", label: "Simulados da teórica", hint: "Teste os conhecimentos e acompanhe a evolução.", href: "/obr/teorica/testes" },
  ],
  "obr-artistica": [
    { id: "rubric", label: "Central da Artística", hint: "Avalie, ensaie e veja onde ganhar pontos.", href: "/obr/artistica" },
    { id: "timers", label: "Timers", hint: "Ensaie dentro do tempo da apresentação.", href: "/obr/timers" },
    { id: "theory", label: "Simulados da teórica", hint: "Teste os conhecimentos e acompanhe a evolução.", href: "/obr/teorica/testes" },
    { id: "exams", label: "Provas e gabaritos", hint: "Provas de edições anteriores.", href: "/obr/teorica/provas" },
  ],
  frc: [
    { id: "score", label: "Pontuador", hint: "As três últimas temporadas, com faltas e pontos de ranking.", href: "/frc/score" },
    { id: "timers", label: "Timers", hint: "A partida inteira, com o HUB ativo de cada turno.", href: "/frc/timers" },
    { id: "cycle-test", label: "Cycle Test", hint: "Cronometre ciclos, registre falhas e compare tentativas.", href: "/frc/cycle-test" },
    { id: "docs", label: "Documentações", hint: "Manuais, prévias de 2027, arena e prêmios.", href: "/frc/docs" },
    { id: "checklist", label: "Confia, mas confira!", hint: "Checklist do kickoff ao dia do regional.", href: "/frc/cheklist" },
  ],
  wro: [
    { id: "score", label: "Pontuador", hint: "Smart Warehouse 2027 e a RoboMission de 2024 a 2026, com tempo.", href: "/wro/score" },
    { id: "timers", label: "Timers", hint: "Rodadas, partidas e apresentação aos juízes.", href: "/wro/timers" },
    { id: "docs", label: "Documentações", hint: "Regras, tapetes e rubricas de cada categoria.", href: "/wro/docs" },
    { id: "recall", label: "Recall", hint: "Perguntas sobre robô, código, estratégia e projeto.", href: "/wro/recall" },
    { id: "checklist", label: "Confia, mas confira!", hint: "Checklist dos treinos ao dia da etapa.", href: "/wro/cheklist" },
  ],
  generic: [],
};

/* ------------------------------------------------------------------ */
/*  Plataforma: o que a liga libera dentro do painel                    */
/* ------------------------------------------------------------------ */

const LOCKED_HINT: Record<Exclude<AccessLevel, "full" | "simple">, string> = {
  soon: "Ainda não liberado para esta liga.",
  paused: "Criação pausada por enquanto.",
};

function platformTools(
  league: { code: string; name: string },
  modality: { key: string; protocols: { allowed: number; total: number } } | null,
  relation: StationRelation,
): StationTool[] {
  const access = getLeagueAccess(league);
  const level = (id: FeatureId) => access.features.find((f) => f.id === id)!.level;
  const open = (l: AccessLevel) => l === "full" || l === "simple";
  const tool = (id: FeatureId, label: string, hint: string, href: string, badge?: string): StationTool => {
    const l = level(id);
    return { id, label, hint: open(l) ? hint : LOCKED_HINT[l as "soon" | "paused"], href: open(l) ? href : null, level: l, badge: open(l) ? badge : undefined };
  };

  const runsBadge =
    modality && relation === "interessado" && modality.protocols.total > 0
      ? `${modality.protocols.allowed} de ${modality.protocols.total} protocolos`
      : modality && modality.protocols.total > 0
        ? `${modality.protocols.total} protocolos`
        : undefined;

  const library = modality ? MODALITY_LIBRARY[modality.key] : undefined;
  const templates = KIND_TEMPLATES[templateKindOf(league)]?.length ?? 0;

  return [
    tool(
      "runs",
      "Testes competitivos",
      access.features.find((f) => f.id === "runs")!.detail,
      modality ? `/dashboard/labtest/competitivo?competicao=${encodeURIComponent(modality.key)}` : "/dashboard/labtest/competitivo",
      runsBadge,
    ),
    tool(
      "calibrabot",
      "CalibraBot",
      library ? "Biblioteca de calibração da liga: motores, giro, sensores e PID." : "Calibração de motores, giroscópio e PID do robô.",
      calibrabotHref({ biblioteca: library ?? null }),
      library ? "biblioteca da liga" : undefined,
    ),
    tool("custom", "Testes personalizados", "Parâmetros e indicadores definidos por você.", "/dashboard/labtest/new?modo=custom"),
    tool("anatix", "Anatix", "Telemetria do robô ao vivo durante os testes.", "/dashboard/labtest/anatix"),
    tool("quickbrick", "Caderno do robô", "Versões com fotos, projeto 3D do Studio 2.0 e diagramas da competição.", "/dashboard/quickbrick"),
    {
      id: "templates",
      label: "Modelos de documento",
      hint: "Páginas prontas para a liga, já com a temporada e a equipe.",
      href: "/dashboard/documents",
      level: "open",
      badge: templates ? `${templates} ${templates === 1 ? "modelo" : "modelos"}` : undefined,
    },
  ];
}

/* ------------------------------------------------------------------ */

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Uma liga aparece uma vez, na relação mais forte (equipe > participo > acompanho). */
export function dedupeLeagues(leagues: readonly StationLeague[]): StationLeague[] {
  const best = new Map<string, StationLeague>();
  for (const league of leagues) {
    const current = best.get(league.id);
    if (!current || RELATION_ORDER[league.relation] < RELATION_ORDER[current.relation]) {
      best.set(league.id, {
        ...league,
        season: league.season ?? current?.season ?? null,
        teamName: league.teamName ?? current?.teamName ?? null,
      });
    }
  }
  return [...best.values()].sort(
    (a, b) => RELATION_ORDER[a.relation] - RELATION_ORDER[b.relation] || clean(a.code).localeCompare(clean(b.code)),
  );
}

export function buildStation(input: StationLeague): Station {
  const league = { code: clean(input.code), name: clean(input.name) };
  const competition = competitionOf(league);
  const identity = competition ? identityOf(league) : null;
  const key: StationKey = identity?.key ?? "generic";

  const match = competition ? modalitiesForLeague(league)[0] : undefined;
  const competitiveLevel: CompetitiveLevel = input.relation === "interessado" ? "follower" : "participant";
  const protocols = match ? protocolsFor(match.modality, competitiveLevel) : null;
  const modality = match
    ? {
        key: `${match.competition.id}/${match.modality.id}`,
        protocols: { allowed: protocols!.allowed.length, total: protocols!.allowed.length + protocols!.locked.length },
      }
    : null;

  const platform = platformTools(league, modality, input.relation);
  const arena = ARENA[key].map((tool) => ({ ...tool, level: "open" as const, external: true }));
  const access = getLeagueAccess(league);

  const runs = platform.find((t) => t.id === "runs")!;
  const primary =
    runs.href && match
      ? {
          label: "Novo teste competitivo",
          href: `/dashboard/labtest/new?competicao=${match.competition.id}&modalidade=${match.modality.id}`,
        }
      : competition
        ? { label: "Abrir a página da liga", href: `/${competition}` }
        : { label: "Novo teste personalizado", href: "/dashboard/labtest/new?modo=custom" };

  const upgrade =
    input.relation === "interessado" && modality && modality.protocols.allowed < modality.protocols.total
      ? `Você acompanha esta liga: ${modality.protocols.allowed} de ${modality.protocols.total} protocolos do Competitivo estão liberados. Marque participação para usar todos.`
      : null;

  return {
    leagueId: input.id,
    key,
    competition,
    modality: modality?.key ?? null,
    mark: identity?.mark ?? (league.code.split(" ")[0] || league.name).toUpperCase().slice(0, 6),
    edition: identity?.edition ?? league.name,
    name: league.name || league.code,
    relation: input.relation,
    season: clean(input.season) || null,
    teamName: clean(input.teamName) || null,
    note: access.note ?? (competition ? null : "Esta liga ainda não tem ferramentas próprias no RoboStage. As gerais funcionam normalmente."),
    platform,
    arena,
    primary,
    upgrade,
    stats: { tests: 0, lastRunAt: null, notebooks: 0, latestNotebookHref: null },
  };
}

export function buildStations(leagues: readonly StationLeague[]): Station[] {
  return dedupeLeagues(leagues).map(buildStation);
}

/** Tira da estação o que o tipo de conta não usa (a liga continua limitando o resto). */
export function stationFor(station: Station, caps: AccountCapabilities): Station {
  const ok = (href: string | null | undefined) => !href || canOpenHref(caps, href);
  return {
    ...station,
    platform: station.platform.filter((t) => ok(t.href)),
    primary: ok(station.primary.href)
      ? station.primary
      : station.competition
        ? { label: "Abrir a página da liga", href: `/${station.competition}` }
        : { label: "Abrir documentos", href: "/dashboard/documents" },
    upgrade: caps.labtest ? station.upgrade : null,
    stats: {
      ...station.stats,
      tests: caps.labtest ? station.stats.tests : 0,
      lastRunAt: caps.labtest ? station.stats.lastRunAt : null,
      notebooks: caps.quickbrick ? station.stats.notebooks : 0,
      latestNotebookHref: caps.quickbrick ? station.stats.latestNotebookHref : null,
    },
  };
}

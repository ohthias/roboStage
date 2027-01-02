/**
 * QuickBrick Studio — tipos e regras compartilhadas (cliente + servidor).
 * Sem dependências de servidor.
 */

import type { Layer } from "@/features/quickbrick/estrategia/types";
import type { Risco } from "@/features/quickbrick/matriz-risco/types";
import type { Column, Mission } from "@/features/scoring/types";
import type { HeatmapConfig, HeatPoint } from "@/features/quickbrick/heatmap/types";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import type { QuickbrickProfile } from "@/features/stagebook/lib/league-features";
import type { Project as ArenaProject } from "@/features/quickbrick/arena-builder/lib/types";
import type { ResgateFailure } from "@/features/quickbrick/obr-resgate/lib/failures";
import type { ChallengeRow } from "@/features/quickbrick/obr-resgate/lib/challenges";
import { summarizeArena } from "@/features/quickbrick/obr-resgate/lib/arena";
import { summarizeChallenges } from "@/features/quickbrick/obr-resgate/lib/challenges";
import { summarizeFailures } from "@/features/quickbrick/obr-resgate/lib/failures";
import { summarizeNational, type NationalScore } from "@/features/quickbrick/obr-resgate/lib/national-score";
import { summarizePlan, type RoundPlan } from "@/features/quickbrick/obr-resgate/lib/round-plan";
import {
  sanitizeContributions,
  sanitizeLinks,
  totalContributions,
  type ChallengeCounts,
  type LabTestLink,
} from "@/features/quickbrick/obr-resgate/lib/labtest-sync";
import type { StrategyPlan } from "@/features/leagues/ftc/lib/strategy";
import type { GamepadProfile } from "@/features/quickbrick/gamepad/types";
import { summarizeArtScore, type ArtScore } from "@/features/quickbrick/robot-diagrams/lib/art-score";
import { summarizeScript, type Script } from "@/features/quickbrick/robot-diagrams/lib/art-script";
import { summarizeControls } from "@/features/quickbrick/robot-diagrams/lib/controls";
import { summarizeRoute, type AutoRoute } from "@/features/quickbrick/robot-diagrams/lib/ftc-auto";
import { summarizeMatch } from "@/features/quickbrick/robot-diagrams/lib/ftc-match";
import { summarizePid, type PidLog } from "@/features/quickbrick/robot-diagrams/lib/pid";
import { summarizeSensors, type SensorSheet } from "@/features/quickbrick/robot-diagrams/lib/sensors";
import { summarizeWiring, type Wiring } from "@/features/quickbrick/robot-diagrams/lib/wiring";
import { summarizeProgram, type Program } from "@/features/quickbrick/robot-diagrams/lib/program";
import { summarizeEnergy, type Energy } from "@/features/quickbrick/robot-diagrams/lib/energy";
import { summarizeParts, type PartList } from "@/features/quickbrick/robot-diagrams/lib/parts";
import { summarizeDecision, type Decision } from "@/features/quickbrick/robot-diagrams/lib/decision";
import { summarizeEvolution, type Evolution } from "@/features/quickbrick/robot-diagrams/lib/evolution";
import { summarizeChecklist, type Checklist } from "@/features/quickbrick/robot-diagrams/lib/checklist";
import { summarizeRuns, type RunPlan } from "@/features/quickbrick/robot-diagrams/lib/runs";
import {
  PROFILE_SEASONS,
  seasonsFor,
  type NotebookSeason,
} from "./notebook-profiles";

export type { QuickbrickProfile };
export {
  PROFILE_DIAGRAMS,
  PROFILE_LABEL,
  PROFILE_SEASONS,
  defaultSeason,
  diagramAllowed,
  isExclusiveDiagram,
  seasonForProfile,
  seasonsFor,
  type NotebookSeason,
} from "./notebook-profiles";

export const NOTEBOOK_MAX_PHOTOS = 10;
export const PHOTO_MAX_BYTES = 12 * 1024 * 1024; // 12 MB
export const STUDIO_MAX_BYTES = 60 * 1024 * 1024; // 60 MB
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const DIAGRAM_KINDS = [
  "estrategia",
  "matriz-risco",
  "swot",
  "swot-missoes",
  "tabela-missoes",
  "heatmap",
  // Exclusivos da OBR Resgate
  "arena-resgate",
  "mapa-falhas",
  "desafios-resgate",
  "plano-rodada",
  "nota-nacional",
  // Do robô, em qualquer liga
  "conexoes",
  "programa",
  "energia",
  "pecas",
  "decisao",
  "evolucao",
  "checklist",
  // Exclusivo da FLL
  "saidas",
  // Exclusivos da FTC
  "autonomo-ftc",
  "partida-ftc",
  "controles-ftc",
  // Robôs que seguem linha
  "sensores-linha",
  "ajuste-pid",
  // Exclusivos da OBR Artística
  "roteiro-artistica",
  "nota-artistica",
] as const;
export type DiagramKind = (typeof DIAGRAM_KINDS)[number];

/** Para que serve: agrupa "Novo diagrama" e a lista do caderno. */
export const DIAGRAM_GROUPS = { competicao: "Na competição", robo: "Construir o robô", decidir: "Decidir e provar" } as const;
export type DiagramGroup = keyof typeof DIAGRAM_GROUPS;

export const DIAGRAM_META: Record<
  DiagramKind,
  { label: string; short: string; description: string; color: string; needsSeason: boolean; group: DiagramGroup }
> = {
  estrategia: {
    label: "Estratégia de Mesa",
    short: "Estratégia",
    description: "Rotas, zonas e lançamentos do robô desenhados sobre a mesa.",
    color: "#cf2a2a",
    needsSeason: false,
    group: "competicao",
  },
  "matriz-risco": {
    label: "Matriz de Risco",
    short: "Riscos",
    description: "Impacto × probabilidade dos riscos do robô e das missões.",
    color: "#e5a52f",
    needsSeason: false,
    group: "decidir",
  },
  swot: {
    label: "Matriz SWOT",
    short: "SWOT",
    description: "Forças, fraquezas, oportunidades e ameaças do projeto.",
    color: "#4f7a2a",
    needsSeason: false,
    group: "decidir",
  },
  "swot-missoes": {
    label: "SWOT de Missões",
    short: "SWOT missões",
    description: "As missões da temporada distribuídas nos quadrantes SWOT.",
    color: "#2c6e9e",
    needsSeason: true,
    group: "decidir",
  },
  "tabela-missoes": {
    label: "Tabela de Missões",
    short: "Missões",
    description: "Pontuação, dificuldade, tempo e status de cada missão.",
    color: "#1e459f",
    needsSeason: true,
    group: "competicao",
  },
  heatmap: {
    label: "Mapa de Calor",
    short: "Calor",
    description: "Onde o robô passa e pontua com mais frequência na mesa.",
    color: "#c43c22",
    needsSeason: false,
    group: "competicao",
  },
  "arena-resgate": {
    label: "Arena do Resgate",
    short: "Arena",
    description: "Percurso, perigos e sala de resgate montados no Criador de Arenas, salvos no caderno.",
    color: "#0f7b5f",
    needsSeason: false,
    group: "competicao",
  },
  "mapa-falhas": {
    label: "Mapa de Falhas",
    short: "Falhas",
    description: "Toque no ladrilho onde o robô falhou e veja os pontos fracos do percurso.",
    color: "#c2410c",
    needsSeason: false,
    group: "competicao",
  },
  "desafios-resgate": {
    label: "Tabela de Desafios",
    short: "Desafios",
    description: "Gaps, interseções, rampas, obstáculos e resgate: pontos, taxa de acerto e prioridade.",
    color: "#6d28d9",
    needsSeason: false,
    group: "competicao",
  },
  "plano-rodada": {
    label: "Plano de Rodada",
    short: "Rodada",
    description: "Os 8 minutos repartidos, o procedimento de falha, a sala de resgate e a ficha do capitão para imprimir.",
    color: "#1e459f",
    needsSeason: false,
    group: "competicao",
  },
  "nota-nacional": {
    label: "Nota da Nacional",
    short: "Nota",
    description: "Três rodadas, desafio técnico, pôster e relatório na conta do manual, e onde ainda dá para somar.",
    color: "#7a5a12",
    needsSeason: false,
    group: "competicao",
  },
  conexoes: {
    label: "Mapa de Conexões",
    short: "Conexões",
    description: "O que vai em cada porta ou pino, com conferência de conflito e o começo do código.",
    color: "#0f766e",
    needsSeason: false,
    group: "robo",
  },
  programa: {
    label: "Fluxo do Programa",
    short: "Programa",
    description: "Passos, decisões e repetições escritos em lista. O fluxograma e o pseudocódigo saem prontos.",
    color: "#1d4ed8",
    needsSeason: false,
    group: "robo",
  },
  energia: {
    label: "Energia e Autonomia",
    short: "Energia",
    description: "Quanto a bateria dura e se ela aguenta quando os motores travam.",
    color: "#a16207",
    needsSeason: false,
    group: "robo",
  },
  pecas: {
    label: "Lista de Peças",
    short: "Peças",
    description: "Quantidade, massa, custo e o que falta comprar. Conta sozinha a partir do modelo do Studio 2.0.",
    color: "#9a3412",
    needsSeason: false,
    group: "robo",
  },
  decisao: {
    label: "Matriz de Decisão",
    short: "Decisão",
    description: "Compara opções com critérios e pesos, e mostra se a escolha resiste.",
    color: "#6d28d9",
    needsSeason: false,
    group: "decidir",
  },
  evolucao: {
    label: "Evolução do Robô",
    short: "Evolução",
    description: "Medidas de cada versão em gráfico, para provar que a mudança melhorou.",
    color: "#3f6212",
    needsSeason: false,
    group: "decidir",
  },
  checklist: {
    label: "Checklist de Mesa",
    short: "Checklist",
    description: "O que conferir antes de cada rodada, com histórico do que mais se esquece. Feito para o celular.",
    color: "#be123c",
    needsSeason: false,
    group: "competicao",
  },
  saidas: {
    label: "Plano de Saídas",
    short: "Saídas",
    description: "Cada saída com tempo, troca de anexo e pontos dentro dos 2:30, e a ordem que mais rende.",
    color: "#9d174d",
    needsSeason: true,
    group: "competicao",
  },
  "autonomo-ftc": {
    label: "Rota do Autônomo",
    short: "Autônomo",
    description: "Pontos no campo da BIOBUZZ com tempo, distância e conferência de parede e HIVE. Sai em código do Road Runner.",
    color: "#c2410c",
    needsSeason: false,
    group: "competicao",
  },
  "partida-ftc": {
    label: "Plano de Partida",
    short: "Partida",
    description: "O que cada robô da aliança faz no AUTO e no TELEOP, com pontos, RP de bônus e avisos.",
    color: "#1e40af",
    needsSeason: false,
    group: "competicao",
  },
  "controles-ftc": {
    label: "Mapa dos Controles",
    short: "Controles",
    description: "O que cada botão dos dois pilotos faz, com ficha para imprimir e código do SDK.",
    color: "#6d28d9",
    needsSeason: false,
    group: "robo",
  },
  "sensores-linha": {
    label: "Calibração dos Sensores",
    short: "Sensores",
    description: "Leituras de branco, preto e verde viram o limiar de cada sensor, com aviso de folga.",
    color: "#15803d",
    needsSeason: false,
    group: "robo",
  },
  "ajuste-pid": {
    label: "Ajuste do PID",
    short: "PID",
    description: "Cada tentativa na linha com Kp, Ki, Kd e tempo, e o que mudar na próxima.",
    color: "#0369a1",
    needsSeason: false,
    group: "robo",
  },
  "roteiro-artistica": {
    label: "Roteiro da Apresentação",
    short: "Roteiro",
    description: "Cena por cena: robôs, pessoas, música e os quatro recursos, dentro do tempo do manual.",
    color: "#a21caf",
    needsSeason: false,
    group: "competicao",
  },
  "nota-artistica": {
    label: "Nota da Artística",
    short: "Nota",
    description: "As fichas oficiais da Estadual e da Nacional, a nota final e onde ganhar mais pontos.",
    color: "#7e22ce",
    needsSeason: false,
    group: "competicao",
  },
};

/** Temporadas da FLL (diagramas de missões). */
export const NOTEBOOK_SEASONS = PROFILE_SEASONS.fll;

const ALL_SEASONS: NotebookSeason[] = Object.values(PROFILE_SEASONS).flat();

export const COVER_COLORS = ["#cf2a2a", "#1e459f", "#4f7a2a", "#e5a52f", "#494234", "#7c3aed"] as const;

export const isDiagramKind = (v: unknown): v is DiagramKind =>
  typeof v === "string" && (DIAGRAM_KINDS as readonly string[]).includes(v);

// ---------------------------------------------------------------------------
// Dados de cada diagrama (jsonb)
// ---------------------------------------------------------------------------

export type SwotQuadrant = "strengths" | "weaknesses" | "opportunities" | "threats";
export type SwotTextItem = { id: string; text: string };
export type SwotMission = { id: string; name: string; image?: string };

export type DiagramData = {
  estrategia: { layers?: Layer[] };
  "matriz-risco": { riscos?: Risco[] };
  swot: { swot?: Record<SwotQuadrant, SwotTextItem[]> };
  "swot-missoes": { swot?: Record<SwotQuadrant, SwotMission[]> };
  "tabela-missoes": { missions?: Mission[]; columns?: Column[] };
  heatmap: { points?: HeatPoint[]; config?: HeatmapConfig };
  "arena-resgate": { arena?: ArenaProject };
  "mapa-falhas": {
    arena?: ArenaProject;
    arenaSource?: string | null;
    failures?: ResgateFailure[];
    labtest?: LabTestLink[];
  };
  "desafios-resgate": {
    rows?: ChallengeRow[];
    arenaSource?: string | null;
    labtest?: LabTestLink[];
    contributions?: Record<string, ChallengeCounts>;
  };
  "plano-rodada": Partial<RoundPlan>;
  "nota-nacional": Partial<NationalScore>;
  conexoes: Partial<Wiring>;
  programa: Partial<Program>;
  energia: Partial<Energy>;
  pecas: Partial<PartList>;
  decisao: Partial<Decision>;
  evolucao: Partial<Evolution>;
  checklist: Partial<Checklist>;
  saidas: Partial<RunPlan>;
  "autonomo-ftc": Partial<AutoRoute>;
  "partida-ftc": Partial<StrategyPlan>;
  "controles-ftc": Partial<GamepadProfile>;
  "sensores-linha": Partial<SensorSheet>;
  "ajuste-pid": Partial<PidLog>;
  "roteiro-artistica": Partial<Script>;
  "nota-artistica": Partial<ArtScore>;
};

const count = (v: unknown) => (Array.isArray(v) ? v.length : 0);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Resumo curto do conteúdo do diagrama (lista lateral e detalhes). */
export function summarizeDiagram(kind: DiagramKind, raw: unknown): string {
  const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  switch (kind) {
    case "estrategia": {
      const layers = (data.layers as Layer[] | undefined) ?? [];
      const robots = layers.reduce((s, l) => s + count(l.robots), 0);
      const zones = layers.reduce((s, l) => s + count(l.zones), 0);
      return `${plural(layers.length, "camada", "camadas")} · ${plural(robots, "robô", "robôs")} · ${plural(zones, "zona", "zonas")}`;
    }
    case "matriz-risco": {
      const riscos = (data.riscos as Risco[] | undefined) ?? [];
      const criticos = riscos.filter((r) => r.impacto * r.probabilidade >= 15).length;
      return `${plural(riscos.length, "risco", "riscos")} · ${plural(criticos, "crítico", "críticos")}`;
    }
    case "swot":
    case "swot-missoes": {
      const swot = (data.swot as Record<string, unknown[]> | undefined) ?? {};
      const total = Object.values(swot).reduce((s, l) => s + count(l), 0);
      return `${plural(total, "item", "itens")} em 4 quadrantes`;
    }
    case "tabela-missoes": {
      const missions = (data.missions as Mission[] | undefined) ?? [];
      const pts = missions.reduce((s, m) => s + (Number(m.points) || 0), 0);
      return missions.length ? `${plural(missions.length, "missão", "missões")} · ${pts} pts` : "Sem missões carregadas";
    }
    case "heatmap": {
      const points = (data.points as HeatPoint[] | undefined) ?? [];
      return plural(points.length, "ponto marcado", "pontos marcados");
    }
    case "arena-resgate":
      return summarizeArena(data.arena);
    case "desafios-resgate": {
      const links = sanitizeLinks(data.labtest);
      const synced = totalContributions(sanitizeContributions(data.contributions, links));
      const text = summarizeChallenges(data.rows, synced);
      return links.length ? `${text} · ${links.length} do LabTest` : text;
    }
    case "plano-rodada":
      return summarizePlan(data);
    case "nota-nacional":
      return summarizeNational(data);
    case "conexoes":
      return summarizeWiring(data);
    case "programa":
      return summarizeProgram(data);
    case "energia":
      return summarizeEnergy(data);
    case "pecas":
      return summarizeParts(data);
    case "decisao":
      return summarizeDecision(data);
    case "evolucao":
      return summarizeEvolution(data);
    case "checklist":
      return summarizeChecklist(data);
    case "saidas":
      return summarizeRuns(data);
    case "autonomo-ftc":
      return summarizeRoute(data);
    case "partida-ftc":
      return summarizeMatch(data);
    case "controles-ftc":
      return summarizeControls(data);
    case "sensores-linha":
      return summarizeSensors(data);
    case "ajuste-pid":
      return summarizePid(data);
    case "roteiro-artistica":
      return summarizeScript(data);
    case "nota-artistica":
      return summarizeArtScore(data);
    case "mapa-falhas": {
      const links = sanitizeLinks(data.labtest);
      const text = summarizeFailures(data.failures);
      return links.length ? `${text} · ${links.length} do LabTest` : text;
    }
  }
}

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

export type NotebookPhotoDTO = {
  id: string;
  url: string;
  fileName: string;
  contentType: string;
  size: number;
  title: string | null;
  notes: string | null;
  takenAt: string;
  createdAt: string;
};

export type NotebookDiagramDTO = {
  id: string;
  kind: DiagramKind;
  title: string;
  season: string | null;
  summary: string;
  updatedAt: string;
};

export type NotebookStudioDTO = {
  fileName: string;
  size: number;
  uploadedAt: string;
} | null;

/** Competição do usuário, vista pelo QuickBrick. */
export type QuickbrickLeague = {
  id: string;
  code: string;
  name: string;
  /** Tem caderno do robô. Hoje, todas as ligas. */
  supported: boolean;
  /** Perfil do Studio (diagramas e temporadas). `null` = sem suporte. */
  profile: QuickbrickProfile | null;
  /** Relação do usuário com a liga (null = liga do caderno que ele não acompanha mais). */
  relation: "participante" | "interessado" | null;
  /** Temporada informada em Ligas e Competições (texto livre). */
  season: string | null;
};

export type NotebookLeagueDTO = {
  id: string;
  code: string;
  name: string;
  supported: boolean;
  profile: QuickbrickProfile | null;
} | null;

export type NotebookDTO = {
  id: string;
  league: NotebookLeagueDTO;
  name: string;
  robotName: string | null;
  description: string | null;
  season: string | null;
  coverColor: string | null;
  createdAt: string;
  updatedAt: string;
  studio: NotebookStudioDTO;
  tags: TagDTO[];
  milestone: MilestoneDTO | null;
};

export type NotebookCardDTO = NotebookDTO & {
  photoCount: number;
  diagramCount: number;
  coverUrl: string | null;
};

export function seasonName(id: string | null | undefined) {
  return ALL_SEASONS.find((s) => s.id === id)?.name ?? null;
}

/**
 * Tenta casar a temporada livre do usuário com o id usado aqui:
 * "Unearthed 25/26" → `unearthed` (FLL); "2026" ou "OBR 2026" → `obr-2026` (OBR).
 */
export function matchSeason(text: string | null | undefined, profile: QuickbrickProfile | null = "fll"): string | null {
  const t = (text ?? "").toLowerCase();
  const list = seasonsFor(profile);
  if (profile === "geral") {
    const year = /\b(?:20)?(\d\d)\s*[/-]\s*(?:20)?\d\d\b/.exec(t)?.[1] ?? /\b20(\d\d)\b/.exec(t)?.[1];
    return list.find((s) => year && s.id.endsWith(year))?.id ?? null;
  }
  if (profile === "ftc") return /biobuzz|2026|\b26\b/.test(t) ? "ftc-biobuzz" : null;
  if (profile === "obr-resgate" || profile === "obr-artistica") {
    const year = /\b(20\d\d)\b/.exec(t)?.[1];
    return list.find((s) => year && s.id.endsWith(year))?.id ?? null;
  }
  return list.find((s) => t.includes(s.id))?.id ?? null;
}

/** A temporada vale para o perfil? Senão, volta a atual do perfil. */

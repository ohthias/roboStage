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
] as const;
export type DiagramKind = (typeof DIAGRAM_KINDS)[number];

export const DIAGRAM_META: Record<
  DiagramKind,
  { label: string; short: string; description: string; color: string; needsSeason: boolean }
> = {
  estrategia: {
    label: "Estratégia de Mesa",
    short: "Estratégia",
    description: "Rotas, zonas e lançamentos do robô desenhados sobre a mesa.",
    color: "#cf2a2a",
    needsSeason: false,
  },
  "matriz-risco": {
    label: "Matriz de Risco",
    short: "Riscos",
    description: "Impacto × probabilidade dos riscos do robô e das missões.",
    color: "#e5a52f",
    needsSeason: false,
  },
  swot: {
    label: "Matriz SWOT",
    short: "SWOT",
    description: "Forças, fraquezas, oportunidades e ameaças do projeto.",
    color: "#4f7a2a",
    needsSeason: false,
  },
  "swot-missoes": {
    label: "SWOT de Missões",
    short: "SWOT missões",
    description: "As missões da temporada distribuídas nos quadrantes SWOT.",
    color: "#3b82b6",
    needsSeason: true,
  },
  "tabela-missoes": {
    label: "Tabela de Missões",
    short: "Missões",
    description: "Pontuação, dificuldade, tempo e status de cada missão.",
    color: "#1e459f",
    needsSeason: true,
  },
  heatmap: {
    label: "Mapa de Calor",
    short: "Calor",
    description: "Onde o robô passa e pontua com mais frequência na mesa.",
    color: "#d94a2f",
    needsSeason: false,
  },
  "arena-resgate": {
    label: "Arena do Resgate",
    short: "Arena",
    description: "Percurso, perigos e sala de resgate montados no Criador de Arenas, salvos no caderno.",
    color: "#0f7b5f",
    needsSeason: false,
  },
  "mapa-falhas": {
    label: "Mapa de Falhas",
    short: "Falhas",
    description: "Toque no ladrilho onde o robô falhou e veja os pontos fracos do percurso.",
    color: "#c2410c",
    needsSeason: false,
  },
  "desafios-resgate": {
    label: "Tabela de Desafios",
    short: "Desafios",
    description: "Gaps, interseções, rampas, obstáculos e resgate: pontos, taxa de acerto e prioridade.",
    color: "#6d28d9",
    needsSeason: false,
  },
  "plano-rodada": {
    label: "Plano de Rodada",
    short: "Rodada",
    description: "Os 8 minutos repartidos, o procedimento de falha, a sala de resgate e a ficha do capitão para imprimir.",
    color: "#1e459f",
    needsSeason: false,
  },
  "nota-nacional": {
    label: "Nota da Nacional",
    short: "Nota",
    description: "Três rodadas, desafio técnico, pôster e relatório na conta do manual, e onde ainda dá para somar.",
    color: "#7a5a12",
    needsSeason: false,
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
  /** Liberado por completo (FLL Challenge e OBR Resgate). */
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
  if (profile === "obr-resgate") {
    const year = /\b(20\d\d)\b/.exec(t)?.[1];
    return list.find((s) => year && s.id.endsWith(year))?.id ?? null;
  }
  return list.find((s) => t.includes(s.id))?.id ?? null;
}

/** A temporada vale para o perfil? Senão, volta a atual do perfil. */

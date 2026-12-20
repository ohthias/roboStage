/**
 * Tipos e rótulos das estações da Bancada, sem dependências pesadas: o
 * componente do navegador importa daqui (o catálogo de protocolos e os modelos
 * de documento ficam só no servidor, em `league-stations.ts`).
 */
import type { AccessLevel } from "@/features/stagebook/lib/league-features";
import type { IdentityKey } from "@/features/stagebook/leagues/lib/identity";
import type { CompetitionKey } from "@/features/stagebook/leagues/lib/implemented";

export type StationRelation = "equipe" | "participante" | "interessado";

export type StationLeague = {
  id: string;
  code: string;
  name: string;
  relation: StationRelation;
  season?: string | null;
  teamName?: string | null;
};

export type StationKey = IdentityKey | "generic";

/** Nível mostrado na estação: os da liga + "open" para ferramentas abertas a todos. */
export type StationLevel = AccessLevel | "open";

export type StationTool = {
  id: string;
  label: string;
  hint: string;
  /** Null = ainda não liberado (em breve/pausado). */
  href: string | null;
  level: StationLevel;
  /** Selo curto ao lado do nome ("3 de 8 protocolos", "4 modelos"). */
  badge?: string;
  /** Abre fora do painel (páginas públicas da competição). */
  external?: boolean;
};

export type Station = {
  leagueId: string;
  key: StationKey;
  competition: CompetitionKey | null;
  /** "fll/challenge", "obr/rescue"… (Competitivo e CalibraBot). */
  modality: string | null;
  mark: string;
  edition: string;
  name: string;
  relation: StationRelation;
  season: string | null;
  teamName: string | null;
  note: string | null;
  platform: StationTool[];
  arena: StationTool[];
  /** O que fazer primeiro nesta estação. */
  primary: { label: string; href: string };
  /** Quem só acompanha: o que destrava ao marcar participação. */
  upgrade: string | null;
  stats: { tests: number; lastRunAt: string | null; notebooks: number; latestNotebookHref: string | null };
};

export const RELATION_LABEL: Record<StationRelation, string> = {
  equipe: "Liga da equipe",
  participante: "Participo",
  interessado: "Acompanho",
};

export const RELATION_ORDER: Record<StationRelation, number> = { equipe: 0, participante: 1, interessado: 2 };

/** Quantas ferramentas a estação libera (para o resumo da aba). */
export function unlockedCount(station: Station): { unlocked: number; total: number } {
  const tools = [...station.platform, ...station.arena];
  return { unlocked: tools.filter((t) => t.href).length, total: tools.length };
}

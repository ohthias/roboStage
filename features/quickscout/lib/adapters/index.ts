/**
 * Adaptadores por temporada. Cada temporada da FTC tem um formato próprio de
 * detalhamento de pontuação (/scores) e regras próprias de seleção de
 * alianças. O motor analítico só conversa com esta interface: nenhum cálculo
 * fica preso às regras de uma temporada.
 *
 * Temporada nova: crie um adaptador (copie `biobuzz.ts`), registre em
 * `ADAPTERS` e pronto. Sem adaptador, vale o genérico.
 */
import type { AllianceScore } from "../types";
import { biobuzzAdapter } from "./biobuzz";
import { genericAdapter } from "./generic";

export type ScoreDetail = Record<string, unknown>;

export interface SeasonAdapter {
  id: string;
  /** Nome da temporada para exibição. */
  name: string;
  /** Equipes por aliança nas partidas. */
  teamsPerAlliance: number;
  /** Extrai os totais por período do detalhamento de uma aliança. */
  extract(detail: ScoreDetail): Omit<AllianceScore, "total"> & { total?: number };
  /** Quantas alianças disputam os playoffs, dado o número de equipes elegíveis. */
  allianceCount(eligibleTeams: number): number;
  /** Escolhas por aliança além do capitão (na simulação). */
  picksPerAlliance: number;
  /** Observações exibidas junto às análises da temporada. */
  notes: string[];
}

const ADAPTERS: Record<number, SeasonAdapter> = {
  2026: biobuzzAdapter,
};

export function adapterFor(season: number): SeasonAdapter {
  return ADAPTERS[season] ?? genericAdapter;
}

export { genericAdapter, biobuzzAdapter };

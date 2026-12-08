import type { FllAnswer, FllMissionDefinition } from "./fll";
import { scoreFllMission } from "./fll";
import { computePoints } from "@/features/scoring/lib/scores";

/** Inspeção de equipamentos: vale em todo round oficial. */
export const FLL_INSPECTION_ID = "EL";
/** Tokens/discos de precisão restantes no fim do round. */
export const FLL_PRECISION_ID = "PT";
/** Gracious Professionalism: não soma no placar do robô. */
const FLL_GP_ID = "GP";

export type FllRunBreakdown = {
  missionsTotal: number;
  inspectionPoints: number;
  precisionPoints: number;
  total: number;
};

/** Pontos dos discos de precisão restantes, pela tabela da temporada (PT). */
export function fllPrecisionPoints(
  seasonMissions: FllMissionDefinition[],
  remaining: number | null | undefined,
): number {
  const pt = seasonMissions.find((m) => m.id === FLL_PRECISION_ID);
  if (!pt?.type || pt.points == null || remaining == null) return 0;
  return computePoints(
    pt.type as Parameters<typeof computePoints>[0],
    pt.points,
    remaining,
  );
}

/**
 * Placar completo de uma run FLL (missões + inspeção + discos de precisão),
 * com o mesmo motor do pontuador. Usado pela "Run completa", que grava as
 * respostas das missões e os discos, mas não um total pronto como o Round 2:30.
 */
export function computeFllRunBreakdown(
  seasonMissions: FllMissionDefinition[],
  answers: Record<string, FllAnswer> | undefined,
  discsRemaining: number | null | undefined,
): FllRunBreakdown {
  const byId = new Map(seasonMissions.map((m) => [m.id, m]));
  let missionsTotal = 0;
  for (const [id, answer] of Object.entries(answers ?? {})) {
    if (id === FLL_INSPECTION_ID || id === FLL_PRECISION_ID || id === FLL_GP_ID) continue;
    const mission = byId.get(id);
    if (mission) missionsTotal += scoreFllMission(mission, answer);
  }

  const inspection = byId.get(FLL_INSPECTION_ID);
  const inspectionAnswer = answers?.[FLL_INSPECTION_ID];
  const inspectionPoints =
    inspection && inspectionAnswer ? scoreFllMission(inspection, inspectionAnswer) : 0;

  const precisionPoints = fllPrecisionPoints(seasonMissions, discsRemaining);

  return {
    missionsTotal,
    inspectionPoints,
    precisionPoints,
    total: missionsTotal + inspectionPoints + precisionPoints,
  };
}

/**
 * Adaptador genérico: lê os campos de totais que se repetem entre temporadas
 * no /scores da FTC Events API (autoPoints, dcPoints/teleopPoints,
 * endgamePoints, penaltyPointsCommitted/foulPointsCommitted, prePenaltyTotal,
 * totalPoints). Campo ausente fica `undefined` — nunca zero.
 */
import type { ScoreDetail, SeasonAdapter } from "./index";

export function pickNumber(o: ScoreDetail, keys: readonly string[]): number | undefined {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  }
  return undefined;
}

export const KEYS = {
  total: ["totalPoints", "total", "score"],
  auto: ["autoPoints", "autonomousPoints", "auto"],
  teleop: ["dcPoints", "teleopPoints", "driverControlledPoints", "teleOpPoints"],
  endgame: ["endgamePoints", "endGamePoints", "teleopEndgamePoints"],
  /** Faltas cometidas por esta aliança (viram pontos do adversário). */
  foulCommitted: ["penaltyPointsCommitted", "foulPointsCommitted", "penaltyPoints"],
  noFoul: ["prePenaltyTotal", "preFoulTotal", "totalPointsNp"],
} as const;

export function extractTotals(detail: ScoreDetail) {
  const total = pickNumber(detail, KEYS.total);
  const auto = pickNumber(detail, KEYS.auto);
  const teleop = pickNumber(detail, KEYS.teleop);
  const endgame = pickNumber(detail, KEYS.endgame);
  const noFoul = pickNumber(detail, KEYS.noFoul);
  return { total, auto, teleop, endgame, noFoul, foulCommitted: pickNumber(detail, KEYS.foulCommitted) };
}

export const genericAdapter: SeasonAdapter = {
  id: "generic",
  name: "FTC",
  teamsPerAlliance: 2,
  extract(detail) {
    const t = extractTotals(detail);
    return { total: t.total, auto: t.auto, teleop: t.teleop, endgame: t.endgame, noFoul: t.noFoul };
  },
  allianceCount(eligible) {
    if (eligible >= 21) return 4;
    if (eligible >= 4) return 2;
    return 0;
  },
  picksPerAlliance: 2,
  notes: [],
};

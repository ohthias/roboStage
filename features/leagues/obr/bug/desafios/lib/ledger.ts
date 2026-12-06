/**
 * Livro de pontos do percurso (didático): cada perigo pontua uma vez por
 * ladrilho/evento e direção. Gaps e lombadas são agrupados por ladrilho; repetir
 * o mesmo perigo na mesma direção em outra tentativa não soma de novo.
 */
import { HAZARD_POINTS, type HazardKind } from "./rules-2026";

export type Direction = string;

export type HazardEvent = {
  kind: HazardKind;
  /** Para gap e lombada, use o id do LADRILHO (vários gaps no mesmo ladrilho = mesmo id). */
  hazardId: string;
  direction: Direction;
  /** O perigo foi superado conforme o critério (ladrilho seguinte, sentido correto…). */
  success: boolean;
};

export type HazardAward = { key: string; hazardId: string; kind: HazardKind; direction: Direction; points: number };

export type LedgerResult = {
  awards: HazardAward[];
  points: number;
  /** Eventos ignorados (falha ou já pontuado), com o motivo. */
  ignored: { event: HazardEvent; reason: "falha" | "já pontuado" }[];
};

export const awardKey = (e: Pick<HazardEvent, "hazardId" | "direction">) => `${e.hazardId}::${e.direction}`;

export function buildLedger(events: readonly HazardEvent[]): LedgerResult {
  const seen = new Set<string>();
  const awards: HazardAward[] = [];
  const ignored: LedgerResult["ignored"] = [];
  for (const e of events) {
    if (!e.success) {
      ignored.push({ event: e, reason: "falha" });
      continue;
    }
    const key = awardKey(e);
    if (seen.has(key)) {
      ignored.push({ event: e, reason: "já pontuado" });
      continue;
    }
    seen.add(key);
    awards.push({ key, hazardId: e.hazardId, kind: e.kind, direction: e.direction, points: HAZARD_POINTS[e.kind].points });
  }
  return { awards, points: awards.reduce((s, a) => s + a.points, 0), ignored };
}

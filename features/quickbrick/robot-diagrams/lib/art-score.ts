/** Nota da Artística: as fichas oficiais guardadas no caderno. Critérios e pesos vêm da Central da Artística. */
import { cleanPoints, ETAPA_SHEETS, evaluateSheet, finalMax, finalScore, fmtPts, sheetCriteria, SHEETS, type Draft, type SheetId, type SheetSet } from "@/features/leagues/obr/artistica/lib/sheets";
import { ETAPA_LABEL, type Etapa } from "@/features/leagues/obr/artistica/lib/rules";
import { obj, oneOf, text } from "./shared";

export type ArtScore = { etapa: Etapa; sheets: SheetSet; notes: string };
const IDS = Object.keys(SHEETS) as SheetId[];

export function sanitizeArtScore(raw: unknown): ArtScore {
  const d = obj(raw);
  const saved = obj(d.sheets);
  const sheets: SheetSet = {};
  for (const id of IDS) {
    const from = obj(saved[id]);
    const points: Draft["points"] = {};
    // Máximo da Nacional: trocar de etapa não apaga a nota de sustentabilidade; a conta aplica o teto.
    for (const c of sheetCriteria(id, "nacional")) {
      const p = cleanPoints(c, obj(from.points)[c.id]);
      if (p !== null) points[c.id] = p;
    }
    if (Object.keys(points).length || from.belowMinimum === true) sheets[id] = { points, notes: {}, ...(from.belowMinimum === true ? { belowMinimum: true } : {}) };
  }
  return { etapa: oneOf(d.etapa, ["estadual", "nacional"], "estadual"), sheets, notes: text(d.notes, 1000) };
}
export function setPoints(a: ArtScore, sheet: SheetId, criterion: string, value: number | undefined): ArtScore {
  const draft = a.sheets[sheet] ?? { points: {}, notes: {} };
  const points = { ...draft.points };
  if (value === undefined) delete points[criterion];
  else points[criterion] = value;
  return { ...a, sheets: { ...a.sheets, [sheet]: { ...draft, points } } };
}
export const startedSheets = (a: ArtScore) => ETAPA_SHEETS[a.etapa].filter((id) => evaluateSheet(id, a.sheets[id]).filled > 0);
export function summarizeArtScore(raw: unknown): string {
  const a = sanitizeArtScore(raw);
  if (!startedSheets(a).length) return `${ETAPA_LABEL[a.etapa]}, nenhuma nota ainda`;
  return `${ETAPA_LABEL[a.etapa]}, ${fmtPts(finalScore(a.etapa, a.sheets).total)} de ${finalMax(a.etapa)} pontos`;
}

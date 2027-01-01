import { getSubMissionKey, scoreFllMission, type FllAnswer, type FllMissionDefinition } from "./fll";
import { optionIndexes } from "./fll-analysis";
import { FLL_INSPECTION_ID, computeFllRunBreakdown } from "./fll-run-score";

const DISCS = 6;
const ROUND_SECONDS = 150;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const intIn = (v: unknown, max: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.trunc(v))) : 0;

/**
 * Resultado de uma run da FLL pronto para gravar: só os campos conhecidos e o
 * placar refeito com o catálogo da temporada. O navegador manda as respostas;
 * quem soma os pontos é o servidor (como na OBR e na Future Edition).
 */
export function rebuildFllRun(catalog: FllMissionDefinition[], raw: Record<string, unknown>) {
  if (!isObj(raw.answers)) return raw;
  const byId = new Map(catalog.map((m) => [m.id, m]));

  const answers: Record<string, FllAnswer & { missionId: string; order: number; objectiveAnswers: object }> = {};
  for (const [id, value] of Object.entries(raw.answers)) {
    if (!isObj(value)) continue;
    const subs = isObj(value.subAnswers) ? value.subAnswers : {};
    const mission = byId.get(id);
    answers[id] = {
      missionId: id,
      order: typeof value.order === "number" && Number.isFinite(value.order) ? Math.trunc(value.order) : 0,
      value: intIn(value.value, optionIndexes(mission?.type).at(-1) ?? 0),
      subAnswers: Object.fromEntries(
        (mission?.["sub-mission"] ?? []).map((sub, i) => {
          const key = getSubMissionKey(mission!, sub, i);
          return [key, intIn(subs[key], optionIndexes(sub.type).at(-1) ?? 0)];
        }),
      ),
      objectiveAnswers: {},
      ...("firstMarkSeconds" in value
        ? {
            firstMarkSeconds: value.firstMarkSeconds == null ? null : intIn(value.firstMarkSeconds, ROUND_SECONDS),
            markedAfterTime: value.markedAfterTime === true,
          }
        : {}),
    };
  }

  const discs = isObj(raw.precisionDiscs) ? intIn(raw.precisionDiscs.remaining, DISCS) : null;
  const out: Record<string, unknown> = {
    answers,
    missions: Array.isArray(raw.missions) ? raw.missions.filter((id) => typeof id === "string" && id in answers) : Object.keys(answers),
    ...(discs === null ? {} : { precisionDiscs: { total: DISCS, remaining: discs, used: DISCS - discs } }),
  };

  if (isObj(raw.round)) {
    const score = computeFllRunBreakdown(catalog, answers, discs);
    // Testes antigos não têm a inspeção entre as missões: o round manda só os
    // pontos dela, que valem 0 ou o máximo da temporada.
    const inspection = byId.get(FLL_INSPECTION_ID);
    if (inspection && !(FLL_INSPECTION_ID in answers)) {
      const max = scoreFllMission(inspection, { value: 1, subAnswers: {} });
      if (raw.round.inspectionPoints === max) {
        score.inspectionPoints = max;
        score.total += max;
      }
    }
    out.round = {
      ...score,
      ...("seconds" in raw.round
        ? {
            seconds: intIn(raw.round.seconds, ROUND_SECONDS),
            perMission: Object.fromEntries(
              Object.entries(answers).flatMap(([id, a]) => {
                const m = byId.get(id);
                return m && id !== FLL_INSPECTION_ID ? [[id, scoreFllMission(m, a)]] : [];
              }),
            ),
            firstMarks: Object.fromEntries(
              Object.entries(answers).flatMap(([id, a]) =>
                typeof a.firstMarkSeconds === "number"
                  ? [[id, { seconds: a.firstMarkSeconds, afterTime: a.markedAfterTime === true }]]
                  : [],
              ),
            ),
          }
        : {}),
    };
  }
  return out;
}

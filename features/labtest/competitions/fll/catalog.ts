// ---------------------------------------------------------------------------
// Adaptadores dos catálogos oficiais de missões para o LabTest.
//
// - FLL Challenge: `data/leagues/fll/seasons/<temporada>.json` (servido em
//   /api/data/missions/<temporada>), pontuado por `scoreFllMission`, o mesmo
//   motor do pontuador oficial (`computeMissionBreakdown`).
// - FLL Future Edition: `data/leagues/fll/future-edition.json`, pontuado por
//   `scoreObjective` / regra de teto da missão, os mesmos do pontuador da FE.
//
// O LabTest não tem catálogo próprio: na criação do teste ele copia as
// missões escolhidas (snapshot, com hash das regras) para o `config`. Assim
// uma atualização futura dos arquivos não muda a leitura do histórico.
// ---------------------------------------------------------------------------

import { NAVIGATION } from "@/features/leagues/shared/lib/navigation";
import { scoreFllMission, type FllMissionDefinition } from "@/features/labtest/lib/fll";
import { missionMaxPoints } from "@/features/labtest/lib/fll-analysis";
import { maxMissionScore, scoreObjective, type FEMission } from "@/features/labtest/lib/future-edition";
import type { FllMissionAnswer } from "@/features/labtest/core/types";

/** Missão da Challenge como está no JSON da temporada (mais a imagem). */
export type ChallengeMission = FllMissionDefinition & { image?: string };

export type CatalogSnapshot =
  | {
      source: "fll-challenge";
      season: string;
      /** Hash das regras copiadas (identifica a "versão" do catálogo). */
      hash: string;
      takenAt: string;
      missions: ChallengeMission[];
    }
  | {
      source: "fll-future-edition";
      season: string;
      hash: string;
      takenAt: string;
      missions: FEMission[];
    };

/** Temporadas da Challenge na ordem do site (a mais recente primeiro). */
export const CHALLENGE_SEASONS = NAVIGATION.fll.seasons.map((s) => ({ value: s.key, label: `${s.name} (${s.period})` }));

/** Missões que não são do robô (não entram em testes de missão). */
export const NOT_ROBOT_MISSIONS = new Set(["GP", "EL", "PT"]);

/** FNV-1a de 32 bits: hash curto e estável do conteúdo das regras. */
export function rulesHash(value: unknown): string {
  const text = JSON.stringify(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/* -------------------------------------------------------- Challenge */

export function challengeMissionPoints(mission: ChallengeMission, answer: FllMissionAnswer | null | undefined) {
  return answer ? scoreFllMission(mission, { value: answer.value, subAnswers: answer.subAnswers }) : null;
}

export function challengeMissionMax(mission: ChallengeMission): number | null {
  const max = missionMaxPoints(mission);
  return max > 0 ? max : null;
}

/** Resposta coerente com o tipo da missão (switch 0/1 ou opção; range dentro dos limites). */
export function isValidChallengeAnswer(mission: ChallengeMission, answer: FllMissionAnswer) {
  const ok = (type: ChallengeMission["type"], v: number) => {
    if (!Number.isInteger(v) || v < 0) return false;
    if (!type) return v === 0;
    const [kind, ...opts] = type;
    if (kind === "range") {
      const min = Number(opts[0] ?? 0);
      const max = Number(opts[1] ?? 99);
      return v >= min && v <= max;
    }
    const options = opts.filter((o) => typeof o === "string").length;
    return v <= Math.max(1, options - 1);
  };
  if (!ok(mission.type, answer.value)) return false;
  const subs = mission["sub-mission"] ?? [];
  const keys = new Set(subs.map((s, i) => s.id ?? `${mission.id}-sub-${i}`));
  if (Object.keys(answer.subAnswers).some((k) => !keys.has(k))) return false;
  return subs.every((s, i) => {
    const v = answer.subAnswers[s.id ?? `${mission.id}-sub-${i}`];
    return v === undefined || ok(s.type, v);
  });
}

/* ---------------------------------------------------- Future Edition */

export function feMissionPoints(mission: FEMission, values: Record<string, number | boolean | string> | null | undefined) {
  if (!values) return null;
  let score = mission.objectives.reduce((sum, o) => sum + scoreObjective(o, values[o.id]), 0);
  if (mission.maxScore !== undefined) score = Math.min(score, mission.maxScore);
  return score;
}

export function feMissionMax(mission: FEMission): number | null {
  return maxMissionScore(mission);
}

export function isValidFeValues(mission: FEMission, values: Record<string, unknown>) {
  const byId = new Map(mission.objectives.map((o) => [o.id, o]));
  return Object.entries(values).every(([id, v]) => {
    const o = byId.get(id);
    if (!o) return false;
    if (o.type === "toggle") return typeof v === "boolean";
    if (o.type === "counter") {
      return typeof v === "number" && Number.isInteger(v) && v >= (o.min ?? 0) && v <= (o.max ?? 999);
    }
    return typeof v === "string" && (o.options ?? []).some((opt) => opt.id === v);
  });
}

/* ------------------------------------------------------------- comuns */

export function snapshotMission(snapshot: CatalogSnapshot | null | undefined, id: string) {
  return snapshot?.missions.find((m) => m.id === id) ?? null;
}

export function missionLabel(snapshot: CatalogSnapshot | null | undefined, id: string) {
  const m = snapshotMission(snapshot, id);
  if (!m) return id;
  return snapshot!.source === "fll-challenge"
    ? `${(m as ChallengeMission).id} · ${(m as ChallengeMission).name}`
    : `${(m as FEMission).code} · ${(m as FEMission).title}`;
}

export function missionImage(snapshot: CatalogSnapshot | null | undefined, id: string) {
  return (snapshotMission(snapshot, id) as { image?: string } | null)?.image ?? null;
}

/** Pontos de uma missão pelo pontuador da modalidade do snapshot. */
export function scoreSnapshotMission(
  snapshot: CatalogSnapshot,
  missionId: string,
  detail: { answer?: FllMissionAnswer | null; objectives?: Record<string, number | boolean | string> | null },
): number | null {
  const m = snapshotMission(snapshot, missionId);
  if (!m) return null;
  return snapshot.source === "fll-challenge"
    ? challengeMissionPoints(m as ChallengeMission, detail.answer)
    : feMissionPoints(m as FEMission, detail.objectives);
}

export function snapshotMissionMax(snapshot: CatalogSnapshot, missionId: string): number | null {
  const m = snapshotMission(snapshot, missionId);
  if (!m) return null;
  return snapshot.source === "fll-challenge" ? challengeMissionMax(m as ChallengeMission) : feMissionMax(m as FEMission);
}

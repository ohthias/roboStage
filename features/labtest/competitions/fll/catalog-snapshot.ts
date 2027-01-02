// Montagem do snapshot (pura, testável sem o bundle de dados do servidor).

import { ValidationError } from "@/features/stagebook/lib/validation";
import type { FEData } from "@/features/labtest/lib/future-edition";
import type { ProtocolSettings } from "@/features/labtest/core/types";
import { NOT_ROBOT_MISSIONS, rulesHash, type CatalogSnapshot, type ChallengeMission } from "./catalog";

/** Ids escolhidos: `missao` (uma) ou `missoes` (lista ordenada, sem repetição). */
export function chosenMissionIds(settings: ProtocolSettings): string[] {
  const one = settings.missao;
  if (typeof one === "string" && one) return [one];
  const list = settings.missoes;
  if (typeof list === "string" && list) {
    const ids = list.split(",").map((s) => s.trim()).filter(Boolean);
    if (new Set(ids).size !== ids.length) throw new ValidationError("A mesma missão foi escolhida duas vezes.");
    return ids;
  }
  return [];
}

export function buildCatalogSnapshot(
  source: "fll-challenge" | "fll-future-edition",
  settings: ProtocolSettings,
  data: { challenge: Record<string, unknown[]>; futureEdition: FEData },
  now = new Date(),
): CatalogSnapshot | null {
  const ids = chosenMissionIds(settings);
  if (ids.length === 0) return null;
  if (ids.length > 30) throw new ValidationError("Escolha no máximo 30 missões.");

  if (source === "fll-challenge") {
    const season = typeof settings.temporada === "string" ? settings.temporada : "";
    const all = data.challenge[season] as ChallengeMission[] | undefined;
    if (!all) throw new ValidationError("Temporada da FLL não encontrada.");
    const missions = ids.map((id) => {
      const m = all.find((x) => x.id === id);
      if (!m || NOT_ROBOT_MISSIONS.has(id)) throw new ValidationError(`Missão ${id} não existe nesta temporada.`);
      return m;
    });
    return { source, season, hash: rulesHash(missions), takenAt: now.toISOString(), missions };
  }

  const fe = data.futureEdition;
  const missions = ids.map((id) => {
    const m = fe.missions.find((x) => x.id === id);
    if (!m) throw new ValidationError(`Missão ${id} não existe na Future Edition.`);
    return m;
  });
  return { source, season: fe.season, hash: rulesHash(missions), takenAt: now.toISOString(), missions };
}

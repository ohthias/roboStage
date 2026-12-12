/**
 * BIOBUZZ (2026/2027). Totais por período no formato genérico; os campos
 * específicos da temporada seguem os nomes do placar do FTCScout
 * (packages/common/src/logic/descriptors/seasons/BioBuzzDescriptor.ts).
 * Campo que não vier simplesmente não aparece.
 */
import { allianceCountFor } from "@/features/leagues/ftc/lib/biobuzz";
import { extractTotals, pickNumber } from "./generic";
import type { SeasonAdapter } from "./index";

const DETAILS: { key: string; label: string; keys: string[] }[] = [
  { key: "autoTips", label: "TIPs no AUTO", keys: ["autoHiveTips"] },
  { key: "teleopTips", label: "TIPs no TELEOP", keys: ["dcHiveTips"] },
  { key: "hive", label: "Pontos na HIVE (TELEOP)", keys: ["dcHivePoints"] },
  { key: "flower", label: "Pontos em FLOWERS", keys: ["dcFlowerPoints"] },
  { key: "garden", label: "Pontos no GARDEN", keys: ["dcGardenPoints"] },
  { key: "leavePoints", label: "Pontos de LEAVE", keys: ["autoLeavePoints"] },
  { key: "parkPoints", label: "Pontos de PARK", keys: ["dcParkPoints", "autoParkPoints"] },
];

export const biobuzzAdapter: SeasonAdapter = {
  id: "biobuzz-2026",
  name: "BIOBUZZ",
  teamsPerAlliance: 2,
  extract(detail) {
    const t = extractTotals(detail);
    const details = DETAILS.flatMap((d) => {
      const value = pickNumber(detail, d.keys);
      return value === undefined ? [] : [{ key: d.key, label: d.label, value }];
    });
    return {
      total: t.total,
      auto: t.auto,
      teleop: t.teleop,
      endgame: t.endgame,
      noFoul: t.noFoul,
      details: details.length ? details : undefined,
    };
  },
  // Competition Manual BIOBUZZ, tabela 13-2 (mesma regra usada no resto do RoboStage).
  allianceCount: allianceCountFor,
  picksPerAlliance: 1,
  notes: ["Alianças de 2 equipes: a contribuição individual é estimada com poucas partidas por equipe."],
};

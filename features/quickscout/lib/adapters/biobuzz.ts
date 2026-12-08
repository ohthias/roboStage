/**
 * BIOBUZZ (2026/2027). Os totais por período seguem o formato genérico do
 * /scores; os campos específicos da temporada (TIPs, CELL, FLOWERS, GARDEN,
 * PARK) são lidos se existirem, com os nomes candidatos abaixo.
 *
 * PENDENTE: conferir os nomes exatos dos campos do ScoreDetail de 2026 na
 * documentação OpenAPI oficial assim que a FIRST publicar o modelo da
 * temporada. Campo que não vier simplesmente não aparece.
 */
import { allianceCountFor } from "@/features/leagues/ftc/lib/biobuzz";
import { extractTotals, pickNumber } from "./generic";
import type { SeasonAdapter } from "./index";

const DETAILS: { key: string; label: string; keys: string[] }[] = [
  { key: "autoTips", label: "TIPs no AUTO", keys: ["autoTips", "autoTipCount"] },
  { key: "teleopTips", label: "TIPs no TELEOP", keys: ["teleopTips", "dcTips", "teleopTipCount"] },
  { key: "cell", label: "Elementos na CELL", keys: ["cellCount", "teleopCell", "cell"] },
  { key: "flower", label: "Elementos em FLOWERS", keys: ["flowerCount", "teleopFlower", "flower"] },
  { key: "garden", label: "Elementos no GARDEN", keys: ["gardenCount", "teleopGarden", "garden"] },
  { key: "leavePoints", label: "Pontos de LEAVE", keys: ["autoLeavePoints", "leavePoints"] },
  { key: "parkPoints", label: "Pontos de PARK", keys: ["parkPoints", "teleopParkPoints"] },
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

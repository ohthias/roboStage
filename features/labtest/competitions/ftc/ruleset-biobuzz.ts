// ---------------------------------------------------------------------------
// Regulamento BIOBUZZ (FTC 2026/2027) para a Simulação de partida.
// Não repete regra nenhuma: fases vêm de MATCH_TIMING e a pontuação de
// `scoreAlliance`, os mesmos usados pelo Pontuador e pelos Timers da FTC.
// Nova temporada = novo arquivo de regulamento, sem tocar no LabTest Core.
// ---------------------------------------------------------------------------

import { MATCH_TIMING, POINTS, SEASON, scoreAlliance } from "@/features/leagues/ftc/lib/biobuzz";
import type { RulesetDefinition } from "@/features/labtest/core/types";

const n = (v: number | boolean | undefined) => (typeof v === "number" ? v : 0);

export const BIOBUZZ_RULESET: RulesetDefinition = {
  id: "ftc.biobuzz",
  competition: "ftc",
  name: SEASON.name,
  season: SEASON.period,
  version: 1,
  reference: SEASON.manualHtmlUrl,
  phases: [
    { id: "auto", label: "AUTO", durationSec: MATCH_TIMING.auto },
    { id: "transition", label: "Transição", durationSec: MATCH_TIMING.transition },
    { id: "teleop", label: "TELEOP", durationSec: MATCH_TIMING.teleop },
  ],
  elements: [
    { key: "auto_leave", label: "LEAVE (robôs)", phase: "auto", type: "counter", max: 2 },
    { key: "auto_park", label: "PARK no fim do AUTO (robôs)", phase: "auto", type: "counter", max: 2 },
    { key: "auto_tips", label: "TIPs no AUTO", phase: "auto", type: "counter", max: 99 },
    { key: "teleop_tips", label: "TIPs no TELEOP", phase: "teleop", type: "counter", max: 99 },
    { key: "cell", label: "Elementos na CELL", phase: "teleop", type: "counter", max: 99 },
    { key: "flowers_owned", label: "FLOWERS possuídas", phase: "teleop", type: "counter", max: 4 },
    { key: "flower_elements", label: "Elementos nas FLOWERS", phase: "teleop", type: "counter", max: 99 },
    { key: "bottom_nectar", label: "Bônus de NECTAR mais baixo", phase: "teleop", type: "counter", max: 4 },
    { key: "garden", label: "Elementos no GARDEN", phase: "teleop", type: "counter", max: 99 },
    { key: "teleop_park", label: "PARK no fim (robôs)", phase: "teleop", type: "counter", max: 2 },
    {
      key: "minor_fouls",
      label: "Faltas menores cometidas",
      phase: "teleop",
      type: "counter",
      max: 99,
      penalty: true,
      description: `Cada uma vale ${POINTS.foul.minor} pontos para a aliança adversária.`,
    },
    {
      key: "major_fouls",
      label: "Faltas maiores cometidas",
      phase: "teleop",
      type: "counter",
      max: 99,
      penalty: true,
      description: `Cada uma vale ${POINTS.foul.major} pontos para a aliança adversária.`,
    },
  ],
  score(e) {
    const result = scoreAlliance({
      auto: { leave: n(e.auto_leave), park: n(e.auto_park), tips: n(e.auto_tips) },
      teleop: {
        tips: n(e.teleop_tips),
        cell: n(e.cell),
        flowersOwned: n(e.flowers_owned),
        flowerElements: n(e.flower_elements),
        bottomNectar: n(e.bottom_nectar),
        garden: n(e.garden),
        park: n(e.teleop_park),
      },
    });
    return {
      total: result.total,
      byPhase: { auto: result.auto, teleop: result.teleop },
      penalties: n(e.minor_fouls) * POINTS.foul.minor + n(e.major_fouls) * POINTS.foul.major,
      extras: {
        tips: result.tips,
        swarm: result.swarm,
        rpBonus: result.rp.bonus,
      },
    };
  },
};

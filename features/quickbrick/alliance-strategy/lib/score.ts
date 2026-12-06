/**
 * Pontuação estimada. Nada de contas novas: as metas por robô e por fase
 * viram o `StrategyPlan` do montador da FTC (lib/strategy.ts), que usa a
 * tabela de pontos de biobuzz.ts. A pontuação vem SÓ das metas declaradas —
 * nunca da posição dos robôs na arena.
 */
import { POINTS, autoPoints, teleopPoints, type StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import {
  blankRobot,
  briefing as strategyBriefing,
  planWarnings,
  scorePlan,
  type PlanWarning,
  type RobotPlan,
  type StrategyPlan,
} from "@/features/leagues/ftc/lib/strategy";
import type { AllianceScore } from "@/features/leagues/ftc/lib/biobuzz";
import type { AlliancePlan, PhaseGoals, RobotEl, Scenario } from "../types";
import { PHASE_KEYS, emptyGoals } from "./model";

const goalsOf = (s: Scenario, phase: StrategyPhaseKey, robotId: string): PhaseGoals => ({
  ...emptyGoals(),
  ...(s.phases[phase].goals[robotId] ?? {}),
});

const sumTeleop = (s: Scenario, robotId: string, key: "tips" | "cell" | "flower" | "bottomNectar" | "garden") =>
  PHASE_KEYS.filter((k) => k !== "auto" && k !== "transition").reduce((n, k) => n + (goalsOf(s, k, robotId)[key] || 0), 0);

export function robotToPlan(s: Scenario, robot: RobotEl): RobotPlan {
  const auto = goalsOf(s, "auto", robot.id);
  return {
    ...blankRobot(robot.team),
    autoLeave: auto.leave,
    autoPark: auto.autoPark,
    autoTips: auto.autoTips,
    roles: {
      cycles: s.phases.cycles.roles[robot.id] ?? "idle",
      flowers: s.phases.flowers.roles[robot.id] ?? "idle",
      final: s.phases.final.roles[robot.id] ?? "idle",
    },
    tips: sumTeleop(s, robot.id, "tips"),
    cell: sumTeleop(s, robot.id, "cell"),
    flower: sumTeleop(s, robot.id, "flower"),
    bottomNectar: sumTeleop(s, robot.id, "bottomNectar"),
    garden: sumTeleop(s, robot.id, "garden"),
    park: goalsOf(s, "final", robot.id).park,
  };
}

/** Plano no formato do montador clássico (para pontuação, avisos e briefing). */
export function toStrategyPlan(plan: AlliancePlan, s: Scenario): StrategyPlan {
  const allies = s.robots.filter((r) => r.side === "ally");
  const a = allies[0] ? robotToPlan(s, allies[0]) : blankRobot();
  const b = allies[1] ? robotToPlan(s, allies[1]) : blankRobot();
  return {
    id: s.id,
    name: plan.name,
    match: plan.match,
    alliance: plan.alliance,
    robots: [a, b],
    flowersOwned: plan.flowersOwned,
    pollenPerFlower: plan.pollenPerFlower,
    opponent: plan.opponent ?? undefined,
    notes: plan.notes,
    updatedAt: plan.updatedAt,
  };
}

export type PlanEstimate = {
  score: AllianceScore;
  warnings: PlanWarning[];
  /** pontos por fase (só metas dos robôs; o POLLEN que já está nas FLOWERS fica em `allianceExtra`) */
  byPhase: Record<StrategyPhaseKey, number>;
  /** contribuição individual de cada robô aliado */
  byRobot: { robotId: string; auto: number; teleop: number; total: number }[];
  /** POLLEN original dentro das FLOWERS possuídas (vale para a aliança) */
  allianceExtra: number;
};

/** Pontos das metas de um robô numa fase (mesma tabela do manual). */
export function phaseGoalPoints(goals: PhaseGoals, phase: StrategyPhaseKey, flowersOwned: number) {
  if (phase === "auto") return autoPoints({ leave: Number(goals.leave), park: Number(goals.autoPark), tips: goals.autoTips });
  if (phase === "transition") return 0;
  return teleopPoints({
    tips: goals.tips,
    cell: goals.cell,
    flowersOwned,
    flowerElements: goals.flower,
    bottomNectar: goals.bottomNectar,
    garden: goals.garden,
    park: Number(goals.park),
  });
}

export function estimate(plan: AlliancePlan, s: Scenario): PlanEstimate {
  const sp = toStrategyPlan(plan, s);
  const score = scorePlan(sp);
  const allies = s.robots.filter((r) => r.side === "ally");
  const byPhase = Object.fromEntries(PHASE_KEYS.map((k) => [k, 0])) as Record<StrategyPhaseKey, number>;
  const byRobot = allies.map((r) => {
    let auto = 0;
    let teleop = 0;
    for (const k of PHASE_KEYS) {
      const pts = phaseGoalPoints(goalsOf(s, k, r.id), k, plan.flowersOwned);
      byPhase[k] += pts;
      if (k === "auto") auto += pts;
      else teleop += pts;
    }
    return { robotId: r.id, auto, teleop, total: auto + teleop };
  });
  const owned = Math.max(0, Math.min(4, plan.flowersOwned));
  const allianceExtra = owned > 0 ? owned * Math.min(4, Math.max(0, plan.pollenPerFlower)) * POINTS.teleop.flower : 0;
  return { score, warnings: planWarnings(sp), byPhase, byRobot, allianceExtra };
}

export const briefingText = (plan: AlliancePlan, s: Scenario) => strategyBriefing(toStrategyPlan(plan, s));

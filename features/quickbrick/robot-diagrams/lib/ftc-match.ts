/** Plano de Partida (FTC): os dois robôs da aliança. Contas e avisos são os do montador de /ftc/estrategia. */
import { FIELD_COUNTS } from "@/features/leagues/ftc/lib/biobuzz";
import { blankRobot, PHASES, planWarnings, ROLES, scorePlan, type PhaseKey, type RobotPlan, type Role, type StrategyPlan } from "@/features/leagues/ftc/lib/strategy";
import { num, obj, oneOf, text, type Issue } from "./shared";

const ROLE_IDS = Object.keys(ROLES) as Role[];
const whole = (v: unknown, max: number, fallback = 0) => Math.round(num(v, 0, max, fallback));
function robot(raw: unknown, base: RobotPlan): RobotPlan {
  const r = obj(raw);
  const roles = obj(r.roles);
  const flag = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
  return {
    team: text(r.team, 40),
    autoLeave: flag(r.autoLeave, base.autoLeave),
    autoPark: flag(r.autoPark, base.autoPark),
    autoTips: whole(r.autoTips, 9, base.autoTips),
    roles: Object.fromEntries(PHASES.map((p) => [p.key, oneOf(roles[p.key], ROLE_IDS, base.roles[p.key])])) as Record<PhaseKey, Role>,
    tips: whole(r.tips, 20, base.tips),
    cell: whole(r.cell, 40, base.cell),
    flower: whole(r.flower, 40, base.flower),
    bottomNectar: whole(r.bottomNectar, FIELD_COUNTS.flowers, base.bottomNectar),
    garden: whole(r.garden, 40, base.garden),
    park: flag(r.park, base.park),
  };
}
export function sanitizeMatch(raw: unknown): StrategyPlan {
  const d = obj(raw);
  const list = Array.isArray(d.robots) ? d.robots : [];
  return {
    id: "",
    name: "",
    match: text(d.match, 20),
    alliance: oneOf(d.alliance, ["red", "blue"], "red"),
    robots: [robot(list[0], blankRobot()), robot(list[1], { ...blankRobot(), roles: { cycles: "feed", flowers: "flower", final: "park" }, tips: 0 })],
    flowersOwned: whole(d.flowersOwned, FIELD_COUNTS.flowers, 1),
    pollenPerFlower: whole(d.pollenPerFlower, 4, 2),
    ...(typeof d.opponent === "number" ? { opponent: whole(d.opponent, 999) } : {}),
    notes: text(d.notes, 1000),
    updatedAt: 0,
  };
}
export const robotName = (p: StrategyPlan, i: number) => p.robots[i].team.trim() || `Robô ${i + 1}`;
export const matchIssues = (p: StrategyPlan): Issue[] => planWarnings(p).map((w, i) => ({ id: `w${i}`, level: "warning", text: w.text }));
export const bonusNames = (p: StrategyPlan) => {
  const { rp } = scorePlan(p);
  return [rp.swarm && "SWARM", rp.pollinator1 && "POLLINATOR 1", rp.pollinator2 && "POLLINATOR 2"].filter(Boolean) as string[];
};
export function summarizeMatch(raw: unknown): string {
  const p = sanitizeMatch(raw);
  const s = scorePlan(p);
  return `${p.match ? `Partida ${p.match}, ` : ""}${s.total} pontos estimados, ${s.rp.bonus} RP de bônus`;
}

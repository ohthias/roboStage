/**
 * Construtores e operações puras do plano (sem React). Toda alteração devolve
 * um objeto novo, para o histórico de desfazer funcionar por referência.
 */
import { FIELD_GEOMETRY, type Alliance } from "@/features/leagues/ftc/lib/arena";
import { STRATEGY_PHASES, type StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import { ROLES, type Role } from "@/features/leagues/ftc/lib/strategy";
import type { AlliancePlan, PhaseData, PhaseGoals, Pose, RobotEl, Scenario, Vec } from "../types";

export const PHASE_KEYS = STRATEGY_PHASES.map((p) => p.key) as StrategyPhaseKey[];

export const phaseInfo = (key: StrategyPhaseKey) => STRATEGY_PHASES.find((p) => p.key === key) ?? STRATEGY_PHASES[0];

export const uid = (prefix = "e") => `${prefix}${Math.random().toString(36).slice(2, 9)}`;

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));

export const clampVec = (p: Vec): Vec => ({ x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) });

export const ALLY_COLORS = ["#f59e0b", "#10b981"] as const;
export const OPPONENT_COLORS = ["#a855f7", "#64748b"] as const;
export const ALLIANCE_HEX: Record<Alliance, string> = { red: "#ef4444", blue: "#3b82f6" };
export const other = (a: Alliance): Alliance => (a === "red" ? "blue" : "red");

export const emptyGoals = (): PhaseGoals => ({
  leave: false,
  autoPark: false,
  autoTips: 0,
  tips: 0,
  cell: 0,
  flower: 0,
  bottomNectar: 0,
  garden: 0,
  park: false,
});

/** Função padrão de cada robô em cada fase (o AUTO e a troca usam "idle"). */
const defaultRole = (phase: StrategyPhaseKey, index: number): Role => {
  if (phase === "cycles") return index === 0 ? "hive" : "feed";
  if (phase === "flowers") return "flower";
  if (phase === "final") return "park";
  return "idle";
};

export const emptyPhase = (): PhaseData => ({
  poses: {},
  roles: {},
  duties: {},
  goals: {},
  paths: [],
  objectives: [],
  cycles: [],
  regions: [],
  drawings: [],
  notes: [],
});

export function makeRobot(side: RobotEl["side"], index: number, team = ""): RobotEl {
  return {
    id: `${side === "ally" ? "r" : "o"}${index + 1}`,
    side,
    team,
    name: "",
    color: side === "ally" ? ALLY_COLORS[index % 2] : OPPONENT_COLORS[index % 2],
    w: FIELD_GEOMETRY.robotInches,
    h: FIELD_GEOMETRY.robotInches,
    notes: "",
  };
}

export const robotAlliance = (r: RobotEl, plan: Pick<AlliancePlan, "alliance">): Alliance =>
  r.side === "ally" ? plan.alliance : other(plan.alliance);

export function startPose(alliance: Alliance, index: number): Pose {
  const s = FIELD_GEOMETRY.starts[alliance][index % 2];
  return { x: s.x, y: s.y, theta: s.theta };
}

export function newScenario(alliance: Alliance, name = "Estratégia principal", teams: [string, string] = ["", ""]): Scenario {
  const robots = [makeRobot("ally", 0, teams[0]), makeRobot("ally", 1, teams[1])];
  const phases = {} as Scenario["phases"];
  for (const key of PHASE_KEYS) {
    const ph = emptyPhase();
    robots.forEach((r, i) => {
      ph.poses[r.id] = startPose(alliance, i);
      ph.roles[r.id] = defaultRole(key, i);
      ph.duties[r.id] = "";
      ph.goals[r.id] = emptyGoals();
    });
    phases[key] = ph;
  }
  // metas de partida: LEAVE + PARK no AUTO, PARK no fim
  for (const r of robots) {
    phases.auto.goals[r.id] = { ...emptyGoals(), leave: true, autoPark: true };
    phases.final.goals[r.id] = { ...emptyGoals(), park: true };
  }
  return { id: uid("s"), name, robots, phases };
}

export function newPlan(alliance: Alliance = "red", teams: [string, string] = ["", ""]): AlliancePlan {
  const s = newScenario(alliance, "Estratégia principal", teams);
  return {
    v: 1,
    name: "Nova estratégia",
    match: "",
    alliance,
    scenarios: [s],
    activeScenario: s.id,
    flowersOwned: 1,
    pollenPerFlower: 2,
    opponent: null,
    notes: "",
    updatedAt: Date.now(),
  };
}

export const activeScenario = (plan: AlliancePlan): Scenario =>
  plan.scenarios.find((s) => s.id === plan.activeScenario) ?? plan.scenarios[0];

export function updateScenario(plan: AlliancePlan, fn: (s: Scenario) => Scenario): AlliancePlan {
  const cur = activeScenario(plan);
  return { ...plan, scenarios: plan.scenarios.map((s) => (s.id === cur.id ? fn(s) : s)), updatedAt: Date.now() };
}

export function updatePhase(plan: AlliancePlan, phase: StrategyPhaseKey, fn: (p: PhaseData) => PhaseData): AlliancePlan {
  return updateScenario(plan, (s) => ({ ...s, phases: { ...s.phases, [phase]: fn(s.phases[phase]) } }));
}

/** Pose do robô na fase (cai para a fase anterior e depois para a largada). */
export function poseOf(s: Scenario, phase: StrategyPhaseKey, robotId: string, alliance: Alliance): Pose {
  const idx = PHASE_KEYS.indexOf(phase);
  for (let i = idx; i >= 0; i--) {
    const p = s.phases[PHASE_KEYS[i]].poses[robotId];
    if (p) return p;
  }
  const robot = s.robots.find((r) => r.id === robotId);
  const index = robot ? s.robots.filter((r) => r.side === robot.side).indexOf(robot) : 0;
  return startPose(robot?.side === "opponent" ? other(alliance) : alliance, index);
}

/** Onde o robô termina a fase: último ponto da trajetória, ou a pose. */
export function endPose(s: Scenario, phase: StrategyPhaseKey, robotId: string, alliance: Alliance): Pose {
  const start = poseOf(s, phase, robotId, alliance);
  const path = s.phases[phase].paths.find((p) => p.robotId === robotId);
  if (!path || path.points.length < 2) return start;
  const a = path.points[path.points.length - 2];
  const b = path.points[path.points.length - 1];
  const theta = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return { x: b.x, y: b.y, theta: Number.isFinite(theta) ? theta : start.theta };
}

/** Copia a posição final de cada robô para o início da fase seguinte. */
export function carryPosesForward(plan: AlliancePlan, phase: StrategyPhaseKey): AlliancePlan {
  const idx = PHASE_KEYS.indexOf(phase);
  const next = PHASE_KEYS[idx + 1];
  if (!next) return plan;
  const s = activeScenario(plan);
  const poses: Record<string, Pose> = {};
  for (const r of s.robots) poses[r.id] = endPose(s, phase, r.id, plan.alliance);
  return updatePhase(plan, next, (p) => ({ ...p, poses: { ...p.poses, ...poses } }));
}

/** Duplica o conteúdo de uma fase em outra (novos ids para os elementos). */
export function copyPhaseInto(plan: AlliancePlan, from: StrategyPhaseKey, to: StrategyPhaseKey): AlliancePlan {
  if (from === to) return plan;
  const src = activeScenario(plan).phases[from];
  const reId = <T extends { id: string }>(xs: T[]) => xs.map((x) => ({ ...structuredClone(x), id: uid() }));
  const copy: PhaseData = {
    poses: structuredClone(src.poses),
    roles: { ...src.roles },
    duties: { ...src.duties },
    goals: structuredClone(src.goals),
    paths: reId(src.paths),
    objectives: reId(src.objectives),
    cycles: reId(src.cycles),
    regions: reId(src.regions),
    drawings: reId(src.drawings),
    notes: reId(src.notes),
  };
  return updatePhase(plan, to, () => copy);
}

export function duplicateScenario(plan: AlliancePlan, id: string, name?: string): AlliancePlan {
  const src = plan.scenarios.find((s) => s.id === id);
  if (!src) return plan;
  const copy: Scenario = { ...structuredClone(src), id: uid("s"), name: name ?? `${src.name} (cópia)` };
  return { ...plan, scenarios: [...plan.scenarios, copy], activeScenario: copy.id, updatedAt: Date.now() };
}

export function addOpponent(plan: AlliancePlan): AlliancePlan {
  const s = activeScenario(plan);
  const opp = s.robots.filter((r) => r.side === "opponent");
  if (opp.length >= 2) return plan;
  const index = opp.some((r) => r.id === "o1") ? 1 : 0;
  const robot = makeRobot("opponent", index);
  const pose = startPose(other(plan.alliance), index);
  return updateScenario(plan, (sc) => {
    const phases = { ...sc.phases };
    for (const k of PHASE_KEYS) {
      phases[k] = {
        ...phases[k],
        poses: { ...phases[k].poses, [robot.id]: pose },
        roles: { ...phases[k].roles, [robot.id]: "idle" },
      };
    }
    return { ...sc, robots: [...sc.robots, robot], phases };
  });
}

/** Remove um robô adversário e tudo que está ligado a ele. */
export function removeRobot(plan: AlliancePlan, robotId: string): AlliancePlan {
  return updateScenario(plan, (sc) => {
    const robot = sc.robots.find((r) => r.id === robotId);
    if (!robot || robot.side === "ally") return sc;
    const phases = { ...sc.phases };
    for (const k of PHASE_KEYS) {
      const p = phases[k];
      const omit = <T,>(rec: Record<string, T>) => Object.fromEntries(Object.entries(rec).filter(([key]) => key !== robotId));
      phases[k] = {
        ...p,
        poses: omit(p.poses),
        roles: omit(p.roles),
        duties: omit(p.duties),
        goals: omit(p.goals),
        paths: p.paths.filter((x) => x.robotId !== robotId),
        objectives: p.objectives.map((x) => (x.robotId === robotId ? { ...x, robotId: null } : x)),
        cycles: p.cycles.map((x) => (x.robotId === robotId ? { ...x, robotId: null } : x)),
        regions: p.regions.map((x) => (x.robotId === robotId ? { ...x, robotId: null } : x)),
      };
    }
    return { ...sc, robots: sc.robots.filter((r) => r.id !== robotId), phases };
  });
}

/**
 * Troca a cor da aliança. Os elementos são espelhados (rotação de 180°), para
 * que o plano continue fazendo sentido do outro lado do campo.
 */
export function switchAlliance(plan: AlliancePlan, alliance: Alliance): AlliancePlan {
  if (plan.alliance === alliance) return plan;
  const m = (p: Vec): Vec => ({ x: 1 - p.x, y: 1 - p.y });
  const scenarios = plan.scenarios.map((sc) => {
    const phases = {} as Scenario["phases"];
    for (const k of PHASE_KEYS) {
      const p = sc.phases[k];
      phases[k] = {
        ...p,
        poses: Object.fromEntries(Object.entries(p.poses).map(([id, pose]) => [id, { ...m(pose), theta: pose.theta + 180 }])),
        paths: p.paths.map((x) => ({ ...x, points: x.points.map(m) })),
        objectives: p.objectives.map((x) => ({ ...x, pos: m(x.pos) })),
        cycles: p.cycles.map((x) => ({ ...x, a: m(x.a), b: m(x.b) })),
        regions: p.regions.map((x) => ({ ...x, x: 1 - x.x - x.w, y: 1 - x.y - x.h })),
        drawings: p.drawings.map((x) => ({ ...x, points: x.points.map(m) })),
        notes: p.notes.map((x) => ({ ...x, pos: m(x.pos) })),
      };
    }
    return { ...sc, phases };
  });
  return { ...plan, alliance, scenarios, updatedAt: Date.now() };
}

export const robotLabel = (r: RobotEl, index?: number) =>
  r.team ? `#${r.team}` : r.name || (r.side === "ally" ? `Robô ${index != null ? index + 1 : r.id.slice(1)}` : `Adv. ${r.id.slice(1)}`);

export const normAngle = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Rótulo curto da função ("Livre" quando não há função). */
export const roleShort = (role: Role | undefined) => (!role || role === "idle" ? "Livre" : ROLES[role].short);

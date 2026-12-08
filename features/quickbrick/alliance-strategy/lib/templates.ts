/**
 * Modelos visuais editáveis. Funções e metas vêm dos presets do montador da
 * FTC (applyPreset em lib/strategy.ts); aqui só se acrescenta o desenho na
 * arena: posições, trajetórias, ciclos, objetivos e regiões. Tudo é escrito
 * no referencial da aliança vermelha e espelhado para a azul.
 */
import { FIELD_GEOMETRY, mirrorPoint, type Alliance } from "@/features/leagues/ftc/lib/arena";
import type { StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import { applyPreset, newPlan as newStrategyPlan, type PresetKey, type RobotPlan } from "@/features/leagues/ftc/lib/strategy";
import type { AlliancePlan, ObjectiveKind, PhaseGoals, Scenario, Vec } from "../types";
import { PHASE_KEYS, emptyGoals, emptyPhase, newScenario, uid } from "./model";
import { suggestDuration } from "./playback";

export type TemplateKey = "balanced" | "offensive" | "sectorized" | "cooperative" | "custom";

export const TEMPLATES: { key: TemplateKey; label: string; description: string }[] = [
  { key: "balanced", label: "Equilibrada", description: "Um robô vira a HIVE, o outro abastece e enche o GARDEN. PARK garantido dos dois." },
  { key: "offensive", label: "Ofensiva", description: "Os dois priorizam TIPs na HIVE para buscar os dois RP POLLINATOR." },
  { key: "sectorized", label: "Setorizada", description: "Arena dividida em dois setores: cada robô tem seu lado de coleta e suas FLOWERS." },
  { key: "cooperative", label: "Cooperativa", description: "Ações complementares: um lança, o outro prepara o NECTAR e fecha as FLOWERS no último minuto." },
  { key: "custom", label: "Personalizada", description: "Arena em branco, só os dois robôs na largada." },
];

const PRESET_OF: Record<Exclude<TemplateKey, "custom">, PresetKey> = {
  balanced: "safe",
  offensive: "tips",
  sectorized: "tips",
  cooperative: "flowers",
};

/** Divide as metas do RobotPlan (partida inteira) entre as fases. */
function spreadGoals(r: RobotPlan): Record<StrategyPhaseKey, PhaseGoals> {
  const g = Object.fromEntries(PHASE_KEYS.map((k) => [k, emptyGoals()])) as Record<StrategyPhaseKey, PhaseGoals>;
  g.auto = { ...g.auto, leave: r.autoLeave, autoPark: r.autoPark, autoTips: r.autoTips };
  const cycleTips = Math.ceil(r.tips * 0.6);
  g.cycles.tips = cycleTips;
  g.flowers.tips = r.tips - cycleTips;
  g.flowers.flower = r.roles.final === "flower" ? Math.ceil(r.flower / 2) : r.flower;
  g.final.flower = r.flower - g.flowers.flower;
  g.flowers.bottomNectar = r.bottomNectar;
  if (r.roles.final === "garden") g.final.garden = r.garden;
  else if (r.roles.flowers === "garden") g.flowers.garden = r.garden;
  else g.cycles.garden = r.garden;
  g.final.cell = r.cell;
  g.final.park = r.park;
  return g;
}

type Draw = {
  path?: Vec[];
  cycle?: { a: Vec; b: Vec; reps: number; label: string };
  objectives?: { pos: Vec; label: string; kind: ObjectiveKind; priority: 1 | 2 | 3 }[];
  region?: { x: number; y: number; w: number; h: number; label: string };
  duty?: string;
};
type Layout = Partial<Record<StrategyPhaseKey, [Draw, Draw]>>;

/* pontos de referência (aliança vermelha embaixo) */
const LAUNCH = { x: 0.47, y: 0.73 };
const LAUNCH_B = { x: 0.6, y: 0.74 };
const FLOWER_L = { x: 0.06, y: 4 / 6 };
const FLOWER_B = { x: 4 / 6, y: 0.94 };
const FLOWER_T = { x: 2 / 6, y: 0.06 };
const FLOWER_R = { x: 0.94, y: 2 / 6 };
const GARDEN = { x: 0.965, y: 0.92 };
const PARK_A = { x: 0.17, y: 0.955 };
const PARK_B = { x: 0.33, y: 0.955 };
const S0 = FIELD_GEOMETRY.starts.red[0];
const S1 = FIELD_GEOMETRY.starts.red[1];

const LAYOUTS: Record<Exclude<TemplateKey, "custom">, Layout> = {
  balanced: {
    auto: [
      { path: [S0, { x: 0.45, y: 0.8 }, LAUNCH, PARK_A], objectives: [{ pos: { x: 0.47, y: 0.66 }, label: "TIP no AUTO", kind: "score", priority: 1 }], duty: "LEAVE, lançar o pré-carregado e estacionar." },
      { path: [S1, { x: 0.72, y: 0.82 }, { x: 0.45, y: 0.9 }, PARK_B], duty: "LEAVE e PARK no LOADING ZONE." },
    ],
    cycles: [
      { cycle: { a: FLOWER_L, b: LAUNCH, reps: 4, label: "FLOWER → HIVE" }, objectives: [{ pos: { x: 0.47, y: 0.66 }, label: "Virar a HIVE", kind: "score", priority: 1 }], duty: "Ciclos: POLLEN da FLOWER esquerda para a HIVE." },
      { path: [PARK_B, { x: 0.7, y: 0.86 }, GARDEN], objectives: [{ pos: GARDEN, label: "GARDEN", kind: "score", priority: 2 }], duty: "Recolhe o que cai da HIVE e leva para o GARDEN." },
    ],
    flowers: [
      { path: [LAUNCH, { x: 0.25, y: 0.7 }, FLOWER_L], objectives: [{ pos: { x: 0.03, y: 4 / 6 }, label: "NECTAR na FLOWER", kind: "score", priority: 1 }], duty: "Garantir a FLOWER esquerda com NECTAR." },
      { cycle: { a: FLOWER_B, b: GARDEN, reps: 3, label: "Coleta → GARDEN" }, duty: "Continua enchendo o GARDEN." },
    ],
    final: [
      { path: [FLOWER_L, { x: 0.15, y: 0.85 }, PARK_A], objectives: [{ pos: PARK_A, label: "PARK", kind: "park", priority: 1 }], duty: "Volta para o PARK antes de 0:00." },
      { path: [GARDEN, { x: 0.6, y: 0.93 }, PARK_B], objectives: [{ pos: PARK_B, label: "PARK", kind: "park", priority: 1 }], duty: "PARK no LOADING ZONE." },
    ],
  },
  offensive: {
    auto: [
      { path: [S0, LAUNCH, PARK_A], objectives: [{ pos: { x: 0.47, y: 0.66 }, label: "TIP", kind: "score", priority: 1 }], duty: "LEAVE + TIP + PARK." },
      { path: [S1, LAUNCH_B, PARK_B], duty: "LEAVE, lançar e voltar ao PARK." },
    ],
    cycles: [
      { cycle: { a: FLOWER_L, b: LAUNCH, reps: 5, label: "FLOWER esq. → HIVE" }, duty: "Ciclos rápidos pela esquerda." },
      { cycle: { a: FLOWER_B, b: LAUNCH_B, reps: 4, label: "FLOWER inf. → HIVE" }, duty: "Ciclos pela direita, sem cruzar o parceiro." },
    ],
    flowers: [
      { cycle: { a: FLOWER_L, b: LAUNCH, reps: 3, label: "Mais TIPs" }, duty: "Segue virando a HIVE." },
      { path: [LAUNCH_B, { x: 0.66, y: 0.86 }, FLOWER_B], objectives: [{ pos: { x: 4 / 6, y: 0.97 }, label: "NECTAR", kind: "score", priority: 2 }], duty: "Fecha a FLOWER de baixo com NECTAR." },
    ],
    final: [
      { path: [LAUNCH, { x: 0.3, y: 0.86 }, PARK_A], objectives: [{ pos: PARK_A, label: "PARK", kind: "park", priority: 1 }], duty: "Último lançamento e PARK." },
      { path: [FLOWER_B, { x: 0.45, y: 0.94 }, PARK_B], objectives: [{ pos: PARK_B, label: "PARK", kind: "park", priority: 1 }], duty: "PARK." },
    ],
  },
  sectorized: {
    auto: [
      { path: [S0, LAUNCH, PARK_A], duty: "LEAVE + TIP no setor esquerdo." },
      { path: [S1, LAUNCH_B, PARK_B], duty: "LEAVE + TIP no setor direito." },
    ],
    cycles: [
      { region: { x: 0, y: 0.5, w: 0.5, h: 0.5, label: "Setor A" }, cycle: { a: FLOWER_L, b: LAUNCH, reps: 4, label: "Setor A" }, duty: "Só no setor A: FLOWER esquerda e HIVE." },
      { region: { x: 0.5, y: 0.5, w: 0.5, h: 0.5, label: "Setor B" }, cycle: { a: FLOWER_B, b: LAUNCH_B, reps: 4, label: "Setor B" }, duty: "Só no setor B: FLOWER de baixo e HIVE." },
    ],
    flowers: [
      { region: { x: 0, y: 0, w: 0.5, h: 0.5, label: "FLOWERS A" }, path: [LAUNCH, { x: 0.3, y: 0.4 }, FLOWER_T], objectives: [{ pos: { x: 2 / 6, y: 0.03 }, label: "FLOWER de cima", kind: "score", priority: 1 }], duty: "Assume as FLOWERS do lado esquerdo." },
      { region: { x: 0.5, y: 0, w: 0.5, h: 0.5, label: "FLOWERS B" }, path: [LAUNCH_B, { x: 0.8, y: 0.5 }, FLOWER_R], objectives: [{ pos: { x: 0.97, y: 2 / 6 }, label: "FLOWER direita", kind: "score", priority: 1 }], duty: "Assume as FLOWERS do lado direito." },
    ],
    final: [
      { path: [FLOWER_T, { x: 0.18, y: 0.5 }, PARK_A], objectives: [{ pos: PARK_A, label: "PARK", kind: "park", priority: 1 }], duty: "Volta pelo setor A para o PARK." },
      { path: [FLOWER_R, { x: 0.82, y: 0.75 }, { x: 0.5, y: 0.93 }, PARK_B], objectives: [{ pos: PARK_B, label: "PARK", kind: "park", priority: 1 }], duty: "Volta pelo setor B para o PARK." },
    ],
  },
  cooperative: {
    auto: [
      { path: [S0, LAUNCH, PARK_A], duty: "LEAVE + TIP + PARK." },
      { path: [S1, { x: 0.75, y: 0.84 }, PARK_B], duty: "LEAVE e PARK; deixa o caminho da HIVE livre." },
    ],
    cycles: [
      { cycle: { a: { x: 0.3, y: 0.82 }, b: LAUNCH, reps: 5, label: "Recebe → lança" }, duty: "Lança o que o parceiro entrega." },
      { cycle: { a: FLOWER_B, b: { x: 0.33, y: 0.83 }, reps: 5, label: "Abastece" }, objectives: [{ pos: { x: 0.33, y: 0.83 }, label: "Ponto de entrega", kind: "collect", priority: 2 }], duty: "Busca POLLEN e entrega perto de quem lança." },
    ],
    flowers: [
      { cycle: { a: { x: 0.3, y: 0.82 }, b: LAUNCH, reps: 3, label: "TIPs" }, duty: "Segue virando a HIVE." },
      { path: [{ x: 0.33, y: 0.83 }, { x: 0.12, y: 0.78 }, FLOWER_L, { x: 0.4, y: 0.92 }, FLOWER_B], objectives: [{ pos: { x: 0.03, y: 4 / 6 }, label: "NECTAR", kind: "score", priority: 1 }, { pos: { x: 4 / 6, y: 0.97 }, label: "NECTAR", kind: "score", priority: 1 }], duty: "NECTAR nas duas FLOWERS do nosso lado." },
    ],
    final: [
      { path: [LAUNCH, { x: 0.3, y: 0.86 }, PARK_A], objectives: [{ pos: PARK_A, label: "PARK", kind: "park", priority: 1 }], duty: "PARK." },
      { path: [FLOWER_B, { x: 0.9, y: 0.75 }, FLOWER_R], objectives: [{ pos: { x: 0.97, y: 2 / 6 }, label: "3ª FLOWER", kind: "score", priority: 2 }], duty: "Tenta a terceira FLOWER (sem PARK)." },
    ],
  },
};

/** Monta um cenário a partir do modelo (já na aliança escolhida). */
export function buildTemplateScenario(key: TemplateKey, alliance: Alliance, teams: [string, string] = ["", ""], name?: string): Scenario {
  const label = TEMPLATES.find((t) => t.key === key)?.label ?? "Estratégia";
  const s = newScenario("red", name ?? (key === "custom" ? "Estratégia principal" : label), teams);
  if (key !== "custom") {
    const strategy = applyPreset(newStrategyPlan(), PRESET_OF[key]);
    const allies = s.robots.filter((r) => r.side === "ally");
    allies.forEach((robot, i) => {
      const rp = strategy.robots[i];
      const goals = spreadGoals(rp);
      for (const k of PHASE_KEYS) {
        s.phases[k].goals[robot.id] = goals[k];
        if (k === "cycles" || k === "flowers" || k === "final") s.phases[k].roles[robot.id] = rp.roles[k];
      }
    });
    const layout = LAYOUTS[key];
    for (const k of PHASE_KEYS) {
      const pair = layout[k];
      if (!pair) continue;
      pair.forEach((d, i) => {
        const robot = allies[i];
        if (!robot) return;
        const ph = s.phases[k];
        if (d.duty) ph.duties[robot.id] = d.duty;
        if (d.path && d.path.length >= 2) {
          ph.poses[robot.id] = { ...d.path[0], theta: ph.poses[robot.id]?.theta ?? -90 };
          ph.paths.push({ id: uid("p"), robotId: robot.id, points: d.path.map((p) => ({ x: p.x, y: p.y })), duration: Math.min(suggestDuration(d.path), phaseSeconds(k)) });
        } else if (d.cycle) {
          ph.poses[robot.id] = { ...d.cycle.a, theta: -90 };
        }
        if (d.cycle) ph.cycles.push({ id: uid("c"), robotId: robot.id, a: d.cycle.a, b: d.cycle.b, reps: d.cycle.reps, label: d.cycle.label });
        for (const o of d.objectives ?? []) ph.objectives.push({ id: uid("o"), robotId: robot.id, ...o });
        if (d.region) ph.regions.push({ id: uid("g"), robotId: robot.id, ...d.region });
      });
    }
  }
  return alliance === "red" ? s : mirrorScenario(s);
}

const phaseSeconds = (k: StrategyPhaseKey) => ({ auto: 30, transition: 8, cycles: 60, flowers: 40, final: 20 })[k];

function mirrorScenario(s: Scenario): Scenario {
  const phases = {} as Scenario["phases"];
  for (const k of PHASE_KEYS) {
    const p = s.phases[k] ?? emptyPhase();
    phases[k] = {
      ...p,
      poses: Object.fromEntries(Object.entries(p.poses).map(([id, pose]) => [id, { ...mirrorPoint(pose), theta: pose.theta + 180 }])),
      paths: p.paths.map((x) => ({ ...x, points: x.points.map(mirrorPoint) })),
      objectives: p.objectives.map((x) => ({ ...x, pos: mirrorPoint(x.pos) })),
      cycles: p.cycles.map((x) => ({ ...x, a: mirrorPoint(x.a), b: mirrorPoint(x.b) })),
      regions: p.regions.map((x) => ({ ...x, x: 1 - x.x - x.w, y: 1 - x.y - x.h })),
      drawings: p.drawings.map((x) => ({ ...x, points: x.points.map(mirrorPoint) })),
      notes: p.notes.map((x) => ({ ...x, pos: mirrorPoint(x.pos) })),
    };
  }
  return { ...s, phases };
}

/** Novo plano a partir de um modelo. */
export function planFromTemplate(base: AlliancePlan, key: TemplateKey): AlliancePlan {
  const allies = base.scenarios[0]?.robots.filter((r) => r.side === "ally") ?? [];
  const teams: [string, string] = [allies[0]?.team ?? "", allies[1]?.team ?? ""];
  const s = buildTemplateScenario(key, base.alliance, teams);
  const strategy = key === "custom" ? null : applyPreset(newStrategyPlan(), PRESET_OF[key]);
  return {
    ...base,
    scenarios: [s],
    activeScenario: s.id,
    flowersOwned: strategy?.flowersOwned ?? base.flowersOwned,
    updatedAt: Date.now(),
  };
}

/** Substitui o cenário ativo pelo modelo, mantendo equipes e nome do cenário. */
export function applyTemplateToScenario(plan: AlliancePlan, key: TemplateKey): AlliancePlan {
  const cur = plan.scenarios.find((x) => x.id === plan.activeScenario) ?? plan.scenarios[0];
  const allies = cur.robots.filter((r) => r.side === "ally");
  const fresh = buildTemplateScenario(key, plan.alliance, [allies[0]?.team ?? "", allies[1]?.team ?? ""], cur.name);
  // preserva identidade dos robôs aliados (nome, cor, dimensões, observações)
  fresh.robots = fresh.robots.map((r) => {
    const old = cur.robots.find((o) => o.id === r.id);
    return old ? { ...old } : r;
  });
  const replaced = { ...fresh, id: cur.id };
  const strategy = key === "custom" ? null : applyPreset(newStrategyPlan(), PRESET_OF[key]);
  return {
    ...plan,
    flowersOwned: strategy?.flowersOwned ?? plan.flowersOwned,
    scenarios: plan.scenarios.map((x) => (x.id === cur.id ? replaced : x)),
    updatedAt: Date.now(),
  };
}


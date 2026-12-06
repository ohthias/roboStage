/**
 * Validação, importação/exportação e migração dos planos. Tudo que vem do
 * localStorage ou de um arquivo passa por aqui: só dados, nunca código.
 */
import { z } from "zod";
import { STRATEGY_PHASES, type StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import { STORAGE_KEYS } from "@/features/leagues/ftc/lib/storage";
import type { Role, StrategyPlan } from "@/features/leagues/ftc/lib/strategy";
import type { AlliancePlan, PhaseData, Scenario } from "../types";
import { PHASE_KEYS, emptyGoals, emptyPhase, newPlan } from "./model";

export const LIBRARY_NS = "ftc-alliance-strategy";
/** limite de arquivo importado (1 MB é muito para um plano) */
export const MAX_IMPORT_BYTES = 1024 * 1024;
export const FILE_KIND = "robostage/ftc-alliance-strategy";

const num = (min: number, max: number, fallback: number) => z.coerce.number().catch(fallback).transform((n) => Math.min(max, Math.max(min, n)));
const coord = num(-0.2, 1.2, 0.5);
const text = (max: number) => z.string().catch("").transform((s) => s.slice(0, max));
const vec = z.object({ x: coord, y: coord });
const color = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .catch("#f59e0b");
const ROLE_KEYS = ["hive", "feed", "flower", "garden", "defense", "park", "idle"] as const satisfies readonly Role[];
const role = z.enum(ROLE_KEYS).catch("idle");
const id = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
const limitedArray = <T extends z.ZodTypeAny>(item: T, max: number) =>
  z
    .array(z.unknown())
    .catch([])
    .transform((xs) => xs.slice(0, max).flatMap((x) => {
      const r = item.safeParse(x);
      return r.success ? [r.data as z.output<T>] : [];
    }));

const goals = z
  .object({
    leave: z.boolean().catch(false),
    autoPark: z.boolean().catch(false),
    autoTips: num(0, 20, 0),
    tips: num(0, 30, 0),
    cell: num(0, 60, 0),
    flower: num(0, 60, 0),
    bottomNectar: num(0, 4, 0),
    garden: num(0, 60, 0),
    park: z.boolean().catch(false),
  })
  .partial()
  .transform((g) => ({ ...emptyGoals(), ...Object.fromEntries(Object.entries(g).filter(([, v]) => v !== undefined)) }));

const record = <T extends z.ZodTypeAny>(value: T) =>
  z
    .record(z.string(), z.unknown())
    .catch({})
    .transform((rec) => {
      const out: Record<string, z.output<T>> = {};
      for (const [k, v] of Object.entries(rec).slice(0, 8)) {
        if (!id.safeParse(k).success) continue;
        const r = value.safeParse(v);
        if (r.success) out[k] = r.data as z.output<T>;
      }
      return out;
    });

const phase = z.object({
  poses: record(z.object({ x: coord, y: coord, theta: num(-720, 720, 0) })),
  roles: record(role),
  duties: record(text(400)),
  goals: record(goals),
  paths: limitedArray(z.object({ id, robotId: id, points: limitedArray(vec, 200), duration: num(0.5, 180, 5) }), 40),
  objectives: limitedArray(
    z.object({
      id,
      robotId: id.nullable().catch(null),
      pos: vec,
      label: text(80),
      kind: z.enum(["score", "collect", "park", "defend", "custom"]).catch("custom"),
      priority: z.union([z.literal(1), z.literal(2), z.literal(3)]).catch(2),
    }),
    60,
  ),
  cycles: limitedArray(z.object({ id, robotId: id.nullable().catch(null), a: vec, b: vec, reps: num(1, 30, 3), label: text(60) }), 30),
  regions: limitedArray(
    z.object({ id, robotId: id.nullable().catch(null), x: coord, y: coord, w: num(0.005, 1.2, 0.2), h: num(0.005, 1.2, 0.2), label: text(60) }),
    30,
  ),
  drawings: limitedArray(z.object({ id, points: limitedArray(vec, 600), color }), 60),
  notes: limitedArray(z.object({ id, pos: vec, text: text(300) }), 40),
});

const robot = z.object({
  id,
  side: z.enum(["ally", "opponent"]),
  team: text(6).transform((s) => s.replace(/\D/g, "")),
  name: text(40),
  color,
  w: num(6, 30, 18),
  h: num(6, 30, 18),
  notes: text(600),
});

const scenario = z.object({
  id,
  name: text(60).transform((s) => s || "Cenário"),
  robots: limitedArray(robot, 4),
  phases: z.record(z.string(), z.unknown()).catch({}),
});

const planSchema = z.object({
  v: z.literal(1),
  name: text(80).transform((s) => s || "Estratégia"),
  match: text(10),
  alliance: z.enum(["red", "blue"]).catch("red"),
  scenarios: z.array(z.unknown()).min(1).max(12),
  activeScenario: z.string().catch(""),
  flowersOwned: num(0, 4, 1),
  pollenPerFlower: num(0, 4, 2),
  opponent: z.coerce.number().min(0).max(2000).nullable().catch(null),
  notes: text(2000),
  source: z
    .object({
      event: z.string().max(20).optional(),
      season: z.number().int().optional(),
      opponents: z.array(z.number().int()).max(3).optional(),
    })
    .optional()
    .catch(undefined),
  updatedAt: z.coerce.number().catch(0),
});

function sanitizeScenario(raw: unknown): Scenario | null {
  const r = scenario.safeParse(raw);
  if (!r.success) return null;
  const robots = r.data.robots;
  const allies = robots.filter((x) => x.side === "ally");
  if (allies.length < 1) return null;
  const phases = {} as Record<StrategyPhaseKey, PhaseData>;
  for (const key of PHASE_KEYS) {
    const pr = phase.safeParse(r.data.phases[key] ?? {});
    phases[key] = pr.success ? (pr.data as PhaseData) : emptyPhase();
  }
  return { id: r.data.id, name: r.data.name, robots, phases };
}

/** Valida um plano salvo/importado; `null` se não for um plano. */
export function sanitizePlan(raw: unknown): AlliancePlan | null {
  if (!raw || typeof raw !== "object") return null;
  const r = planSchema.safeParse(raw);
  if (!r.success) return null;
  const scenarios = r.data.scenarios.map(sanitizeScenario).filter((s): s is Scenario => !!s);
  if (!scenarios.length) return null;
  const active = scenarios.some((s) => s.id === r.data.activeScenario) ? r.data.activeScenario : scenarios[0].id;
  return { ...r.data, scenarios, activeScenario: active };
}

/* ---------------------------------------------------------- arquivo */

export function exportFile(plan: AlliancePlan): string {
  return JSON.stringify({ kind: FILE_KIND, exportedAt: new Date().toISOString(), plan }, null, 2);
}

export type ImportResult = { ok: true; plan: AlliancePlan; migrated: boolean } | { ok: false; error: string };

/** Lê o texto de um arquivo .json (envelope novo, plano solto ou plano do montador antigo). */
export function importFile(textContent: string): ImportResult {
  if (textContent.length > MAX_IMPORT_BYTES) return { ok: false, error: "Arquivo grande demais (máximo de 1 MB)." };
  let data: unknown;
  try {
    data = JSON.parse(textContent);
  } catch {
    return { ok: false, error: "O arquivo não é um JSON válido." };
  }
  const env = data as { kind?: unknown; plan?: unknown };
  const candidate = env && typeof env === "object" && env.kind === FILE_KIND ? env.plan : data;
  const plan = sanitizePlan(candidate);
  if (plan) return { ok: true, plan: { ...plan, updatedAt: Date.now() }, migrated: false };
  const legacy = migrateLegacy(candidate);
  if (legacy) return { ok: true, plan: legacy, migrated: true };
  return { ok: false, error: "Este arquivo não parece ser uma estratégia da aliança do RoboStage." };
}

/* --------------------------------------------------------- migração */

const legacySchema = z.object({
  name: z.string().catch(""),
  match: z.string().catch(""),
  alliance: z.enum(["red", "blue"]).catch("red"),
  flowersOwned: z.coerce.number().catch(1),
  pollenPerFlower: z.coerce.number().catch(2),
  opponent: z.coerce.number().optional().catch(undefined),
  notes: z.string().catch(""),
  robots: z
    .array(
      z.object({
        team: z.string().catch(""),
        autoLeave: z.boolean().catch(true),
        autoPark: z.boolean().catch(true),
        autoTips: z.coerce.number().catch(0),
        roles: z.object({ cycles: role, flowers: role, final: role }).catch({ cycles: "idle", flowers: "idle", final: "idle" }),
        tips: z.coerce.number().catch(0),
        cell: z.coerce.number().catch(0),
        flower: z.coerce.number().catch(0),
        bottomNectar: z.coerce.number().catch(0),
        garden: z.coerce.number().catch(0),
        park: z.boolean().catch(false),
      }),
    )
    .length(2),
});

/**
 * Converte um plano do montador antigo de /ftc/estrategia (formato
 * `StrategyPlan`, chave `robostage:ftc-strategy:v1`) para o plano visual.
 * Funções e metas são preservadas; as posições começam na largada.
 */
export function migrateLegacy(raw: unknown): AlliancePlan | null {
  const candidates = Array.isArray(raw) ? raw : [raw];
  for (const c of candidates) {
    const r = legacySchema.safeParse(c);
    if (!r.success) continue;
    const old = r.data as unknown as StrategyPlan;
    const plan = newPlan(old.alliance, [old.robots[0].team.replace(/\D/g, "").slice(0, 6), old.robots[1].team.replace(/\D/g, "").slice(0, 6)]);
    const s = plan.scenarios[0];
    s.robots
      .filter((x) => x.side === "ally")
      .forEach((robotEl, i) => {
        const rp = old.robots[i];
        s.phases.auto.goals[robotEl.id] = { ...emptyGoals(), leave: rp.autoLeave, autoPark: rp.autoPark, autoTips: Math.max(0, rp.autoTips) };
        (["cycles", "flowers", "final"] as const).forEach((k) => (s.phases[k].roles[robotEl.id] = rp.roles[k]));
        s.phases.cycles.goals[robotEl.id] = { ...emptyGoals(), tips: Math.max(0, rp.tips) };
        s.phases.flowers.goals[robotEl.id] = { ...emptyGoals(), flower: Math.max(0, rp.flower), bottomNectar: Math.max(0, rp.bottomNectar) };
        s.phases.final.goals[robotEl.id] = { ...emptyGoals(), cell: Math.max(0, rp.cell), garden: Math.max(0, rp.garden), park: rp.park };
      });
    return {
      ...plan,
      name: old.name?.trim() || (old.match ? `Partida ${old.match}` : "Estratégia importada"),
      match: (old.match ?? "").slice(0, 10),
      flowersOwned: Math.min(4, Math.max(0, old.flowersOwned)),
      pollenPerFlower: Math.min(4, Math.max(0, old.pollenPerFlower)),
      opponent: old.opponent ?? null,
      notes: (old.notes ?? "").slice(0, 2000),
    };
  }
  return null;
}

/** Plano salvo pelo montador antigo neste aparelho (só leitura, não apaga). */
export function readLegacyLocal(): AlliancePlan | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.strategy);
    return raw ? migrateLegacy(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export const phaseLabel = (key: StrategyPhaseKey) => STRATEGY_PHASES.find((p) => p.key === key)?.label ?? key;

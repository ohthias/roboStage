/**
 * Grafo mecânico: engrenagens são nós; conexões são arestas do tipo
 * `mesh` (engrenamento externo) ou `shaft` (solidárias no mesmo eixo).
 *
 * - `connectGears` posiciona e coloca em fase a engrenagem movida.
 * - `validateProject` confere módulos, ângulos de pressão, distância entre
 *   centros, sobreposição axial, interferência, colisões e ciclos.
 * - `solveKinematics` propaga as velocidades a partir da motora e detecta
 *   conflitos em conexões cíclicas (ex.: três engrenagens em triângulo travam).
 */
import { analyzePair, centerDistance, fmt, fmtDeg, gearDimensions, isClose, sameModule, validateGear, type GearDimensions } from "./math";
import type { Connection, ConnectionType, Gear, GearProject, Issue } from "../types";

/** Tolerância de posição (mm) e de razão. */
export const POS_TOL = 0.01;
const RATIO_TOL = 1e-6;
const TWO_PI = Math.PI * 2;

export const wrapAngle = (a: number) => ((a % TWO_PI) + TWO_PI) % TWO_PI;
const wrapSym = (a: number, period: number) => {
  const w = ((a % period) + period) % period;
  return w > period / 2 ? w - period : w;
};

export const gearById = (p: Pick<GearProject, "gears">, id: string) => p.gears.find((g) => g.id === id);

export function neighbors(p: Pick<GearProject, "connections">, id: string, type?: ConnectionType) {
  return p.connections.filter((c) => (c.a === id || c.b === id) && (!type || c.type === type)).map((c) => ({ c, other: c.a === id ? c.b : c.a }));
}

export function axialOverlap(a: Gear, b: Gear): number {
  return Math.min(a.z + a.thickness, b.z + b.thickness) - Math.max(a.z, b.z);
}

/**
 * Rotação (graus) que B precisa ter para engrenar com A nas posições atuais:
 * quando um dente de A aponta para B, um vão de B aponta para A, e a relação
 * se mantém ao girar (rB·ΔθB = −rA·ΔθA).
 */
export function meshPhase(a: Gear, b: Gear): number {
  const beta = Math.atan2(b.y - a.y, b.x - a.x);
  const za = a.teeth;
  const zb = b.teeth;
  const deltaA = wrapSym(beta - (a.rotation * Math.PI) / 180, TWO_PI / za);
  const deltaB = (Math.PI - za * deltaA) / zb;
  const thetaB = beta + Math.PI - deltaB;
  return (wrapAngle(thetaB) * 180) / Math.PI;
}

/** Erro de fase de um par (fração de passo de B; 0 = engrenado). */
export function phaseError(a: Gear, b: Gear): number {
  const want = meshPhase(a, b);
  const step = 360 / b.teeth;
  return Math.abs(wrapSym(((b.rotation - want) * Math.PI) / 180, (TWO_PI / b.teeth))) / ((step * Math.PI) / 180);
}

export interface ConnectResult {
  project: GearProject;
  moved: string | null;
  message: string;
  error?: string;
}

let idCounter = 0;
export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${(idCounter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Conecta A → B. Move B (ou A, se B já estiver preso a outras peças) para a
 * distância correta e ajusta a fase. Não cria a conexão se ela for inválida
 * de imediato (módulo ou ângulo de pressão diferentes, peça repetida).
 */
export function connectGears(project: GearProject, aId: string, bId: string, type: ConnectionType): ConnectResult {
  const a = gearById(project, aId);
  const b = gearById(project, bId);
  const fail = (error: string): ConnectResult => ({ project, moved: null, message: "", error });
  if (!a || !b) return fail("Engrenagem não encontrada.");
  if (aId === bId) return fail("Escolha duas engrenagens diferentes.");
  if (project.connections.some((c) => (c.a === aId && c.b === bId) || (c.a === bId && c.b === aId)))
    return fail(`${a.name} e ${b.name} já estão conectadas.`);

  if (type === "mesh") {
    const da = gearDimensions(a);
    const db = gearDimensions(b);
    if (!sameModule(da.module, db.module))
      return fail(`Módulos diferentes (${fmt(da.module, 3)} e ${fmt(db.module, 3)} mm): engrenagens só engrenam com o mesmo módulo.`);
    if (a.pressureAngle !== b.pressureAngle)
      return fail(`Ângulos de pressão diferentes (${fmtDeg(a.pressureAngle)} e ${fmtDeg(b.pressureAngle)}).`);
  }

  // Quem se move: B se estiver livre; senão A se estiver livre; senão ninguém (fechando um ciclo).
  const free = (id: string) => project.connections.every((c) => c.a !== id && c.b !== id);
  const conn: Connection = { id: newId("c"), type, a: aId, b: bId };
  let gears = project.gears;
  let moved: string | null = null;
  let message: string;

  const place = (fixed: Gear, mover: Gear): Gear => {
    if (type === "shaft") {
      return { ...mover, x: fixed.x, y: fixed.y, z: fixed.z + fixed.thickness };
    }
    const dist = centerDistance(gearDimensions(fixed).module, fixed.teeth, mover.teeth);
    const z = axialOverlap(fixed, mover) > 0 ? mover.z : fixed.z;
    const base = Math.hypot(mover.x - fixed.x, mover.y - fixed.y) < 1e-6 ? 0 : Math.atan2(mover.y - fixed.y, mover.x - fixed.x);
    // Direção atual primeiro; se bater em outra peça, procura o ângulo livre mais próximo.
    const rm = gearDimensions(mover).tipRadius;
    const obstacles = project.gears.filter((o) => o.id !== fixed.id && o.id !== mover.id);
    const collides = (x: number, y: number) =>
      obstacles.some((o) => axialOverlap(o, { ...mover, z }) > POS_TOL && Math.hypot(o.x - x, o.y - y) < rm + gearDimensions(o).tipRadius + 0.5);
    let ang = base;
    for (let k = 0; k <= 72; k++) {
      const cand = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * ((5 * Math.PI) / 180);
      if (!collides(fixed.x + dist * Math.cos(cand), fixed.y + dist * Math.sin(cand))) {
        ang = cand;
        break;
      }
    }
    const placed = { ...mover, x: round(fixed.x + Math.cos(ang) * dist), y: round(fixed.y + Math.sin(ang) * dist), z };
    return { ...placed, rotation: round(meshPhase(fixed, placed), 4) };
  };

  if (free(bId)) {
    const nb = place(a, b);
    gears = gears.map((g) => (g.id === bId ? nb : g));
    moved = bId;
    message = type === "mesh" ? `${b.name} foi posicionada a ${fmt(centerDistance(gearDimensions(a).module, a.teeth, b.teeth))} mm de ${a.name} e girada para engrenar.` : `${b.name} foi colocada no mesmo eixo de ${a.name}, logo acima.`;
  } else if (free(aId)) {
    const na = place(b, a);
    gears = gears.map((g) => (g.id === aId ? na : g));
    moved = aId;
    message = type === "mesh" ? `${a.name} foi posicionada junto de ${b.name} e girada para engrenar.` : `${a.name} foi colocada no mesmo eixo de ${b.name}.`;
  } else {
    message = "As duas peças já tinham conexões, então nenhuma foi movida. Confira a validação.";
  }
  return { project: { ...project, gears, connections: [...project.connections, conn] }, moved, message };
}

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/* ------------------------------------------------------------ cinemática */

export interface Kinematics {
  /** ω da engrenagem / ω da motora (0 = parada, fora do trem). */
  factor: Map<string, number>;
  /** Engrenagens alcançadas a partir da motora. */
  reached: Set<string>;
  conflicts: Issue[];
  /** Caminho (conexões) da motora até a saída, se houver. */
  pathToOutput: Connection[];
  /** Engrenagens intermediárias (loucas) no caminho até a saída. */
  idlers: Set<string>;
  ok: boolean;
}

export function solveKinematics(project: GearProject): Kinematics {
  const factor = new Map<string, number>();
  const reached = new Set<string>();
  const conflicts: Issue[] = [];
  const parent = new Map<string, Connection>();
  const driver = project.driverId && gearById(project, project.driverId) ? project.driverId : null;
  if (driver) {
    factor.set(driver, 1);
    reached.add(driver);
    const queue = [driver];
    while (queue.length) {
      const id = queue.shift()!;
      const g = gearById(project, id)!;
      for (const { c, other } of neighbors(project, id)) {
        const o = gearById(project, other);
        if (!o) continue;
        const f = c.type === "shaft" ? factor.get(id)! : (-factor.get(id)! * g.teeth) / o.teeth;
        if (!reached.has(other)) {
          reached.add(other);
          factor.set(other, f);
          parent.set(other, c);
          queue.push(other);
        } else if (!isClose(factor.get(other)!, f, RATIO_TOL * Math.max(1, Math.abs(f))) && !conflicts.some((x) => x.connectionIds?.includes(c.id))) {
          conflicts.push({
            severity: "error",
            code: "cycle-lock",
            message: `Conflito cinemático: ${g.name} exige que ${o.name} gire a ${fmt(f, 4)}× a motora, mas outro caminho exige ${fmt(factor.get(other)!, 4)}×. O conjunto trava.`,
            gearIds: [id, other],
            connectionIds: [c.id],
          });
        }
      }
    }
  }

  // Caminho até a saída e engrenagens loucas.
  const pathToOutput: Connection[] = [];
  const idlers = new Set<string>();
  if (driver && project.outputId && reached.has(project.outputId)) {
    let cur = project.outputId;
    while (cur !== driver) {
      const c = parent.get(cur);
      if (!c) break;
      pathToOutput.unshift(c);
      cur = c.a === cur ? c.b : c.a;
    }
    for (let i = 0; i + 1 < pathToOutput.length; i++) {
      const c1 = pathToOutput[i];
      const c2 = pathToOutput[i + 1];
      if (c1.type === "mesh" && c2.type === "mesh") {
        const shared = [c1.a, c1.b].find((x) => x === c2.a || x === c2.b);
        if (shared) idlers.add(shared);
      }
    }
  }
  return { factor, reached, conflicts, pathToOutput, idlers, ok: conflicts.length === 0 };
}

/** Saída padrão: a engrenagem alcançada mais distante da motora no grafo. */
export function defaultOutput(project: GearProject): string | null {
  if (!project.driverId) return null;
  const dist = new Map<string, number>([[project.driverId, 0]]);
  const queue = [project.driverId];
  let best = project.driverId;
  while (queue.length) {
    const id = queue.shift()!;
    for (const { other } of neighbors(project, id)) {
      if (dist.has(other)) continue;
      dist.set(other, dist.get(id)! + 1);
      if (dist.get(other)! >= dist.get(best)!) best = other;
      queue.push(other);
    }
  }
  return best === project.driverId && dist.size === 1 ? null : best;
}

/* ------------------------------------------------------------ validação */

export interface ConnectionStatus {
  ok: boolean;
  issues: Issue[];
  centerDistanceIdeal?: number;
  centerDistanceActual?: number;
  contactRatio?: number;
  ratio?: number;
}

export function validateConnection(project: GearProject, c: Connection, dims?: Map<string, GearDimensions>): ConnectionStatus {
  const a = gearById(project, c.a);
  const b = gearById(project, c.b);
  const issues: Issue[] = [];
  const base = { connectionIds: [c.id], gearIds: [c.a, c.b] };
  const err = (code: string, message: string) => issues.push({ severity: "error", code, message, ...base });
  const warn = (code: string, message: string) => issues.push({ severity: "warning", code, message, ...base });
  if (!a || !b) {
    err("missing", "Conexão aponta para uma engrenagem que não existe mais.");
    return { ok: false, issues };
  }
  const actual = Math.hypot(b.x - a.x, b.y - a.y);
  const pair = `${a.name} ↔ ${b.name}`;
  if (c.type === "shaft") {
    if (actual > POS_TOL) err("shaft-offset", `${pair}: engrenagens solidárias precisam estar no mesmo eixo (afastadas ${fmt(actual)} mm).`);
    if (axialOverlap(a, b) > POS_TOL) err("shaft-overlap", `${pair}: as duas ocupam a mesma altura no eixo; empilhe uma sobre a outra.`);
    return { ok: !issues.some((i) => i.severity === "error"), issues, centerDistanceActual: actual, ratio: 1 };
  }
  const da = dims?.get(a.id) ?? gearDimensions(a);
  const db = dims?.get(b.id) ?? gearDimensions(b);
  if (!sameModule(da.module, db.module)) err("module", `${pair}: módulos diferentes (${fmt(da.module, 3)} × ${fmt(db.module, 3)} mm).`);
  if (a.pressureAngle !== b.pressureAngle) err("pressure", `${pair}: ângulos de pressão diferentes (${fmtDeg(a.pressureAngle)} × ${fmtDeg(b.pressureAngle)}).`);
  if (issues.length) return { ok: false, issues, centerDistanceActual: actual };

  const an = analyzePair(da, db);
  const ideal = an.centerDistance;
  if (Math.abs(actual - ideal) > POS_TOL) {
    err(actual < ideal ? "distance-short" : "distance-long", `${pair}: distância entre centros ${fmt(actual, 3)} mm, o correto é ${fmt(ideal, 3)} mm (${actual < ideal ? "dentes colidem" : "dentes não se tocam"}).`);
  }
  if (axialOverlap(a, b) <= POS_TOL) err("axial", `${pair}: as engrenagens não se sobrepõem no eixo Z (alturas diferentes).`);
  else if (axialOverlap(a, b) < Math.min(a.thickness, b.thickness) - POS_TOL) warn("axial-partial", `${pair}: só ${fmt(axialOverlap(a, b))} mm de face em contato.`);
  if (an.contactRatio < 1) err("contact", `${pair}: razão de contato ${fmt(an.contactRatio)} < 1, o movimento não é contínuo.`);
  else if (an.contactRatio < 1.2) warn("contact-low", `${pair}: razão de contato baixa (${fmt(an.contactRatio)}); recomendado ≥ 1,2.`);
  if (an.interferenceOnA || an.interferenceOnB) {
    const victim = an.interferenceOnA ? a.name : b.name;
    warn("interference", `${pair}: interferência de evolvente — a ponta do par invade abaixo do círculo de base de ${victim}. Use mais dentes ou α maior.`);
  }
  if (Math.abs(actual - ideal) <= POS_TOL && phaseError(a, b) > 0.02) {
    err("phase", `${pair}: fase desalinhada — dente contra dente. Use "Ajustar fase".`);
  }
  return { ok: !issues.some((i) => i.severity === "error"), issues, centerDistanceIdeal: ideal, centerDistanceActual: actual, contactRatio: an.contactRatio, ratio: an.ratio };
}

/** Pares sem conexão que se tocam (mesma faixa de Z e círculos externos sobrepostos). */
export function findCollisions(project: GearProject, dims: Map<string, GearDimensions>): Issue[] {
  const out: Issue[] = [];
  const linked = new Set(project.connections.map((c) => [c.a, c.b].sort().join("|")));
  const gs = project.gears;
  for (let i = 0; i < gs.length; i++) {
    for (let j = i + 1; j < gs.length; j++) {
      const a = gs[i];
      const b = gs[j];
      if (linked.has([a.id, b.id].sort().join("|"))) continue;
      if (axialOverlap(a, b) <= POS_TOL) continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const ra = dims.get(a.id)?.tipRadius ?? 0;
      const rb = dims.get(b.id)?.tipRadius ?? 0;
      if (d < ra + rb - POS_TOL) {
        out.push({
          severity: "error",
          code: "collision",
          message: d < POS_TOL ? `${a.name} e ${b.name} ocupam o mesmo lugar.` : `${a.name} e ${b.name} se tocam sem estar conectadas (afastadas ${fmt(d)} mm; precisam de ${fmt(ra + rb)} mm).`,
          gearIds: [a.id, b.id],
        });
      }
    }
  }
  return out;
}

export interface ProjectValidation {
  issues: Issue[];
  byConnection: Map<string, ConnectionStatus>;
  kinematics: Kinematics;
  dims: Map<string, GearDimensions>;
  invalidGears: Set<string>;
  /** Pode simular: há motora, sem erros nas peças e conexões alcançadas. */
  canSimulate: boolean;
}

export function validateProject(project: GearProject): ProjectValidation {
  const issues: Issue[] = [];
  const dims = new Map<string, GearDimensions>();
  const invalidGears = new Set<string>();
  for (const g of project.gears) {
    const gi = validateGear(g, project.fabrication.boreClearance);
    issues.push(...gi);
    if (gi.some((i) => i.severity === "error")) invalidGears.add(g.id);
    else dims.set(g.id, gearDimensions(g));
  }
  const byConnection = new Map<string, ConnectionStatus>();
  for (const c of project.connections) {
    if (invalidGears.has(c.a) || invalidGears.has(c.b)) {
      const st: ConnectionStatus = { ok: false, issues: [{ severity: "error", code: "gear-invalid", message: "Corrija a engrenagem antes de validar a conexão.", connectionIds: [c.id] }] };
      byConnection.set(c.id, st);
      continue;
    }
    const st = validateConnection(project, c, dims);
    byConnection.set(c.id, st);
    issues.push(...st.issues);
  }
  issues.push(...findCollisions(project, dims));
  const kinematics = solveKinematics(project);
  issues.push(...kinematics.conflicts);

  let canSimulate = !!project.driverId && kinematics.ok;
  if (canSimulate) {
    for (const id of kinematics.reached) if (invalidGears.has(id)) canSimulate = false;
    for (const c of project.connections) {
      if ((kinematics.reached.has(c.a) || kinematics.reached.has(c.b)) && !byConnection.get(c.id)?.ok) canSimulate = false;
    }
    if (issues.some((i) => i.code === "collision" && i.gearIds?.some((id) => kinematics.reached.has(id)))) canSimulate = false;
  }
  if (!project.driverId && project.gears.length) issues.push({ severity: "info", code: "no-driver", message: "Defina uma engrenagem motora para simular." });
  return { issues, byConnection, kinematics, dims, invalidGears, canSimulate };
}

/** Ajusta a fase de B para engrenar com A (ação explícita do usuário). */
export function fixPhase(project: GearProject, c: Connection): GearProject {
  const a = gearById(project, c.a);
  const b = gearById(project, c.b);
  if (!a || !b || c.type !== "mesh") return project;
  return { ...project, gears: project.gears.map((g) => (g.id === b.id ? { ...g, rotation: round(meshPhase(a, b), 4) } : g)) };
}

/** Remove a engrenagem e todas as suas conexões. */
export function removeGear(project: GearProject, id: string): GearProject {
  return {
    ...project,
    gears: project.gears.filter((g) => g.id !== id),
    connections: project.connections.filter((c) => c.a !== id && c.b !== id),
    driverId: project.driverId === id ? null : project.driverId,
    outputId: project.outputId === id ? null : project.outputId,
  };
}

export interface MoveOptions {
  /** Passo da grade em mm (0 = livre). */
  grid: number;
  /** Move o conjunto inteiro (todas as peças conectadas). */
  whole?: boolean;
}

export interface MoveResult {
  project: GearProject;
  /** Como o movimento foi restringido, para a barra de status. */
  mode: "free" | "orbit" | "assembly";
}

const snapTo = (v: number, step: number) => (step > 0 ? Math.round(v / step) * step : Math.round(v * 1000) / 1000);

/**
 * Move uma engrenagem preservando as conexões:
 * - livre (ou só com solidárias): move o eixo, com snap na grade;
 * - presa a uma única parceira por engrenamento: gira em volta dela, na
 *   distância correta, e a fase é recalculada;
 * - presa a mais de uma (ou `whole`): move o conjunto inteiro.
 */
export function moveGear(project: GearProject, id: string, x: number, y: number, opts: MoveOptions): MoveResult {
  const g = gearById(project, id);
  if (!g) return { project, mode: "free" };
  const shaftGroup = connectedComponent(project, id, "shaft");
  const outer = project.connections.filter((c) => c.type === "mesh" && shaftGroup.has(c.a) !== shaftGroup.has(c.b));
  const translate = (ids: Set<string>, dx: number, dy: number): GearProject => ({
    ...project,
    gears: project.gears.map((o) => (ids.has(o.id) ? { ...o, x: round(o.x + dx), y: round(o.y + dy) } : o)),
  });

  if (opts.whole || outer.length > 1) {
    const ids = connectedComponent(project, id);
    const nx = snapTo(x, opts.grid);
    const ny = snapTo(y, opts.grid);
    return { project: translate(ids, nx - g.x, ny - g.y), mode: "assembly" };
  }
  if (outer.length === 0) {
    const nx = snapTo(x, opts.grid);
    const ny = snapTo(y, opts.grid);
    return { project: translate(shaftGroup, nx - g.x, ny - g.y), mode: "free" };
  }
  // Órbita em volta da parceira.
  const c = outer[0];
  const memberId = shaftGroup.has(c.a) ? c.a : c.b;
  const partner = gearById(project, memberId === c.a ? c.b : c.a)!;
  const member = gearById(project, memberId)!;
  const dist = centerDistance(gearDimensions(partner).module, partner.teeth, member.teeth);
  let ang = Math.atan2(y - partner.y, x - partner.x);
  if (opts.grid > 0) ang = (Math.round((ang * 180) / Math.PI / 5) * 5 * Math.PI) / 180;
  const nx = round(partner.x + dist * Math.cos(ang));
  const ny = round(partner.y + dist * Math.sin(ang));
  const moved = translate(shaftGroup, nx - member.x, ny - member.y);
  const placed = gearById(moved, memberId)!;
  const rot = round(meshPhase(partner, placed), 4);
  return { project: { ...moved, gears: moved.gears.map((o) => (o.id === memberId ? { ...o, rotation: rot } : o)) }, mode: "orbit" };
}

/** Componente conexo (todas as peças ligadas, por qualquer tipo de conexão). */
export function connectedComponent(project: GearProject, id: string, type?: ConnectionType): Set<string> {
  const seen = new Set([id]);
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const { other } of neighbors(project, cur, type)) if (!seen.has(other)) (seen.add(other), stack.push(other));
  }
  return seen;
}

/**
 * Motor matemático de engrenagens cilíndricas de dentes retos (perfil
 * evolvente, cremalheira de referência ISO 53: adendo 1·m, dedendo 1,25·m).
 * Funções puras, sem React e sem Three.js.
 */
import { boreContainsCenter, boreMaxRadius, boreParamError } from "./bore";
import type { Gear, GearSizing, Issue, SizingMode } from "../types";

export const ADDENDUM_COEF = 1;
export const DEDENDUM_COEF = 1.25;
export const MIN_TEETH = 6;
export const MAX_TEETH = 400;
export const PRESSURE_ANGLES = [14.5, 20, 25] as const;

/** ISO 54 série I (preferencial) e série II, de 0,3 a 10 mm. */
export const STANDARD_MODULES_I = [0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10] as const;
export const STANDARD_MODULES_II = [0.35, 0.45, 0.55, 0.7, 0.75, 0.9, 1.125, 1.375, 1.75, 2.25, 2.75, 3.5, 4.5, 5.5, 7, 9] as const;
export const STANDARD_MODULES = [...STANDARD_MODULES_I, ...STANDARD_MODULES_II].sort((a, b) => a - b);

const EPS = 1e-9;
export const deg = (rad: number) => (rad * 180) / Math.PI;
export const rad = (d: number) => (d * Math.PI) / 180;

/** Função evolvente: inv(φ) = tan φ − φ. */
export const involute = (phi: number) => Math.tan(phi) - phi;

export function moduleSeries(m: number): "I" | "II" | null {
  if (STANDARD_MODULES_I.some((s) => Math.abs(s - m) < 1e-6)) return "I";
  if (STANDARD_MODULES_II.some((s) => Math.abs(s - m) < 1e-6)) return "II";
  return null;
}

/** Módulo a partir da grandeza controlada e do número de dentes. */
export function moduleFromSizing(sizing: GearSizing, teeth: number): number {
  switch (sizing.mode) {
    case "module":
      return sizing.value;
    case "pitch":
      return sizing.value / teeth;
    case "outside":
      return sizing.value / (teeth + 2 * ADDENDUM_COEF);
  }
}

/** Valor da grandeza `mode` para um módulo e número de dentes. */
export function sizingValue(mode: SizingMode, module: number, teeth: number): number {
  switch (mode) {
    case "module":
      return module;
    case "pitch":
      return module * teeth;
    case "outside":
      return module * (teeth + 2 * ADDENDUM_COEF);
  }
}

/** Número mínimo de dentes sem rebaixo (undercut) teórico: 2 / sen²α. */
export function minTeethNoUndercut(pressureAngleDeg: number): number {
  const s = Math.sin(rad(pressureAngleDeg));
  return (2 * ADDENDUM_COEF) / (s * s);
}

/** Mínimo prático (≈ 5/6 do teórico), aceito pela norma com rebaixo leve. */
export function practicalMinTeeth(pressureAngleDeg: number): number {
  return Math.ceil((minTeethNoUndercut(pressureAngleDeg) * 5) / 6);
}

export interface GearDimensions {
  module: number;
  teeth: number;
  pressureAngleRad: number;
  pitchDiameter: number;
  baseDiameter: number;
  outsideDiameter: number;
  rootDiameter: number;
  addendum: number;
  dedendum: number;
  circularPitch: number;
  /** Espessura do dente no primitivo, já descontada a metade da folga. */
  toothThickness: number;
  /** Meia espessura angular no primitivo e no círculo de base, rad. */
  halfAnglePitch: number;
  halfAngleBase: number;
  /** Meia espessura angular na ponta (≤ 0 = dente pontiagudo), rad. */
  halfAngleTip: number;
  /** Raio efetivo da ponta (reduzido se o dente ficar pontiagudo). */
  tipRadius: number;
  pointed: boolean;
}

/** Dimensões derivadas de uma engrenagem. Não valida; ver `validateGear`. */
export function gearDimensions(g: Pick<Gear, "teeth" | "sizing" | "pressureAngle" | "backlash">): GearDimensions {
  const z = g.teeth;
  const m = moduleFromSizing(g.sizing, z);
  const alpha = rad(g.pressureAngle);
  const d = m * z;
  const r = d / 2;
  const db = d * Math.cos(alpha);
  const rb = db / 2;
  const ha = ADDENDUM_COEF * m;
  const hf = DEDENDUM_COEF * m;
  const da = d + 2 * ha;
  const df = d - 2 * hf;
  const p = Math.PI * m;
  const s = p / 2 - Math.max(0, g.backlash) / 2;
  const psiP = s / (2 * r);
  const psiB = psiP + involute(alpha);
  const halfAt = (rho: number) => (rho <= rb ? psiB : psiB - involute(Math.acos(rb / rho)));
  let tipRadius = da / 2;
  let halfTip = halfAt(tipRadius);
  // Dente pontiagudo: limita a ponta ao raio onde a espessura fica em 2% do passo angular.
  const minHalf = 0.02 * (Math.PI / z);
  let pointed = false;
  if (halfTip < minHalf && psiB > minHalf) {
    pointed = true;
    let lo = Math.max(rb, r * 0.5);
    let hi = tipRadius;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (halfAt(mid) > minHalf) lo = mid;
      else hi = mid;
    }
    tipRadius = lo;
    halfTip = halfAt(lo);
  }
  return {
    module: m,
    teeth: z,
    pressureAngleRad: alpha,
    pitchDiameter: d,
    baseDiameter: db,
    outsideDiameter: da,
    rootDiameter: df,
    addendum: ha,
    dedendum: hf,
    circularPitch: p,
    toothThickness: s,
    halfAnglePitch: psiP,
    halfAngleBase: psiB,
    halfAngleTip: halfTip,
    tipRadius,
    pointed,
  };
}

/** Parede mínima entre o furo e a raiz dos dentes, mm. */
export const minWall = (module: number) => Math.max(1.2, module);

/** Validação de uma engrenagem isolada. `boreClearance` vem do projeto. */
export function validateGear(g: Gear, boreClearance = 0): Issue[] {
  const out: Issue[] = [];
  const err = (code: string, message: string) => out.push({ severity: "error", code, message, gearIds: [g.id] });
  const warn = (code: string, message: string) => out.push({ severity: "warning", code, message, gearIds: [g.id] });

  if (!Number.isInteger(g.teeth)) err("teeth-int", `${g.name}: o número de dentes precisa ser inteiro.`);
  if (g.teeth < MIN_TEETH || g.teeth > MAX_TEETH)
    err("teeth-range", `${g.name}: use de ${MIN_TEETH} a ${MAX_TEETH} dentes (informado: ${g.teeth}).`);
  if (!(g.sizing.value > 0)) err("sizing", `${g.name}: o valor de dimensionamento precisa ser maior que zero.`);
  if (!PRESSURE_ANGLES.includes(g.pressureAngle as (typeof PRESSURE_ANGLES)[number]))
    err("pressure", `${g.name}: ângulo de pressão deve ser 14,5°, 20° ou 25°.`);
  if (!(g.thickness >= 0.5 && g.thickness <= 500)) err("thickness", `${g.name}: espessura entre 0,5 e 500 mm.`);
  if (g.backlash < 0) err("backlash", `${g.name}: a folga não pode ser negativa.`);
  if (out.some((i) => i.severity === "error")) return out;

  const dim = gearDimensions(g);
  if (dim.module < 0.2) err("module-small", `${g.name}: módulo ${fmt(dim.module, 3)} mm é pequeno demais para fabricar (mín. 0,2).`);
  if (dim.module > 20) err("module-big", `${g.name}: módulo ${fmt(dim.module, 3)} mm acima do limite da ferramenta (20).`);
  if (g.backlash >= dim.circularPitch / 4)
    err("backlash-big", `${g.name}: folga de ${fmt(g.backlash)} mm deixaria o dente fino demais (máx. ${fmt(dim.circularPitch / 4)} mm).`);
  if (dim.pointed) warn("pointed", `${g.name}: com esses valores o dente fica pontiagudo; a ponta foi limitada a Ø ${fmt(dim.tipRadius * 2)} mm.`);

  const zMin = minTeethNoUndercut(g.pressureAngle);
  if (g.teeth < practicalMinTeeth(g.pressureAngle))
    warn("undercut", `${g.name}: ${g.teeth} dentes com α = ${fmtDeg(g.pressureAngle)} sofrem rebaixo (undercut) ao serem usinados e podem interferir no par. Mínimo sem rebaixo: ${Math.ceil(zMin)}.`);
  else if (g.teeth < zMin)
    out.push({ severity: "info", code: "undercut-light", message: `${g.name}: rebaixo leve (mínimo teórico ${Math.ceil(zMin)} dentes com α = ${fmtDeg(g.pressureAngle)}).`, gearIds: [g.id] });

  if (g.bore.shape !== "none") {
    const pe = boreParamError(g.bore);
    if (pe) err("bore-param", `${g.name}: ${pe}`);
    else {
      const rc = boreMaxRadius(g.bore, boreClearance);
      const rf = dim.rootDiameter / 2;
      if (rc > rf - minWall(dim.module))
        err("bore-wall", `${g.name}: o furo (até ${fmt(rc, 2)} mm do centro, com folga) não deixa a parede mínima de ${fmt(minWall(dim.module))} mm até a raiz dos dentes (raio ${fmt(rf, 2)} mm).`);
      if (!boreContainsCenter(g.bore))
        warn("bore-offcenter", `${g.name}: o centro da engrenagem fica fora do furo — o eixo não passaria pelo centro de rotação.`);
    }
  }
  if (moduleSeries(dim.module) === null)
    out.push({ severity: "info", code: "module-nonstd", message: `${g.name}: módulo ${fmt(dim.module, 3)} mm não é padronizado (ISO 54). Engrena só com outra de mesmo módulo.`, gearIds: [g.id] });
  return out;
}

/** Distância entre centros teórica de um par externo. */
export function centerDistance(m: number, z1: number, z2: number) {
  return (m * (z1 + z2)) / 2;
}

export interface PairAnalysis {
  centerDistance: number;
  /** Razão de contato (≥ 1,2 recomendado). */
  contactRatio: number;
  /** Interferência de evolvente: ponta de uma invade abaixo da base da outra. */
  interferenceOnA: boolean;
  interferenceOnB: boolean;
  ratio: number;
}

export function analyzePair(a: GearDimensions, b: GearDimensions): PairAnalysis {
  const aDist = centerDistance(a.module, a.teeth, b.teeth);
  const alpha = a.pressureAngleRad;
  const ra1 = a.tipRadius;
  const ra2 = b.tipRadius;
  const rb1 = a.baseDiameter / 2;
  const rb2 = b.baseDiameter / 2;
  const lineOfAction = aDist * Math.sin(alpha);
  const contact = (Math.sqrt(Math.max(0, ra1 * ra1 - rb1 * rb1)) + Math.sqrt(Math.max(0, ra2 * ra2 - rb2 * rb2)) - lineOfAction) / (Math.PI * a.module * Math.cos(alpha));
  // Sem interferência se a ponta de B não passar do ponto de tangência T1 da reta de ação.
  const limB = Math.sqrt(rb2 * rb2 + lineOfAction * lineOfAction);
  const limA = Math.sqrt(rb1 * rb1 + lineOfAction * lineOfAction);
  return {
    centerDistance: aDist,
    contactRatio: contact,
    interferenceOnA: ra2 > limB + 1e-6,
    interferenceOnB: ra1 > limA + 1e-6,
    ratio: b.teeth / a.teeth,
  };
}

export const sameModule = (m1: number, m2: number) => Math.abs(m1 - m2) <= 1e-6 * Math.max(1, m1);

/* ------------------------------------------------------------ formatação */

export function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
export const fmtDeg = (d: number) => `${fmt(d, 1)}°`;
export const fmtRatio = (r: number) => (r >= 1 ? `${fmt(r, 3)} : 1` : `1 : ${fmt(1 / r, 3)}`);
export const isClose = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol + EPS;

/**
 * Solver de compatibilidade (assistente de dimensionamento).
 *
 * Procura módulos comuns e números inteiros de dentes que atendam, da melhor
 * forma possível, aos diâmetros desejados, à relação de transmissão e à
 * distância entre eixos. Nunca altera o pedido: devolve alternativas
 * ordenadas com o desvio de cada grandeza.
 */
import {
  ADDENDUM_COEF,
  MAX_TEETH,
  MIN_TEETH,
  STANDARD_MODULES,
  analyzePair,
  centerDistance,
  gearDimensions,
  minTeethNoUndercut,
  moduleSeries,
  practicalMinTeeth,
} from "./math";

export type DiameterKind = "pitch" | "outside";

export interface SolverGearInput {
  /** Diâmetro desejado (mm); vazio = livre. */
  diameter?: number | null;
  diameterKind: DiameterKind;
  /** Dentes bloqueados (preservados). */
  lockedTeeth?: number | null;
  /** Diâmetro bloqueado: só aceita soluções com erro ≤ 0,01 mm. */
  lockDiameter?: boolean;
}

export interface SolverRequest {
  gears: SolverGearInput[];
  /** Relação total desejada (dentes da última ÷ dentes da primeira). */
  ratio?: number | null;
  /** Distância entre eixos desejada (só para pares, n = 2). */
  centerDistance?: number | null;
  lockCenterDistance?: boolean;
  pressureAngle: number;
  /** Módulo bloqueado (preservado). */
  lockedModule?: number | null;
  /** Aceita módulos fora da ISO 54 (calculados para acertar a medida). */
  allowNonStandard?: boolean;
  /** Evita soluções com rebaixo (undercut). */
  avoidUndercut?: boolean;
  maxResults?: number;
}

export interface Deviation {
  label: string;
  requested: number;
  actual: number;
  delta: number;
  /** Relativo (0,01 = 1%). */
  relative: number;
  unit: "mm" | "ratio";
}

export interface SolverSolution {
  module: number;
  standard: "I" | "II" | null;
  teeth: number[];
  pitchDiameters: number[];
  outsideDiameters: number[];
  /** Distâncias entre centros de cada par consecutivo. */
  centerDistances: number[];
  ratio: number;
  deviations: Deviation[];
  warnings: string[];
  score: number;
  exact: boolean;
}

export interface SolverResult {
  solutions: SolverSolution[];
  error?: string;
  /** Pedido atendido exatamente por alguma solução? */
  exact: boolean;
  /** Dados do pedido que não podem valer ao mesmo tempo. */
  conflicts?: string[];
}

const diameterOf = (kind: DiameterKind, m: number, z: number) => (kind === "pitch" ? m * z : m * (z + 2 * ADDENDUM_COEF));
const teethFor = (kind: DiameterKind, m: number, d: number) => (kind === "pitch" ? d / m : d / m - 2 * ADDENDUM_COEF);
const validZ = (z: number) => Number.isInteger(z) && z >= MIN_TEETH && z <= MAX_TEETH;

export function solveGearSet(req: SolverRequest): SolverResult {
  const n = req.gears.length;
  if (n < 2) return { solutions: [], exact: false, error: "Informe pelo menos duas engrenagens." };
  const hasAny = req.gears.some((g) => (g.diameter ?? 0) > 0 || validZ(g.lockedTeeth ?? NaN)) || (req.ratio ?? 0) > 0 || (req.centerDistance ?? 0) > 0;
  if (!hasAny) return { solutions: [], exact: false, error: "Informe ao menos um diâmetro, um número de dentes, a relação ou a distância entre eixos." };
  for (const [i, g] of req.gears.entries()) {
    if (g.lockedTeeth != null && !validZ(g.lockedTeeth)) return { solutions: [], exact: false, error: `Engrenagem ${i + 1}: dentes bloqueados devem ser inteiros entre ${MIN_TEETH} e ${MAX_TEETH}.` };
    if (g.lockDiameter && !((g.diameter ?? 0) > 0)) return { solutions: [], exact: false, error: `Engrenagem ${i + 1}: para bloquear o diâmetro, informe-o.` };
  }
  if (req.centerDistance && n !== 2) return { solutions: [], exact: false, error: "A distância entre eixos vale para um par (duas engrenagens)." };

  // Módulos candidatos.
  let modules: number[];
  if (req.lockedModule && req.lockedModule > 0) modules = [req.lockedModule];
  else {
    modules = [...STANDARD_MODULES];
    if (req.allowNonStandard) {
      // Módulos que acertam exatamente cada diâmetro informado, com dentes vizinhos.
      for (const g of req.gears) {
        if (!(g.diameter && g.diameter > 0)) continue;
        for (let z = MIN_TEETH; z <= 150; z++) {
          const m = g.diameterKind === "pitch" ? g.diameter / z : g.diameter / (z + 2 * ADDENDUM_COEF);
          if (m >= 0.3 && m <= 10) modules.push(Math.round(m * 1e4) / 1e4);
        }
      }
      if (req.centerDistance && req.centerDistance > 0) {
        for (let s = 2 * MIN_TEETH; s <= 2 * MAX_TEETH; s++) {
          const m = (2 * req.centerDistance) / s;
          if (m >= 0.3 && m <= 10) modules.push(Math.round(m * 1e4) / 1e4);
        }
      }
    }
  }
  modules = [...new Set(modules)];

  const all: SolverSolution[] = [];
  const zMinPractical = practicalMinTeeth(req.pressureAngle);
  for (const m of modules) {
    // Candidatos de dentes por engrenagem.
    const cands: number[][] = req.gears.map((g) => {
      if (g.lockedTeeth != null) return [g.lockedTeeth];
      if (g.diameter && g.diameter > 0) {
        const zf = teethFor(g.diameterKind, m, g.diameter);
        const out = [Math.floor(zf) - 1, Math.floor(zf), Math.ceil(zf), Math.ceil(zf) + 1].filter(validZ);
        return [...new Set(out)];
      }
      return [];
    });
    // Engrenagens sem informação: derivar pela relação ou pela distância.
    const S = req.centerDistance ? (2 * req.centerDistance) / m : null;
    if (n === 2) {
      const [c0, c1] = cands;
      if (!c0.length && !c1.length) {
        if (S && req.ratio) {
          const z1 = S / (1 + req.ratio);
          c0.push(...[Math.floor(z1) - 1, Math.floor(z1), Math.ceil(z1), Math.ceil(z1) + 1].filter(validZ));
        } else if (S) {
          // só distância: par 1:1 e vizinhos
          const z1 = S / 2;
          c0.push(...[Math.floor(z1), Math.ceil(z1)].filter(validZ));
        } else if (req.ratio) {
          for (let z = Math.max(MIN_TEETH, zMinPractical); z <= 40; z++) c0.push(z);
        }
      }
      if (!c1.length && c0.length) {
        const set = new Set<number>();
        for (const z0 of c0) {
          if (S) for (const s of [Math.floor(S), Math.ceil(S)]) set.add(s - z0);
          if (req.ratio) {
            const z = z0 * req.ratio;
            set.add(Math.floor(z));
            set.add(Math.ceil(z));
          }
        }
        c1.push(...[...set].filter(validZ));
      } else if (!c0.length && c1.length) {
        const set = new Set<number>();
        for (const z1 of c1) {
          if (S) for (const s of [Math.floor(S), Math.ceil(S)]) set.add(s - z1);
          if (req.ratio) {
            const z = z1 / req.ratio;
            set.add(Math.floor(z));
            set.add(Math.ceil(z));
          }
        }
        c0.push(...[...set].filter(validZ));
      }
    } else {
      // n > 2: a relação total depende da primeira e da última (as do meio são loucas).
      const last = n - 1;
      if (!cands[0].length && cands[last].length && req.ratio) {
        const set = new Set<number>();
        for (const zl of cands[last]) (set.add(Math.floor(zl / req.ratio)), set.add(Math.ceil(zl / req.ratio)));
        cands[0] = [...set].filter(validZ);
      }
      if (!cands[last].length && cands[0].length && req.ratio) {
        const set = new Set<number>();
        for (const z0 of cands[0]) (set.add(Math.floor(z0 * req.ratio)), set.add(Math.ceil(z0 * req.ratio)));
        cands[last] = [...set].filter(validZ);
      }
      // Intermediárias sem dados: tamanho da vizinha (só para transmitir).
      for (let i = 0; i < n; i++) if (!cands[i].length) cands[i] = [Math.max(zMinPractical, 17)];
    }
    if (cands.some((c) => !c.length)) continue;

    // Produto cartesiano limitado.
    let combos: number[][] = [[]];
    for (const c of cands) {
      const next: number[][] = [];
      for (const prefix of combos) for (const z of c) next.push([...prefix, z]);
      combos = next;
      if (combos.length > 20000) break;
    }
    for (const teeth of combos) {
      if (teeth.length !== n) continue;
      const sol = evaluate(req, m, teeth);
      if (sol) all.push(sol);
    }
  }

  all.sort((a, b) => a.score - b.score);
  const seen = new Set<string>();
  const solutions: SolverSolution[] = [];
  for (const s of all) {
    const key = `${s.module}|${s.teeth.join(",")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    solutions.push(s);
    if (solutions.length >= (req.maxResults ?? 6)) break;
  }
  if (!solutions.length) return { solutions, exact: false, error: "Nenhuma combinação atende aos bloqueios informados. Desbloqueie algum parâmetro ou permita módulos não padronizados." };
  return { solutions, exact: solutions[0].exact, conflicts: requestConflicts(req) };
}

/** Aponta pedidos contraditórios (ex.: diâmetros 30 e 60 com relação 2,5). */
function requestConflicts(req: SolverRequest): string[] {
  const out: string[] = [];
  const first = req.gears[0];
  const last = req.gears[req.gears.length - 1];
  const sameKind = first.diameterKind === "pitch" && last.diameterKind === "pitch";
  if (req.ratio && first.diameter && last.diameter && sameKind) {
    const implied = last.diameter / first.diameter;
    if (Math.abs(implied - req.ratio) / req.ratio > 0.01)
      out.push(`Os diâmetros primitivos informados implicam relação ${implied.toFixed(3)}, diferente da relação pedida (${req.ratio}). Não dá para atender aos dois exatamente.`);
  }
  if (req.centerDistance && req.gears.length === 2 && first.diameter && last.diameter && sameKind) {
    const implied = (first.diameter + last.diameter) / 2;
    if (Math.abs(implied - req.centerDistance) > 0.01)
      out.push(`Com esses diâmetros primitivos a distância entre eixos seria ${implied.toFixed(2)} mm, não ${req.centerDistance} mm.`);
  }
  return out;
}

function evaluate(req: SolverRequest, m: number, teeth: number[]): SolverSolution | null {
  const n = teeth.length;
  const pitch = teeth.map((z) => m * z);
  const outside = teeth.map((z) => m * (z + 2 * ADDENDUM_COEF));
  const cds = teeth.slice(1).map((z, i) => centerDistance(m, teeth[i], z));
  const ratio = teeth[n - 1] / teeth[0];
  const deviations: Deviation[] = [];
  const warnings: string[] = [];
  let score = 0;

  for (const [i, g] of req.gears.entries()) {
    if (!(g.diameter && g.diameter > 0)) continue;
    const actual = diameterOf(g.diameterKind, m, teeth[i]);
    const delta = actual - g.diameter;
    if (g.lockDiameter && Math.abs(delta) > 0.01) return null;
    const rel = delta / g.diameter;
    deviations.push({ label: `Ø ${g.diameterKind === "pitch" ? "primitivo" : "externo"} da engrenagem ${i + 1}`, requested: g.diameter, actual, delta, relative: rel, unit: "mm" });
    score += Math.abs(rel) * 100;
  }
  if (req.ratio && req.ratio > 0) {
    const delta = ratio - req.ratio;
    const rel = delta / req.ratio;
    deviations.push({ label: "Relação de transmissão", requested: req.ratio, actual: ratio, delta, relative: rel, unit: "ratio" });
    score += Math.abs(rel) * 150;
  }
  if (req.centerDistance && req.centerDistance > 0) {
    const delta = cds[0] - req.centerDistance;
    if (req.lockCenterDistance && Math.abs(delta) > 0.01) return null;
    const rel = delta / req.centerDistance;
    deviations.push({ label: "Distância entre eixos", requested: req.centerDistance, actual: cds[0], delta, relative: rel, unit: "mm" });
    score += Math.abs(rel) * 150;
  }

  const series = moduleSeries(m);
  if (series === "II") score += 0.4;
  if (series === null) score += 1.5;

  const zMin = minTeethNoUndercut(req.pressureAngle);
  const zPractical = practicalMinTeeth(req.pressureAngle);
  for (const [i, z] of teeth.entries()) {
    if (z < zPractical) {
      if (req.avoidUndercut) return null;
      warnings.push(`Engrenagem ${i + 1}: ${z} dentes sofrem rebaixo (undercut) com α = ${req.pressureAngle}°.`);
      score += 3 + (zPractical - z);
    } else if (z < zMin) score += 0.3;
  }
  for (let i = 0; i + 1 < n; i++) {
    const a = gearDimensions({ teeth: teeth[i], sizing: { mode: "module", value: m }, pressureAngle: req.pressureAngle, backlash: 0 });
    const b = gearDimensions({ teeth: teeth[i + 1], sizing: { mode: "module", value: m }, pressureAngle: req.pressureAngle, backlash: 0 });
    const an = analyzePair(a, b);
    if (an.contactRatio < 1) return null;
    if (an.contactRatio < 1.2) {
      warnings.push(`Par ${i + 1}–${i + 2}: razão de contato baixa (${an.contactRatio.toFixed(2)}).`);
      score += 1;
    }
    if (an.interferenceOnA || an.interferenceOnB) {
      warnings.push(`Par ${i + 1}–${i + 2}: risco de interferência de evolvente.`);
      score += 2;
    }
  }
  if (series === null) warnings.push(`Módulo ${m} mm não é padronizado (ISO 54).`);
  // Leve preferência por módulos maiores (dentes mais robustos na impressão).
  score += 0.02 / m;
  const exact = deviations.every((d) => Math.abs(d.unit === "mm" ? d.delta : d.relative) <= (d.unit === "mm" ? 0.01 : 1e-6));
  return { module: m, standard: series, teeth, pitchDiameters: pitch, outsideDiameters: outside, centerDistances: cds, ratio, deviations, warnings, score, exact };
}

export interface TeethSuggestion {
  module: number;
  teeth: number;
  diameter: number;
  delta: number;
  standard: "I" | "II" | null;
  undercut: boolean;
}

/** Modo 4: diâmetro desejado → dentes recomendados para módulos padronizados. */
export function suggestTeethForDiameter(diameter: number, kind: DiameterKind, pressureAngle: number, modules: readonly number[] = STANDARD_MODULES, max = 8): TeethSuggestion[] {
  if (!(diameter > 0)) return [];
  const zPractical = practicalMinTeeth(pressureAngle);
  const out: TeethSuggestion[] = [];
  for (const m of modules) {
    const zf = teethFor(kind, m, diameter);
    for (const z of new Set([Math.floor(zf), Math.ceil(zf)])) {
      if (!validZ(z)) continue;
      const d = diameterOf(kind, m, z);
      out.push({ module: m, teeth: z, diameter: d, delta: d - diameter, standard: moduleSeries(m), undercut: z < zPractical });
    }
  }
  const score = (s: TeethSuggestion) => Math.abs(s.delta) / diameter * 100 + (s.standard === "II" ? 0.3 : 0) + (s.undercut ? 3 : 0) + (s.teeth > 120 ? 1 : 0);
  return out.sort((a, b) => score(a) - score(b)).slice(0, max);
}

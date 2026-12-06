/**
 * Furo central personalizável. Funções puras (sem Three.js e sem React).
 *
 * Cada formato vira um contorno fechado no sentido horário, já com a folga de
 * fabricação aplicada (a peça fica com o furo um pouco maior que o eixo) e a
 * rotação do furo. O mesmo contorno é usado na tela, na validação e no STL.
 */
import type { BoreShape, GearBore } from "../types";

export type Pt = [number, number];

export const BORE_SHAPES: BoreShape[] = ["circle", "square", "hex", "polygon", "d", "double-d", "key", "cross", "custom", "none"];

export const BORE_LABEL: Record<BoreShape, string> = {
  circle: "Circular",
  square: "Quadrado",
  hex: "Hexagonal",
  polygon: "Polígono regular",
  d: "Formato D",
  "double-d": "Duplo D",
  key: "Com chaveta",
  cross: "Cruz (eixo LEGO)",
  custom: "Personalizado (pontos)",
  none: "Sem furo",
};

/** Rótulo da medida principal de cada formato. */
export const BORE_SIZE_LABEL: Record<BoreShape, string> = {
  circle: "Ø do eixo",
  square: "Lado",
  hex: "Entre faces",
  polygon: "Entre faces",
  d: "Ø do eixo",
  "double-d": "Ø do eixo",
  key: "Ø do eixo",
  cross: "Largura total",
  custom: "",
  none: "",
};

/** Valores iniciais sensatos ao trocar de formato (mantém a medida principal). */
export function boreDefaults(shape: BoreShape, size: number): GearBore {
  const s = size > 0 ? size : 5;
  switch (shape) {
    case "d":
      return { shape, size: s, flatDepth: round(0.1 * s) };
    case "double-d":
      return { shape, size: s, flatsWidth: round(0.8 * s) };
    case "key":
      return { shape, size: s, keyWidth: round(Math.max(0.5, 0.25 * s)), keyDepth: round(Math.max(0.3, 0.12 * s)) };
    case "polygon":
      return { shape, size: s, sides: 8 };
    case "cross":
      // Eixo LEGO Technic: 4,8 mm de ponta a ponta, braços de 1,8 mm.
      return { shape, size: s, armWidth: round(Math.min(0.375 * s, s * 0.9)) };
    case "custom":
      return { shape, size: s, points: regular(6, s / 2).map(([x, y]) => [round(x), round(y)] as Pt) };
    default:
      return { shape, size: s };
  }
}

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;
const polar = (r: number, a: number): Pt => [r * Math.cos(a), r * Math.sin(a)];
function regular(n: number, R: number, phase = 0): Pt[] {
  return Array.from({ length: n }, (_, i) => polar(R, phase + (2 * Math.PI * i) / n));
}

export function signedArea(pts: Pt[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export function hasSelfIntersection(pts: Pt[]): boolean {
  const n = pts.length;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (let i = 0; i < n; i++) {
    const a1 = pts[i];
    const a2 = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const b1 = pts[j];
      const b2 = pts[(j + 1) % n];
      const d1 = cross(a1, a2, b1);
      const d2 = cross(a1, a2, b2);
      const d3 = cross(b1, b2, a1);
      const d4 = cross(b1, b2, a2);
      if (d1 * d2 < 0 && d3 * d4 < 0) return true;
    }
  }
  return false;
}

export function dedupe(pts: Pt[], eps = 1e-7): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > eps) out.push(p);
  }
  while (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= eps) out.pop();
  return out;
}

/** Desloca um polígono anti-horário para fora em `d` (cantos em quina). */
export function offsetPolygon(pts: Pt[], d: number): Pt[] {
  if (Math.abs(d) < 1e-12) return pts;
  const n = pts.length;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const n1 = normalOut(p0, p1);
    const n2 = normalOut(p1, p2);
    let bx = n1[0] + n2[0];
    let by = n1[1] + n2[1];
    const bl = Math.hypot(bx, by);
    if (bl < 1e-9) {
      bx = n1[0];
      by = n1[1];
    } else {
      bx /= bl;
      by /= bl;
    }
    const cos = Math.max(0.25, bx * n1[0] + by * n1[1]); // limita quinas muito agudas
    out.push([p1[0] + (bx * d) / cos, p1[1] + (by * d) / cos]);
  }
  return out;
}
function normalOut(a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  return [dy / l, -dx / l]; // à direita do sentido anti-horário = para fora
}

/**
 * Completa parâmetros secundários ausentes com o padrão do formato (ex.: o D
 * da primeira versão tinha rebaixo fixo de 10%). O personalizado não é
 * completado: sem pontos, é inválido.
 */
export function resolveBore(b: GearBore): GearBore {
  if (b.shape === "custom" || b.shape === "none") return b;
  const d = boreDefaults(b.shape, b.size);
  const out: GearBore = { ...d, ...b };
  for (const k of Object.keys(b) as (keyof GearBore)[]) if (b[k] === undefined) (out as unknown as Record<string, unknown>)[k] = d[k];
  return out;
}

/** Problema nos parâmetros do furo (independe da engrenagem), ou null. */
export function boreParamError(input: GearBore): string | null {
  const b = resolveBore(input);
  if (b.shape === "none") return null;
  if (b.shape === "custom") {
    const pts = b.points ?? [];
    if (pts.length < 3) return "o furo personalizado precisa de pelo menos 3 pontos.";
    if (pts.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) return "há coordenadas inválidas no furo personalizado.";
    const clean = dedupe(pts as Pt[]);
    if (clean.length < 3) return "o furo personalizado tem pontos repetidos demais.";
    if (hasSelfIntersection(clean)) return "o contorno do furo personalizado se cruza; reordene os pontos.";
    if (Math.abs(signedArea(clean)) < 0.05) return "o furo personalizado não tem área (pontos alinhados?).";
    return null;
  }
  if (!(b.size > 0)) return "informe a medida do furo.";
  const r = b.size / 2;
  switch (b.shape) {
    case "d":
      if (!(b.flatDepth! > 0) || b.flatDepth! >= r) return `a profundidade do rebaixo D deve ficar entre 0 e ${round(r)} mm.`;
      break;
    case "double-d":
      if (!(b.flatsWidth! > 0) || b.flatsWidth! >= b.size) return `a distância entre faces do duplo D deve ser menor que o diâmetro (${b.size} mm).`;
      break;
    case "key":
      if (!(b.keyWidth! > 0) || b.keyWidth! >= b.size * 0.9) return "a largura da chaveta deve ser maior que zero e menor que 90% do diâmetro.";
      if (!(b.keyDepth! > 0)) return "informe a profundidade da chaveta.";
      break;
    case "polygon":
      if (!Number.isInteger(b.sides) || b.sides! < 3 || b.sides! > 12) return "o polígono deve ter de 3 a 12 lados.";
      break;
    case "cross":
      if (!(b.armWidth! > 0) || b.armWidth! >= b.size) return "a espessura do braço da cruz deve ser menor que a largura total.";
      break;
  }
  return null;
}

/**
 * Contorno do furo (sentido horário), com folga `clearance` (aumento total
 * da medida, como num diâmetro) e rotação aplicadas. Vazio se não houver furo
 * ou se os parâmetros forem inválidos.
 */
export function boreOutline(input: GearBore, clearance = 0, segments = 64): Pt[] {
  const b = resolveBore(input);
  if (b.shape === "none" || boreParamError(b)) return [];
  const c = Math.max(0, clearance);
  const r = (b.size + c) / 2;
  let pts: Pt[] = []; // construído no sentido anti-horário
  // Arcos e círculos são circunscritos (o meio de cada segmento fica no raio
  // nominal): o furo impresso não sai menor que o eixo por causa da facetagem.
  const arc = (R: number, a0: number, a1: number, minSeg = 4) => {
    const n = Math.max(minSeg, Math.ceil((segments * Math.abs(a1 - a0)) / (2 * Math.PI)));
    const Rc = R / Math.cos(Math.abs(a1 - a0) / n / 2);
    for (let i = 0; i <= n; i++) pts.push(polar(i === 0 || i === n ? R : Rc, a0 + ((a1 - a0) * i) / n));
  };
  switch (b.shape) {
    case "circle":
      pts = regular(segments, r / Math.cos(Math.PI / segments));
      break;
    case "square": {
      const h = r;
      pts = [
        [h, -h],
        [h, h],
        [-h, h],
        [-h, -h],
      ];
      break;
    }
    case "hex":
      // `size` = distância entre faces; faces paralelas ao eixo Y.
      pts = regular(6, r / Math.cos(Math.PI / 6), Math.PI / 6);
      break;
    case "polygon": {
      const n = b.sides!;
      pts = regular(n, r / Math.cos(Math.PI / n), Math.PI / n - Math.PI / 2);
      break;
    }
    case "d": {
      const h = b.size / 2 - b.flatDepth! + c / 2; // face plana em y = h
      const a = Math.asin(Math.min(1, h / r));
      pts.push([Math.sqrt(r * r - h * h), h], [-Math.sqrt(r * r - h * h), h]);
      arc(r, Math.PI - a, 2 * Math.PI + a, 8);
      break;
    }
    case "double-d": {
      const h = (b.flatsWidth! + c) / 2;
      const a = Math.asin(Math.min(1, h / r));
      arc(r, -a, a);
      arc(r, Math.PI - a, Math.PI + a);
      break;
    }
    case "key": {
      const xh = (b.keyWidth! + c) / 2;
      const top = b.size / 2 + b.keyDepth! + c / 2;
      const yc = Math.sqrt(Math.max(0, r * r - xh * xh));
      const a = Math.atan2(yc, xh);
      pts.push([xh, top], [-xh, top]);
      arc(r, Math.PI - a, 2 * Math.PI + a, 8);
      break;
    }
    case "cross": {
      const L = r;
      const w = (b.armWidth! + c) / 2;
      pts = [
        [L, -w],
        [L, w],
        [w, w],
        [w, L],
        [-w, L],
        [-w, w],
        [-L, w],
        [-L, -w],
        [-w, -w],
        [-w, -L],
        [w, -L],
        [w, -w],
      ];
      break;
    }
    case "custom": {
      let poly = dedupe((b.points ?? []) as Pt[]);
      if (signedArea(poly) < 0) poly = [...poly].reverse();
      pts = offsetPolygon(poly, c / 2);
      break;
    }
  }
  const rot = ((b.rotation ?? 0) * Math.PI) / 180;
  if (rot) pts = pts.map(([x, y]) => [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)]);
  pts = dedupe(pts);
  if (signedArea(pts) > 0) pts.reverse();
  return pts;
}

/**
 * Maior distância do centro até o contorno do furo (para a parede mínima).
 * Usa a facetagem mais grossa (rascunho), o caso mais conservador.
 */
export function boreMaxRadius(b: GearBore, clearance = 0, segments = 32): number {
  const pts = boreOutline(b, clearance, segments);
  return pts.reduce((m, [x, y]) => Math.max(m, Math.hypot(x, y)), 0);
}

/** O centro (eixo de rotação) fica dentro do furo? Furo fora do centro gira excêntrico. */
export function boreContainsCenter(b: GearBore): boolean {
  const pts = boreOutline(b, 0, 32);
  if (!pts.length) return true;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > 0 !== yj > 0 && 0 < ((xj - xi) * (0 - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Texto "x, y" por linha ↔ pontos. */
export function pointsToText(pts: Array<[number, number]>): string {
  return pts.map(([x, y]) => `${round(x)}, ${round(y)}`).join("\n");
}

export function parsePointsText(text: string): { points: Array<[number, number]> | null; error: string | null } {
  const lines = text
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  const pts: Array<[number, number]> = [];
  for (const [i, line] of lines.entries()) {
    // Separador: vírgula, espaço ou tabulação; decimais com ponto (ex.: "2.5, -1").
    const nums = line.split(/[\s,]+/).filter(Boolean).map(Number);
    if (nums.length !== 2 || !nums.every(Number.isFinite)) return { points: null, error: `Linha ${i + 1}: use "x, y" com ponto decimal (ex.: 2.5, -1).` };
    pts.push([nums[0], nums[1]]);
  }
  if (pts.length < 3) return { points: null, error: "Informe pelo menos 3 pontos." };
  return { points: pts, error: null };
}

/** Contorno atual (sem folga) como pontos editáveis — ponto de partida do personalizado. */
export function boreToPoints(b: GearBore): Array<[number, number]> {
  const pts = boreOutline({ ...b, shape: b.shape === "circle" ? "polygon" : b.shape, sides: b.shape === "circle" ? 12 : b.sides }, 0, 24);
  return [...pts].reverse().map(([x, y]) => [round(x), round(y)]);
}

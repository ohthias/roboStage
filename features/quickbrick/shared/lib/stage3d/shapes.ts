/**
 * Contornos das peças feitas aqui: dedos, engrenagens, cremalheiras e caçambas, em
 * mm. A tela e os arquivos de impressão usam os mesmos, então sai da impressora o
 * que aparece no 3D. Cada sólido é um prisma fechado; sólidos da mesma peça se
 * sobrepõem um pouco, para o fatiador juntá-los.
 */
import * as THREE from "three";
import type { FingerShape } from "@/features/quickbrick/shared/lib/robot-core/contract";

/**
 * Dos eixos do robô (x direita, y frente, z cima, mm) para os do modelo (X = −direita,
 * Y = cima, Z = frente, m). Fica aqui porque este arquivo não importa nenhum outro do
 * 3D: numa importação circular, uma constante feita com `MM` nasceria inválida.
 */
export const TO_MODEL = new THREE.Matrix4().set(-0.001, 0, 0, 0, 0, 0, 0.001, 0, 0, 0.001, 0, 0, 0, 0, 0, 1);

type P2 = readonly [number, number];
const { PI } = Math;

export const circle = (x: number, y: number, d: number) => new THREE.Path().absarc(x, y, d / 2, 0, PI * 2, true) as THREE.Path;
/** polígono com o raio pedido em cada canto; o arco encolhe quando o lado é curto */
export function rounded(pts: readonly { x: number; y: number; r: number }[]): THREE.Shape {
  const s = new THREE.Shape();
  const n = pts.length;
  const ccw = pts.reduce((a, p, i) => a + p.x * pts[(i + 1) % n].y - pts[(i + 1) % n].x * p.y, 0) > 0;
  const list = ccw ? pts : [...pts].reverse();
  list.forEach((p, i) => {
    const [a, b] = [list[(i + n - 1) % n], list[(i + 1) % n]];
    const [u, v] = [new THREE.Vector2(a.x - p.x, a.y - p.y), new THREE.Vector2(b.x - p.x, b.y - p.y)];
    const [lu, lv] = [u.length(), v.length()];
    const half = Math.acos(Math.max(-1, Math.min(1, u.dot(v) / (lu * lv || 1)))) / 2;
    const cut = Math.min(p.r / Math.tan(half || 1), lu * 0.49, lv * 0.49);
    const r = cut * Math.tan(half);
    const to = (x: number, y: number) => (i ? s.lineTo(x, y) : s.moveTo(x, y));
    if (!(r > 0.05) || half > 1.5) return void to(p.x, p.y);
    const from = u.clone().setLength(cut).add(new THREE.Vector2(p.x, p.y));
    const end = v.clone().setLength(cut).add(new THREE.Vector2(p.x, p.y));
    const c = u.clone().normalize().add(v.clone().normalize()).setLength(Math.hypot(cut, r)).add(new THREE.Vector2(p.x, p.y));
    to(from.x, from.y);
    // canto para fora gira no sentido do contorno; canto para dentro, ao contrário
    s.absarc(c.x, c.y, r, Math.atan2(from.y - c.y, from.x - c.x), Math.atan2(end.y - c.y, end.x - c.x), u.x * v.y - u.y * v.x > 0);
  });
  s.closePath();
  return s;
}
/** abertura retangular de cantos redondos, no sentido dos furos */
export function opening(x: number, y: number, w: number, l: number, r = 4): THREE.Path {
  const q = Math.min(r, w / 2 - 0.01, l / 2 - 0.01);
  const [a, b] = [w / 2, l / 2];
  const p = new THREE.Path();
  p.moveTo(x - a, y - b + q).lineTo(x - a, y + b - q).absarc(x - a + q, y + b - q, q, PI, PI / 2, true);
  p.lineTo(x + a - q, y + b).absarc(x + a - q, y + b - q, q, PI / 2, 0, true);
  p.lineTo(x + a, y - b + q).absarc(x + a - q, y - b + q, q, 0, -PI / 2, true);
  return p.lineTo(x - a + q, y - b).absarc(x - a + q, y - b + q, q, -PI / 2, -PI, true) as THREE.Path;
}
/** centro e diâmetro de um furo redondo; `null` se for rasgo ou outra forma */
export function holeOf(p: THREE.Path): { x: number; y: number; d: number } | null {
  const c = p.curves.length === 1 ? p.curves[0] : null;
  return c instanceof THREE.EllipseCurve && c.xRadius === c.yRadius && Math.abs(c.aEndAngle - c.aStartAngle) > 6.28 ? { x: c.aX, y: c.aY, d: c.xRadius * 2 } : null;
}
/** rasgo arredondado, para cabos e abraçadeiras; `w` na largura e `l` no comprimento, com as pontas redondas */
export function slot(w: number, l: number, x: number, y: number): THREE.Path {
  const p = new THREE.Path();
  const [r, wide] = [Math.min(w, l) / 2, w > l];
  const k = Math.abs(w - l) / 2;
  if (wide) return p.moveTo(x + k, y - r).lineTo(x - k, y - r).absarc(x - k, y, r, -PI / 2, PI / 2, true).lineTo(x + k, y + r).absarc(x + k, y, r, PI / 2, -PI / 2, true) as THREE.Path;
  return p.moveTo(x - r, y - k).lineTo(x - r, y + k).absarc(x, y + k, r, PI, 0, true).lineTo(x + r, y - k).absarc(x, y - k, r, 0, -PI, true) as THREE.Path;
}
export const polygon = (pts: readonly P2[]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
export function rect(w: number, l: number, x = 0, y = 0, r = 0) {
  const [a, b] = [w / 2, l / 2];
  const q = Math.min(r, a - 0.01, b - 0.01);
  if (q <= 0) return polygon([[x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]]);
  const s = new THREE.Shape();
  s.moveTo(x - a + q, y - b);
  s.lineTo(x + a - q, y - b).absarc(x + a - q, y - b + q, q, -PI / 2, 0, false);
  s.lineTo(x + a, y + b - q).absarc(x + a - q, y + b - q, q, 0, PI / 2, false);
  s.lineTo(x - a + q, y + b).absarc(x - a + q, y + b - q, q, PI / 2, PI, false);
  s.lineTo(x - a, y - b + q).absarc(x - a + q, y - b + q, q, PI, (3 * PI) / 2, false);
  return s;
}
export function disc(d: number, x = 0, y = 0) {
  return new THREE.Shape().absarc(x, y, d / 2, 0, PI * 2, false) as THREE.Shape;
}

/** faixa de espessura `t` que acompanha uma linha quebrada */
export function ribbon(pts: readonly P2[], t: number): THREE.Shape {
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y));
  const side = (s: number) =>
    v.map((p, i) => {
      const a = i ? p.clone().sub(v[i - 1]).normalize() : null;
      const b = i < v.length - 1 ? v[i + 1].clone().sub(p).normalize() : null;
      const na = a && new THREE.Vector2(-a.y, a.x);
      const nb = b && new THREE.Vector2(-b.y, b.x);
      const n = na && nb ? na.clone().add(nb).normalize() : (na ?? nb)!;
      // a quina fica com a mesma espessura, até um limite
      const k = na && nb ? 1 / Math.max(0.5, n.dot(nb)) : 1;
      return p.clone().add(n.multiplyScalar((s * t * k) / 2));
    });
  return new THREE.Shape([...side(-1), ...side(1).reverse()]);
}

/** engrenagem de módulo 1, com o furo pedido */
export function gearShape(teeth: number, hole?: THREE.Path): THREE.Shape {
  const [ro, ri] = [teeth / 2 + 0.95, teeth / 2 - 1.15];
  const pts: P2[] = [];
  for (let i = 0; i < teeth; i++)
    for (const [k, r] of [[0, ri], [0.24, ri + 0.5], [0.36, ro], [0.64, ro], [0.76, ri + 0.5]] as const) {
      const a = ((i + k - 0.5) / teeth) * PI * 2;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  const s = polygon(pts);
  if (hole) s.holes.push(hole);
  return s;
}
/** barra dentada de módulo 1 ao longo de x; os dentes apontam para +y ou −y */
export function rackShape(length: number, width: number, face: 1 | -1): THREE.Shape {
  const n = Math.floor(length / PI);
  const x0 = -(n * PI) / 2;
  const top: P2[] = [];
  for (let i = 0; i < n; i++) for (const [k, h] of [[0, 0], [0.22, 0], [0.38, 2], [0.62, 2], [0.78, 0]] as const) top.push([x0 + (i + k) * PI, width / 2 + h - 1]);
  const pts: P2[] = [[-length / 2, -width / 2], [length / 2, -width / 2], [length / 2, width / 2 - 1], ...top.reverse(), [-length / 2, width / 2 - 1]];
  return polygon(face > 0 ? pts : pts.map(([x, y]): P2 => [x, -y]).reverse());
}

/** furo do eixo: TT com dois lados chatos, cruz LEGO ou D de 3 mm */
export function shaftHole(kind: number): THREE.Path {
  if (kind === 2) {
    const [a, b] = [2.45, 0.95];
    return new THREE.Path([[-b, -a], [-b, -b], [-a, -b], [-a, b], [-b, b], [-b, a], [b, a], [b, b], [a, b], [a, -b], [b, -b], [b, -a]].map(([x, y]) => new THREE.Vector2(x, y)));
  }
  const [r, flat, both] = kind === 3 ? [1.6, 1.1, false] : [2.75, 1.9, true];
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 40; i++) {
    const a = -(i / 40) * PI * 2;
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.max(both ? -flat : -r, Math.min(flat, Math.sin(a) * r))));
  }
  return new THREE.Path(pts);
}

/** raio da vítima do Resgate, para a garra fechar encostando nela */
export const BALL = 25;
export interface GripSize {
  reach: number;
  opening: number;
  finger: FingerShape;
}
/** medidas do mecanismo de dedos: distância entre os eixos, onde eles ficam e quanto giram */
export function gripLayout({ reach, opening }: GripSize) {
  const teeth = Math.max(14, Math.min(30, Math.round(opening * 0.3)));
  const wrist = Math.max(14, reach * 0.3);
  const out = opening / 2 - teeth / 2 + 2;
  const long = reach - wrist;
  return { teeth, spacing: teeth, wrist, out, long, turn: Math.min(0.75, Math.atan2(Math.max(4, opening / 2 - BALL * 0.72), long * 0.62)) };
}
/** linha do meio do dedo direito, do eixo até a ponta: x para fora, y para a frente */
export function fingerLine(g: GripSize, out: number, long: number): P2[] {
  const elbow: P2[] = [[0, 3], [out * 0.55, long * 0.12], [out, long * 0.3]];
  if (g.finger === "straight") return [...elbow, [out, long - 2]];
  if (g.finger === "vee") return [...elbow, [out + 4, long * 0.62], [out - 5, long - 2]];
  // concha: arco com o raio um pouco maior que o da bola
  const r = Math.min(BALL * 1.12, long * 0.36);
  const cy = long - r - 1;
  const cx = out - r;
  const arc = Array.from({ length: 11 }, (_, i): P2 => {
    const a = -0.35 + (i / 10) * 1.65;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
  return [...elbow.slice(0, 2), ...arc];
}
/** perfil da caçamba, de lado: x para a frente, y para cima, com o fundo em 0 */
export function bucketLine(length: number, height: number): P2[] {
  const r = Math.min(height * 0.6, length * 0.3, 22);
  return [[0, height], [0, r], ...Array.from({ length: 6 }, (_, i): P2 => {
    const a = PI + ((i + 1) / 7) * (PI / 2);
    return [r + Math.cos(a) * r, r + Math.sin(a) * r];
  }), [r, 0], [length, 0]];
}

export type Plane = "x" | "y" | "z";
/** prisma em mm, nos eixos do robô (x direita, y frente, z cima); `at` é o começo da extrusão */
export function prism(shape: THREE.Shape, depth: number, plane: Plane = "z", at: readonly [number, number, number] = [0, 0, 0], curve = 14): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: curve });
  const m = new THREE.Matrix4();
  // z: contorno em (x, y); x: em (y, z), crescendo para a direita; y: em (x, z), crescendo para a frente
  if (plane === "x") m.set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
  if (plane === "y") m.set(1, 0, 0, 0, 0, 0, -1, depth, 0, 1, 0, 0, 0, 0, 0, 1);
  return g.applyMatrix4(m).translate(...at);
}

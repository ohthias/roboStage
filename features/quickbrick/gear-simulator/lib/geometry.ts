/**
 * Gerador de geometria das engrenagens, desacoplado do React.
 *
 * 1. `gearProfile` monta o contorno 2D: arco de raiz → concordância → flanco
 *    (trecho radial abaixo do círculo de base + evolvente) → arco da ponta →
 *    flanco oposto → concordância → raiz, para cada dente. Os pontos avançam
 *    sempre no sentido anti-horário em ângulo polar, então o contorno é
 *    estrelado em relação ao centro e não se autointercepta.
 * 2. `boreOutline` (bore.ts) monta o furo personalizável no sentido horário.
 * 3. `extrudeProfile` triangula as tampas e fecha as laterais com vértices
 *    compartilhados: malha fechada e manifold (cada aresta em exatamente dois
 *    triângulos, com orientação oposta), normais para fora.
 *
 * A mesma malha é usada na tela e no STL, então o que se vê é o que se exporta.
 */
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from "three";
import { boreDefaults, boreOutline, boreParamError, dedupe } from "./bore";
import { gearDimensions, involute, minWall, type GearDimensions } from "./math";
import type { BoreShape, Gear, MeshResolution } from "../types";

export type Pt = [number, number];

export const RESOLUTION: Record<MeshResolution, { flank: number; tip: number; root: number; fillet: number; bore: number; label: string }> = {
  draft: { flank: 6, tip: 2, root: 3, fillet: 2, bore: 32, label: "Rascunho" },
  normal: { flank: 12, tip: 4, root: 5, fillet: 4, bore: 64, label: "Normal" },
  fine: { flank: 24, tip: 6, root: 8, fillet: 6, bore: 128, label: "Fina" },
};

const polar = (r: number, a: number): Pt => [r * Math.cos(a), r * Math.sin(a)];

/** Meia espessura angular do dente (em torno do eixo do dente) no raio ρ. */
export function halfAngleAt(dim: GearDimensions, rho: number): number {
  const rb = dim.baseDiameter / 2;
  return rho <= rb ? dim.halfAngleBase : dim.halfAngleBase - involute(Math.acos(rb / rho));
}

export interface ProfileInfo {
  points: Pt[];
  /** Folga angular entre dentes na raiz (meia), rad. ≤ 0 = dentes se sobrepõem. */
  rootGapHalf: number;
}

/** Contorno externo da engrenagem com o dente 0 centrado no eixo +X. */
export function gearProfile(g: Pick<Gear, "teeth" | "sizing" | "pressureAngle" | "backlash">, resolution: MeshResolution = "normal"): ProfileInfo {
  const dim = gearDimensions(g);
  const res = RESOLUTION[resolution];
  const z = dim.teeth;
  const rb = dim.baseDiameter / 2;
  const rf = dim.rootDiameter / 2;
  const ra = dim.tipRadius;
  const pitchAngle = (2 * Math.PI) / z;
  const halfPitch = pitchAngle / 2;

  const aRoot = halfAngleAt(dim, rf);
  const rootGapHalf = halfPitch - aRoot;
  if (rootGapHalf <= 0) return { points: [], rootGapHalf };

  // Concordância flanco-raiz (Bézier quadrática com controle no canto).
  const filletR = Math.min(0.3 * dim.module, 0.6 * (ra - rf));
  const rs = rf + filletR;
  const delta = Math.min(filletR / rf, 0.45 * rootGapHalf);
  const aStart = halfAngleAt(dim, rs);

  // Flanco direito (ângulo negativo) do raio rs até a ponta, ρ crescente.
  const flank: Array<{ r: number; a: number }> = [];
  if (rs < rb) flank.push({ r: rs, a: dim.halfAngleBase });
  const rho0 = Math.max(rs, rb);
  const t0 = Math.sqrt(Math.max(0, (rho0 / rb) ** 2 - 1));
  const t1 = Math.sqrt(Math.max(0, (ra / rb) ** 2 - 1));
  for (let i = 0; i <= res.flank; i++) {
    const t = t0 + ((t1 - t0) * i) / res.flank;
    const r = i === res.flank ? ra : Math.max(rho0, rb * Math.sqrt(1 + t * t));
    flank.push({ r, a: halfAngleAt(dim, r) });
  }

  const fillet = (side: 1 | -1): Pt[] => {
    // Do ponto na raiz até o início do flanco (para side = −1).
    const p0 = polar(rf, side * (aRoot + delta));
    const c = polar(rf, side * aRoot);
    const p2 = polar(rs, side * aStart);
    const out: Pt[] = [];
    for (let i = 0; i <= res.fillet; i++) {
      const t = i / res.fillet;
      const u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1]]);
    }
    return out;
  };

  const tooth: Pt[] = [];
  // meia raiz à esquerda do dente (de −π/z até o início da concordância)
  for (let i = 0; i < res.root; i++) {
    const a = -halfPitch + ((halfPitch - aRoot - delta) * i) / res.root;
    tooth.push(polar(rf, a));
  }
  tooth.push(...fillet(-1)); // termina em (rs, −aStart)
  for (const p of flank) {
    if (Math.abs(p.r - rs) < 1e-9) continue;
    tooth.push(polar(p.r, -p.a));
  }
  for (let i = 1; i < res.tip; i++) {
    const a = -dim.halfAngleTip + (2 * dim.halfAngleTip * i) / res.tip;
    tooth.push(polar(ra, a));
  }
  for (let i = flank.length - 1; i >= 0; i--) {
    const p = flank[i];
    if (Math.abs(p.r - rs) < 1e-9) continue;
    tooth.push(polar(p.r, p.a));
  }
  tooth.push(...fillet(1).reverse());
  for (let i = 1; i < res.root; i++) {
    const a = aRoot + delta + ((halfPitch - aRoot - delta) * i) / res.root;
    tooth.push(polar(rf, a));
  }

  const points: Pt[] = [];
  for (let k = 0; k < z; k++) {
    const c = Math.cos(k * pitchAngle);
    const s = Math.sin(k * pitchAngle);
    for (const [x, y] of tooth) points.push([x * c - y * s, x * s + y * c]);
  }
  return { points: dedupe(points), rootGapHalf };
}

/** Contorno do furo (sentido horário). Mantido para compatibilidade; ver `bore.ts`. */
export function boreProfile(shape: BoreShape, size: number, segments = 64): Pt[] {
  return boreOutline({ ...boreDefaults(shape, size), size }, 0, segments);
}

export { signedArea, hasSelfIntersection } from "./bore";

export interface RawMesh {
  positions: Float32Array;
  indices: Uint32Array;
}

/** Extrusão de 0 a `height` em Z de um contorno (anti-horário) com um furo (horário). */
export function extrudeProfile(outer: Pt[], hole: Pt[], height: number): RawMesh {
  const rings = hole.length >= 3 ? [outer, hole] : [outer];
  const flat = rings.flat();
  const n = flat.length;
  const positions = new Float32Array(n * 2 * 3);
  flat.forEach(([x, y], i) => {
    positions.set([x, y, 0], i * 3);
    positions.set([x, y, height], (i + n) * 3);
  });

  const idx: number[] = [];
  const contour = outer.map(([x, y]) => new Vector2(x, y));
  const holes = rings.length > 1 ? [hole.map(([x, y]) => new Vector2(x, y))] : [];
  const tris = ShapeUtils.triangulateShape(contour, holes);
  for (const [a, b, c] of tris) {
    const [ax, ay] = flat[a];
    const [bx, by] = flat[b];
    const [cx, cy] = flat[c];
    const ccw = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0;
    const [p, q, r] = ccw ? [a, b, c] : [a, c, b];
    idx.push(p + n, q + n, r + n); // tampa de cima (+Z)
    idx.push(p, r, q); // tampa de baixo (−Z)
  }
  let offset = 0;
  for (const ring of rings) {
    const len = ring.length;
    for (let i = 0; i < len; i++) {
      const b0 = offset + i;
      const b1 = offset + ((i + 1) % len);
      idx.push(b0, b1, b1 + n, b0, b1 + n, b0 + n);
    }
    offset += len;
  }
  return { positions, indices: new Uint32Array(idx) };
}

export interface GearMeshResult {
  mesh: RawMesh | null;
  outer: Pt[];
  hole: Pt[];
  error?: string;
}

/** Malha completa de uma engrenagem, centrada em (0,0), base em z = 0. */
export function buildGearMesh(g: Gear, resolution: MeshResolution, boreClearance: number): GearMeshResult {
  const profile = gearProfile(g, resolution);
  if (profile.points.length < 3) return { mesh: null, outer: [], hole: [], error: "Os dentes se sobrepõem na raiz com esses parâmetros." };
  const dim = gearDimensions(g);
  if (g.bore.shape !== "none") {
    const pe = boreParamError(g.bore);
    if (pe) return { mesh: null, outer: profile.points, hole: [], error: `Furo: ${pe}` };
  }
  const hole = boreOutline(g.bore, boreClearance, RESOLUTION[resolution].bore);
  const holeR = hole.reduce((m, [x, y]) => Math.max(m, Math.hypot(x, y)), 0);
  if (holeR > dim.rootDiameter / 2 - minWall(dim.module) + 1e-9) return { mesh: null, outer: profile.points, hole: [], error: "O furo é grande demais para a engrenagem." };
  return { mesh: extrudeProfile(profile.points, hole, g.thickness), outer: profile.points, hole };
}

/** Chave estável dos parâmetros que mudam a geometria (para memoização). */
export function geometryKey(g: Gear, resolution: MeshResolution, boreClearance: number): string {
  return [g.teeth, g.sizing.mode, g.sizing.value, g.pressureAngle, g.backlash, g.thickness, JSON.stringify(g.bore), resolution, boreClearance].join("|");
}

/** Converte a malha crua para `BufferGeometry` (indexada, vértices compartilhados). */
export function toBufferGeometry(mesh: RawMesh): BufferGeometry {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(mesh.positions, 3));
  geo.setIndex(new BufferAttribute(mesh.indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/* ---------------------------------------------------------- verificação */

export interface MeshCheck {
  closed: boolean;
  /** Arestas usadas por um número de triângulos diferente de 2 ou na mesma direção. */
  badEdges: number;
  degenerate: number;
  volume: number;
  triangles: number;
}

/** Confere se a malha é fechada, manifold e orientada; calcula o volume (mm³). */
export function checkMesh(mesh: RawMesh): MeshCheck {
  const { positions: p, indices: ix } = mesh;
  const edges = new Map<string, number>();
  let volume = 0;
  let degenerate = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const v = [ix[t], ix[t + 1], ix[t + 2]];
    for (let e = 0; e < 3; e++) {
      const a = v[e];
      const b = v[(e + 1) % 3];
      const key = `${a}>${b}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    const [ax, ay, az] = [p[v[0] * 3], p[v[0] * 3 + 1], p[v[0] * 3 + 2]];
    const [bx, by, bz] = [p[v[1] * 3], p[v[1] * 3 + 1], p[v[1] * 3 + 2]];
    const [cx, cy, cz] = [p[v[2] * 3], p[v[2] * 3 + 1], p[v[2] * 3 + 2]];
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.hypot(nx, ny, nz) < 1e-12) degenerate++;
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  let bad = 0;
  for (const [key, count] of edges) {
    const [a, b] = key.split(">");
    if (count !== 1 || edges.get(`${b}>${a}`) !== 1) bad++;
  }
  return { closed: bad === 0, badEdges: bad, degenerate, volume, triangles: ix.length / 3 };
}

/**
 * Superfícies da maquete: compensado, topo laminado, tinta de rolo, lona,
 * veludo, papelão, pedra. Cada uma é calculada ponto a ponto, fecha nas quatro
 * bordas e traz o relevo junto; a cor da peça entra por cima.
 * Uma repetição vale 400 mm (`TILE` em `pieces3d.ts`); no topo laminado, 18 mm na
 * direção da espessura.
 */
import * as THREE from "three";
import type { SurfaceKind } from "@/features/quickbrick/shared/lib/stage-core/pieces";

const N = 512;
const TAU = Math.PI * 2;

/** ruído de valor que se repete a cada `px` × `py` casas */
function noise(seed: number) {
  const at = (x: number, y: number) => {
    let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(seed, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (u: number, v: number, px: number, py: number) => {
    const [x, y] = [u * px, v * py];
    const [xi, yi] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [ease(x - xi), ease(y - yi)];
    const [x0, x1, y0, y1] = [xi % px, (xi + 1) % px, yi % py, (yi + 1) % py];
    return (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
  };
}

type Dot = [tone: number, relief: number, tint?: readonly [number, number, number]];
const n = [1, 2, 3, 4].map(noise);
const cloud = (u: number, v: number, p: number) => n[0](u, v, p, p) * 0.5 + n[1](u, v, p * 2, p * 2) * 0.3 + n[2](u, v, p * 4, p * 4) * 0.2;
const BROWN = [1, 0.88, 0.7] as const;

const DRAW: Record<SurfaceKind, (u: number, v: number) => Dot> = {
  // veio corre em u; os anéis abrem e fecham com um ruído largo
  ply: (u, v) => {
    const drift = n[0](u, v, 2, 4) * 1.6 + n[1](u, v, 3, 9) * 0.5;
    const ring = 0.5 + 0.5 * Math.sin((v * 9 + drift * 2.2) * TAU);
    const pore = n[2](u, v, 10, 256);
    const flake = n[3](u, v, 26, 180) > 0.86 ? 0.05 : 0;
    const t = ring ** 3 * 0.1 + pore * 0.09 + flake + cloud(u, v, 3) * 0.06;
    return [1.03 - t, 0.6 - pore * 0.5 - ring * 0.12, BROWN];
  },
  // sete lâminas: as de fibra atravessada são mais escuras e porosas
  "ply-edge": (u, v) => {
    const y = v * 7 + (n[0](u, v, 6, 1) - 0.5) * 0.22;
    const k = ((Math.floor(y) % 7) + 7) % 7;
    const f = y - Math.floor(y);
    const glue = f < 0.1 ? 0.24 : 0;
    const cross = k % 2;
    const grit = n[2](u, v, cross ? 256 : 40, cross ? 28 : 90);
    return [1.04 - (cross ? 0.3 : 0.05) - glue - grit * (cross ? 0.2 : 0.09), 0.7 - (cross ? 0.35 : 0) * grit - glue, BROWN];
  },
  // tinta fosca passada com rolo: manchas largas e casca de laranja fina
  paint: (u, v) => {
    const wash = cloud(u, v, 3) - 0.5;
    const nap = n[3](u, v, 170, 170) * 0.6 + n[2](u, v, 90, 90) * 0.4;
    return [0.98 + wash * 0.17 - (nap - 0.5) * 0.05, nap];
  },
  canvas: (u, v) => {
    const [a, b] = [Math.sin(u * 128 * TAU), Math.sin(v * 128 * TAU)];
    const over = Math.sin(u * 64 * TAU) * Math.sin(v * 64 * TAU) > 0 ? a : b;
    const slub = n[1](u, v, 8, 220) * 0.5 + n[2](u, v, 220, 8) * 0.5;
    return [0.95 + over * 0.035 + (slub - 0.5) * 0.12 + (cloud(u, v, 2) - 0.5) * 0.14, 0.5 + over * 0.4 + slub * 0.2];
  },
  velvet: (u, v) => {
    const nap = n[3](u, v, 256, 60);
    return [0.86 + nap * 0.2 + (cloud(u, v, 5) - 0.5) * 0.16, nap];
  },
  card: (u, v) => {
    const fibre = n[2](u, v, 60, 250);
    const fleck = n[3](u, v, 150, 60) > 0.9 ? 0.12 : 0;
    // emenda em espiral do tubo
    const s = (u * 2 + v * 2) % 1;
    return [1 - fibre * 0.1 - fleck - (s < 0.012 ? 0.28 : 0) - (cloud(u, v, 4) - 0.5) * 0.1, fibre * 0.5 + (s < 0.012 ? 0 : 0.5), BROWN];
  },
  stone: (u, v) => {
    const c = cloud(u, v, 4);
    const pit = n[3](u, v, 110, 110);
    return [0.84 + c * 0.24 - (pit > 0.84 ? 0.07 : 0), c * 0.6 + pit * 0.5];
  },
  brushed: (u, v) => {
    const s = n[2](u, v, 3, 256);
    return [0.92 + s * 0.12, s];
  },
  clay: (u, v) => [0.8 + cloud(u, v, 6) * 0.34 - (n[3](u, v, 128, 128) > 0.84 ? 0.1 : 0), n[3](u, v, 128, 128)],
  hazard: (u, v) => {
    const s = (u * 5 + v * 5) % 1;
    const wear = n[3](u, v, 60, 60) > 0.82 ? 0.1 : 0;
    return [s < 0.5 ? 0.97 - wear : 0.1 + wear, 0.5];
  },
  grille: (u, v) => {
    const [x, y] = [(u * 64) % 1, (v * 64 + (Math.floor(u * 64) % 2) * 0.5) % 1];
    const hole = Math.hypot(x - 0.5, y - 0.5) < 0.34;
    return [hole ? 0.4 : 1, hole ? 0 : 1];
  },
};

/** aspereza e altura do relevo de cada superfície */
export const SURFACE: Record<SurfaceKind, { roughness: number; bump: number }> = {
  ply: { roughness: 0.62, bump: 0.5 },
  "ply-edge": { roughness: 0.85, bump: 0.8 },
  paint: { roughness: 0.82, bump: 0.35 },
  canvas: { roughness: 0.95, bump: 1.1 },
  velvet: { roughness: 1, bump: 0.6 },
  card: { roughness: 0.9, bump: 0.6 },
  stone: { roughness: 0.95, bump: 1.3 },
  brushed: { roughness: 0.38, bump: 0.25 },
  clay: { roughness: 0.9, bump: 1.4 },
  hazard: { roughness: 0.7, bump: 0 },
  grille: { roughness: 0.6, bump: 1.6 },
};
export const isSurface = (k: string): k is SurfaceKind => k in SURFACE;

const cache = new Map<SurfaceKind, { map: THREE.Texture; bump: THREE.Texture } | null>();

export function surface(kind: SurfaceKind, keep: (t: THREE.Texture) => THREE.Texture) {
  const hit = cache.get(kind);
  if (hit !== undefined) return hit;
  if (typeof document === "undefined") return null;
  const make = () => {
    const c = document.createElement("canvas");
    c.width = c.height = N;
    const g = c.getContext("2d")!;
    return { c, g, img: g.createImageData(N, N) };
  };
  const [tone, relief] = [make(), make()];
  const draw = DRAW[kind];
  for (let y = 0, i = 0; y < N; y++)
    for (let x = 0; x < N; x++, i += 4) {
      const [t, r, tint] = draw(x / N, y / N);
      // o escuro puxa para a cor do material, em vez de cinza
      for (let k = 0; k < 3; k++) tone.img.data[i + k] = 255 * Math.min(1, t * (tint ? tint[k] + (1 - tint[k]) * Math.min(1, t) : 1));
      relief.img.data[i] = relief.img.data[i + 1] = relief.img.data[i + 2] = 255 * r;
      tone.img.data[i + 3] = relief.img.data[i + 3] = 255;
    }
  const [map, bump] = [tone, relief].map(({ c, g, img }) => {
    g.putImageData(img, 0, 0);
    const t = keep(new THREE.CanvasTexture(c));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const out = { map, bump };
  cache.set(kind, out);
  return out;
}

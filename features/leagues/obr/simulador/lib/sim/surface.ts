/**
 * O que os sensores enxergam no chão: cada ladrilho vira uma imagem de 1 mm por
 * ponto, com as mesmas linhas, fitas e marcações do desenho (`TileSvg`).
 */
import { flattenPath, LINE_W, TILE_PATHS } from "@/features/quickbrick/arena-builder/lib/tile-lines";
import { HAZARD_SPOTS, isBuiltinHazard, markSlots } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Tile } from "@/features/quickbrick/arena-builder/lib/types";
import { COLORS } from "../lang/api";

export const SIDE = 300;

function near(x: number, y: number, lines: [number, number][][], r: number) {
  const r2 = r * r;
  for (const l of lines)
    for (let i = 1; i < l.length; i++) {
      const [ax, ay] = l[i - 1];
      const dx = l[i][0] - ax;
      const dy = l[i][1] - ay;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      const ex = x - ax - u * dx;
      const ey = y - ay - u * dy;
      if (ex * ex + ey * ey <= r2) return true;
    }
  return false;
}

const cache = new Map<string, Uint8Array>();

/** imagem do ladrilho sem giro; índice `y * 300 + x` */
export function tileImage(t: Tile): Uint8Array {
  const key = [t.shape, t.hazards.includes("gap"), t.markL, t.markR, t.markTL, t.markTR].join();
  const hit = cache.get(key);
  if (hit) return hit;
  const img = new Uint8Array(SIDE * SIDE);
  const lines = flattenPath(TILE_PATHS[t.shape] ?? "");
  const gap = t.hazards.includes("gap") && !isBuiltinHazard(t.shape, "gap") ? HAZARD_SPOTS[t.shape]?.gap : undefined;
  const ga = gap ? (gap.a * Math.PI) / 180 : 0;
  const marks = markSlots(t.shape).filter((m) => t[m.key]);
  for (let py = 0; py < SIDE; py++)
    for (let px = 0; px < SIDE; px++) {
      const x = (px + 0.5) / 10;
      const y = (py + 0.5) / 10;
      let c: number = near(x, y, lines, LINE_W / 2) ? COLORS.PRETO : COLORS.BRANCO;
      if (t.shape === "finish" && y >= 13.75 && y < 16.25) c = COLORS.VERMELHO;
      if (t.shape === "silver" && y < 2.5 && x >= 2.5 && x < 27.5) c = COLORS.PRATA;
      if (t.shape === "black" && y < 2.5 && x >= 2.5 && x < 27.5) c = COLORS.PRETO;
      if (gap && c === COLORS.PRETO) {
        const dx = x - gap.x;
        const dy = y - gap.y;
        const along = dx * Math.cos(ga) + dy * Math.sin(ga);
        const across = -dx * Math.sin(ga) + dy * Math.cos(ga);
        if (Math.abs(along) <= gap.len / 2 && Math.abs(across) <= (gap.w ?? 6) / 2) c = COLORS.BRANCO;
      }
      for (const m of marks) if (x >= m.x && x < m.x + 2.5 && y >= m.y && y < m.y + 2.5) c = COLORS.VERDE;
      img[py * SIDE + px] = c;
    }
  cache.set(key, img);
  return img;
}

/** cor no ponto (mm) do ladrilho já girado */
export function tileColor(t: Tile, img: Uint8Array, x: number, y: number): number {
  // desfaz o giro: o inverso de `rotateInTile`
  const [u, v] = t.rot === 1 ? [y, SIDE - x] : t.rot === 2 ? [SIDE - x, SIDE - y] : t.rot === 3 ? [SIDE - y, x] : [x, y];
  const px = Math.max(0, Math.min(SIDE - 1, Math.floor(u)));
  const py = Math.max(0, Math.min(SIDE - 1, Math.floor(v)));
  return img[py * SIDE + px];
}

/** quanto cada cor escurece a leitura de refletância, 0 a 100 */
export const DARKNESS = [0, 100, 60, 45, 0];

/**
 * Exportação STL (binário, milímetros) no navegador com o STLExporter do
 * Three.js. Cada peça é gerada de novo a partir dos parâmetros, centrada em
 * (0,0) e apoiada em z = 0 — nada da cena (grade, círculos, câmera, escala
 * ou rotação de visualização) entra no arquivo.
 */
import { Mesh, MeshBasicMaterial } from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildGearMesh, toBufferGeometry } from "./geometry";
import { gearDimensions } from "./math";
import type { FabricationSettings, Gear } from "../types";

export function slug(s: string) {
  return (
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "engrenagem"
  );
}

export function gearFileName(g: Gear) {
  const m = gearDimensions(g).module;
  return `${slug(g.name)}-z${g.teeth}-m${String(Math.round(m * 1000) / 1000).replace(".", "_")}.stl`;
}

function exportGeometry(geo: ReturnType<typeof toBufferGeometry>): ArrayBuffer {
  const mesh = new Mesh(geo, new MeshBasicMaterial());
  mesh.updateMatrixWorld(true);
  const view = new STLExporter().parse(mesh, { binary: true }) as DataView;
  (mesh.material as MeshBasicMaterial).dispose();
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer;
}

/** STL binário de uma engrenagem. Lança erro se a geometria for inválida. */
export function gearToStl(g: Gear, fab: FabricationSettings): ArrayBuffer {
  const res = buildGearMesh(g, fab.resolution, fab.boreClearance);
  if (!res.mesh) throw new Error(`${g.name}: ${res.error ?? "geometria inválida"}`);
  const geo = toBufferGeometry(res.mesh);
  try {
    return exportGeometry(geo);
  } finally {
    geo.dispose();
  }
}

export interface PlateItem {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface PlateLayout {
  items: PlateItem[];
  width: number;
  depth: number;
  fits: boolean;
}

/**
 * Arranjo em prateleiras: maiores primeiro, círculos externos + espaçamento,
 * sem sobreposição. Coordenadas relativas ao canto (0,0) da mesa.
 */
export function layoutPlate(gears: Gear[], fab: FabricationSettings): PlateLayout {
  const sp = fab.bedSpacing;
  const sorted = gears.map((g) => ({ id: g.id, r: gearDimensions(g).tipRadius })).sort((a, b) => b.r - a.r);
  const items: PlateItem[] = [];
  let x = sp;
  let y = sp;
  let rowH = 0;
  let width = 0;
  for (const it of sorted) {
    const d = it.r * 2;
    if (x + d + sp > fab.bedWidth && x > sp) {
      y += rowH + sp;
      x = sp;
      rowH = 0;
    }
    items.push({ id: it.id, x: x + it.r, y: y + it.r, radius: it.r });
    x += d + sp;
    rowH = Math.max(rowH, d);
    width = Math.max(width, x);
  }
  const depth = y + rowH + sp;
  return { items, width, depth, fits: width <= fab.bedWidth + 1e-6 && depth <= fab.bedDepth + 1e-6 };
}

/** Um único STL com todas as peças arranjadas na mesa. */
export function plateToStl(gears: Gear[], fab: FabricationSettings): { stl: ArrayBuffer; layout: PlateLayout } {
  const layout = layoutPlate(gears, fab);
  const geos = [];
  try {
    for (const it of layout.items) {
      const g = gears.find((x) => x.id === it.id)!;
      const res = buildGearMesh(g, fab.resolution, fab.boreClearance);
      if (!res.mesh) throw new Error(`${g.name}: ${res.error ?? "geometria inválida"}`);
      const geo = toBufferGeometry(res.mesh);
      geo.translate(it.x, it.y, 0);
      geos.push(geo);
    }
    const merged = mergeGeometries(geos, false);
    if (!merged) throw new Error("Não foi possível unir as peças.");
    try {
      return { stl: exportGeometry(merged), layout };
    } finally {
      merged.dispose();
    }
  } finally {
    geos.forEach((g) => g.dispose());
  }
}

export interface StlInfo {
  triangles: number;
  min: [number, number, number];
  max: [number, number, number];
}

/** Lê um STL binário (para testes e conferência). */
export function readBinaryStl(buf: ArrayBuffer): StlInfo {
  const dv = new DataView(buf);
  const triangles = dv.getUint32(80, true);
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let t = 0; t < triangles; t++) {
    const base = 84 + t * 50 + 12;
    for (let v = 0; v < 3; v++)
      for (let k = 0; k < 3; k++) {
        const val = dv.getFloat32(base + v * 12 + k * 4, true);
        if (val < min[k]) min[k] = val;
        if (val > max[k]) max[k] = val;
      }
  }
  return { triangles, min, max };
}

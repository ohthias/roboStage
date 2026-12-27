/** Transforma as partes de `stage-core/pieces` em malhas, uma por material. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { MaterialKind } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { buildPiece, RAW_PLY, type PieceInput, type PiecePart, type PieceTexture } from "@/features/quickbrick/shared/lib/stage-core/pieces";

const MM = 0.001;
/** tamanho de uma repetição da textura: o veio não estica quando a peça cresce */
const TILE = 400;

function shape(p: PiecePart, fine: boolean): THREE.BufferGeometry {
  const [w, d, h] = p.size;
  if (p.shape === "box") {
    const r = Math.min(3, w / 5, d / 5, h / 5);
    const g = fine && !p.detail && r > 1 ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d);
    return g.translate(0, h / 2, 0);
  }
  if (p.shape === "ball") return new THREE.SphereGeometry(0.5, 32, 20).scale(w, h, d).translate(0, h / 2, 0);
  if (p.shape === "rod") return new THREE.CylinderGeometry(0.5, 0.5, w, 14).rotateZ(Math.PI / 2).scale(1, h, d).translate(0, h / 2, 0);
  if (p.shape === "cyl") {
    const n = p.sides ?? 28;
    if (p.wall) {
      const q = Math.max(0.05, 0.5 - p.wall / w);
      const ring = [[0.5, 0], [0.5, h], [q, h], [q, 0], [0.5, 0]].map(([x, y]) => new THREE.Vector2(x, y));
      return new THREE.LatheGeometry(ring, n).toNonIndexed().scale(w, 1, d);
    }
    return new THREE.CylinderGeometry(0.5 * (p.taper ?? 1), 0.5, h, n).scale(w, 1, d).translate(0, h / 2, 0);
  }
  if (p.shape === "bar") {
    const [a, b] = p.ends!.map(([x, y, z]) => new THREE.Vector3(x, z, y));
    const dir = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(w / 2, w / 2, dir.length(), 14);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }
  if (p.shape === "mesh" && p.smooth) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p.verts!.flatMap(([x, y, z]) => [x, z, y]), 3));
    g.setIndex(p.tris!.flatMap(([a, b, c]) => [a, b, c]));
    g.computeVertexNormals();
    return g;
  }
  if (p.shape === "mesh") {
    const g = new THREE.BufferGeometry();
    // o palco é visto de cima com y para baixo: trocar y por z inverte a volta das faces
    g.setAttribute("position", new THREE.Float32BufferAttribute(p.tris!.flatMap(([a, b, c]) => [a, c, b].flatMap((i) => [p.verts![i][0], p.verts![i][2], p.verts![i][1]])), 3));
    return g;
  }
  const flat = (list: readonly (readonly [number, number])[]) => list.map(([u, v]) => (p.face === "side" ? new THREE.Vector2(-u, v) : p.face === "plan" ? new THREE.Vector2(u, -v) : new THREE.Vector2(u, v)));
  const outline = new THREE.Shape(flat(p.points!));
  for (const h of p.holes ?? []) outline.holes.push(new THREE.Path(flat(h)));
  const depth = p.face === "plan" ? h : p.face === "front" ? d : w;
  const g = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false });
  if (p.face === "plan") return g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -depth / 2);
  return p.face === "side" ? g.rotateY(Math.PI / 2) : g;
}

/** 0 = lâmina do meio à vista (topo), 1 = face, 2 = costas; -1 = a parte não é chapa */
const thin = (p: PiecePart) => {
  if (!p.ply) return -1;
  if (p.shape === "poly") return p.face === "plan" ? 1 : p.face === "front" ? 2 : 0;
  const [w, d, h] = p.size;
  return h <= w && h <= d ? 1 : w < d ? 0 : 2;
};

/** separa os triângulos do topo laminado dos da face */
function splitPly(g: THREE.BufferGeometry, p: PiecePart, axis: number) {
  const nor = g.attributes.normal;
  const pos = g.attributes.position;
  const sets: number[][] = [[], [], []];
  for (let i = 0; i < pos.count; i += 3) {
    const v = [0, 1, 2].map((k) => (nor.getComponent(i, k) + nor.getComponent(i + 1, k) + nor.getComponent(i + 2, k)) / 3);
    const along = Math.abs(v[axis]) > 0.72;
    sets[!along ? 0 : p.ply === "back" && v[axis] < 0 ? 2 : 1].push(i, i + 1, i + 2);
  }
  return sets.map((ids) => {
    if (!ids.length) return null;
    const out = new THREE.BufferGeometry();
    for (const [name, a] of [["position", pos], ["normal", nor]] as const) out.setAttribute(name, new THREE.Float32BufferAttribute(ids.flatMap((i) => [a.getX(i), a.getY(i), a.getZ(i)]), 3));
    return out;
  });
}

/** topo laminado: o comprimento em u, as lâminas em v */
function edgeUv(g: THREE.BufferGeometry, axis: number) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const other = [0, 1, 2].filter((k) => k !== axis).sort((a, b) => Math.abs(nor.getComponent(i, a)) - Math.abs(nor.getComponent(i, b)))[0];
    uv[i * 2] = pos.getComponent(i, other) / TILE;
    uv[i * 2 + 1] = pos.getComponent(i, axis) / 18;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** textura em medida real, com o veio ao longo do lado maior da parte */
function worldUv(g: THREE.BufferGeometry, p: PiecePart) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const len = [p.size[0], p.size[2], p.size[1]];
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const n = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const k = n.indexOf(Math.max(...n));
    const [a, b] = [0, 1, 2].filter((x) => x !== k).sort((x, y) => len[y] - len[x]);
    uv[i * 2] = pos.getComponent(i, a) / TILE;
    uv[i * 2 + 1] = pos.getComponent(i, b) / TILE;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

export interface PieceMesh {
  geometry: THREE.BufferGeometry;
  color: string;
  material: MaterialKind;
  texture: PieceTexture;
  /** tecido: visto dos dois lados */
  double: boolean;
}

/**
 * Malhas em metros, Y para cima. `explode` afasta as partes do centro da peça
 * (0 = montada, 1 = bem separada) para mostrar como ela é feita.
 */
export function pieceMeshes(o: PieceInput, explode = 0): PieceMesh[] {
  return partMeshes(buildPiece(o).parts, o.h * o.scale, explode);
}

export function partMeshes(parts: PiecePart[], top = 0, explode = 0): PieceMesh[] {
  const groups = new Map<string, { mesh: PieceMesh; list: THREE.BufferGeometry[] }>();
  const put = (g: THREE.BufferGeometry, look: { color: string; material: MaterialKind; texture: PieceTexture }, double = false) => {
    const key = `${look.color}|${look.material}|${look.texture}|${double}`;
    const hit = groups.get(key);
    if (hit) hit.list.push(g);
    else groups.set(key, { mesh: { geometry: g, color: look.color, material: look.material, texture: look.texture, double }, list: [g] });
  };
  for (const p of parts) {
    let g = shape(p, parts.length < 220);
    if (g.index) {
      const flat = g.toNonIndexed();
      g.dispose();
      g = flat;
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    const axis = thin(p);
    const pieces: [THREE.BufferGeometry, { color: string; material: MaterialKind; texture: PieceTexture }][] = [];
    if (axis < 0) {
      worldUv(g, p);
      pieces.push([g, p]);
    } else {
      const [edge, face, back] = splitPly(g, p, axis);
      g.dispose();
      if (edge) {
        edgeUv(edge, axis);
        pieces.push([edge, { color: RAW_PLY, material: "wood", texture: "ply-edge" }]);
      }
      for (const [f, look] of [[face, p], [back, { color: RAW_PLY, material: "wood", texture: "ply" }]] as const) if (f) {
        worldUv(f, p);
        pieces.push([f, look]);
      }
    }
    const mid = p.face === "side" || p.face === "front" ? p.at[2] + Math.max(...p.points!.map((q) => q[1])) / 2 : p.shape === "bar" ? p.at[2] : p.at[2] + p.size[2] / 2;
    for (const [f, look] of pieces) {
      if (p.yaw) f.rotateY((-p.yaw * Math.PI) / 180);
      f.translate(p.at[0] * (1 + explode * 0.9), p.at[2] + explode * mid * 0.8 + (mid > top / 2 ? explode * 60 : 0), p.at[1] * (1 + explode * 2.2));
      f.scale(MM, MM, MM);
      put(f, look, p.smooth);
    }
  }
  return [...groups.values()].map(({ mesh, list }) => {
    if (list.length < 2) return mesh;
    const geometry = mergeGeometries(list)!;
    list.forEach((g) => g.dispose());
    return { ...mesh, geometry };
  });
}

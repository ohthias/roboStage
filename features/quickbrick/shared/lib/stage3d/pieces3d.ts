/** Transforma as partes de `stage-core/pieces` em malhas, uma por material. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { MaterialKind, TextureKind } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { buildPiece, type PieceInput, type PiecePart } from "@/features/quickbrick/shared/lib/stage-core/pieces";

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
  if (p.shape === "mesh") {
    const g = new THREE.BufferGeometry();
    // o palco é visto de cima com y para baixo: trocar y por z inverte a volta das faces
    g.setAttribute("position", new THREE.Float32BufferAttribute(p.tris!.flatMap(([a, b, c]) => [a, c, b].flatMap((i) => [p.verts![i][0], p.verts![i][2], p.verts![i][1]])), 3));
    return g;
  }
  const pts = p.points!.map(([u, v]) => (p.face === "side" ? new THREE.Vector2(-u, v) : p.face === "plan" ? new THREE.Vector2(u, -v) : new THREE.Vector2(u, v)));
  const depth = p.face === "plan" ? h : p.face === "front" ? d : w;
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth, bevelEnabled: false });
  if (p.face === "plan") return g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -depth / 2);
  return p.face === "side" ? g.rotateY(Math.PI / 2) : g;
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
  texture: TextureKind;
}

/**
 * Malhas em metros, Y para cima. `explode` afasta as partes do centro da peça
 * (0 = montada, 1 = bem separada) para mostrar como ela é feita.
 */
export function pieceMeshes(o: PieceInput, explode = 0): PieceMesh[] {
  const { parts } = buildPiece(o);
  const top = o.h * o.scale;
  const groups = new Map<string, { look: PiecePart; list: THREE.BufferGeometry[] }>();
  for (const p of parts) {
    let g = shape(p, parts.length < 160);
    if (g.index) {
      const flat = g.toNonIndexed();
      g.dispose();
      g = flat;
    }
    if (!g.attributes.normal || p.shape === "mesh") g.computeVertexNormals();
    worldUv(g, p);
    if (p.yaw) g.rotateY((-p.yaw * Math.PI) / 180);
    const mid = p.face === "side" || p.face === "front" ? p.at[2] + Math.max(...p.points!.map((q) => q[1])) / 2 : p.at[2] + p.size[2] / 2;
    g.translate(p.at[0] * (1 + explode * 0.9), p.at[2] + explode * mid * 0.8 + (mid > top / 2 ? explode * 60 : 0), p.at[1] * (1 + explode * 2.2));
    g.scale(MM, MM, MM);
    const key = `${p.color}|${p.material}|${p.texture}`;
    const hit = groups.get(key);
    if (hit) hit.list.push(g);
    else groups.set(key, { look: p, list: [g] });
  }
  return [...groups.values()].map(({ look, list }) => {
    const geometry = list.length > 1 ? mergeGeometries(list)! : list[0];
    if (list.length > 1) list.forEach((g) => g.dispose());
    return { geometry, color: look.color, material: look.material, texture: look.texture };
  });
}

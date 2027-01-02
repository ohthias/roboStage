/** Pontos de uma peça no robô, em mm (x direita, y frente, z cima). */
import * as THREE from "three";
import { turnPoint, type Placed } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { SHEETS } from "./electronics";
import { poseMatrix } from "./solids";

type V3 = readonly [number, number, number];
export interface Spot {
  at: THREE.Vector3;
  /** para onde o fio sai */
  out: THREE.Vector3;
  /** ao longo da fila de pinos: orienta os conectores chatos */
  side: THREE.Vector3;
}

const local = (p: Placed, x: number, y: number, z: number) => {
  const v = turnPoint(p.part, { x, y, z });
  return new THREE.Vector3(v.x, v.y, v.z);
};
const middle = (p: Placed) => new THREE.Vector3(p.center.x, p.center.y, p.center.z);
/** direção perpendicular a `out`, de preferência na horizontal */
const across = (out: THREE.Vector3) => {
  const s = new THREE.Vector3(0, 0, 1).cross(out);
  return s.lengthSq() < 0.01 ? new THREE.Vector3(1, 0, 0) : s.normalize();
};

/** ponto da peça sem giro, a partir do centro dela */
export function onPart(p: Placed, at: V3, out: V3): Spot {
  const o = local(p, ...out).normalize();
  return { at: middle(p).add(local(p, ...at)), out: o, side: across(o) };
}
/** ponto na caixa da peça, de −1 a 1 em cada eixo */
export const onBox = (p: Placed, x: number, y: number, z: number, out: V3): Spot => onPart(p, [(x * p.def.size[0]) / 2, (y * p.def.size[1]) / 2, (z * p.def.size[2]) / 2], out);

/** ponto da ficha técnica no robô; `out` também nos eixos da ficha */
export function onSheet(p: Placed, x: number, y: number, z: number, out: V3 = [0, 0, 1]): Spot {
  const { pose } = SHEETS[p.def.id];
  const m = poseMatrix(pose, pose === "stand" ? p.def.size[1] : p.def.size[2]);
  // modelo da peça (X = −direita, Y = cima, Z = frente, em metros) → peça, em mm
  const at = (a: number, b: number, c: number) => {
    const v = new THREE.Vector3(a, b, c).applyMatrix4(m);
    return local(p, -v.x * 1000, v.z * 1000, v.y * 1000);
  };
  const o = at(x, y, z);
  const row: V3 = Math.abs(out[0]) > 0.5 ? [0, 1, 0] : [1, 0, 0];
  return { at: middle(p).add(o), out: at(x + out[0], y + out[1], z + out[2]).sub(o).normalize(), side: at(x + row[0], y + row[1], z + row[2]).sub(o).normalize() };
}

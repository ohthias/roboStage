/**
 * Conectores e emendas dos fios, em mm, nos eixos do robô: Dupont, ponta no borne de
 * parafuso, solda, plugue do SPIKE e do EV3, XT60 e USB. Cada um diz de onde o fio sai.
 */
import * as THREE from "three";
import type { MaterialKind } from "@/features/quickbrick/shared/lib/stage-core/contract";
import type { Spot } from "./spots";

/**
 * `socket`: pino que entra na barra fêmea da placa; `pin`: capa encaixada num pino da
 * peça; `header`: o mesmo, com a barra de pinos soldada na plaquinha; `join`: o fio
 * continua o que já sai da peça.
 */
export type End = "socket" | "pin" | "header" | "screw" | "solder" | "pad" | "lpf2" | "rj12" | "strain" | "xt60" | "usb-a" | "usb-b" | "usb-c" | "join";

export interface Bit {
  geometry: THREE.BufferGeometry;
  color: string;
  finish: MaterialKind;
}
const BLACK = "#17181c";
const GOLD = "#d9b65a";
const TIN = "#c9ced6";

/** onde começa o fio, a partir do contato */
export const REACH: Record<End, number> = { socket: 14, pin: 14, header: 16.5, screw: 1.5, solder: 1.5, pad: 1.2, lpf2: 11, rj12: 13, strain: 5, xt60: 17, "usb-a": 26, "usb-b": 24, "usb-c": 20, join: 0 };

/** sólidos do conector, com o contato em `s.at` e o corpo ao longo de `s.out` */
export function connector(kind: End, s: Spot): Bit[] {
  const side = s.side.clone().addScaledVector(s.out, -s.side.dot(s.out)).normalize();
  const m = new THREE.Matrix4().makeBasis(side, s.out.clone().cross(side), s.out).setPosition(s.at);
  const bits: Bit[] = [];
  const put = (g: THREE.BufferGeometry, color: string, finish: MaterialKind = "plastic") => bits.push({ geometry: g.applyMatrix4(m), color, finish });
  /** caixa de `a` a `b` ao longo do fio */
  const box = (w: number, h: number, a: number, b: number, color: string, finish?: MaterialKind, x = 0, y = 0) => put(new THREE.BoxGeometry(w, h, b - a).translate(x, y, (a + b) / 2), color, finish);
  const tube = (d0: number, d1: number, a: number, b: number, color: string, finish?: MaterialKind, n = 10) => put(new THREE.CylinderGeometry(d1 / 2, d0 / 2, b - a, n).rotateX(Math.PI / 2).translate(0, 0, (a + b) / 2), color, finish);
  switch (kind) {
    case "header":
      box(2.5, 2.5, 0, 2.5, BLACK);
      box(0.64, 0.64, 2.5, 4, GOLD, "metal");
      box(2.46, 2.46, 2.7, 16.5, BLACK);
      // janela da trava, por onde se vê o contato
      box(1.2, 0.1, 5, 8.4, GOLD, "metal", 0, 1.24);
      break;
    case "socket":
    case "pin":
      if (kind === "socket") box(0.64, 0.64, -5, 0.4, GOLD, "metal");
      box(2.46, 2.46, 0.2, 14, BLACK);
      box(1.2, 0.1, 2.6, 6, GOLD, "metal", 0, 1.24);
      break;
    case "screw":
      // ponta decapada dentro do borne e um pedaço de cobre à vista
      tube(1.1, 1.1, -4, 1.6, "#c9824a", "metal", 8);
      break;
    case "solder":
      put(new THREE.SphereGeometry(1.5, 10, 8).scale(1, 1, 0.8), TIN, "metal");
      tube(2.1, 1.9, 0.6, 7, BLACK, "matte");
      break;
    case "pad":
      tube(2, 0.9, 0, 1.4, TIN, "metal", 12);
      break;
    case "lpf2":
      box(12.6, 5.2, -7, 0.4, "#2b2e34");
      box(14, 6.6, 0.4, 9, "#2b2e34");
      box(5, 1.4, -4, 7, "#3a3e46", "plastic", 0, 3.6);
      tube(6, 4, 9, 11.5, "#23262b", "matte");
      break;
    case "rj12":
      box(9.6, 6.6, -9, 1, "#d8dde2", "plastic");
      box(10.6, 8, 1, 11, "#22252a");
      box(3.2, 1.4, -5, 9, "#d8dde2", "plastic", 2.4, 4);
      tube(7, 5, 11, 14, "#22252a", "matte");
      break;
    case "strain":
      tube(7, 4.4, -1, 5.4, "#2b2e34", "matte", 12);
      break;
    case "xt60":
      box(8, 15.6, 0, 15, "#e6b81e", "plastic");
      box(6.4, 13, 15, 17, "#c99c10", "plastic");
      break;
    case "usb-a":
      box(12, 4.5, -10, 2, TIN, "metal");
      box(15.6, 8, 2, 23, BLACK);
      tube(6.4, 4, 23, 28, BLACK, "matte");
      break;
    case "usb-b":
      box(8.4, 7.8, -9, 1, TIN, "metal");
      box(11.4, 10.4, 1, 21, BLACK);
      tube(6.4, 4, 21, 26, BLACK, "matte");
      break;
    case "usb-c":
      box(8.3, 2.5, -6, 1, TIN, "metal");
      box(11, 6, 1, 17, BLACK);
      tube(5, 3.6, 17, 21, BLACK, "matte");
      break;
    case "join":
      break;
  }
  return bits;
}

/** cabo chato ao longo de uma curva; a largura fica na horizontal sempre que dá */
export function ribbonCable(curve: THREE.Curve<THREE.Vector3>, steps: number, width: number, thick: number, first?: THREE.Vector3): THREE.BufferGeometry {
  const pts = curve.getSpacedPoints(steps);
  const verts: number[] = [];
  const index: number[] = [];
  const n = 8;
  let u = (first ?? new THREE.Vector3(1, 0, 0)).clone();
  pts.forEach((p, i) => {
    const t = pts[Math.min(steps, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    // transporte da largura ao longo do cabo: não torce de repente
    u = u.addScaledVector(t, -u.dot(t));
    if (u.lengthSq() < 1e-6) u = Math.abs(t.z) < 0.9 ? new THREE.Vector3(0, 0, 1).cross(t) : new THREE.Vector3(1, 0, 0);
    u.normalize();
    const v = t.clone().cross(u);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.PI / n;
      // retângulo de cantos macios
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const q = p.clone().addScaledVector(u, Math.sign(c) * Math.pow(Math.abs(c), 0.35) * (width / 2)).addScaledVector(v, Math.sign(s) * Math.pow(Math.abs(s), 0.35) * (thick / 2));
      verts.push(q.x, q.y, q.z);
    }
    if (i) for (let k = 0; k < n; k++) {
      const [a, b] = [(i - 1) * n + k, (i - 1) * n + ((k + 1) % n)];
      index.push(a, b, a + n, b, b + n, a + n);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

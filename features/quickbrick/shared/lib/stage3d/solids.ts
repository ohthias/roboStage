/**
 * Transforma as fichas da eletrônica em malhas: junta os sólidos da mesma cor
 * numa geometria só, então uma placa cheia de pinos custa poucos desenhos.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { MaterialKind } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { SHEETS, type Sheet, type Silk, type Solid } from "@/features/quickbrick/shared/lib/stage3d/electronics";
import { geo, keep } from "@/features/quickbrick/shared/lib/stage3d/procedural";

const MM = 0.001;
const HALF = Math.PI / 2;

/** da ficha (x direita, y em cima no desenho, z para fora) para o modelo (X = −direita, Y = cima, Z = frente) */
export function poseMatrix(pose: Sheet["pose"], height: number) {
  const basis = (x: [number, number, number], y: [number, number, number], z: [number, number, number]) => new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z));
  const half = height / 2;
  const [m, shift] = {
    flat: [basis([-1, 0, 0], [0, 0, 1], [0, 1, 0]), [0, -half, 0]],
    turned: [basis([0, 0, 1], [1, 0, 0], [0, 1, 0]), [0, -half, 0]],
    stand: [basis([1, 0, 0], [0, 1, 0], [0, 0, 1]), [0, 0, -half]],
    down: [basis([1, 0, 0], [0, 0, 1], [0, -1, 0]), [0, half, 0]],
  }[pose] as [THREE.Matrix4, [number, number, number]];
  return new THREE.Matrix4().makeScale(MM, MM, MM).multiply(new THREE.Matrix4().makeTranslation(...shift)).multiply(m);
}

function sheetShape(w: number, l: number, round: number, holes: readonly (readonly [number, number, number])[]) {
  const [a, b, r] = [w / 2, l / 2, Math.min(round, w / 2, l / 2)];
  const s = new THREE.Shape();
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b).absarc(a - r, -b + r, r, -HALF, 0, false);
  s.lineTo(a, b - r).absarc(a - r, b - r, r, 0, HALF, false);
  s.lineTo(-a + r, b).absarc(-a + r, b - r, r, HALF, Math.PI, false);
  s.lineTo(-a, -b + r).absarc(-a + r, -b + r, r, Math.PI, 3 * HALF, false);
  for (const [x, y, d] of holes) s.holes.push(new THREE.Path().absarc(x, y, d / 2, 0, Math.PI * 2, true) as THREE.Path);
  return s;
}

function shape(s: Solid): THREE.BufferGeometry {
  if (s.k === "ball") return new THREE.SphereGeometry(s.d / 2, 18, 12);
  if (s.k === "sheet") return new THREE.ExtrudeGeometry(sheetShape(s.size[0], s.size[1], s.round, s.holes), { depth: s.size[2], bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -s.size[2] / 2);
  if (s.k === "box") return s.round ? new RoundedBoxGeometry(...s.size, 2, Math.min(s.round, ...s.size.map((v) => v / 2.05))) : new THREE.BoxGeometry(...s.size);
  const n = s.sides ?? 24;
  let g: THREE.BufferGeometry;
  if (s.hole) {
    const ring = new THREE.Shape().absarc(0, 0, s.d / 2, 0, Math.PI * 2, false) as THREE.Shape;
    ring.holes.push(new THREE.Path().absarc(0, 0, s.hole / 2, 0, Math.PI * 2, true) as THREE.Path);
    g = new THREE.ExtrudeGeometry(ring, { depth: s.len, bevelEnabled: false, curveSegments: n }).translate(0, 0, -s.len / 2);
  } else g = new THREE.CylinderGeometry(s.d / 2, s.d / 2, s.len, n).rotateX(HALF);
  return s.axis === "x" ? g.rotateY(HALF) : s.axis === "y" ? g.rotateX(HALF) : g;
}

export interface SheetPart {
  geometry: THREE.BufferGeometry;
  color: string;
  finish: MaterialKind;
}

const merged = new Map<string, SheetPart[]>();
/** malhas da ficha, uma por cor e acabamento, em metros e centradas na altura da peça */
export function sheetParts(id: string, height: number): SheetPart[] {
  const hit = merged.get(id);
  if (hit) return hit;
  const { solids, pose } = SHEETS[id];
  const m = poseMatrix(pose, height);
  const groups = new Map<string, THREE.BufferGeometry[]>();
  for (const s of solids) {
    const g = shape(s).translate(...(s.at as [number, number, number])).applyMatrix4(m);
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute("uv");
    const key = `${s.color}|${s.finish ?? "plastic"}`;
    groups.set(key, [...(groups.get(key) ?? []), flat]);
  }
  const out = [...groups].map(([key, list]): SheetPart => {
    const [color, finish] = key.split("|") as [string, MaterialKind];
    const geometry = geo(`sheet-${id}-${key}`, () => mergeGeometries(list)!);
    list.forEach((g) => g.dispose());
    return { geometry, color, finish };
  });
  merged.set(id, out);
  return out;
}

const PX = 14;
function drawSilk({ size: [w, l], texts, pads, dots = [], lines }: Silk) {
  const c = document.createElement("canvas");
  const k = Math.min(PX, 1400 / Math.max(w, l));
  c.width = Math.round(w * k);
  c.height = Math.round(l * k);
  const g = c.getContext("2d");
  if (!g) return null;
  g.scale(k, k);
  g.translate(w / 2, l / 2);
  g.strokeStyle = g.fillStyle = "#f4f4f2";
  g.lineWidth = 0.2;
  for (const [x1, y1, x2, y2] of lines) {
    g.beginPath();
    g.moveTo(x1, -y1);
    g.lineTo(x2, -y2);
    g.stroke();
  }
  for (const [x, y] of pads) {
    for (const [r, color] of [[0.95, "#d9b65a"], [0.5, "#101216"]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, -y, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillStyle = "#26282e";
  for (const [x, y] of dots) g.fillRect(x - 0.55, -y - 0.55, 1.1, 1.1);
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const { t, x, y, h, turn, color } of texts) {
    g.save();
    g.translate(x, -y);
    if (turn) g.rotate(-HALF);
    g.fillStyle = color ?? "#f4f4f2";
    g.font = `600 ${h}px system-ui, sans-serif`;
    g.fillText(t, 0, 0);
    g.restore();
  }
  return c;
}

const printed = new Map<string, THREE.Mesh | null>();
/** o que está impresso na placa; uma textura por componente, reaproveitada entre robôs */
export function sheetSilk(id: string, height: number): THREE.Mesh | null {
  const { silk, pose } = SHEETS[id];
  if (!silk || typeof document === "undefined") return null;
  if (!printed.has(id)) {
    const canvas = drawSilk(silk);
    if (!canvas) return null;
    const map = keep(new THREE.CanvasTexture(canvas));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const material = keep(new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }));
    const geometry = geo(`silk-${id}`, () => new THREE.PlaneGeometry(...silk.size).translate(0, 0, silk.z + 0.03).applyMatrix4(poseMatrix(pose, height)));
    printed.set(id, new THREE.Mesh(geometry, material));
  }
  return printed.get(id)!.clone();
}

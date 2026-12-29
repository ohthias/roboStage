/**
 * Fios do robô em 3D: cada um sai do terminal da peça e chega ao pino, à porta ou
 * ao borne de verdade. A posição dos pinos vem do que está impresso em cada placa.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { placeParts, turnPoint, type Placed } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { brains, readChannel } from "@/features/quickbrick/shared/lib/robot-core/wiring";
import { SHEETS } from "./electronics";
import { mat, MM } from "./procedural";
import { TO_MODEL } from "./shapes";
import { poseMatrix } from "./solids";

const P = 2.54;
interface Spot {
  /** no robô, mm: x direita, y frente, z cima */
  at: THREE.Vector3;
  /** para onde o fio sai */
  out: THREE.Vector3;
}

/** posição de um texto impresso → contato mais perto dele */
function printed(id: string, names: string[]): [number, number] | null {
  const silk = SHEETS[id]?.silk;
  const text = silk?.texts.find((t) => names.includes(t.t));
  if (!silk || !text) return null;
  const pad = silk.pads.map((p) => [Math.hypot(p[0] - text.x, p[1] - text.y), p] as const).sort((a, b) => a[0] - b[0])[0];
  if (pad && pad[0] < 5) return [pad[1][0], pad[1][1]];
  return [text.x, text.y + Math.sign(text.y) * 3.8];
}

/** terminais que não estão escritos na placa, na ficha: x, y e altura */
const PINS: Record<string, Record<string, [number, number, number]>> = {
  l298n: { ENA: [1.6, -18.6, 9], IN1: [4.7, -18.6, 9], IN2: [7.2, -18.6, 9], IN3: [9.8, -18.6, 9], IN4: [12.3, -18.6, 9], ENB: [15.8, -18.6, 9], VCC: [-15.5, -21, 5], GND: [-10.5, -21, 5], "A+": [-21, 4, 5], "A-": [-21, -1, 5], "B+": [21, 4, 5], "B-": [21, -1, 5] },
  tb6612: Object.fromEntries([...["PWMA", "AIN2", "AIN1", "STBY", "BIN1", "BIN2", "PWMB", "GND"].map((n, i) => [n, [8.6, 8.9 - i * P, 2]]), ...["VCC", "VM", "G", "A+", "A-", "B-", "B+"].map((n, i) => [n, [-8.6, 8.9 - i * P, 2]])]),
  drv8833: Object.fromEntries([...["AIN1", "AIN2", "BIN2", "BIN1", "VCC", "GND"].map((n, i) => [n, [6.8, 6.35 - i * P, 2]]), ...["A+", "A-", "B-", "B+"].map((n, i) => [n, [-6.8, 6.35 - i * P, 2]])]),
  "shield-l293d": { VCC: [-33, -12, 18], GND: [-33, -8, 18], "M1+": [-14, -26, 18], "M1-": [-9, -26, 18], "M2+": [1, -26, 18], "M2-": [6, -26, 18], "M4+": [-14, 23, 18], "M4-": [-9, 23, 18], "M3+": [1, 23, 18], "M3-": [6, 23, 18] },
};
const MOTOR_ENDS: Record<string, [number, number, number]> = { "tt-motor": [6.6, -34, 13], "tt-motor-120": [6.6, -34, 13], "motor-25d": [-29, 6, 12], "motor-n20": [-19.5, 3, 5], "motor-25d-encoder": [-37, 5, 12], "motor-n20-encoder": [-28, 3, 5] };

/** ponto da ficha técnica no robô */
function onSheet(p: Placed, x: number, y: number, z: number): Spot {
  const { pose } = SHEETS[p.def.id];
  const m = poseMatrix(pose, pose === "stand" ? p.def.size[1] : p.def.size[2]);
  // modelo da peça (X = −direita, Y = cima, Z = frente, em metros) → peça, em mm
  const local = (v: THREE.Vector3) => ({ x: -v.x / MM, y: v.z / MM, z: v.y / MM });
  const a = turnPoint(p.part, local(new THREE.Vector3(x, y, z).applyMatrix4(m)));
  const b = turnPoint(p.part, local(new THREE.Vector3(x, y, z + 1).applyMatrix4(m)));
  const at = new THREE.Vector3(p.center.x + a.x, p.center.y + a.y, p.center.z + a.z);
  return { at, out: new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize() };
}
/** ponto na caixa da peça, de −1 a 1 em cada eixo */
function onBox(p: Placed, x: number, y: number, z: number, out: [number, number, number]): Spot {
  const [w, l, h] = p.def.size;
  const a = turnPoint(p.part, { x: (x * w) / 2, y: (y * l) / 2, z: (z * h) / 2 });
  const o = turnPoint(p.part, { x: out[0], y: out[1], z: out[2] });
  return { at: new THREE.Vector3(p.center.x + a.x, p.center.y + a.y, p.center.z + a.z), out: new THREE.Vector3(o.x, o.y, o.z) };
}

/** onde fica o pino ou a porta na placa */
export function boardSpot(p: Placed, pin: string): Spot {
  const { id } = p.def;
  if (id === "spike-hub") {
    const i = "ABCDEF".indexOf(pin);
    return onBox(p, i % 2 ? 1 : -1, 0.62 - Math.floor(i / 2) * 0.62, -0.2, [i % 2 ? 1 : -1, 0, 0]);
  }
  if (id === "ev3-brick") {
    const motor = "ABCD".indexOf(pin);
    const i = motor >= 0 ? motor : Number(pin) - 1;
    const s = motor >= 0 ? 1 : -1;
    return onBox(p, (i - 1.5) * 0.42, s, -0.1, [0, s, 0]);
  }
  const mega = id === "arduino-mega";
  const n = Number(pin);
  if (mega && n >= 22) {
    const row = Math.floor((n - 22) / 2);
    return onSheet(p, 95.25 - 50.75 + (n % 2 ? P / 2 : -P / 2), 27.9 - 26.67 + 21.6 - (row + 1) * P, 10.1);
  }
  if (mega && /^A([6-9]|1\d)$/.test(pin)) {
    const k = Number(pin.slice(1));
    return onSheet(p, (k < 8 ? 50.8 + k * P : 73.66 + (k - 8) * P) - 50.75, 2.54 - 26.67, 10.1);
  }
  const alias: Record<string, string[]> = { "5V": ["5V", "VIN", "VBUS", "VSYS"], "3V3": ["3.3V", "3V3"], GND: ["GND"], "36": ["VP"], "39": ["VN"] };
  const xy = printed(id, alias[pin] ?? [pin, `~${pin}`, `D${pin}`, `GP${pin}`, ...(id === "esp32-devkit" ? [{ "16": "RX2", "17": "TX2" }[pin] ?? pin] : [])]);
  if (!xy) return onBox(p, 0.9, 0, 1, [0, 0, 1]);
  const under = id === "arduino-nano" || id === "esp32-devkit";
  return onSheet(p, xy[0], xy[1], under ? 10.5 : id === "pi-pico" ? 1.2 : 10.1);
}

/** onde fica o terminal na peça; `i` de `n` quando não há posição própria */
function partSpot(p: Placed, pin: string, i: number, n: number): Spot {
  const { def } = p;
  const own = PINS[def.id]?.[pin];
  if (own) return onSheet(p, ...own);
  const motor = MOTOR_ENDS[def.id];
  if (motor) return onSheet(p, def.id.startsWith("tt") ? (pin === "-" ? -motor[0] : motor[0]) : motor[0], def.id.startsWith("tt") ? motor[1] : motor[1] - i * (motor[1] / Math.max(1, n - 1)) * 2, motor[2]);
  if (def.bus !== "pinos" || !SHEETS[def.id]) return def.battery ? onBox(p, 0.7 - i * 0.2, -1, 0, [0, -1, 0]) : onBox(p, 0, -1, 0, [0, -1, 0]);
  const xy = printed(def.id, [pin, { VCC: "VIN", OUT: "AO", NO: "NO" }[pin] ?? pin]);
  if (xy) return onSheet(p, xy[0], xy[1], 2);
  if (def.servo) return onSheet(p, (i - (n - 1) / 2) * 1.4, -def.size[1] / 2 - 2, def.size[2] * 0.12);
  const { pose } = SHEETS[def.id];
  const wide = pose === "stand" ? def.size[0] : def.size[0];
  const deep = pose === "stand" ? def.size[2] : def.size[1];
  const step = Math.min(P, (wide - 3) / Math.max(1, n));
  return onSheet(p, (i - (n - 1) / 2) * step, -deep / 2 + 1.6, 2);
}

const COLOR = { red: "#d3262b", black: "#17181b", cable: "#1f2226" };
const SIGNAL = ["#f2c31b", "#2f7de1", "#27a05a", "#f07b1d", "#8a4fd0", "#e8e6df", "#1aa3a3", "#c2417c", "#8b5a2b"];

/** curva que sai reta dos dois lados e passa por cima do que está entre eles */
function curve(a: Spot, b: Spot, k: number) {
  const far = a.at.distanceTo(b.at);
  const rise = Math.max(a.at.z, b.at.z) + 6 + far * 0.1 + (k % 5) * 2.2;
  const mid = a.at.clone().lerp(b.at, 0.5);
  mid.z = rise;
  mid.x += ((k % 3) - 1) * 3;
  const leave = (s: Spot) => s.at.clone().addScaledVector(s.out, 5 + (k % 4));
  return new THREE.CatmullRomCurve3([a.at, leave(a), mid, leave(b), b.at], false, "centripetal");
}

interface Run {
  a: Spot;
  b: Spot;
  color: string;
  part: string;
  thick: number;
}

/** todos os fios: os de sinal que a pessoa ligou e, junto deles, os de alimentação */
export function wireRuns(r: RobotSpec): Run[] {
  const placed = new Map(placeParts(r.parts).map((p) => [p.part.id, p]));
  const boards = brains(r);
  const main = boards[0] && placed.get(boards[0].part.id);
  const runs: Run[] = [];
  const count = new Map<string, number>();
  for (const w of r.wiring) count.set(w.part, (count.get(w.part) ?? 0) + 1);
  const seen = new Map<string, number>();
  const powered = new Set<string>();
  const driver = [...placed.values()].find((p) => p.def.driver);

  for (const w of r.wiring) {
    const p = placed.get(w.part);
    if (!p) continue;
    const i = seen.get(w.part) ?? 0;
    seen.set(w.part, i + 1);
    const signals = count.get(w.part)!;
    const channel = w.pin === "MOTOR" ? readChannel(w.to) : null;
    if (channel) {
      const d = placed.get(channel.driver);
      if (!d) continue;
      // dois fios por motor; trocados, as cores chegam invertidas
      for (const end of ["+", "-"]) {
        const to = channel.sign > 0 ? end : end === "+" ? "-" : "+";
        runs.push({ a: partSpot(p, end, end === "+" ? 0 : 1, 2), b: partSpot(d, `${channel.channel}${to}`, 0, 1), color: end === "+" ? COLOR.red : COLOR.black, part: w.part, thick: 1.3 });
      }
      continue;
    }
    const lane = /^(.+)\/([ST])(\d+)$/.exec(w.to);
    const second = w.to.startsWith("2:");
    const board = lane ? placed.get(lane[1]) : placed.get(boards[second ? 1 : 0]?.part.id ?? "");
    if (!board) continue;
    const lego = p.def.bus !== "pinos";
    const b = lane ? onBox(board, (Number(lane[3]) / (lane[2] === "S" ? 15 : 7)) * 1.7 - 0.85, -0.8, 1, [0, 0, 1]) : boardSpot(board, second ? w.to.slice(2) : w.to);
    const shift = p.def.driver || lego ? 0 : 1;
    runs.push({ a: partSpot(p, w.pin, i + shift, signals + 2 * shift), b, color: lego ? COLOR.cable : SIGNAL[runs.length % SIGNAL.length], part: w.part, thick: lego ? 3.4 : 1.1 });
    if (lego || !main || powered.has(w.part) || p.def.motor) continue;
    powered.add(w.part);
    if (p.def.driver) continue;
    const from = lane?.[2] === "S" ? board : main;
    const source = (pin: string) => (from === main ? boardSpot(main, pin) : onBox(from, pin === "GND" ? -0.95 : 0.95, 0.4, 1, [0, 0, 1]));
    runs.push({ a: partSpot(p, "VCC", 0, signals + 2), b: source(boards[0].board.volts === 5 || p.def.servo ? "5V" : "3V3"), color: COLOR.red, part: w.part, thick: 1.1 });
    runs.push({ a: partSpot(p, "GND", signals + 1, signals + 2), b: source("GND"), color: COLOR.black, part: w.part, thick: 1.1 });
  }
  // bateria → ponte H e placa, só depois de haver algo ligado
  const cell = [...placed.values()].find((p) => p.def.battery && !p.def.controller && p.def.id !== "power-bank");
  if (cell && runs.length && main && !boards[0].board.ports) {
    const to = driver ?? main;
    const end = (pin: string) => (to === driver ? partSpot(driver, pin, 0, 1) : boardSpot(main, pin === "VCC" ? "5V" : "GND"));
    for (const [pin, color] of [["VCC", COLOR.red], ["GND", COLOR.black]] as const) runs.push({ a: partSpot(cell, pin, pin === "VCC" ? 0 : 1, 2), b: end(pin), color, part: cell.part.id, thick: 1.6 });
    if (driver) runs.push({ a: partSpot(driver, "GND", 0, 1), b: boardSpot(main, "GND"), color: COLOR.black, part: driver.part.id, thick: 1.3 });
  }
  return runs;
}

export function buildWires(r: RobotSpec, picked: readonly string[]): THREE.Group {
  const g = new THREE.Group();
  const groups = new Map<string, THREE.BufferGeometry[]>();
  wireRuns(r).forEach((w, k) => {
    const hi = picked.includes(w.part);
    const tube = new THREE.TubeGeometry(curve(w.a, w.b, k), 18, (w.thick / 2) * (hi ? 1.9 : 1), 6).applyMatrix4(TO_MODEL);
    groups.set(w.color, [...(groups.get(w.color) ?? []), tube]);
  });
  for (const [color, list] of groups) {
    const m = new THREE.Mesh(mergeGeometries(list)!, mat(color, "plastic"));
    list.forEach((x) => x.dispose());
    m.castShadow = true;
    // o clique passa pelo fio e pega a peça
    m.raycast = () => {};
    g.add(m);
  }
  return g;
}

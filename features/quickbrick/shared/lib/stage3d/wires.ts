/**
 * Fios do robô em 3D. Cada um sai do terminal da peça e chega ao pino, à porta ou ao
 * borne de verdade, com o conector que se usa ali. Fios da mesma peça andam juntos,
 * contornam as chapas pela borda e levam uma abraçadeira.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { placeParts, type Placed } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { brains, readChannel } from "@/features/quickbrick/shared/lib/robot-core/wiring";
import { connector, REACH, ribbonCable, type Bit, type End } from "./connectors";
import { SHEETS } from "./electronics";
import { readPlate } from "@/features/quickbrick/shared/lib/robot-core/plate";
import { isPlate, plateFrame } from "./flat";
import { mat } from "./procedural";
import { gripLayout, TO_MODEL } from "./shapes";
import { onBox, onPart, onSheet, type Spot } from "./spots";

const P = 2.54;
type V3 = [number, number, number];
/** ponto de ligação e o conector que vai nele */
export interface Tip extends Spot {
  end: End;
}
const tip = (s: Spot, end: End): Tip => ({ ...s, end });

/** texto impresso → contato mais perto dele, na ficha */
function printed(id: string, names: string[]): [number, number] | null {
  const silk = SHEETS[id]?.silk;
  const low = names.map((n) => n.toLowerCase());
  const text = silk?.texts.find((t) => low.includes(t.t.toLowerCase()));
  if (!silk || !text) return null;
  const pad = silk.pads.map((p) => [Math.hypot(p[0] - text.x, p[1] - text.y), p] as const).sort((a, b) => a[0] - b[0])[0];
  if (pad && pad[0] < 5) return [pad[1][0], pad[1][1]];
  return [text.x, text.y + Math.sign(text.y) * 3.8];
}

/* ------------------------------ placas ------------------------------ */

/** onde fica o pino ou a porta na placa */
export function boardSpot(p: Placed, pin: string, shield?: Placed): Tip {
  const s = pinSpot(p, pin);
  if (!shield) return s;
  // debaixo do shield não cabe conector: o fio vai soldado na trilha do pino, em cima dele
  const under = Math.abs(s.at.x - shield.center.x) < shield.box[0] / 2 && Math.abs(s.at.y - shield.center.y) < shield.box[1] / 2;
  return under ? { ...s, at: s.at.clone().addScaledVector(s.out, 1.7), end: "pad" } : s;
}
function pinSpot(p: Placed, pin: string): Tip {
  const { id } = p.def;
  if (id === "spike-hub") {
    const i = "ABCDEF".indexOf(pin);
    const s = i % 2 ? 1 : -1;
    return tip({ ...onBox(p, s, 0.62 - Math.floor(i / 2) * 0.62, -0.2, [s, 0, 0]) }, "lpf2");
  }
  if (id === "ev3-brick") {
    const motor = "ABCD".indexOf(pin);
    const i = motor >= 0 ? motor : Number(pin) - 1;
    const s = motor >= 0 ? 1 : -1;
    return tip(onBox(p, (i - 1.5) * 0.42, s, -0.1, [0, s, 0]), "rj12");
  }
  const mega = id === "arduino-mega";
  const n = Number(pin);
  if (mega && n >= 22) {
    const row = Math.floor((n - 22) / 2);
    return tip(onSheet(p, 95.25 - 50.75 + (n % 2 ? P / 2 : -P / 2), 27.9 - 26.67 + 21.6 - (row + 1) * P, 10.1), "socket");
  }
  if (mega && /^A([6-9]|1\d)$/.test(pin)) {
    const k = Number(pin.slice(1));
    return tip(onSheet(p, (k < 8 ? 50.8 + k * P : 73.66 + (k - 8) * P) - 50.75, 2.54 - 26.67, 10.1), "socket");
  }
  const alias: Record<string, string[]> = { "5V": ["5V", "VIN", "VBUS", "VSYS"], VIN: ["VIN", "5V"], "3V3": ["3.3V", "3V3"], GND: ["GND"], "36": ["VP"], "39": ["VN"] };
  // tenta na ordem: "5V" de verdade antes de aceitar o VIN
  let xy: [number, number] | null = null;
  for (const name of alias[pin] ?? [pin, `~${pin}`, `D${pin}`, `GP${pin}`, ...(id === "esp32-devkit" ? [{ "16": "RX2", "17": "TX2" }[pin] ?? pin] : [])]) xy ??= printed(id, [name]);
  if (id === "pi-pico" && !xy) xy = picoPin(pin);
  if (!xy) return tip(onBox(p, 0.9, 0, 1, [0, 0, 1]), "pad");
  const under = id === "arduino-nano" || id === "esp32-devkit";
  // sem barra em cima, o fio vai soldado no anel do pino
  return under ? tip(onSheet(p, xy[0], xy[1], 10.1), "pad") : id === "pi-pico" ? tip(onSheet(p, xy[0], xy[1], 1), "pad") : tip(onSheet(p, xy[0], xy[1], 10.1), "socket");
}
/** no Pico os números impressos são os da placa, não os GP */
const PICO: Record<string, number> = { "0": 1, "1": 2, GND: 3, "2": 4, "3": 5, "4": 6, "5": 7, "6": 9, "7": 10, "8": 11, "9": 12, "10": 14, "11": 15, "12": 16, "13": 17, "14": 19, "15": 20, "16": 21, "17": 22, "18": 24, "19": 25, "20": 26, "21": 27, "22": 29, "26": 31, "27": 32, "28": 34, "3V3": 36, VIN: 39, "5V": 40 };
function picoPin(pin: string): [number, number] | null {
  const k = PICO[pin];
  if (!k) return null;
  return k <= 20 ? [-24.13 + (k - 1) * P, -9.7] : [-24.13 + (40 - k) * P, 9.7];
}

/* ------------------------------ peças ------------------------------ */

/** terminais que não estão escritos na peça: ponto na ficha, direção de saída e conector */
type Own = [x: number, y: number, z: number, out: V3, end: End];
const UP: V3 = [0, 0, 1];
const DOWN: V3 = [0, 0, -1];
const BACK: V3 = [0, -1, 0];
const pinsUp = (names: string[], x: number, y: number, z: number, dx = P): Record<string, Own> => Object.fromEntries(names.map((n, i) => [n, [x + i * dx, y, z, UP, "pin"] as Own]));
const PINS: Record<string, Record<string, Own>> = {
  l298n: {
    ...Object.fromEntries(([["ENA", 1.6], ["IN1", 4.7], ["IN2", 7.2], ["IN3", 9.8], ["IN4", 12.3], ["ENB", 15.8]] as const).map(([n, x]) => [n, [x, -18.6, 4.1, UP, "pin"] as Own])),
    VM: [-15.5, -21, 5, BACK, "screw"],
    GND: [-10.5, -21, 5, BACK, "screw"],
    "5V": [-5.5, -21, 5, BACK, "screw"],
    "A+": [-21, 4, 5, [-1, 0, 0], "screw"],
    "A-": [-21, -1, 5, [-1, 0, 0], "screw"],
    "B+": [21, 4, 5, [1, 0, 0], "screw"],
    "B-": [21, -1, 5, [1, 0, 0], "screw"],
  },
  tb6612: Object.fromEntries([...["PWMA", "AIN2", "AIN1", "STBY", "BIN1", "BIN2", "PWMB", "GND2"].map((n, i) => [n, [8.6, 8.9 - i * P, 1.6, UP, "header"] as Own]), ...["VM", "VCC", "GND", "A+", "A-", "B-", "B+"].map((n, i) => [n, [-8.6, 8.9 - i * P, 1.6, UP, "header"] as Own])]),
  drv8833: Object.fromEntries([...["AIN1", "AIN2", "BIN2", "BIN1", "VM", "GND"].map((n, i) => [n, [6.8, 6.35 - i * P, 1.6, UP, "header"] as Own]), ...["A+", "A-", "B-", "B+"].map((n, i) => [n, [-6.8, 6.35 - i * P, 1.6, UP, "header"] as Own])]),
  mx1508: Object.fromEntries([...["IN1", "IN2", "VM", "GND", "IN3", "IN4"].map((n, i) => [n, [(i - 2.5) * P, -11, 1.6, UP, "header"] as Own]), ...["A+", "A-", "B+", "B-"].map((n, i) => [n, [(i - 1.5) * 4, 10.6, 1.7, UP, "pad"] as Own])]),
  bts7960: { ...pinsUp(["RPWM", "R_EN", "R_IS", "VCC"], -1.5 * P, -20.97, 4.1), ...pinsUp(["LPWM", "L_EN", "L_IS", "GND2"], -1.5 * P, -18.43, 4.1), ...Object.fromEntries(["VM", "GND", "A+", "A-"].map((n, i) => [n, [(i - 1.5) * 5, 23, 5, [0, 1, 0], "screw"] as Own])) },
  "shield-l293d": {
    VM: [-33, -12.5, 13.4, [-1, 0, 0], "screw"],
    GND: [-33, -7.5, 13.4, [-1, 0, 0], "screw"],
    ...Object.fromEntries(([["M1", -14, -1], ["M2", 1, -1], ["M4", -14, 1], ["M3", 1, 1]] as const).flatMap(([m, x, s]) => [["+", 0], ["-", 5]].map(([k, dx]) => [`${m}${k}`, [x + Number(dx), s > 0 ? 22.6 : -25.6, 13.4, [0, s, 0], "screw"] as Own]))),
  },
  tcrt5000: Object.fromEntries(["VCC", "GND", "DO", "OUT"].map((n, i) => [n, [(i - 1.5) * P, -14.4, -2.5, DOWN, "pin"] as Own])),
  "sharp-2y0a21": Object.fromEntries(["OUT", "GND", "VCC"].map((n, i) => [n, [(i - 1) * 2, -9.4, 3.5, BACK, "join"] as Own])),
  microswitch: { NO: [8, -1.8, -3.6, DOWN, "solder"], GND: [-8, -1.8, -3.6, DOWN, "solder"] },
  "lcd-1602": Object.fromEntries(["GND", "VCC", "SDA", "SCL"].map((n, i) => [n, [-37, 4 - i * P, 0, DOWN, "header"] as Own])),
  pixy2: Object.fromEntries(["VCC", "GND", "SDA", "SCL"].map((n, i) => [n, [9 + i * 2, -14, -5.6, DOWN, "pin"] as Own])),
  huskylens: Object.fromEntries(["GND", "VCC", "SCL", "SDA"].map((n, i) => [n, [-20 + i * 2, -20.6, 6, BACK, "join"] as Own])),
  lm2596: { "IN+": [-20, 9, 1.7, UP, "pad"], "IN-": [-20, -9, 1.7, UP, "pad"], "OUT+": [20, 9, 1.7, UP, "pad"], "OUT-": [20, -9, 1.7, UP, "pad"] },
  mini360: { "IN+": [-7, 4, 1.7, UP, "pad"], "IN-": [-7, -4, 1.7, UP, "pad"], "OUT+": [7, 4, 1.7, UP, "pad"], "OUT-": [7, -4, 1.7, UP, "pad"] },
  "ubec-5v": { "IN+": [-0.7, -21.5, 3.6, BACK, "join"], "IN-": [0.7, -21.5, 3.6, BACK, "join"], "OUT+": [-0.7, 21.5, 3.6, [0, 1, 0], "join"], "OUT-": [0.7, 21.5, 3.6, [0, 1, 0], "join"] },
  "chave-geral": { "1": [0, -4.6, 0, DOWN, "solder"], "2": [0, 4.6, 0, DOWN, "solder"] },
  ...Object.fromEntries(["tt-motor-encoder", "tt-motor-120-encoder"].map((id) => [id, Object.fromEntries(["VCC", "C1", "C2", "GND"].map((n, i) => [n, [(i - 1.5) * P, -38, 11.2, BACK, "pin"] as Own]))])),
  led: { SINAL: [1.3, -2.8, 0.5, BACK, "solder"], GND: [-1.3, -2.8, 0.5, BACK, "solder"] },
  buzzer: { SINAL: [3, -6, 1, BACK, "solder"], GND: [-3, -6, 1, BACK, "solder"] },
  botao: { SINAL: [3.2, -6, 1, BACK, "solder"], GND: [-3.2, -6, 1, BACK, "solder"] },
  "fita-ws2812": { SINAL: [-26.4, 0, 1.7, [-1, 0, 0], "pad"], VCC: [-26.4, 3, 1.7, [-1, 0, 0], "pad"], GND: [-26.4, -3, 1.7, [-1, 0, 0], "pad"] },
  rele: pinsUp(["SINAL", "GND", "VCC"], -P, -18.4, 4.1),
};
/** contatos dos motores: ponto do "+", do "−" e a direção */
const MOTOR_ENDS: Record<string, [plus: V3, minus: V3, out: V3]> = {
  "tt-motor": [[7.2, -32.6, 13.4], [-7.2, -32.6, 13.4], BACK],
  "tt-motor-encoder": [[7.2, -30.6, 13.4], [-7.2, -30.6, 13.4], BACK],
  "tt-motor-120-encoder": [[7.2, -30.6, 13.4], [-7.2, -30.6, 13.4], BACK],
  "tt-motor-120": [[7.2, -32.6, 13.4], [-7.2, -32.6, 13.4], BACK],
  "motor-25d": [[-29.4, 6, 12.5], [-29.4, -6, 12.5], [-1, 0, 0]],
  "motor-37d": [[-30.4, 8.9, 18.5], [-30.4, -8.9, 18.5], [-1, 0, 0]],
  "motor-n20": [[-19.4, 3, 5], [-19.4, -3, 5], [-1, 0, 0]],
  // motor e encoder saem juntos no conector de seis vias
  "motor-25d-encoder": [[-37.6, -5, 12.5], [-37.6, -3, 12.5], [-1, 0, 0]],
  "motor-n20-encoder": [[-28.6, -2.5, 5], [-28.6, -1.5, 5], [-1, 0, 0]],
};
/** ponta do cabo do servo na ficha: comprimento do corpo e altura */
const SERVO: Record<string, [l: number, h: number]> = { sg90: [22.7, 22.5], fs90r: [22.7, 22.5], mg90s: [22.8, 27], mg996r: [40.6, 36], ds3218: [40.6, 36] };
const LEAD: Record<string, number> = { GND: -1.4, VCC: 0, SINAL: 1.4 };
const BATTERY: Record<string, (red: number) => Own> = {
  "lipo-3s": (r) => [-8 - r * 2.4, -60, 12, BACK, "xt60"],
  "lipo-2s": (r) => [-6 - r * 2.4, -59, 6.5, BACK, "xt60"],
};

/** onde fica o terminal na peça; `i` de `n` quando não há posição própria */
export function partSpot(p: Placed, pin: string, i: number, n: number): Tip {
  const { def } = p;
  const own = PINS[def.id]?.[pin];
  if (own) return tip(onSheet(p, own[0], own[1], own[2], own[3]), own[4]);
  const motor = MOTOR_ENDS[def.id];
  if (motor) {
    if (pin === "+" || pin === "-") return tip(onSheet(p, ...motor[pin === "+" ? 0 : 1], motor[2]), def.motor?.encoder && !def.id.startsWith("tt") ? "join" : "solder");
    const [x, y, z] = motor[0];
    const step = def.id.includes("n20") ? 1 : 2;
    return tip(onSheet(p, x, y + step * ({ C1: 2, C2: 3, VCC: 4, GND: 5 }[pin] ?? 2), z, motor[2]), "join");
  }
  if (def.bus && def.bus !== "pinos") return tip(onBox(p, 0, -1, 0, [0, -1, 0]), def.bus === "ev3" ? "rj12" : "strain");
  const servo = SERVO[def.id];
  if (servo) return tip(onSheet(p, LEAD[pin] ?? 0, -servo[0] / 2 - 6.4, servo[1] * 0.16, BACK), "join");
  if (def.gripper) return gripSpot(p, pin, i, n);
  const sheet = SHEETS[def.id];
  if (def.battery) {
    const cell = BATTERY[def.id]?.(pin === "GND" ? -1 : 1);
    if (cell) return tip(onSheet(p, cell[0] + (pin === "GND" ? 0 : 0), cell[1], cell[2], cell[3]), "xt60");
    const [w, l, h] = def.size;
    return tip(onSheet(p, w / 2 - 4 + (pin === "GND" ? 0.7 : -0.7), -l / 2 - 8, (h - 2.6) * 0.4, BACK), "join");
  }
  if (!sheet) return tip(onBox(p, 0, -1, 0, [0, -1, 0]), "strain");
  // plaquinhas: em pé, o fio sai por trás; viradas para o chão, por cima
  const away = sheet.pose === "stand" || sheet.pose === "down";
  const [out, z]: [V3, number] = away ? [DOWN, def.id === "hc-sr04" ? 0.6 : 0] : [UP, 1.6];
  const xy = printed(def.id, [pin, { VCC: "VIN", XSHUT: "XSH" }[pin] ?? pin]);
  if (xy) return tip(onSheet(p, xy[0], xy[1], z, out), def.id === "hc-sr04" ? "pin" : "header");
  const pads = sheet.silk?.pads;
  if (pads && pads.length >= n) return tip(onSheet(p, pads[i][0], pads[i][1], def.sensor?.offsets ? -2.5 : z, out), def.sensor?.offsets ? "pin" : "header");
  const deep = sheet.pose === "stand" ? def.size[2] : def.size[1];
  const step = Math.min(P, (def.size[0] - 3) / Math.max(1, n));
  return tip(onSheet(p, (i - (n - 1) / 2) * step, -deep / 2 + 1.6, z, out), "header");
}

/** cabo do servo que move a garra; o segundo servo, o de levantar, fica na base do robô */
function gripSpot(p: Placed, pin: string, i: number, n: number): Tip {
  const g = p.def.gripper!;
  const [, l, h] = p.def.size;
  const lane = ((i - (n - 1) / 2) * 1.4);
  if (pin === "ERGUER" || g.kind === "scoop") return tip(onPart(p, [Math.min(g.opening / 2 - 6, 34) * -0.4 + lane, -l / 2 - 4, 0], [0, -1, 0]), "join");
  const { spacing, wrist } = gripLayout(g);
  // de cabeça para baixo sobre o pulso: o cabo sai perto do topo
  const top = 6 + Math.max(12, Math.min(g.height, 60)) + 12 + (g.servo === "mg996r" ? 40 : 28) - (p.center.z - h / 2) - h / 2;
  return tip(onPart(p, [(g.style === "parallel" ? 0 : -spacing / 2) + lane, -l / 2 + wrist - (g.servo === "mg996r" ? 40 : 24), top], [0, -1, 0]), "join");
}

/** saída `n` do PCA9685 ou canal `n` do multiplexador */
function laneSpot(p: Placed, kind: string, n: number, pin: string): Tip {
  if (kind === "S") return tip(onSheet(p, (Math.floor(n / 4) - 1.5) * 12.4 + ((n % 4) - 1.5) * P, { VCC: -5.4 - P, GND: -5.4 - 2 * P }[pin] ?? -5.4, 10), "pin");
  const k = n * 2 + (pin === "SCL" ? 1 : 0);
  return n < 2 ? tip(onSheet(p, (8 + k - 5.5) * P, -8.6, 1.6), "header") : tip(onSheet(p, (k - 4 - 5.5) * P, 8.6, 1.6), "header");
}

/* ------------------------------ fios ------------------------------ */

const COLOR = { red: "#d3262b", black: "#17181b", cable: "#1f2226", brown: "#7c4a21", orange: "#e88b1a", white: "#e9ecef" };
const SIGNAL = ["#f2c31b", "#2f7de1", "#27a05a", "#f07b1d", "#8a4fd0", "#e8e6df", "#1aa3a3", "#c2417c", "#8b5a2b"];

export interface Run {
  a: Tip;
  b: Tip;
  color: string;
  part: string;
  /** peça da outra ponta: fios com as mesmas pontas andam juntos */
  to: string;
  thick: number;
  /** cabo chato: largura, mm */
  flat?: number;
}

/** pino da ponte H em que entra a bateria, e o que mais ela precisa da placa */
const LOGIC: Record<string, string[]> = { tb6612: ["VCC", "STBY"], bts7960: ["VCC", "R_EN", "L_EN"] };
const USB_B: Record<string, V3> = { "arduino-uno": [-40.6, 11.43, 7], "arduino-mega": [-57.1, 11.43, 7] };
const PI_USB: Record<string, [V3, V3]> = { "raspberry-pi-4": [[44.8, -1, 6], [1, 0, 0]], "raspberry-pi-5": [[44.8, 1, 6], [1, 0, 0]], "raspberry-pi-zero-2": [[8.9, -15.6, 3], BACK] };
const PI_POWER: Record<string, [V3, V3]> = { "raspberry-pi-4": [[-31.3, -29.4, 3.2], BACK], "raspberry-pi-5": [[-31.3, -29.4, 3.2], BACK], "raspberry-pi-zero-2": [[21.5, -15.6, 3], BACK] };
const PI_CAMERA: Record<string, V3> = { "raspberry-pi-4": [4, -16.5, 7], "raspberry-pi-5": [4, -16.5, 7], "raspberry-pi-zero-2": [31, 0, 3] };

/** todos os fios: os de sinal que a pessoa ligou e, junto deles, os de alimentação */
export function wireRuns(r: RobotSpec): Run[] {
  const placed = new Map(placeParts(r.parts).map((p) => [p.part.id, p]));
  const all = [...placed.values()];
  const boards = brains(r);
  const main = boards[0] && placed.get(boards[0].part.id);
  const runs: Run[] = [];
  const count = new Map<string, number>();
  for (const w of r.wiring) count.set(w.part, (count.get(w.part) ?? 0) + 1);
  const seen = new Map<string, number>();
  const powered = new Set<string>();
  const driver = all.find((p) => p.def.driver);
  const shield = main && all.find((p) => p.def.id === "shield-l293d" && Math.abs(p.center.x - main.center.x) < 12 && Math.abs(p.center.y - main.center.y) < 30 && p.center.z > main.center.z && p.center.z - main.center.z < 25);
  const onMain = (pin: string) => boardSpot(main!, pin, shield);
  const add = (a: Tip, b: Tip, color: string, part: string, to: string, thick = 1.3, flat?: number) => runs.push({ a, b, color, part, to, thick, ...(flat ? { flat } : {}) });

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
        add(partSpot(p, end, end === "+" ? 0 : 1, 2), partSpot(d, `${channel.channel}${to}`, 0, 1), end === "+" ? COLOR.red : COLOR.black, w.part, d.part.id, 1.6);
      }
      continue;
    }
    const lane = /^(.+)\/([ST])(\d+)$/.exec(w.to);
    const second = w.to.startsWith("2:");
    const board = lane ? placed.get(lane[1]) : placed.get(boards[second ? 1 : 0]?.part.id ?? "");
    if (!board) continue;
    const lego = p.def.bus !== "pinos";
    const shift = p.def.driver || lego ? 0 : 1;
    const servo = p.def.servo || p.def.gripper;
    const b = lane ? laneSpot(board, lane[2], Number(lane[3]), w.pin) : boardSpot(board, second ? w.to.slice(2) : w.to, second ? undefined : shield);
    if (lego) {
      add(partSpot(p, w.pin, i, signals), b, COLOR.cable, w.part, board.part.id, p.def.bus === "ev3" ? 2.6 : 1.7, p.def.bus === "ev3" ? 5 : 6);
      continue;
    }
    add(partSpot(p, w.pin, i + shift, signals + 2 * shift), b, servo ? COLOR.orange : SIGNAL[runs.length % SIGNAL.length], w.part, board.part.id);
    if (!main || powered.has(w.part) || (p.def.motor && !p.def.motor.encoder)) continue;
    powered.add(w.part);
    const five = boards[0].board.volts === 5 || !!servo || p.def.id === "hc-sr04";
    if (p.def.driver) {
      for (const pin of LOGIC[p.def.id] ?? []) add(partSpot(p, pin, 0, 1), onMain(boards[0].board.volts === 5 || p.def.id === "bts7960" ? "5V" : "3V3"), COLOR.red, w.part, main.part.id);
      continue;
    }
    const from = lane ? board : main;
    const source = (pin: string) => (from === main ? onMain(pin === "VCC" ? (five ? "5V" : "3V3") : "GND") : lane![2] === "S" ? laneSpot(board, "S", Number(lane![3]), pin) : partSpot(board, pin, 0, 1));
    if (p.def.id !== "microswitch" && p.def.id !== "led" && p.def.id !== "buzzer" && p.def.id !== "botao") add(partSpot(p, "VCC", 0, signals + 2), source("VCC"), COLOR.red, w.part, from.part.id);
    add(partSpot(p, "GND", signals + 1, signals + 2), source("GND"), servo ? COLOR.brown : COLOR.black, w.part, from.part.id);
  }

  // bateria → chave geral → ponte H, regulador e placa, só depois de haver algo ligado
  const cell = all.find((p) => p.def.battery && !p.def.controller && p.def.id !== "power-bank");
  if (cell && runs.length && main && !boards[0].board.ports) {
    const reg = all.find((p) => PINS[p.def.id]?.["OUT+"]);
    const cut = all.find((p) => p.def.id === "chave-geral");
    const feed = driver ? (["VM", "GND"] as const).map((x) => partSpot(driver, x, 0, 1)) : reg ? (["IN+", "IN-"] as const).map((x) => partSpot(reg, x, 0, 1)) : [onMain("VIN"), onMain("GND")];
    const first = driver ?? reg ?? main;
    const [plus, minus] = [partSpot(cell, "VCC", 0, 2), partSpot(cell, "GND", 1, 2)];
    if (cut) {
      add(plus, partSpot(cut, "1", 0, 2), COLOR.red, cell.part.id, cut.part.id, 1.9);
      add(partSpot(cut, "2", 1, 2), feed[0], COLOR.red, cut.part.id, first.part.id, 1.9);
    } else add(plus, feed[0], COLOR.red, cell.part.id, first.part.id, 1.9);
    add(minus, feed[1], COLOR.black, cell.part.id, first.part.id, 1.9);
    // outras pontes H pegam a energia da primeira
    for (const d of all.filter((p) => p.def.driver && p !== driver)) for (const [x, c] of [["VM", COLOR.red], ["GND", COLOR.black]] as const) add(partSpot(driver!, x, 0, 1), partSpot(d, x, 0, 1), c, driver!.part.id, d.part.id, 1.9);
    if (reg && driver) for (const [x, y, c] of [["VM", "IN+", COLOR.red], ["GND", "IN-", COLOR.black]] as const) add(partSpot(driver, x, 0, 1), partSpot(reg, y, 0, 1), c, driver.part.id, reg.part.id, 1.6);
    // um caminho só leva 5 V à placa
    if (reg) for (const [x, y, c] of [["OUT+", "5V", COLOR.red], ["OUT-", "GND", COLOR.black]] as const) add(partSpot(reg, x, 0, 1), onMain(y), c, reg.part.id, main.part.id);
    else if (driver) {
      if (driver.def.id === "l298n") add(partSpot(driver, "5V", 0, 1), onMain("5V"), COLOR.red, driver.part.id, main.part.id);
      if (driver.def.id !== "shield-l293d") add(partSpot(driver, "GND", 0, 1), onMain("GND"), COLOR.black, driver.part.id, main.part.id);
    }
  }

  // Raspberry Pi: câmera pelo cabo chato, a outra placa pelo USB e a energia pelo USB-C
  const pi = all.find((p) => PI_USB[p.def.id]);
  if (pi) {
    const { id } = pi.def;
    const eye = all.find((p) => p.def.id === "camera-pi");
    if (eye) add(tip(onSheet(eye, 0, -11.8, 1, BACK), "join"), tip(onSheet(pi, ...PI_CAMERA[id], id === "raspberry-pi-zero-2" ? [1, 0, 0] : UP), "join"), COLOR.white, eye.part.id, pi.part.id, 0.4, 15);
    const arduino = all.find((p) => USB_B[p.def.id]);
    const small = id === "raspberry-pi-zero-2";
    if (arduino) add(tip(onSheet(arduino, ...USB_B[arduino.def.id], [-1, 0, 0]), "usb-b"), tip(onSheet(pi, ...PI_USB[id][0], PI_USB[id][1]), small ? "usb-c" : "usb-a"), "#2456b8", arduino.part.id, pi.part.id, 3.8);
    const bank = all.find((p) => p.def.id === "power-bank");
    if (bank) add(tip(onSheet(bank, -10, 48.2, 6.5, [0, 1, 0]), "usb-a"), tip(onSheet(pi, ...PI_POWER[id][0], PI_POWER[id][1]), "usb-c"), COLOR.white, bank.part.id, pi.part.id, 3.4);
  }
  return runs;
}

/* ------------------------------ caminho ------------------------------ */

const Z = new THREE.Vector3(0, 0, 1);
const mean = (list: THREE.Vector3[]) => list.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / list.length);
/** posições dos fios num feixe redondo, em diâmetros */
const PACK: [number, number][] = [[0, 0], ...[1, 2, 3, 4].flatMap((ring) => Array.from({ length: ring * 6 }, (_, i): [number, number] => [Math.cos((i / (ring * 6)) * Math.PI * 2) * ring, Math.sin((i / (ring * 6)) * Math.PI * 2) * ring]))];

interface Block {
  x: number;
  y: number;
  z: number;
  w: number;
  l: number;
  h: number;
  plate: boolean;
  /** passagens de cabo, no robô: centro, direção do lado comprido e quantos feixes cabem */
  slots: { at: THREE.Vector3; along: THREE.Vector3; lanes: number }[];
}

/** rasgos da chapa livre por onde os cabos descem */
function cableWays(p: Placed): Block["slots"] {
  const d = readPlate(p.part.ref);
  if (!d) return [];
  const m = plateFrame(p);
  const zero = new THREE.Vector3().applyMatrix4(m);
  return d.slots.filter((s) => s.cable).map((s) => ({ at: new THREE.Vector3(s.x, s.y, 0).applyMatrix4(m), along: (s.w >= s.l ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).applyMatrix4(m).sub(zero), lanes: Math.max(1, Math.floor((Math.max(s.w, s.l) - 5) / 7)) }));
}

/** por onde passa o feixe de `a` até `b`, contornando as chapas pela borda mais curta */
function route(a: THREE.Vector3, b: THREE.Vector3, blocks: Block[], k: number, width: number): THREE.Vector3[] {
  const over = (q: Block, x: number, y: number, m = 0) => Math.abs(x - q.x) < q.w / 2 + m && Math.abs(y - q.y) < q.l / 2 + m;
  const half = a.clone().lerp(b, 0.5);
  const dir = Math.sign(b.z - a.z) || 1;
  const stops: THREE.Vector3[] = [];
  let from = a;
  for (const q of blocks.filter((x) => x.plate && (a.z - x.z) * (b.z - x.z) < 0).sort((p, s) => (p.z - s.z) * dir)) {
    const t = (q.z - a.z) / (b.z - a.z);
    if (!over(q, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 30)) continue;
    const out = 4 + (k % 3) * 1.6;
    const near = (v: number, c: number, size: number) => Math.max(c - size / 2 + 14, Math.min(c + size / 2 - 14, v));
    const options = [
      [q.x - q.w / 2 - out, near(half.y, q.y, q.l)],
      [q.x + q.w / 2 + out, near(half.y, q.y, q.l)],
      [near(half.x, q.x, q.w), q.y - q.l / 2 - out],
      [near(half.x, q.x, q.w), q.y + q.l / 2 + out],
    ].map(([x, y]) => {
      const v = new THREE.Vector3(x, y, q.z);
      // roda ou motor no caminho: prefere outra borda
      const busy = blocks.some((o) => !o.plate && over(o, x, y, 2) && Math.abs(o.z - q.z) < o.h / 2 + 8);
      return { v, cost: from.distanceTo(v) + v.distanceTo(b) + (busy ? 80 : 0) };
    });
    // rasgo de cabos: desce reto por ele, cada feixe na sua faixa
    const ways = width > 6.4 ? [] : q.slots.map((s) => {
      const v = s.at.clone().addScaledVector(s.along, ((k % s.lanes) - (s.lanes - 1) / 2) * 7);
      return { v, cost: from.distanceTo(v) + v.distanceTo(b) - 12, down: true };
    });
    const { v, down } = [...options.map((o) => ({ ...o, down: false })), ...ways].sort((p, s) => p.cost - s.cost)[0];
    // cruza a altura da chapa em pé, para a curva não cortar a quina
    for (const z of down ? [-9, 0, 9] : [-6, 0, 6]) stops.push(v.clone().setZ(q.z + z * dir));
    from = v;
  }
  if (!stops.length) {
    // no mesmo andar: passa por cima, sem encostar na chapa de cima
    const top = Math.max(a.z, b.z) + 3 + a.distanceTo(b) * 0.06 + (k % 5) * 1.8;
    const roof = blocks.reduce((n, q) => (q.plate && q.z > Math.max(a.z, b.z) && over(q, half.x, half.y) ? Math.min(n, q.z - 5) : n), Infinity);
    half.z = Math.max(Math.max(a.z, b.z) - 2, Math.min(top, roof));
    return [half];
  }
  return stops;
}

interface Path {
  run: Run;
  curve: THREE.CatmullRomCurve3;
}
interface Bundle {
  paths: Path[];
  /** abraçadeira: centro, direção e raio do feixe */
  tie: { at: THREE.Vector3; along: THREE.Vector3; r: number } | null;
}

/** curvas de todos os fios, em feixes */
export function wirePaths(r: RobotSpec, runs = wireRuns(r)): Bundle[] {
  const blocks = placeParts(r.parts).map((p): Block => ({ x: p.center.x, y: p.center.y, z: p.center.z, w: p.box[0], l: p.box[1], h: p.box[2], plate: isPlate(p.def) && p.box[2] < 14, slots: isPlate(p.def) ? cableWays(p) : [] }));
  const groups = new Map<string, Run[]>();
  for (const w of runs) groups.set(`${w.part}|${w.to}|${w.flat ?? 0}`, [...(groups.get(`${w.part}|${w.to}|${w.flat ?? 0}`) ?? []), w]);
  return [...groups.values()].map((list, k) => {
    const leave = (t: Tip, extra: number) => t.at.clone().addScaledVector(t.out, REACH[t.end] + extra);
    const [ca, cb] = [mean(list.map((w) => leave(w.a, 4))), mean(list.map((w) => leave(w.b, 4)))];
    const far = ca.distanceTo(cb);
    const wide = list.some((w) => w.flat) ? 99 : Math.max(...list.map((w) => w.thick)) * (list.length > 7 ? 5 : list.length > 1 ? 3 : 1) + 0.6;
    const mid = route(ca, cb, blocks, k, wide);
    // o feixe se junta um pouco depois dos conectores
    const chain = far > 34 ? [ca.clone().lerp(mid[0], 0.35), ...mid, cb.clone().lerp(mid[mid.length - 1], 0.35)] : mid;
    const pitch = Math.max(...list.map((w) => w.thick)) + 0.15;
    const frames = chain.map((at, i) => {
      const along = (chain[i + 1] ?? cb).clone().sub(chain[i - 1] ?? ca).normalize();
      const u = Z.clone().cross(along);
      if (u.lengthSq() < 0.02) u.set(1, 0, 0);
      u.normalize();
      return { at, along, u, v: along.clone().cross(u) };
    });
    const paths = list.map((run, i): Path => {
      const [x, y] = PACK[i % PACK.length];
      const inner = frames.map((f) => f.at.clone().addScaledVector(f.u, x * pitch).addScaledVector(f.v, y * pitch));
      return { run, curve: new THREE.CatmullRomCurve3([leave(run.a, -0.6), leave(run.a, 4), ...inner, leave(run.b, 4), leave(run.b, -0.6)], false, "centripetal") };
    });
    const f = frames[Math.floor(frames.length / 2)];
    return { paths, tie: list.length >= 3 ? { at: f.at, along: f.along, r: (list.length > 7 ? 2.5 : 1.5) * pitch } : null };
  });
}

const HI = "#38bdf8";
export function buildWires(r: RobotSpec, picked: readonly string[]): THREE.Group {
  const g = new THREE.Group();
  const groups = new Map<string, THREE.BufferGeometry[]>();
  const put = ({ geometry, color, finish }: Bit) => {
    geometry.deleteAttribute("uv");
    const key = `${color}|${finish}`;
    groups.set(key, [...(groups.get(key) ?? []), geometry]);
  };
  for (const { paths, tie } of wirePaths(r)) {
    for (const { run, curve } of paths) {
      const hi = picked.includes(run.part);
      const steps = Math.max(14, Math.min(44, Math.round(curve.getLength() / 5)));
      const geometry = run.flat ? ribbonCable(curve, steps, run.flat, run.thick, run.a.side) : new THREE.TubeGeometry(curve, steps, run.thick / 2, 7);
      put({ geometry, color: hi ? HI : run.color, finish: hi ? "emissive" : "plastic" });
      for (const end of [run.a, run.b]) connector(end.end, end).forEach(put);
    }
    if (tie) {
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tie.along);
      const place = (x: THREE.BufferGeometry) => x.applyQuaternion(turn).translate(tie.at.x, tie.at.y, tie.at.z);
      put({ geometry: place(new THREE.CylinderGeometry(tie.r + 0.7, tie.r + 0.7, 2.6, 16)), color: "#101113", finish: "plastic" });
      put({ geometry: place(new THREE.BoxGeometry(4.2, 3.6, 3).translate(tie.r + 1.4, 0, 0)), color: "#101113", finish: "plastic" });
    }
  }
  for (const [key, list] of groups) {
    const [color, finish] = key.split("|") as [string, Bit["finish"]];
    const m = new THREE.Mesh(mergeGeometries(list)!.applyMatrix4(TO_MODEL), mat(color, finish));
    list.forEach((x) => x.dispose());
    m.castShadow = true;
    // o clique passa pelo fio e pega a peça
    m.raycast = () => {};
    g.add(m);
  }
  g.name = "fios";
  return g;
}

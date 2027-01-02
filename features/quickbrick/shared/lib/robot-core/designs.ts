/**
 * Robôs base, montados peça a peça com chapas próprias. As posições saem das medidas das
 * peças: motor preso por suporte, sensor pendurado em espaçador, bateria embaixo ou no
 * meio. Os ids das peças são fixos, para uma cena salva continuar apontando para elas.
 * As janelas das chapas foram abertas com as ferramentas de `plate.ts` e gravadas aqui.
 */
import { newPart, withParts } from "./assembly";
import type { RobotPart, RobotSpec } from "./contract";
import { plateBox, plateRef, type PlateDesign, type PlatePoint } from "./plate";
import { defaultRobot } from "./spec";
import { autoWire } from "./wiring";

type P2 = [x: number, y: number, r?: number];
type Slot = [x: number, y: number, w: number, l: number, cable?: 1];
interface PlateSpec {
  name: string;
  z: number;
  color: string;
  /** metade direita do contorno, de trás para a frente, no robô */
  right: P2[];
  holes?: [x: number, y: number, d: number][];
  /** aberturas; as fora do meio ganham o par do outro lado */
  slots?: Slot[];
  grid?: PlateDesign["grid"];
}

function workshop() {
  const parts: RobotPart[] = [];
  const put = (ref: string, q: Partial<RobotPart>) => {
    const p = newPart(ref, { id: `p-${parts.length + 1}`, ...q });
    // −0 não sobrevive ao arquivo
    parts.push({ ...p, x: p.x + 0, y: p.y + 0, z: p.z + 0 });
  };
  /** igual dos dois lados; `left` muda o que for diferente na esquerda */
  const pair = (ref: string, q: Partial<RobotPart> & { x: number }, left: Partial<RobotPart> = {}) => {
    put(ref, { ...q, name: q.name ? `${q.name} direito` : "" });
    put(ref, { ...q, x: -q.x, ...left, name: q.name ? `${q.name} esquerdo` : "" });
  };
  const plate = ({ name, z, color, right, holes = [], slots = [], grid = 0 }: PlateSpec) => {
    const half = right.map(([x, y, r = 8]): PlatePoint => ({ x, y, r }));
    const points = [...half, ...half.toReversed().map((p) => ({ ...p, x: -p.x }))];
    const { y: mid } = plateBox(points);
    const both = <T extends { x: number }>(list: T[]) => list.flatMap((q) => (q.x ? [q, { ...q, x: -q.x }] : [q]));
    const move = <T extends { y: number }>(q: T) => ({ ...q, y: q.y - mid });
    const d: PlateDesign = { t: 3, grid, points: points.map(move), holes: both(holes.map(([x, y, h]) => ({ x, y, d: h }))).map(move), slots: both(slots.map(([x, y, w, l, c]) => ({ x, y, w, l, cable: !!c }))).map(move) };
    put(plateRef(d), { name, y: mid, z, color });
  };
  const posts = (h: number, z: number, at: P2[]) => {
    for (const [x, y] of at) for (const s of x ? [1, -1] : [1]) put(`espacador-${h}`, { x: s * x, y, z });
  };
  return { parts, put, pair, plate, posts };
}

const build = (id: string, name: string, look: Partial<RobotSpec["appearance"]>, parts: RobotPart[], notes = ""): RobotSpec => {
  const base = defaultRobot(name);
  return autoWire(withParts({ ...base, id, notes, appearance: { ...base.appearance, ...look } }, parts));
};

/** chapa debaixo dos motores TT com roda de 65 mm: motor encostado na chapa, eixo no centro da roda */
const DECK = 43.5;

export function follower(): RobotSpec {
  const w = workshop();
  const [z, wood] = [DECK, "#c99f63"];
  w.pair("tt-motor-encoder", { x: 44, y: 1, z: 21.5, yaw: 180, name: "Motor" });
  w.pair("roda-tt", { x: 70, y: -25 });
  w.pair("suporte-tt", { x: 28, y: -30, z: z - 25, yaw: 180 }, { yaw: 0 });
  w.plate({ name: "Base", z, color: wood, right: [[50, -72, 12], [50, 30, 18], [27, 68, 14], [27, 100, 9]], slots: FOLLOWER_SLOTS });
  w.put("bateria-18650", { y: -20, z: z - 21, name: "Bateria" });
  w.put("cinta-velcro", { y: 6, z: z - 22.6 });
  w.put("roda-boba-metal", { y: 52 });
  w.posts(20, 23.5, [[17, 52]]);
  w.pair("tcrt5000", { x: 14, y: 82, z: 4.5 });
  w.posts(30, 13.5, [[14, 82]]);
  w.put("arduino-uno", { y: -34, z: z + 3 });
  w.put("l298n", { y: 28, z: z + 3 });
  w.put("botao", { x: 0, y: 66, z: z + 3, name: "Botão de largada" });
  w.put("chave-geral", { x: 39, y: -56, z: z + 3 - 19 });
  w.put("buzzer", { x: -39, y: -58, z: z + 3 });
  // a peça com nome de lado é a do programa: linha(1) à esquerda
  for (const p of w.parts) if (p.ref === "tcrt5000") p.name = p.x < 0 ? "Linha esquerda" : "Linha direita";
  return build("tpl-seguidor", "Seguidor de linha", { body: wood, accent: "#e8b52f", wheels: "#1d1e20", led: "#22c55e" }, w.parts, "Base única, bateria embaixo entre os motores e sensores na ponta.");
}

/** tração de quatro rodas com dois andares; com `camera`, um Raspberry Pi acha as vítimas do alto */
export function rescuer(camera: boolean): RobotSpec {
  const w = workshop();
  const z = DECK;
  const [low, high] = camera ? ["#1f3a5f", "#f2f0ea"] : ["#2a2c2f", "#cf2a2a"];
  const top = z + 3 + 40;
  w.pair("tt-motor-120", { x: 50, y: 54, z: 21.5, yaw: 180, name: "Motor da frente" });
  w.pair("tt-motor-120-encoder", { x: 50, y: -44, z: 21.5, yaw: 180, name: "Motor de trás" });
  for (const y of [30, -70]) w.pair("roda-tt", { x: 76, y });
  for (const y of [24.6, -75.4]) w.pair("suporte-tt", { x: 34, y, z: z - 25, yaw: 180 }, { yaw: 0 });
  w.plate({ name: "Base", z, color: low, right: [[48, -94, 8], [59, -83, 8], [59, 76, 8], [44, 90, 8]], slots: camera ? CAMERA_LOW : RESCUE_LOW });
  w.put("tcrt-5x", { y: 78, z: 4.5, name: "Linha" });
  w.posts(30, 13.5, [[37, 72.5]]);
  w.pair("tcs34725", { x: 26, y: 57, z: 9.5 });
  w.posts(30, 13.5, [[18.5, 49.5]]);
  w.put("bateria-18650", { y: -56, z: z + 3, yaw: 90, name: "Bateria" });
  w.put("lm2596", { x: camera ? -40 : -30, y: camera ? -12 : 0, z: z + 3 });
  w.put("porta-fusivel", { x: camera ? 44 : 34, y: -8, z: z + 3 });
  if (camera) w.put("raspberry-pi-zero-2", { y: 38, z: z + 3, yaw: 90 });
  else w.put("borne-distribuicao", { y: 34, z: z + 3 });
  w.put("tca9548a", { y: 66, z: z + 3 });
  w.posts(40, z + 3, [[51, -80], [40, 60]]);
  w.plate({ name: "Andar de cima", z: top, color: high, right: [[44, -92, 10], [59, -76, 10], [59, 48, 12], [34, 94, 8]], slots: camera ? CAMERA_TOP : RESCUE_TOP });
  const t = top + 3;
  w.put("arduino-mega", { y: -38, z: t });
  w.put("shield-l293d", { y: -38 - 16.45, z: t + 1.6 });
  w.put("suporte-hcsr04", { y: 86, z: t });
  w.put("hc-sr04", { y: 81.4, z: t + 4.7, name: "Distância frontal" });
  w.put("hc-sr04", { x: -50, y: 12, z: t, yaw: 270, name: "Distância esquerda" });
  w.put("hc-sr04", { x: 50, y: 12, z: t, yaw: 90, name: "Distância direita" });
  w.put("mpu6050", { x: camera ? -26 : 0, y: camera ? 44 : 34, z: t });
  w.put("botao", { x: 24, y: 48, z: t, name: "Botão de largada" });
  if (camera) {
    w.put("perfil-2020-100", { y: 44, z: t, pitch: 90 });
    w.put("camera-pi", { y: 60, z: t + 72, pitch: 35, name: "Câmera" });
  } else w.put("chave-geral", { x: -24, y: 48, z: t - 19 });
  w.put("garra-concha", { y: 128, z: 46.5, color: camera ? "#e8622c" : "#f2b01e" });
  return camera
    ? build("tpl-camera", "Resgate com câmera", { body: low, accent: "#e8622c", wheels: "#1d1e20", led: "#22d3ee" }, w.parts, "O Raspberry Pi vê do alto do mastro e avisa o Arduino.")
    : build("tpl-resgate", "Resgate completo", { body: low, accent: high, wheels: "#1d1e20", led: "#22c55e" }, w.parts, "Energia no andar de baixo, sinais no de cima.");
}

export function crawler(): RobotSpec {
  const w = workshop();
  const z = 37.5;
  const top = z + 3 + 40;
  const [steel, orange] = ["#b9bcb8", "#d9691f"];
  w.pair("motor-25d", { x: 26, y: -60, z: 11.5, name: "Motor" }, { roll: 180 });
  w.pair("suporte-25d", { x: 43.5, y: -60, z: 10.5, roll: 180 }, { roll: 0, pitch: 180 });
  w.pair("esteira", { x: 69, y: 0 });
  w.plate({ name: "Base", z, color: steel, right: [[40, -84, 8], [52, -72, 8], [52, 70, 8], [42, 82, 8]], slots: CRAWLER_LOW });
  w.put("tcrt-3x", { y: 72, z: 3.5, name: "Linha" });
  w.posts(25, 12.5, [[22, 66.5]]);
  w.put("lipo-3s", { y: -28, z: z + 3, name: "Bateria" });
  w.put("l298n", { y: 38, z: z + 3 });
  w.posts(40, z + 3, [[44, -38], [44, 70]]);
  w.plate({ name: "Tampa", z: top, color: orange, right: [[46, -88, 8], [80, -54, 8], [80, 46, 8], [38, 86, 8]], slots: CRAWLER_TOP });
  const t = top + 3;
  w.put("arduino-uno", { y: -30, z: t });
  w.put("lm2596", { x: 48, y: -20, z: t });
  w.put("oled", { x: -52, y: -40, z: t, yaw: 180 });
  w.put("voltimetro", { x: -50, y: 8, z: t, yaw: 180 });
  w.put("botao", { x: 46, y: 30, z: t, name: "Botão de largada" });
  w.put("suporte-hcsr04", { y: 74, z: t });
  w.put("hc-sr04", { y: 69.4, z: t + 4.7, name: "Distância frontal" });
  w.put("microswitch", { y: -90.1, z: z - 3, yaw: 180, name: "Toque traseiro" });
  w.put("cacamba-servo", { y: 127, z: 24, color: "#f2b01e" });
  return build("tpl-esteira", "Esteira com caçamba", { body: steel, accent: orange, wheels: "#1d1e20", led: "#facc15" }, w.parts, "Baixo e pesado: sobe rampa e lombada sem perder aderência.");
}

export function dancer(): RobotSpec {
  const w = workshop();
  const z = 43.5;
  const [mid, top] = [z + 33, z + 33 + 43];
  const [cream, blue] = ["#ece8df", "#1e459f"];
  for (const y of [55, -55]) {
    w.pair("motor-25d", { x: 31, y, z: 17.5, name: y > 0 ? "Motor da frente" : "Motor de trás" }, { roll: 180 });
    w.pair("suporte-25d", { x: 48.5, y, z: 16.5, roll: 180 }, { roll: 0, pitch: 180 });
    w.pair("roda-mecanum-60", { x: 77, y });
  }
  w.plate({ name: "Base", z, color: blue, right: [[36, -94, 10], [59, -78, 10], [59, -20, 6], [96, -14, 10], [96, 14, 10], [59, 20, 6], [59, 78, 10], [36, 94, 10]], slots: DANCER_LOW });
  w.put("lipo-3s", { y: -40, z: z + 3, yaw: 90, name: "Bateria" });
  w.put("l298n", { y: 24, z: z + 3 });
  w.put("lm2596", { x: 70, y: 0, z: z + 3, yaw: 90 });
  w.posts(30, z + 3, [[84, 0], [28, 80], [28, -80]]);
  const disc = (n: number, r: number): P2[] => Array.from({ length: n }, (_, i): P2 => [Math.round(Math.cos(((i + 0.5) / n - 0.5) * Math.PI) * r * 10) / 10, Math.round(Math.sin(((i + 0.5) / n - 0.5) * Math.PI) * r * 10) / 10, 40]);
  w.plate({ name: "Andar do meio", z: mid, color: cream, right: disc(10, 104), slots: DANCER_MID });
  w.put("arduino-mega", { y: -10, z: mid + 3 });
  w.put("mpu6050", { x: 46, y: -6, z: mid + 3 });
  w.put("hc-sr04", { y: 90, z: mid + 3, name: "Distância frontal" });
  w.posts(40, mid + 3, [[78, 36], [78, -36]]);
  w.plate({ name: "Palco", z: top, color: cream, right: disc(10, 96), slots: DANCER_TOP });
  for (const [x, y, yaw] of [[0, 70, 0], [70, 0, 90], [0, -70, 180], [-70, 0, 270]]) w.put("fita-ws2812", { x, y, z: top + 3, yaw });
  w.put("oled-13", { y: 0, z: top + 3 });
  return build("tpl-omni", "Omni para o palco", { body: cream, accent: blue, wheels: "#1d1e20", led: "#facc15" }, w.parts, "O andar de cima é o palco: figurino e cenário vão nele.");
}

/* janelas (x, y, largura, comprimento; 1 = passagem de cabos) */
const FOLLOWER_SLOTS: Slot[] = [[23.4, 6, 3, 19], [0, 92, 26, 8, 1], [0, -30, 36, 36], [0, 26, 20, 36], [24, 30, 14, 14], [36, -30, 14, 14]];
const RESCUE_LOW: Slot[] = [[0, 10, 26, 8, 1], [0, -26, 26, 8, 1], [0, -58, 44, 44], [40, -42, 20, 20], [0, 34, 14, 28]];
const RESCUE_TOP: Slot[] = [[41, -50, 8, 26, 1], [0, -50, 36, 36], [32, 25, 36, 18], [0, 62, 26, 20], [0, -2, 28, 20], [40, -10, 14, 36]];
const CAMERA_LOW: Slot[] = [[0, 10, 26, 8, 1], [0, -26, 26, 8, 1], [0, -58, 44, 44], [0, 30, 36, 20], [40, -42, 20, 20], [28, -10, 14, 20]];
const CAMERA_TOP: Slot[] = [[41, -50, 8, 26, 1], [0, -50, 36, 36], [0, 6, 28, 36], [40, -2, 14, 44]];
const CRAWLER_LOW: Slot[] = [[0, 66, 26, 8, 1], [0, -9, 44, 36], [0, -61, 44, 20], [0, 35, 20, 36], [36, -1, 14, 44], [32, 39, 20, 20]];
const CRAWLER_TOP: Slot[] = [[0, -72, 26, 8, 1], [48, 23, 44, 36], [0, 35, 36, 44], [0, -25, 36, 36], [60, -33, 20, 36], [32, -69, 20, 20]];
const DANCER_LOW: Slot[] = [[0, -78, 26, 8, 1], [0, 78, 26, 8, 1], [0, -24, 44, 44], [0, 24, 44, 20], [40, -16, 20, 36], [0, 60, 44, 14], [0, -60, 44, 14], [40, 24, 20, 20]];
const DANCER_MID: Slot[] = [[0, 78, 26, 8, 1], [52, 32, 36, 44], [52, -44, 36, 44], [0, -20, 44, 28], [0, 36, 28, 44], [0, -56, 28, 28]];
const DANCER_TOP: Slot[] = [[0, 44, 44, 28], [0, -44, 44, 28], [44, 0, 28, 44], [48, 44, 36, 28], [48, -44, 36, 28]];

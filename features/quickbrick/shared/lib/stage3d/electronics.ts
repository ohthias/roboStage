/**
 * Fichas 3D da eletrônica e dos motores: cada componente é uma lista de sólidos
 * em mm, na posição que tem na peça de verdade. Só dados: `solids.ts` transforma
 * em malha. As placas foram conferidas com os desenhos abertos do Fritzing e do
 * Wokwi; as que eles não têm seguem as medidas do fabricante.
 *
 * Eixos da ficha: x = direita, y = para cima no desenho, z = para fora da placa,
 * com a origem no centro da base. `pose` põe a ficha na posição da peça no robô.
 */
import type { MaterialKind } from "@/features/quickbrick/shared/lib/stage-core/contract";

type Axis = "x" | "y" | "z";
interface Paintable {
  color: string;
  finish?: MaterialKind;
}
export type Solid = Paintable &
  (
    | { k: "box"; size: readonly [number, number, number]; at: readonly [number, number, number]; round?: number }
    /** `hole`: diâmetro interno, para anéis e tubos */
    | { k: "rod"; axis: Axis; d: number; len: number; at: readonly [number, number, number]; sides?: number; hole?: number }
    | { k: "ball"; d: number; at: readonly [number, number, number] }
    /** chapa com cantos redondos e furos passantes [x, y, diâmetro] */
    | { k: "sheet"; size: readonly [number, number, number]; at: readonly [number, number, number]; round: number; holes: readonly (readonly [number, number, number])[] }
  );
/** o que vem impresso na placa */
export interface Silk {
  size: readonly [number, number];
  z: number;
  texts: readonly { t: string; x: number; y: number; h: number; turn?: boolean; color?: string }[];
  /** furos com anel metálico */
  pads: readonly (readonly [number, number])[];
  /** contatos quadrados de protoboard */
  dots?: readonly (readonly [number, number])[];
  lines: readonly (readonly [number, number, number, number])[];
}
export interface Sheet {
  /**
   * `flat`: como na ficha; `turned`: a direita da ficha vira a frente do robô;
   * `stand`: em pé, com a face da placa para a frente; `down`: face para o chão.
   */
  pose: "flat" | "turned" | "stand" | "down";
  solids: Solid[];
  silk?: Silk;
}

/* ------------------------------ cores ------------------------------ */

export const TEAL = "#0f7391";
export const PCB_BLUE = "#1554a5";
export const PCB_RED = "#c62a1c";
export const PCB_GREEN = "#157a3c";
export const PCB_BLACK = "#16181d";
export const PCB_PURPLE = "#5b2a86";
const BLACK = "#15171c";
const CHIP = "#24262c";
const STEEL = "#c9ced6";
const GOLD = "#d9b65a";
const WHITE = "#f4f4f2";
const TAN = "#b98a5e";
const P = 2.54;

/* ------------------------------ sólidos ------------------------------ */

type V3 = [number, number, number];
/** caixa: largura, comprimento e altura; `z` é a base */
const box = (w: number, l: number, h: number, x: number, y: number, z: number, color: string, finish: MaterialKind = "plastic", round?: number): Solid => ({ k: "box", size: [w, l, h], at: [x, y, z + h / 2], color, finish, round });
/** cilindro em pé, com a base em `z` */
const can = (d: number, h: number, x: number, y: number, z: number, color: string, finish: MaterialKind = "plastic", sides = 24, hole?: number): Solid => ({ k: "rod", axis: "z", d, len: h, at: [x, y, z + h / 2], color, finish, sides, hole });
/** cilindro deitado, pelo centro */
const rod = (axis: "x" | "y", d: number, len: number, at: V3, color: string, finish: MaterialKind = "plastic", sides = 24, hole?: number): Solid => ({ k: "rod", axis, d, len, at, color, finish, sides, hole });
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const spread = (n: number, pitch = P) => range(n).map((i) => (i - (n - 1) / 2) * pitch);

const T = 1.6;
const pcb = (w: number, l: number, color: string, holes: [number, number, number][] = [], round = 1.2, t = T, z = 0): Solid => ({ k: "sheet", size: [w, l, t], at: [0, 0, z + t / 2], round, holes, color, finish: "plastic" });
const corners = (w: number, l: number, inset: number, d: number): [number, number, number][] => [-1, 1].flatMap((a) => [-1, 1].map((b): [number, number, number] => [a * (w / 2 - inset), b * (l / 2 - inset), d]));

/** barra de pinos fêmea; `along` diz para onde a fila corre */
function female(n: number, x: number, y: number, z = T, along: "x" | "y" = "x", rows = 1): Solid[] {
  const [a, b] = [n * P, rows * P];
  const s = along === "x" ? ([a, b] as const) : ([b, a] as const);
  return [
    box(s[0], s[1], 8.5, x, y, z, BLACK),
    ...spread(n).flatMap((i) => spread(rows).map((j) => (along === "x" ? box(1.1, 1.1, 0.1, x + i, y + j, z + 8.5, "#050608", "matte") : box(1.1, 1.1, 0.1, x + j, y + i, z + 8.5, "#050608", "matte")))),
  ];
}
/** barra de pinos macho; `down` sai por baixo da placa */
function male(n: number, x: number, y: number, z = T, along: "x" | "y" = "x", rows = 1, down = false): Solid[] {
  const base = down ? z - 2.5 : z;
  const pin = down ? z - 8.5 : z;
  return spread(n).flatMap((i) =>
    spread(rows).flatMap((j) => {
      const [px, py] = along === "x" ? [x + i, y + j] : [x + j, y + i];
      return [box(2.4, 2.4, 2.5, px, py, base, BLACK), box(0.64, 0.64, down ? 8.5 : 8.6, px, py, pin, GOLD, "metal")];
    }),
  );
}
/** circuito integrado com terminais dos dois lados (ou dos quatro) */
function chip(w: number, l: number, h: number, x: number, y: number, legs: number, z = T, four = false): Solid[] {
  const pitch = (l * 0.88) / Math.max(1, legs - 1);
  const leg = Math.min(0.9, pitch * 0.5);
  const sides = spread(legs, pitch).flatMap((i) => [-1, 1].map((s) => box(1.3, leg, h * 0.45, x + s * (w / 2 + 0.4), y + i, z, STEEL, "metal")));
  const ends = four ? spread(legs, pitch).flatMap((i) => [-1, 1].map((s) => box(leg, 1.3, h * 0.45, x + i, y + s * (l / 2 + 0.4), z, STEEL, "metal"))) : [];
  return [box(w, l, h, x, y, z + 0.15, CHIP), can(Math.min(1.4, w * 0.16), 0.06, x - w * 0.32, y + l * 0.36, z + h + 0.15, "#4b4e57", "matte", 12), ...sides, ...ends];
}
/** resistor ou capacitor de montar na superfície */
const smd = (x: number, y: number, along: "x" | "y" = "x", color = CHIP, z = T): Solid[] => {
  const [w, l] = along === "x" ? [2, 1.25] : [1.25, 2];
  const e = along === "x" ? ([0.42, 1.27] as const) : ([1.27, 0.42] as const);
  return [box(w * 0.9, l, 0.6, x, y, z, color), ...[-1, 1].map((s) => box(e[0], e[1], 0.62, x + (along === "x" ? s * 0.85 : 0), y + (along === "y" ? s * 0.85 : 0), z, STEEL, "metal"))];
};
const led = (x: number, y: number, color: string, z = T): Solid[] => [box(2, 1.2, 0.7, x, y, z, WHITE), box(0.9, 1.1, 0.75, x, y, z, color, "emissive")];
/** capacitor eletrolítico, com a faixa do negativo */
const cap = (d: number, h: number, x: number, y: number, sleeve = STEEL, z = T): Solid[] => [
  box(d * 1.04, d * 1.04, 0.9, x, y, z, BLACK),
  can(d, h, x, y, z + 0.9, sleeve, sleeve === STEEL ? "metal" : "plastic"),
  can(d * 0.86, 0.12, x, y, z + 0.9 + h, STEEL, "metal"),
  box(d * 0.16, d * 0.62, 0.16, x - d * 0.26, y, z + 0.9 + h, "#33363d"),
];
const button = (x: number, y: number, color: string, size = 6, z = T): Solid[] => [
  box(size, size, 3.4, x, y, z, STEEL, "metal"),
  can(size * 0.56, 1.7, x, y, z + 3.4, color),
  ...[-1, 1].flatMap((a) => [-1, 1].map((b) => can(0.9, 0.2, x + a * size * 0.38, y + b * size * 0.38, z + 3.4, BLACK, "matte", 10))),
];
/** borne de parafuso; `face` é o lado por onde entram os fios */
function terminal(n: number, x: number, y: number, along: "x" | "y", face: 1 | -1, color = "#1c63c4", pitch = 5, z = T): Solid[] {
  const [a, b, h] = [n * pitch, 8, 10];
  const on = (i: number, off: number): [number, number] => (along === "x" ? [x + i, y + off * face] : [x + off * face, y + i]);
  return [
    along === "x" ? box(a, b, h, x, y, z, color, "plastic", 0.5) : box(b, a, h, x, y, z, color, "plastic", 0.5),
    ...spread(n, pitch).flatMap((i) => {
      const [sx, sy] = on(i, -0.6);
      const [hx, hy] = on(i, b / 2);
      return [
        can(3.6, 0.2, sx, sy, z + h, STEEL, "metal", 16),
        box(along === "x" ? 2.8 : 0.7, along === "x" ? 0.7 : 2.8, 0.1, sx, sy, z + h + 0.2, "#4b4e57", "matte"),
        along === "x" ? box(3.2, 0.3, 4.4, hx, hy, z + 1.4, "#0b1c36", "matte") : box(0.3, 3.2, 4.4, hx, hy, z + 1.4, "#0b1c36", "matte"),
      ];
    }),
  ];
}
/** conector USB deitado, com a boca para `face` no eixo x */
const usb = (kind: "b" | "mini" | "micro" | "c", x: number, y: number, face: 1 | -1, z = T): Solid[] => {
  const [w, l, h] = { b: [16, 12, 10.8], mini: [9.2, 7.7, 3.9], micro: [5.6, 7.6, 2.7], c: [7.4, 9, 3.2] }[kind];
  const inner = kind === "b" ? box(0.3, 5.4, 5.4, x + (face * w) / 2, y, z + 2.8, "#e9ecef") : box(0.3, l * 0.5, h * 0.24, x + (face * w) / 2, y, z + h * 0.4, "#e9ecef");
  return [box(w, l, h, x, y, z, STEEL, "metal", kind === "c" ? 1.4 : 0.3), box(0.2, l * 0.78, h * 0.72, x + (face * w) / 2, y, z + h * 0.14, "#1a1c21", "matte", kind === "c" ? 0.9 : undefined), inner];
};
/** regulador em SOT-223 */
const regulator = (x: number, y: number, face: 1 | -1, z = T): Solid[] => [box(3.5, 6.5, 1.6, x, y, z, CHIP), box(1.8, 3, 0.4, x - face * 2.6, y, z, STEEL, "metal"), ...[-2.3, 0, 2.3].map((d) => box(1.8, 0.8, 0.4, x + face * 2.6, y + d, z, STEEL, "metal"))];
/** regulador pequeno, em SOT-23 de cinco terminais */
const sot = (x: number, y: number, z = T): Solid[] => [box(1.7, 2.9, 1.1, x, y, z, CHIP), ...[-0.95, 0, 0.95].flatMap((d) => [-1, 1].map((s) => box(0.7, 0.4, 0.3, x + s * 1.2, y + d, z, STEEL, "metal")))];
const crystal = (x: number, y: number, along: "x" | "y", z = T): Solid => (along === "x" ? box(11, 4.4, 3.4, x, y, z, STEEL, "metal", 2) : box(4.4, 11, 3.4, x, y, z, STEEL, "metal", 2));
/** fios soltos lado a lado saindo no eixo y */
const wires = (colors: string[], x: number, y: number, z: number, len: number): Solid[] => colors.map((c, i) => rod("y", 1.3, len, [x + (i - (colors.length - 1) / 2) * 1.4, y - len / 2, z], c, "plastic", 8));

type Text = Silk["texts"][number];
const text = (t: string, x: number, y: number, h = 1.7, turn = false, color?: string): Text => ({ t, x, y, h, turn, color });
const row = (names: string[], x0: number, y: number, step = P, h = 1.25): Text[] => names.map((t, i) => text(t, x0 + i * step, y, h, true));
const col = (names: string[], x: number, y0: number, step = -P, h = 1.25): Text[] => names.map((t, i) => text(t, x, y0 + i * step, h));
const silk = (w: number, l: number, q: Partial<Omit<Silk, "size">> = {}): Silk => ({ size: [w, l], z: T, texts: [], pads: [], lines: [], ...q });
const padRow = (n: number, x: number, y: number, along: "x" | "y" = "x"): [number, number][] => spread(n).map((i) => (along === "x" ? [x + i, y] : [x, y + i]));

/* ------------------------------ placas ------------------------------ */

const DIGITAL = ["7", "~6", "~5", "4", "~3", "2", "TX1", "RX0"];
const POWER = ["", "IOREF", "RESET", "3.3V", "5V", "GND", "GND", "VIN"];

/** Uno e Mega: mesma metade esquerda, em mm a partir do canto de baixo à esquerda */
function classic(L: number, mega: boolean): Sheet {
  const W = 53.34;
  const at = (x: number, y: number): [number, number] => [x - L / 2, y - W / 2];
  const holes = (mega ? [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56], [90.17, 50.8], [96.52, 2.54]] : [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56]]).map(([x, y]): [number, number, number] => [...at(x, y), 3.2]);
  const mid = (from: number, n: number) => from + ((n - 1) * P) / 2;
  return {
    pose: "turned",
    solids: [
      pcb(L, W, TEAL, holes),
      ...usb("b", ...at(1.65, 38.1), -1),
      box(14, 9, 10.8, ...at(5, 7.62), T, BLACK, "plastic", 0.6),
      rod("x", 6.4, 0.3, [...at(-2.05, 7.62), T + 6.2], "#050608", "matte"),
      rod("x", 2, 1, [...at(-1.8, 7.62), T + 6.2], STEEL, "metal", 12),
      ...female(10, ...at(mid(18.796, 10), 50.8)),
      ...female(8, ...at(mid(45.72, 8), 50.8)),
      ...female(8, ...at(mid(27.94, 8), 2.54)),
      ...(mega
        ? [
            ...female(8, ...at(mid(68.58, 8), 50.8)),
            ...female(8, ...at(mid(50.8, 8), 2.54)),
            ...female(8, ...at(mid(73.66, 8), 2.54)),
            ...female(18, ...at(95.25, 27.9), T, "y", 2),
            ...chip(14, 14, 1.4, ...at(56, 29), 25, T, true),
            ...button(...at(78, 27.5), "#c23b2e"),
            ...male(3, ...at(69.5, 27.5), T, "y", 2),
            crystal(...at(43, 21), "y"),
          ]
        : [
            ...female(6, ...at(mid(50.8, 6), 2.54)),
            // soquete e ATmega328P
            box(36.5, 10, 3.4, ...at(46.7, 15.6), T, "#2f3138"),
            box(35.4, 6.6, 3.6, ...at(46.7, 15.6), T + 3.4, CHIP),
            can(1.8, 0.08, ...at(31, 15.6), T + 7, "#0b0c10", "matte", 14),
            ...spread(14).flatMap((i) => [-1, 1].map((s) => box(1.3, 0.5, 2.6, at(46.7, 0)[0] + i, at(0, 15.6)[1] + s * 3.9, T + 3.4, STEEL, "metal"))),
            ...button(...at(6.3, 49), "#c23b2e"),
            ...male(3, ...at(64.9, 29.7), T, "y", 2),
          ]),
      ...male(3, ...at(18.5, 46), T, "x", 2),
      ...chip(4.6, 4.6, 1, ...at(20.7, 36.3), 8, T, true),
      crystal(...at(14, 27), "y"),
      ...cap(6.3, 5.2, ...at(19, 9.6)),
      ...cap(6.3, 5.2, ...at(26.6, 9.6)),
      ...regulator(...at(8.5, 18.6), 1),
      ...led(...at(28.8, 41), "#f5a524"),
      ...led(...at(28.8, 36.4), "#f5a524"),
      ...led(...at(28.8, 33.8), "#f5a524"),
      ...led(...at(62, 36.4), "#3ddc84"),
      ...[24, 26.5].flatMap((x) => smd(...at(x, 28), "y", TAN)),
      ...[36, 40].flatMap((x) => smd(...at(x, 26), "x")),
    ],
    silk: silk(L, W, {
      texts: [
        text(mega ? "MEGA 2560" : "UNO", ...at(mega ? 58 : 46, mega ? 15.5 : 37), mega ? 3.4 : 5),
        text("DIGITAL (PWM ~)", ...at(48, 43.4), 1.6),
        text("POWER", ...at(41, 9.6), 1.5),
        text("ANALOG IN", ...at(mega ? 76 : 58, 9.6), 1.5),
        text("L", ...at(26, 41), 1.4),
        text("TX", ...at(25.6, 36.4), 1.4),
        text("RX", ...at(25.6, 33.8), 1.4),
        ...row(["SCL", "SDA", "AREF", "GND", "13", "12", "~11", "~10", "~9", "8"], at(18.796, 0)[0], at(0, 47)[1]),
        ...row(DIGITAL, at(45.72, 0)[0], at(0, 47)[1]),
        ...row(POWER, at(27.94, 0)[0], at(0, 6.4)[1]),
        ...row(["A0", "A1", "A2", "A3", "A4", "A5"], at(50.8, 0)[0], at(0, 6.4)[1]),
        ...(mega ? [text("COMMUNICATION", ...at(77.5, 43.4), 1.5), ...row(["14", "15", "16", "17", "18", "19", "20", "21"], at(68.58, 0)[0], at(0, 47)[1])] : []),
      ],
      lines: [
        [...at(28, 45), ...at(65, 45)],
        [...at(29, 8.4), ...at(46.5, 8.4)],
        [...at(50, 8.4), ...at(mega ? 92 : 64.5, 8.4)],
      ],
    }),
  };
}

const NANO_A = ["D12", "D11", "D10", "D9", "D8", "D7", "D6", "D5", "D4", "D3", "D2", "GND", "RST", "RX0", "TX1"];
const NANO_B = ["D13", "3V3", "REF", "A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "5V", "RST", "GND", "VIN"];
/** altura da placa quando os pinos saem por baixo */
const LEG = 8.5;
const raise = (list: Solid[], dz: number): Solid[] => list.map((s) => ({ ...s, at: [s.at[0], s.at[1], s.at[2] + dz] as V3 }));

const nano: Sheet = {
  pose: "turned",
  solids: raise(
    [
      pcb(45, 18, TEAL, corners(45, 18, 1.3, 1.6), 0.5),
      ...[-1, 1].flatMap((s) => male(15, 0, s * 7.62, 0, "x", 1, true)),
      ...usb("mini", -19.5, 0, -1),
      box(7, 7, 1, -4.5, 0, T, CHIP),
      ...[-1, 1].flatMap((s) => spread(8, 0.8).flatMap((i) => [box(0.4, 1, 0.4, -4.5 + i, s * 4, T, STEEL, "metal"), box(1, 0.4, 0.4, -4.5 + s * 4, i, T, STEEL, "metal")])),
      ...button(4.6, 0, WHITE, 3.6),
      ...led(9, 3.6, "#f5a524"),
      ...led(9, 1.2, "#f5a524"),
      ...led(9, -1.2, "#3ddc84"),
      ...led(9, -3.6, "#f5a524"),
      ...male(2, 18.6, 0, T, "x", 3),
      box(3.2, 1.6, 1.1, -11, 4.4, T, STEEL, "metal"),
      ...smd(-11, -4, "x", TAN),
    ],
    LEG,
  ),
  silk: { ...silk(45, 18, { pads: [...padRow(15, 0, 7.62), ...padRow(15, 0, -7.62)], texts: [...row(NANO_A, -17.78, 5.3, P, 0.95), ...row(NANO_B, -17.78, -5.3, P, 0.95)] }), z: T + LEG },
};

const esp32: Sheet = {
  pose: "turned",
  solids: raise(
    [
      pcb(52, 28, PCB_BLACK, corners(52, 28, 2.6, 3)),
      ...[-1, 1].flatMap((s) => male(15, 0, s * 12.7, 0, "x", 1, true)),
      // módulo: placa, blindagem e antena impressa
      box(25.5, 18, 0.8, 11.6, 0, T, "#1d2026"),
      box(17.4, 15.8, 2.4, 7.8, 0, T + 0.8, "#b9bec6", "metal", 0.5),
      ...range(5).flatMap((i) => [box(0.5, 6, 0.05, 18 + (i % 2) * 3.4, -6 + i * 3, T + 0.8, GOLD, "metal"), box(3.9, 0.5, 0.05, 19.7, -6 + i * 3 + (i % 2 ? 1.5 : -1.5), T + 0.8, GOLD, "metal")]),
      ...spread(14, 1.27).flatMap((i) => [-1, 1].map((s) => box(0.8, 0.9, 0.1, 7.8 + i, s * 9, T + 0.8, GOLD, "metal"))),
      ...usb("micro", -24, 0, -1),
      ...[-1, 1].flatMap((s) => [box(4.2, 3.2, 1.7, -22.6, s * 7.6, T, STEEL, "metal"), can(1.8, 0.8, -22.6, s * 7.6, T + 1.7, "#e8d9ae")]),
      ...regulator(-12.5, 5.4, -1),
      ...chip(5, 5, 0.9, -12, -4.6, 7, T, true),
      ...led(-6, 7.6, "#ef4444"),
      ...led(-6, -8, "#3b82f6"),
      ...smd(-17.4, 0, "y", TAN),
      ...smd(-7, 2, "y"),
    ],
    LEG,
  ),
  silk: {
    ...silk(52, 28, {
      pads: [...padRow(15, 0, 12.7), ...padRow(15, 0, -12.7)],
      texts: [...row(["VIN", "GND", "D13", "D12", "D14", "D27", "D26", "D25", "D33", "D32", "D35", "D34", "VN", "VP", "EN"], -17.78, 10.5, P, 1), ...row(["3V3", "GND", "D15", "D2", "D4", "RX2", "TX2", "D5", "D18", "D19", "D21", "RX0", "TX0", "D22", "D23"], -17.78, -10.5, P, 1), text("EN", -18.6, 7.6, 1), text("BOOT", -18.4, -7.4, 1)],
    }),
    z: T + LEG,
  },
};

const pico: Sheet = {
  pose: "turned",
  solids: [
    pcb(51, 21, "#1c8a45", [[-23.5, 5.7, 2.1], [-23.5, -5.7, 2.1], [23.5, 5.7, 2.1], [23.5, -5.7, 2.1]], 0.6, 1),
    ...raise(
      [
        ...usb("micro", -24, 0, -1),
        box(7, 7, 0.9, 1.5, 0, T, CHIP),
        ...[-1, 1].flatMap((s) => spread(14, 0.4).flatMap((i) => [box(0.22, 0.5, 0.2, 1.5 + i, s * 3.6, T, STEEL, "metal"), box(0.5, 0.22, 0.2, 1.5 + s * 3.6, i, T, STEEL, "metal")])),
        box(4.4, 3.4, 1.7, -11.6, 4, T, STEEL, "metal"),
        box(1.8, 2.6, 0.6, -11.6, 4, T + 1.7, WHITE),
        box(5, 4, 0.9, -7, -2.6, T, CHIP),
        box(3, 3, 1.4, -14, -3.4, T, "#4b4e57"),
        box(3.2, 2.5, 0.8, 10, 0, T, STEEL, "metal"),
        ...led(-19, 5.6, "#3ddc84"),
        ...smd(8, 4, "x", TAN),
        ...smd(8, -4, "x", TAN),
        ...smd(-3, 4.4, "x", TAN),
      ],
      -0.6,
    ),
    ...[-1, 1].flatMap((s) => padRow(20, 0, s * 9.7).map(([x, y]) => box(1.5, 1.7, 1.06, x, y, -0.03, GOLD, "metal"))),
  ],
  silk: { ...silk(51, 21, { texts: [text("Pi Pico", 18.6, 0, 1.7, true), ...row(range(20).map((i) => `${i + 1}`), -24.13, -7.7, P, 0.9), ...row(range(20).map((i) => `${40 - i}`), -24.13, 7.7, P, 0.9), text("BOOTSEL", -11.6, 6.9, 0.8)] }), z: 1.02 },
};

const pi = (five: boolean): Sheet => {
  const at = (x: number, y: number): [number, number] => [x - 42.5, y - 28];
  const stack = (y: number, tongue: string): Solid[] => [box(17.5, 13.2, 15.6, ...at(78.5, y), T, STEEL, "metal", 0.4), ...[2, 9.4].flatMap((z) => [box(0.2, 11.6, 5, ...at(87.3, y), T + z, "#17191e", "matte"), box(0.3, 10.4, 1.6, ...at(87.35, y), T + z + 2.6, tongue)])];
  return {
    pose: "turned",
    solids: [
      pcb(85, 56, PCB_GREEN, [[3.5, 3.5], [61.5, 3.5], [3.5, 52.5], [61.5, 52.5]].map(([x, y]): [number, number, number] => [...at(x, y), 2.7]), 3),
      ...male(20, ...at(32.5, 52.5), T, "x", 2),
      ...male(2, ...at(61.5, 46.4), T, "x", 2),
      // no Pi 5 a rede fica embaixo e as USB sobem
      box(21.3, 16, 13.5, ...at(77.2, five ? 10.2 : 45.75), T, STEEL, "metal", 0.4),
      box(0.2, 12, 9, ...at(87.9, five ? 10.2 : 45.75), T + 1.6, "#17191e", "matte"),
      ...stack(five ? 47 : 27, five ? "#22252b" : "#2f6fd0"),
      ...stack(five ? 29 : 9, five ? "#2f6fd0" : "#22252b"),
      // processador com tampa metálica, memória, USB e rede
      box(15, 15, 1, ...at(29.3, 34), T, "#1f5f36"),
      box(13.6, 13.6, 1.3, ...at(29.3, 34), T + 1, "#b9bec6", "metal", 0.4),
      box(10, 14.5, 1, ...at(46, 35), T, CHIP),
      box(7, 7, 0.9, ...at(57.5, 26.5), T, CHIP),
      box(6, 6, 0.9, ...at(57, 38.6), T, CHIP),
      box(12, 10, 1.6, ...at(12, 42.6), T, "#b9bec6", "metal", 0.4),
      box(5, 5, 0.9, ...at(9.8, 10.2), T, CHIP),
      // USB-C, dois micro-HDMI e áudio na borda de baixo
      box(9, 7.4, 3.2, ...at(11.2, 2.4), T, STEEL, "metal", 1.4),
      ...[26, 39.5].flatMap((x) => [box(6.6, 7.6, 3, ...at(x, 2.6), T, STEEL, "metal", 0.4), box(5.2, 0.2, 1.6, ...at(x, -1.25), T + 0.7, "#17191e", "matte")]),
      ...(five ? [box(5, 4, 5.4, ...at(74, 21), T, "#e6dfcf"), ...button(...at(1.8, 12), WHITE, 3)] : [box(7, 12, 6, ...at(54, 6), T, BLACK), rod("y", 6, 3, [...at(54, -1), T + 3], BLACK)]),
      ...[[3.6, 28], [46.5, 11.5]].flatMap(([x, y]) => [box(2.6, 21, 5.5, ...at(x, y), T, "#e6dfcf"), box(2.8, 21.4, 1.4, ...at(x, y), T + 4.2, BLACK)]),
      ...[17, 20, 23].flatMap((x) => smd(...at(x, 20.6), "y", TAN)),
      ...[34, 37].flatMap((x) => smd(...at(x, 18), "x", TAN)),
    ],
    silk: silk(85, 56, { texts: [text(five ? "Raspberry Pi 5" : "Raspberry Pi 4", ...at(33, 46.8), 1.9), text("GPIO", ...at(9.6, 49), 1.3), text("HDMI", ...at(33, 8.6), 1.6), text("USB 3", ...at(66, five ? 29 : 27), 1.3, true), text("USB 2", ...at(66, five ? 47 : 9), 1.3, true)] }),
  };
};

const piZero: Sheet = {
  pose: "turned",
  solids: [
    pcb(65, 30, PCB_GREEN, corners(65, 30, 3.5, 2.7), 3),
    ...male(20, 0, 11.5, T, "x", 2).filter((x) => x.finish === "metal").map((x) => ({ ...x, size: [1.5, 1.5, 0.1], at: [x.at[0], x.at[1], T + 0.05] }) as Solid),
    // processador e memória no mesmo encapsulamento, com o rádio blindado ao lado
    box(15, 15, 1.4, -2, -1.5, T, CHIP),
    box(10, 11, 1.3, 14, 1, T, "#b9bec6", "metal", 0.4),
    box(15, 12, 1.4, -23.4, 2, T, STEEL, "metal"),
    box(11.2, 7.6, 3.2, -20.1, -12.8, T, STEEL, "metal", 0.4),
    ...[8.9, 21.5].map((x) => box(7.6, 5.6, 2.7, x, -13, T, STEEL, "metal", 0.4)),
    box(4, 17, 1.2, 30.6, 0, T, BLACK),
    ...led(28, 11, "#3ddc84"),
  ],
  silk: silk(65, 30, { texts: [text("Pi Zero 2 W", -1, -11.6, 1.7), text("USB", 8.9, -8.6, 1.1), text("PWR", 21.5, -8.6, 1.1)] }),
};

const microbit: Sheet = {
  pose: "flat",
  solids: raise(
    [
      pcb(52, 42, PCB_BLACK, [-20, -10, 0, 10, 20].map((x): [number, number, number] => [x, -16.8, 4]), 3),
      ...[-20, -10, 0, 10, 20].flatMap((x) => [can(7, 0.12, x, -16.8, T, GOLD, "metal", 24, 4), box(5.4, 4.6, 0.12, x, -18.7, T, GOLD, "metal")]),
      ...spread(41, 1.27).filter((x) => [-20, -10, 0, 10, 20].every((c) => Math.abs(x - c) > 3.4)).map((x) => box(0.8, 5, 0.1, x, -18.4, T, GOLD, "metal")),
      ...spread(5, 4).flatMap((x) => spread(5, 4).map((y) => box(1.1, 2, 0.6, x, y + 2, T, (Math.round(x / 4) + Math.round(y / 4)) % 2 ? "#5b1512" : "#ff4b3a", (Math.round(x / 4) + Math.round(y / 4)) % 2 ? "plastic" : "emissive"))),
      ...button(-19.4, 1, BLACK, 6),
      ...button(19.4, 1, BLACK, 6),
      // no verso: USB, bateria e processador
      box(7.6, 5.6, 2.7, 0, 19, -2.7, STEEL, "metal"),
      box(8, 6, 5.6, 16, 17.6, -5.6, WHITE),
      box(6, 6, 0.9, -8, 6, -0.9, CHIP),
      box(5, 5, 0.9, 8, 6, -0.9, CHIP),
    ],
    5.6,
  ),
  silk: { ...silk(52, 42, { texts: [text("A", -19.4, 6.6, 2), text("B", 19.4, 6.6, 2), ...["0", "1", "2", "3V", "GND"].map((t, i) => text(t, (i - 2) * 10, -11.4, 1.7))] }), z: T + 5.6 },
};

const l298n: Sheet = {
  pose: "flat",
  solids: [
    pcb(43, 43, PCB_RED, corners(43, 43, 3.2, 3)),
    // dissipador com aletas e o L298N encostado nele
    box(23, 3, 25, 0, 17.5, T, "#101216", "metal"),
    ...spread(7, 3.6).map((x) => box(1.2, 8, 25, x, 14, T, "#1a1d23", "metal")),
    box(20, 4.6, 15, 0, 7.6, T + 4, CHIP),
    ...spread(15, 1.27).map((x, i) => box(0.7, 0.7, 4.4, x, i % 2 ? 6 : 9, T, STEEL, "metal")),
    ...terminal(2, -17, 1.5, "y", -1),
    ...terminal(2, 17, 1.5, "y", 1),
    ...terminal(3, -10.5, -17, "x", -1),
    ...male(4, 8.5, -18.6),
    ...[1.6, 15.2].flatMap((x) => [...male(2, x + 0.6, -18.6, T, "y").slice(0, 2), box(2.6, 5, 6, x + 0.6, -18, T + 2.5, "#1b1d22")]),
    ...cap(8, 10.5, -8, -4.5, "#1b1e26"),
    ...cap(8, 10.5, 9.5, -3.6, "#1b1e26"),
    // 78M05
    box(6.5, 6, 2.3, 0.6, -8.4, T, CHIP),
    box(6.5, 1.6, 0.6, 0.6, -4.8, T, STEEL, "metal"),
    ...led(4.8, -13, "#ef4444"),
    ...[-12, -10, 10, 12].flatMap((x) => smd(x, 4.6, "y")),
  ],
  silk: silk(43, 43, { texts: [text("OUT1", -10.4, 4.2, 1.3, true), text("OUT2", -10.4, -1.2, 1.3, true), text("OUT3", 11.4, 9.5, 1.3), text("+12V GND +5V", -10.4, -12, 1.4), text("ENA IN1 IN2 IN3 IN4 ENB", 9, -15.6, 0.95)] }),
};

const tb6612: Sheet = {
  pose: "flat",
  solids: [
    pcb(20, 20, PCB_RED, [], 0.5),
    ...chip(5.6, 8, 1.4, 0, -1.2, 12),
    ...smd(-1.6, 5.4, "x", TAN),
    ...smd(1.6, 5.4, "x", TAN),
    box(3.4, 2.4, 1.8, 0, 7.8, T, "#2c2f36"),
    box(0.6, 2.4, 1.85, -1.2, 7.8, T, "#c8a24a"),
  ],
  silk: silk(20, 20, { pads: [...padRow(8, -8.6, 0, "y"), ...padRow(8, 8.6, 0, "y")], texts: [text("TB6612FNG", 0, -7.6, 1.3), ...col(["VM", "VCC", "GND", "AO1", "AO2", "BO2", "BO1", "GND"], -5.9, 8.9, -P, 1), ...col(["PWMA", "AIN2", "AIN1", "STBY", "BIN1", "BIN2", "PWMB", "GND"], 5.7, 8.9, -P, 0.95)] }),
};

/** barra de três pinos por canal, como nas placas de servo */
const pca9685: Sheet = {
  pose: "flat",
  solids: [
    pcb(62.5, 25.4, PCB_BLUE, corners(62.5, 25.4, 3, 2.6)),
    ...[-1.5, -0.5, 0.5, 1.5].flatMap((k) => spread(4).flatMap((i) => [["#f2c31b", 0], ["#c5281c", -P], ["#16181d", -2 * P]].map(([c, y]) => box(2.4, 2.4, 8.4, k * 12.4 + i, -5.4 + (y as number), T, c as string)))),
    ...chip(4.4, 9.7, 1, 0, 6.4, 14),
    ...terminal(2, 0, 11.6, "x", 1, "#2f8f4e", 3.5).map((s) => ({ ...s, at: [s.at[0] - 14, s.at[1] - 3, s.at[2]] as V3 })),
    ...cap(8, 9, 14, 6, "#1b1e26"),
  ],
  silk: silk(62.5, 25.4, { pads: [...padRow(6, -29.6, 2, "y"), ...padRow(6, 29.6, 2, "y")], texts: [...col(["GND", "OE", "SCL", "SDA", "VCC", "V+"], -26, 2 + 2.5 * P, -P, 1.2), text("PCA9685", 2, 10.8, 1.6)] }),
};
const tca9548a: Sheet = {
  pose: "flat",
  solids: [pcb(31, 20, PCB_BLACK, corners(31, 20, 2.4, 2.4)), ...chip(4.4, 7.8, 1, 0, 0, 12), ...smd(-7, 0, "y", TAN), ...smd(7, 0, "y")],
  silk: silk(31, 20, { pads: [...padRow(12, 0, 8.6), ...padRow(12, 0, -8.6)], texts: [...row(["VIN", "GND", "SDA", "SCL", "RST", "A0", "A1", "A2"], -5.5 * P, -5.8, P, 1), text("TCA9548A", 0, 5, 1.5)] }),
};
const cameraPi: Sheet = {
  pose: "stand",
  solids: [
    pcb(25, 24, PCB_GREEN, [[-10.5, 9.9, 2.2], [10.5, 9.9, 2.2], [-10.5, -2.6, 2.2], [10.5, -2.6, 2.2]], 1.5),
    box(8.5, 8.5, 4, 0, -2.6, T, "#15171c", "plastic", 0.6),
    can(6.4, 1.6, 0, -2.6, T + 4, "#24262c", "metal"),
    can(3.2, 0.2, 0, -2.6, T + 5.6, "#0b1730", "glass", 20),
    box(21, 4.6, 2.6, 0, -9.4, 0, "#e9e6dc"),
    box(16, 0.4, 24, 0, -12, -22, "#dfe6ea"),
    ...smd(-7, 5, "x", TAN),
    ...smd(6, 6, "x"),
  ],
};
const lcd1602: Sheet = {
  pose: "stand",
  solids: [
    pcb(80, 36, PCB_GREEN, corners(80, 36, 2.6, 3)),
    box(71, 26, 7, 0, 0, T, "#17191f", "metal", 0.5),
    box(64.5, 14.5, 0.1, 0, 0, T + 7, "#2b57c4", "glass"),
    ...[2.8, -2.8].flatMap((y) => spread(16, 3.55).map((x) => box(2.9, 4.6, 0.05, x, y, T + 7.1, "#8fb4ff", "emissive"))).filter((_, i) => i < 9 || (i > 15 && i < 22)),
  ],
};
const powerBank: Sheet = {
  pose: "flat",
  solids: [box(62, 96, 13, 0, 0, 0, "#2b2d33", "plastic", 4), box(13, 0.4, 5, -10, 48, 4, "#0b0c10", "metal"), box(9, 0.4, 3.4, 10, 48, 5, "#0b0c10", "metal"), ...[0, 1, 2, 3].map((i) => box(2, 2, 0.1, -9 + i * 6, 38, 13, "#9ad8ff", "emissive"))],
};

const mx1508: Sheet = {
  pose: "flat",
  solids: [
    pcb(21, 24.7, PCB_RED, [[-8.4, 5.4, 2.2], [8.4, 5.4, 2.2]], 0.5),
    ...[-4.6, 4.6].flatMap((x) => chip(4, 9.8, 1.4, x, -1, 8)),
    ...cap(4, 3.4, 0, 7),
    ...smd(-7.6, -5, "y", TAN),
    ...smd(7.6, -5, "y", TAN),
  ],
  silk: silk(21, 24.7, { pads: [...padRow(6, 0, -11), ...[-6, -2, 2, 6].map((x): [number, number] => [x, 10.6])], texts: [...row(["IN1", "IN2", "+", "-", "IN3", "IN4"], -2.5 * P, -8.6, P, 0.9), text("MOTOR-A", -5, 8.6, 1), text("MOTOR-B", 5, 8.6, 1)] }),
};
const bts7960: Sheet = {
  pose: "flat",
  solids: [
    pcb(50, 50, "#1c8a45", corners(50, 50, 3, 3.2)),
    ...male(4, 0, -19.7, T, "x", 2),
    ...terminal(4, 0, 19, "x", 1, "#2f8f4e", 5),
    // os dois BTS7960 ficam embaixo do dissipador
    ...[-9, 9].map((x) => box(10, 9.4, 4.4, x, 3, T, CHIP)),
    box(40, 24, 4, 0, 2, T + 4.4, "#1a1d23", "metal"),
    ...spread(9, 4.6).map((x) => box(1.4, 24, 33, x, 2, T + 8.4, "#23262d", "metal")),
    ...cap(6.3, 7, -19, -14, "#1b1e26"),
    ...chip(5, 6.4, 1.3, 17, -14, 7),
  ],
  silk: silk(50, 50, { texts: [text("B+  B-  M+  M-", 0, 13.6, 1.5), text("RPWM LPWM EN VCC GND", 0, -14.6, 1.2)] }),
};

const drv8833: Sheet = {
  pose: "flat",
  solids: [
    pcb(16, 18.5, "#5b2a86", [], 0.5),
    ...chip(4.4, 5, 1.1, 0, 0.6, 8),
    ...smd(-3.6, 6, "x", TAN),
    ...smd(3.6, 6, "x", TAN),
    ...smd(0, -5.4, "x", TAN),
  ],
  silk: silk(16, 18.5, { pads: [...padRow(6, -6.8, 0, "y"), ...padRow(6, 6.8, 0, "y")], texts: [text("DRV8833", 0, -8, 1.2)] }),
};

const l293d: Sheet = {
  pose: "turned",
  solids: raise(
    [
      pcb(68.6, 53.4, PCB_BLUE, [[-20.3, -24.2, 3.2], [-19, 24, 3.2]]),
      ...[-1, 1].flatMap((s) => [...male(8, 4, s * 24.1, 0, "x", 1, true), ...male(6, 24, s * 24.1, 0, "x", 1, true)]),
      ...terminal(5, -4, -21.6, "x", -1, "#1c63c4", 5),
      ...terminal(5, -4, 18.6, "x", 1, "#1c63c4", 5),
      ...terminal(2, -29, -10, "y", -1, "#1c63c4", 5),
      ...[-8, 8].flatMap((y) => dip(-6, y)),
      ...dip(17, 0),
      ...[-30, -26].flatMap((x) => male(3, x, 14, T, "y")),
      ...button(28.6, -12, "#c23b2e"),
      ...cap(6.3, 7, 27, 8, "#1f2a4d"),
      ...cap(6.3, 7, 27, 16, "#1f2a4d"),
      ...led(28, 0, "#3ddc84"),
      ...[10, 24].flatMap((x) => smd(x, 11, "x")),
      box(9, 2.4, 5, 17, 9, T, "#1b1d22"),
    ],
    LEG,
  ),
  silk: { ...silk(68.6, 53.4, { texts: [text("M1", -11.5, -15.6, 2), text("M2", 4, -15.6, 2), text("M4", -11.5, 13.4, 2), text("M3", 4, 13.4, 2), text("EXT_PWR", -23.4, -10, 1.4, true), text("SERVO", -25, 19.4, 1.4), text("Motor Shield", 20, -6.4, 1.8)] }), z: T + LEG },
};
/** CI de 16 pinos em soquete, deitado no eixo x */
function dip(x: number, y: number): Solid[] {
  return [box(20.4, 9.6, 3, x, y, T, "#2f3138"), box(19.6, 6.4, 3.3, x, y, T + 3, CHIP), can(1.6, 0.08, x - 8.6, y, T + 6.3, "#0b0c10", "matte", 12), ...spread(8).flatMap((i) => [-1, 1].map((s) => box(1.2, 0.5, 2.4, x + i, y + s * 3.7, T + 3, STEEL, "metal")))];
}

const lm2596: Sheet = {
  pose: "turned",
  solids: [
    pcb(43, 21, PCB_BLUE, [[-15.5, 8, 3], [15.6, -8, 3]], 0.4),
    ...cap(8, 10, -17, 0),
    ...cap(8, 10, 17, 0),
    // regulador TO-263, bobina, diodo e trimpot
    box(10.2, 9, 4.4, -7.6, 3.4, T, CHIP),
    box(10.2, 1.8, 1.3, -7.6, 8.8, T, STEEL, "metal"),
    ...spread(5, 1.7).map((x) => box(0.9, 4.4, 0.6, -7.6 + x, -3, T, STEEL, "metal")),
    box(12, 12, 6.8, 5.2, -3.6, T, "#3a3d45", "matte", 2),
    can(8.4, 0.2, 5.2, -3.6, T + 6.8, "#22252b", "matte"),
    box(9.6, 4.6, 9.4, 5.4, 6.6, T, "#2b78d4"),
    can(2.2, 0.8, 1.9, 6.6, T + 9.4, GOLD, "metal", 14),
    box(5.6, 2.8, 2.2, -8.6, -8.4, T, CHIP),
    ...led(-2.4, 6.4, "#ef4444"),
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box(2.6, 2.6, 0.08, a * 20, b * 9, T, STEEL, "metal"))),
  ],
  silk: silk(43, 21, { texts: [text("IN+", -19.6, 6.4, 1.3), text("IN-", -19.6, -6.4, 1.3), text("OUT+", 19, 6.4, 1.2), text("OUT-", 19, -6.4, 1.2)] }),
};

/* ------------------------------ sensores ------------------------------ */

const hcsr04: Sheet = {
  pose: "stand",
  solids: raise(
    [
      pcb(45, 20, PCB_BLUE, corners(45, 20, 1.6, 1.6), 0.5),
      ...[-13.2, 13.2].flatMap((x) => [
        can(16.2, 11.6, x, 0.4, T, "#dfe3e8", "metal", 40, 13.6),
        can(13.6, 9.6, x, 0.4, T, "#0e1014", "matte", 40),
        // tela metálica à frente do transdutor
        ...spread(9, 1.45).flatMap((i) => {
          const len = 2 * Math.sqrt(6.6 ** 2 - i ** 2);
          return [box(0.24, len, 0.3, x + i, 0.4, T + 10.4, "#aab1bb", "metal"), box(len, 0.24, 0.3, x, 0.4 + i, T + 10.4, "#aab1bb", "metal")];
        }),
      ]),
      box(10, 4, 3.6, 0, 6.6, T, STEEL, "metal", 1.9),
      ...spread(4).flatMap((x) => [box(2.4, 2.4, 2.4, x, -8.6, -2.4, BLACK), box(0.64, 0.64, 7.6, x, -8.6, -3, GOLD, "metal")]),
      // eletrônica no verso
      ...raise([...chip(4, 8.6, 1.4, 0, 1, 7), ...chip(4, 5, 1.4, -10, 1, 4), ...chip(4, 5, 1.4, 11, 1, 4)], -T - 1.7),
    ],
    3,
  ),
  silk: { ...silk(45, 20, { pads: padRow(4, 0, -8.6), texts: [text("HC-SR04", 0, 2.6, 1.9), ...["Vcc", "Trig", "Echo", "Gnd"].map((t, i) => text(t, (i - 1.5) * P, -5, 1.25, true))] }), z: T + 3 },
};

const laser = (color: string, name: string): Sheet => ({
  ...vl53l0x,
  solids: vl53l0x.solids.map((s, i) => (i ? s : { ...s, color })),
  silk: { ...vl53l0x.silk!, texts: [...vl53l0x.silk!.texts, text(name, 0, 5.4, 0.9)] },
});
/** um par emissor e receptor infravermelho virado para a pista */
const tcrt = (x: number, y: number, z = T): Solid[] => [box(5.8, 10.2, 5.8, x, y, z, "#17191f", "plastic", 0.4), can(3.2, 1, x, y + 2.7, z + 5.8, "#1d2333", "glass", 18), { k: "ball", d: 3.2, at: [x, y + 2.7, z + 6], color: "#26304a" }, { k: "ball", d: 3.2, at: [x, y - 2.7, z + 6], color: "#a9c8f5" }];

const tcrt5000: Sheet = {
  pose: "down",
  solids: [
    pcb(11, 32, PCB_BLUE, [[0, -4, 3]], 0.5),
    ...tcrt(0, 10),
    // comparador, ajuste e pinos ficam na face de cima
    ...raise([...chip(4, 5, 1.5, 0, 2, 4), box(6.6, 6.6, 4.6, 0, -8.6, T, "#2b78d4"), can(3, 0.4, 0, -8.6, T + 4.6, WHITE)].map(flip), T),
    ...male(4, 0, -14.4, 0, "x", 1, true),
    ...raise([...led(-3.6, 6.4, "#ef4444"), ...led(3.6, 6.4, "#3ddc84")].map(flip), T),
  ],
};
/** passa um sólido para o outro lado da placa */
function flip(s: Solid): Solid {
  return { ...s, at: [s.at[0], s.at[1], -s.at[2]] as V3 };
}

const bar = (offsets: number[], w: number, l: number, color: string, label: string, small = false): Sheet => ({
  pose: "down",
  solids: [
    pcb(w, l, color, small ? [[-w / 2 + 3, 3.4, 2.2], [w / 2 - 3, 3.4, 2.2]] : corners(w, l, 3, 3), 0.8),
    ...offsets.flatMap((x) => (small ? [box(2.7, 3.2, 1.5, x, -2.4, T, "#17191f"), box(0.9, 2.2, 0.06, x - 0.7, -2.4, T + 1.5, "#33405f", "glass"), box(0.9, 2.2, 0.06, x + 0.7, -2.4, T + 1.5, "#7d1f2c", "glass"), ...smd(x + 3.4, -2.4, "y")] : [...tcrt(x, 1), ...smd(x + 5.6, 1, "y")])),
    ...male(offsets.length + 2, 0, small ? 4.4 : -l / 2 + 1.8, 0, "x", 1, true).map((s) => (s.k === "box" && s.finish !== "metal" ? { ...s, at: [s.at[0], s.at[1], -1.25] as V3 } : s)),
  ],
  silk: silk(w, l, { pads: padRow(offsets.length + 2, 0, small ? 4.4 : -l / 2 + 1.8), texts: [text(label, small ? -w / 2 + 11 : 0, small ? 4.4 : -l / 2 + 4.6, 1.4)] }),
});

const tcs34725: Sheet = {
  pose: "down",
  solids: [
    pcb(20, 20, PCB_BLACK, corners(20, 20, 2.5, 2.4)),
    box(2.4, 2, 0.7, 0, 0, T, "#1a1c21"),
    box(1, 1, 0.08, 0, 0, T + 0.7, "#c56b8f", "glass"),
    ...[-1, 1].flatMap((s) => [box(3.5, 2.8, 1.9, s * 5.6, 0, T, WHITE), can(2.3, 0.08, s * 5.6, 0, T + 1.9, "#fff2b0", "emissive", 18)]),
    ...sot(-3.2, 5.8),
    ...smd(4, 5.6, "y", TAN),
    ...smd(6.6, 5.6, "y"),
  ],
  silk: silk(20, 20, { pads: padRow(7, 0, -8.5), texts: [text("TCS34725", 0, -4.4, 1.3), ...row(["LED", "INT", "SDA", "SCL", "3V3", "GND", "VIN"], -7.62, -6.3, P, 0.85)] }),
};

const vl53l0x: Sheet = {
  pose: "stand",
  solids: [
    pcb(18, 13, PCB_PURPLE, [[-7, 4.4, 2.4], [7, 4.4, 2.4]], 0.6),
    box(4.4, 2.4, 1, 0, 2.6, T, "#0f1115"),
    ...[-1.2, 1.2].map((x) => can(x < 0 ? 0.9 : 1.3, 0.08, x, 2.6, T + 1, x < 0 ? "#7a2230" : "#5c6472", "glass", 14)),
    box(3, 1.7, 1.1, -5, -0.6, T, CHIP),
    box(2, 1.7, 0.7, 5, -0.6, T, CHIP),
    ...smd(-1.8, -0.8, "x", TAN),
    ...smd(1.6, -0.8, "x", TAN),
  ],
  silk: silk(18, 13, { pads: padRow(6, 0, -5.2), texts: row(["VIN", "GND", "SCL", "SDA", "INT", "XSH"], -6.35, -3, P, 0.9) }),
};

const sharp: Sheet = {
  pose: "stand",
  solids: [
    box(29.5, 13, 7, 0, 0, 0, "#1b1d23", "plastic", 0.6),
    box(12, 12.4, 6, -7.6, 0, 6.6, "#1b1d23", "plastic", 0.8),
    box(8, 12.4, 4.6, 8.6, 0, 6.6, "#1b1d23", "plastic", 0.8),
    can(7.6, 0.8, -7.6, 0.6, 12.6, "#3b2b45", "glass", 28),
    can(6, 0.8, 8.6, 0.6, 11.2, "#3b2b45", "glass", 28),
    ...[-1, 1].flatMap((s): Solid[] => [{ k: "sheet", size: [8, 8, 2.4], at: [s * 18.2, 0, 1.4], round: 3.6, holes: [[s * 0.4, 0, 3.2]], color: "#1b1d23" }]),
    box(10, 4.6, 5.8, 0, -7, 0.6, WHITE),
    ...spread(3, 2).map((x) => box(0.5, 0.4, 3, x, -9.4, 2, GOLD, "metal")),
  ],
};

const mpu6050: Sheet = {
  pose: "flat",
  solids: [
    pcb(16, 21, PCB_BLUE, [[5.6, 8.4, 3], [5.6, -8.4, 3]], 0.4),
    ...chip(4, 4, 0.9, 1.2, 0, 6, T, true),
    box(1.8, 3.4, 1.2, 5.6, 0, T, "#e0a52a"),
    ...sot(1.2, 7.8),
    ...smd(-2.6, 4.4, "x"),
    ...smd(-2.6, 2.6, "x"),
    ...smd(2.6, 4, "x", TAN),
    ...smd(-1.6, -4.4, "x", TAN),
    ...smd(2.4, -4.4, "x", TAN),
    ...led(-1.4, -6.6, "#3ddc84"),
  ],
  silk: silk(16, 21, { pads: padRow(8, -6.6, 0, "y"), texts: [...col(["VCC", "GND", "SCL", "SDA", "XDA", "XCL", "AD0", "INT"], -4, 8.89, -P, 1), text("MPU-6050", 6, 4, 0.9, true)] }),
};

const bno055: Sheet = {
  pose: "flat",
  solids: [
    pcb(20, 27, "#1b4f9c", corners(20, 27, 2.6, 2.4)),
    box(5.2, 3.8, 1.1, 0, 0, T, "#b9bec6", "metal"),
    box(4.8, 3.4, 0.05, 0, 0, T + 1.1, "#34373f"),
    box(3.2, 1.5, 0.9, 0, 5, T, STEEL, "metal"),
    ...sot(-5, 6.6),
    ...smd(5, 5, "y", TAN),
    ...smd(5, 1, "y"),
    ...smd(-5, 0.6, "y"),
    ...smd(-5, -3, "y", TAN),
    ...smd(5, -3, "y", TAN),
  ],
  silk: silk(20, 27, { pads: [...padRow(6, 0, -12), ...padRow(4, 0, 12)], texts: [text("BNO055", 0, -5.6, 1.7), ...row(["VIN", "3V3", "GND", "SDA", "SCL", "RST"], -6.35, -9.6, P, 0.9)] }),
};

const apds9960: Sheet = {
  pose: "down",
  solids: [
    pcb(15.3, 20, PCB_PURPLE, [[-5, 7.4, 2.6], [5, 7.4, 2.6]], 0.5),
    box(4, 2.4, 1.35, 0, 1, T, "#101216"),
    ...[-1, 0.9].map((x) => can(1, 0.06, x, 1, T + 1.35, x < 0 ? "#7a2230" : "#8fa0bd", "glass", 14)),
    ...sot(-4, -3.2),
    ...smd(3.4, -3, "x", TAN),
    ...smd(3.4, 5, "x"),
  ],
  silk: silk(15.3, 20, { pads: padRow(6, 0, -8.6), texts: [...row(["VL", "GND", "VCC", "SDA", "SCL", "INT"], -6.35, -6.3, P, 0.85), text("APDS-9960", 0, 4, 1)] }),
};
const mpu9250: Sheet = {
  pose: "flat",
  solids: [
    pcb(15, 25, PCB_PURPLE, [[5.2, 10, 3], [5.2, -10, 3]], 0.4),
    ...chip(3, 3, 0.9, 1.6, 0, 6, T, true),
    ...sot(1.6, 7),
    ...smd(-1.8, 4, "x"),
    ...smd(-1.8, -4, "x", TAN),
    ...smd(3.4, 4, "x", TAN),
    ...led(1.6, -7, "#3ddc84"),
  ],
  silk: silk(15, 25, { pads: padRow(10, -6, 0, "y"), texts: [...col(["VCC", "GND", "SCL", "SDA", "EDA", "ECL", "AD0", "INT", "NCS", "FSY"], -3.4, 4.5 * P, -P, 0.95), text("MPU-9250", 5.4, 3, 0.9, true)] }),
};
const pixy2: Sheet = {
  pose: "stand",
  solids: [
    pcb(42, 38, PCB_GREEN, corners(42, 38, 3, 3.2), 1.5),
    box(14, 14, 6, 0, 3, T, "#17191f", "plastic", 0.6),
    can(11, 6, 0, 3, T + 6, "#1d1f25", "plastic", 28),
    can(7.4, 0.3, 0, 3, T + 12, "#16264a", "glass", 24),
    // duas luzes brancas e o LED colorido
    ...[-15, 15].flatMap((x) => [box(3.5, 3.5, 1.6, x, 9, T, WHITE), can(2.6, 0.08, x, 9, T + 1.6, "#fff6d8", "emissive", 16)]),
    ...led(0, -9, "#3ddc84"),
    ...button(-15, -9, WHITE, 4),
    box(9, 5, 5.6, 12, -14, -5.6, BLACK),
    box(7.6, 5.6, 2.7, -12, -15, -2.7, STEEL, "metal"),
  ],
  silk: silk(42, 38, { texts: [text("Pixy2", 0, -13.4, 2.6)], pads: [] }),
};
const huskylens: Sheet = {
  pose: "stand",
  solids: [
    pcb(52, 44.5, PCB_BLACK, [[-23, 19.2, 3.2], [23, 19.2, 3.2]], 2, T, 5),
    box(12, 12, 5, 0, 8, T + 5, "#17191f", "plastic", 0.6),
    can(9, 5, 0, 8, T + 10, "#1d1f25", "plastic", 28),
    can(6, 0.2, 0, 8, T + 15, "#16264a", "glass", 24),
    ...[-14, 14].flatMap((x) => [box(3.5, 3.5, 1.4, x, 8, T + 5, WHITE), can(2.6, 0.08, x, 8, T + 6.4, "#fff6d8", "emissive", 16)]),
    ...chip(9, 9, 1.2, 0, -10, 12, T + 5, true),
    // tela no verso
    box(48, 36, 3.6, 0, 1, 1.4, "#101216", "plastic", 0.6),
    box(41, 31, 0.1, 0, 1, 1.3, "#1b4f9c", "glass"),
  ],
  silk: { size: [52, 44.5], z: T + 5, lines: [], pads: [], texts: [text("HuskyLens", 0, -18.4, 2.4)] },
};

const microswitch: Sheet = {
  pose: "stand",
  solids: [
    box(20, 6.4, 10.2, 0, -1.8, 0, "#17191f", "plastic", 0.4),
    ...[-4.75, 4.75].map((x) => rod("y", 2.6, 6.6, [x, -1.8, 7.4], "#4b4e57")),
    // alavanca à frente do botão e três terminais atrás
    box(18.6, 4, 0.4, 1, -1.8, 11.8, STEEL, "metal"),
    box(0.4, 4, 1.8, -8.2, -1.8, 10.2, STEEL, "metal"),
    box(2.6, 2.8, 1, 3.4, -1.8, 10.2, "#c23b2e"),
    ...[-8, 0, 8].map((x) => box(0.6, 3.2, 3.6, x, -1.8, -3.6, GOLD, "metal")),
  ],
};

/* ------------------------------ atuadores e motores ------------------------------ */

/** servo com a saída perto da frente; medidas do corpo */
function servo(w: number, l: number, h: number, ears: number, color: string, big: boolean): Sheet {
  const out = l / 2 - w / 2;
  const earZ = h * 0.7;
  const holes: [number, number, number][] = (big ? [-1, 1].flatMap((s) => [-1, 1].map((k): [number, number, number] => [s * w * 0.25, k * (ears / 2 - 3), 4.4])) : [-1, 1].map((k): [number, number, number] => [0, k * (ears / 2 - 2.4), 2.2]));
  return {
    pose: "flat",
    solids: [
      box(w, l, h, 0, 0, 0, color, "plastic", big ? 0.8 : 0.4),
      { k: "sheet", size: [w * 0.98, ears, 2.4], at: [0, 0, earZ], round: 1, holes, color, finish: "plastic" },
      ...(big ? [box(w * 1.01, l * 1.005, 0.7, 0, 0, h * 0.24, "#050608", "matte"), box(w * 0.92, l * 0.6, 2, 0, out - l * 0.12, h, color)] : [can(w * 0.96, 4, 0, out, h, color), can(w * 0.5, 4, 0, out - w * 0.52, h, color)]),
      can(big ? 6 : 4.6, big ? 4.4 : 3.2, 0, out, h + (big ? 2 : 4), big ? "#d8b25a" : WHITE, big ? "metal" : "plastic", 20),
      // braço de saída
      { k: "sheet", size: [w * 0.5, l * 0.86, 1.6], at: [0, out + l * 0.1, h + (big ? 6 : 6.6)], round: w * 0.24, holes: [0.18, 0.28, 0.38].map((k): [number, number, number] => [0, l * k * 0.9, 1.1]), color: big ? "#1d1f25" : WHITE, finish: "plastic" },
      can(w * 0.28, 0.9, 0, out, h + (big ? 6.6 : 7.2), STEEL, "metal", 16),
      ...wires(["#7c4a21", "#c5281c", "#e88b1a"], 0, -l / 2 + 0.6, h * 0.16, 7),
      // etiqueta de um lado
      box(0.1, l * 0.62, h * 0.4, w / 2, 0, h * 0.22, big ? "#d9dce1" : "#101a3a"),
    ],
  };
}

const tt = (label: string): Sheet => ({
  pose: "flat",
  solids: [
    box(18, 37, 22, 0, 14, 0, label, "plastic", 1.6),
    box(18.3, 0.5, 21.4, 0, 5.4, 0.3, "#caa40e"),
    box(5, 5, 3.4, 0, 34.8, 9.3, label),
    ...[4, 18].map((z) => rod("x", 3, 18.6, [0, 29.4, z], "#6d5a09", "matte", 14)),
    // eixo achatado dos dois lados
    rod("x", 5.4, 37, [0, 24, 11], WHITE),
    ...[-1, 1].map((s) => box(8, 3.7, 5.6, s * 14, 24, 8.2, WHITE)),
    // motor de carcaça metálica com tampa preta e contatos
    rod("y", 20.4, 9, [0, -9, 11], label),
    box(15.2, 17, 20.4, 0, -20.6, 0.8, STEEL, "metal", 5),
    box(14.6, 5, 19.8, 0, -30.6, 1.1, BLACK, "plastic", 5),
    rod("y", 6, 2.2, [0, -34, 11], "#2d3038"),
    ...[-1, 1].map((s) => box(1, 3, 3, s * 6.6, -32, 12, "#c9824a", "metal")),
    box(18.4, 3, 20, 0, -14.4, 1, "#e6eef2", "glass", 1),
  ],
});

/** o eixo de trás ganha o ímã e a plaquinha com os dois sensores; o centro da peça recua 2 mm */
const ttEncoder: Sheet = {
  pose: "flat",
  solids: [...raise(tt("#f2c31b").solids, 0).map((s) => ({ ...s, at: [s.at[0], s.at[1] + 2, s.at[2]] as V3 })), rod("y", 8, 2, [0, -33.4, 11], "#1b1d22", "matte"), box(16, 1.4, 16, 0, -35.4, 3, PCB_BLUE), ...spread(4).map((x) => box(2.4, 2.4, 2.4, x, -36.8, 10, BLACK))],
};
/** motorredutor metálico deitado no eixo x, com o eixo saindo para a direita */
const metalGear = (d: number, can1: number, gear: number, shaft: number): Sheet => {
  const L = can1 + gear;
  const x0 = -L / 2;
  return {
    pose: "flat",
    solids: [
      rod("x", d * 0.98, can1, [x0 + can1 / 2, 0, d / 2], "#8f96a1", "metal", 36),
      rod("x", d * 0.7, 1.6, [x0 - 0.4, 0, d / 2], BLACK),
      ...[-1, 1].map((s) => box(3.4, 0.6, 2.6, x0 - 2, s * d * 0.24, d / 2 - 1.3, GOLD, "metal")),
      rod("x", d, gear, [x0 + can1 + gear / 2, 0, d / 2], "#d3d8de", "metal", 36),
      rod("x", d * 1.01, 0.5, [x0 + can1 + gear * 0.3, 0, d / 2], "#7c838e", "metal", 36),
      rod("x", d * 0.28, 2.5, [L / 2 + 1.2, 0, d / 2], "#b2b8c1", "metal"),
      ...[-1, 1].map((s) => rod("x", 3, 0.2, [L / 2 + 0.05, s * d * 0.34, d / 2], "#22252b", "matte", 14)),
      rod("x", shaft, 12, [L / 2 + 6, 0, d / 2], STEEL, "metal", 18),
    ],
  };
};

const n20: Sheet = {
  pose: "flat",
  solids: [
    box(15, 12, 10, -9.5, 0, 0, "#aeb4bd", "metal", 3.4),
    box(1.6, 9, 7, -17.4, 0, 1.5, BLACK),
    ...[-1, 1].map((s) => box(2, 0.5, 2.4, -18.6, s * 3, 3.8, GOLD, "metal")),
    // caixa de redução aberta: duas chapas de latão com engrenagens no meio
    ...[-1.4, 7.4].map((x) => box(1, 12, 10, x, 0, 0, "#d1a545", "metal")),
    ...[[0.4, 7.4, 2.4, 2.4], [2.6, 8, -2.4, 6.6], [4.8, 7, 2, 4.6]].map(([x, d, y, z]) => rod("x", d, 1.5, [x + 0.6, y, z], "#e2bd62", "metal", 20)),
    ...[[-1, -1], [1, 1]].map(([a, b]) => rod("x", 1.4, 9, [3, a * 4.8, 5 + b * 3.8], STEEL, "metal", 10)),
    rod("x", 4, 1.2, [8.4, 0, 5], "#d1a545", "metal"),
    rod("x", 3, 9, [12.5, 0, 5], STEEL, "metal", 16),
  ],
};

const oled: Sheet = {
  pose: "stand",
  solids: [
    pcb(27, 27, PCB_BLUE, corners(27, 27, 2, 2)),
    box(26, 19, 1.4, 0, -0.6, T, "#101216", "plastic"),
    box(21.8, 11, 0.06, 0, 1.4, T + 1.4, "#05070c", "glass"),
    ...[0, 1, 2].map((i) => box([14, 10, 17][i], 1, 0.08, [-3, -5, -1.5][i], 4.6 - i * 2.6, T + 1.45, i ? "#9fdcff" : "#ffd84d", "emissive")),
    box(12, 2.6, 0.3, 0, -11.6, T, "#8a5a1c"),
  ],
  silk: silk(27, 27, { pads: padRow(4, 0, 11.8), texts: ["GND", "VCC", "SCL", "SDA"].map((t, i) => text(t, (i - 1.5) * P, 9.9, 0.9)) }),
};

const oled13: Sheet = {
  pose: "stand",
  solids: [
    pcb(35.4, 33.5, PCB_BLUE, corners(35.4, 33.5, 2.4, 2.4)),
    box(34.5, 23, 1.4, 0, -1.6, T, "#101216", "plastic"),
    box(29.4, 14.7, 0.06, 0, 0.6, T + 1.4, "#05070c", "glass"),
    ...[0, 1, 2].map((i) => box([19, 13, 23][i], 1.2, 0.08, [-4, -7, -2][i], 5 - i * 3.4, T + 1.45, "#e8f4ff", "emissive")),
    box(14, 2.8, 0.3, 0, -14.6, T, "#8a5a1c"),
  ],
  silk: silk(35.4, 33.5, { pads: padRow(4, 0, 14.6), texts: ["GND", "VCC", "SCL", "SDA"].map((t, i) => text(t, (i - 1.5) * P, 12.2, 1)) }),
};
const relay: Sheet = {
  pose: "flat",
  solids: [
    pcb(17, 43, PCB_BLUE, corners(17, 43, 2.2, 2.4), 0.5),
    box(15.2, 19, 15.4, 0, 1.4, T, "#2b78d4", "plastic", 0.5),
    ...terminal(3, 0, 17, "x", 1, "#1c63c4", 5),
    ...male(3, 0, -18.4),
    ...led(-5.6, -11.4, "#ef4444"),
    ...led(5.6, -11.4, "#3ddc84"),
    ...smd(0, -11.4, "x"),
    ...chip(3, 3, 1.2, 0, -14, 2),
  ],
  silk: silk(17, 43, { texts: [text("NC  COM  NO", 0, 12, 1.1), text("IN - +", 0, -20.6, 1)] }),
};
const startButton: Sheet = {
  pose: "flat",
  solids: [box(12, 12, 4.4, 0, 0, 0, BLACK, "plastic", 0.6), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => can(1.4, 0.3, a * 4.4, b * 4.4, 4.4, "#3a3d45", "matte", 10))), can(6.6, 2, 0, 0, 4.4, BLACK), can(11, 5.4, 0, 0, 6.4, "#d3262b", "plastic", 32)],
};
const ledStick: Sheet = {
  pose: "flat",
  solids: [
    pcb(54, 10.2, PCB_BLACK, [[-16.6, -3.4, 2], [16.6, -3.4, 2]], 0.6),
    ...spread(8, 6.6).flatMap((x, i) => [box(5, 5, 1.4, x, 0.6, T, WHITE, "plastic", 0.3), can(3.6, 0.06, x, 0.6, T + 1.4, ["#ff4b4b", "#ff9d3d", "#ffe14d", "#6fe06f", "#42d6d6", "#4f8bff", "#9a6bff", "#ff6fc3"][i], "emissive", 20)]),
  ],
};

const ledPart: Sheet = {
  pose: "flat",
  solids: [can(5.8, 1, 0, 0, 0, "#22c55e", "plastic"), can(5, 5, 0, 0, 1, "#22c55e", "emissive"), { k: "ball", d: 5, at: [0, 0, 6], color: "#22c55e", finish: "emissive" }],
};
const buzzer: Sheet = {
  pose: "flat",
  solids: [can(12, 9.5, 0, 0, 0, BLACK, "plastic", 36), can(12.02, 0.5, 0, 0, 7.6, "#2d3038", "plastic", 36), can(2.4, 0.1, 0, 0, 9.5, "#050608", "matte"), box(1.6, 0.4, 0.1, 3.8, 2.8, 9.5, WHITE), box(0.4, 1.6, 0.1, 3.8, 2.8, 9.5, WHITE)],
};

/* ------------------------------ energia e montagem ------------------------------ */

const cells = (n: number, d: number, len: number, w: number, l: number, body: string, tip: string): Sheet => ({
  pose: "flat",
  solids: [
    box(w, l, 2, 0, 0, 0, "#1b1d23"),
    ...[-1, 1].flatMap((s) => [box(w, 2, d * 0.7, 0, s * (l / 2 - 1), 0, "#1b1d23"), box(1.6, l, d * 0.55, s * (w / 2 - 0.8), 0, 0, "#1b1d23")]),
    ...spread(n, d + 0.8).flatMap((x, i) => {
      const s = i % 2 ? -1 : 1;
      const z = 1.6 + d / 2;
      return [rod("y", d, len * 0.74, [x, -s * len * 0.13, z], body, "plastic", 28), rod("y", d, len * 0.26, [x, s * len * 0.37, z], tip, tip === "#c08a4e" ? "metal" : "plastic", 28), rod("y", d * 0.36, 1.4, [x, s * (len / 2 + 0.6), z], STEEL, "metal", 16), rod("y", d * 0.6, 1.6, [x, -s * (len / 2 + 0.6), z], STEEL, "metal", 12, d * 0.4)];
    }),
    ...wires(["#c5281c", "#101216"], w / 2 - 4, -l / 2, d * 0.4, 8),
  ],
});

const lipo: Sheet = {
  pose: "flat",
  solids: [
    box(35, 72, 21, 0, 0, 0, "#8c1d1d", "plastic", 2.4),
    ...[7, 14].map((z) => box(35.1, 70, 0.4, 0, 0, z, "#6d1414", "matte")),
    box(28, 44, 0.1, 0, 4, 21, "#f4f4f2"),
    box(28, 10, 0.12, 0, 21, 21, "#17191f"),
    ...wires(["#c5281c", "#101216"], -8, -35.6, 12, 10),
    box(8, 16, 8, -8, -52, 8, "#e6b81e", "plastic", 0.8),
    ...wires(["#c5281c", "#e88b1a", "#e6c51e", "#101216"], 9, -35.6, 12, 12),
    box(10, 5, 5, 9, -49, 9.5, WHITE),
  ],
  silk: { size: [35, 72], z: 21.13, pads: [], lines: [], texts: [text("LiPo 3S", 0, 21, 4.4), text("11,1 V", 0, 11, 5, false, "#17191f"), text("1000 mAh", 0, 2, 3.8, false, "#17191f"), text("30C", 0, -7, 3.8, false, "#8c1d1d")] },
};

const lipo2: Sheet = {
  pose: "flat",
  solids: [
    box(30, 71, 13, 0, 0, 0, "#1f4f9c", "plastic", 2.2),
    box(30.1, 69, 0.4, 0, 0, 6.4, "#173c78", "matte"),
    box(24, 42, 0.1, 0, 4, 13, "#f4f4f2"),
    ...wires(["#c5281c", "#101216"], -6, -35, 6.5, 10),
    box(8, 16, 8, -6, -51, 2.5, "#e6b81e", "plastic", 0.8),
    ...wires(["#c5281c", "#e6c51e", "#101216"], 8, -35, 6.5, 12),
    box(7.6, 5, 5, 8, -48, 4, WHITE),
  ],
  silk: { size: [30, 71], z: 13.13, pads: [], lines: [], texts: [text("LiPo 2S", 0, 19, 4.4, false, "#17191f"), text("7,4 V", 0, 9, 5, false, "#17191f"), text("1000 mAh", 0, -1, 3.6, false, "#17191f")] },
};
const mini360: Sheet = {
  pose: "turned",
  solids: [
    pcb(17, 11, PCB_BLUE, [], 0.3),
    box(6.4, 6.4, 2.2, 2.6, 0, T, "#3a3d45", "matte", 1),
    ...chip(3.8, 4.8, 1.2, -4, 0.6, 4),
    can(2.6, 0.9, -4, -3.8, T, GOLD, "metal", 16),
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box(2, 2, 0.08, a * 7, b * 4, T, STEEL, "metal"))),
  ],
};
const ubec: Sheet = {
  pose: "flat",
  solids: [
    box(17, 43, 7.2, 0, 0, 0, "#17191f", "plastic", 1.6),
    box(14, 22, 0.1, 0, 2, 7.2, "#f2c31b"),
    ...wires(["#c5281c", "#101216"], 0, -21.5, 3.6, 0.6),
  ],
  silk: { size: [17, 43], z: 7.33, pads: [], lines: [], texts: [text("UBEC", 0, 6, 4, false, "#17191f"), text("5 V 3 A", 0, -1, 3, false, "#17191f")] },
};
/** tecla basculante de encaixe, com os dois terminais embaixo */
const rocker: Sheet = {
  pose: "flat",
  solids: [
    box(13, 19, 12, 0, 0, 7, BLACK, "plastic", 0.4),
    box(15, 21, 2, 0, 0, 19, "#22252b", "plastic", 0.8),
    { k: "rod", axis: "x", d: 14, len: 9.6, at: [0, 0, 16.4], color: "#c5281c", finish: "plastic", sides: 40 },
    ...[-4.6, 4.6].map((y) => box(4.8, 0.8, 7, 0, y, 0, "#c9ced6", "metal")),
  ],
};

/* ------------------------------ fixação ------------------------------ */

const ALU = "#c3c7cb";
/** chapa dobrada: a aba com os furos vem primeiro, e é dela que saem os furos da base */
const foot = (w: number, l: number, t: number, holes: [number, number, number][], color: string, z = 0): Solid => ({ k: "sheet", size: [w, l, t], at: [0, 0, z + t / 2], round: 1.5, holes, color, finish: color === ALU ? "metal" : "plastic" });
/** parede em pé no plano yz, com um furo grande e os da face do motor */
function wallX(x: number, l: number, h: number, t: number, bore: number, screws: [number, number][], color: string): Solid[] {
  const metal: MaterialKind = color === ALU ? "metal" : "plastic";
  const side = (l - bore) / 2;
  return [
    ...[-1, 1].map((s) => box(t, side, h, x, s * (l / 2 - side / 2), 0, color, metal)),
    box(t, bore, (h - bore) / 2, x, 0, 0, color, metal),
    box(t, bore, (h - bore) / 2, x, 0, (h + bore) / 2, color, metal),
    ...screws.map(([y, z]) => rod("x", 5, t + 2.4, [x, y, z], STEEL, "metal", 6)),
  ];
}
const ttBracket: Sheet = {
  // aba em cima, encostada na chapa; o motor fica do lado
  pose: "flat",
  solids: [foot(14, 34, 2, [[2, -12, 3.2], [2, 12, 3.2]], ALU, 23), box(2, 34, 23, -6, 0, 0, ALU, "metal"), ...[3.4, 20.4].map((z) => rod("x", 5.4, 4.4, [-6, 0, z], STEEL, "metal", 6))],
};
const n20Bracket: Sheet = {
  pose: "flat",
  solids: [foot(10, 26, 1.8, [[0, -10, 2.2], [0, 10, 2.2]], "#17191f"), ...[-1, 1].map((s) => box(10, 1.6, 11.4, 0, s * 6.9, 0, "#17191f")), box(10, 15.4, 1.6, 0, 0, 10.4, "#17191f", "plastic", 0.5)],
};
const faceBracket = (w: number, s: number, h: number, bore: number, ring: number, n: number): Sheet => ({
  pose: "flat",
  solids: [foot(w, s, 2.5, [-1, 1].flatMap((a) => [-1, 1].map((b): [number, number, number] => [2 + (a * (w - 12)) / 2, b * (s / 2 - 5), 3.2])), ALU), ...wallX(-w / 2 + 1.25, s, h, 2.5, bore, Array.from({ length: n }, (_, i): [number, number] => [Math.cos((i / n) * Math.PI * 2) * ring, h / 2 + Math.sin((i / n) * Math.PI * 2) * ring]), ALU)],
});
const sonarBracket: Sheet = {
  pose: "flat",
  solids: [
    foot(50, 16, 2, [[-19, 2, 3.2], [19, 2, 3.2]], PCB_BLUE),
    // moldura em volta dos dois olhos
    box(50, 2, 6, 0, -7, 0, PCB_BLUE), box(50, 2, 2.6, 0, -7, 23.4, PCB_BLUE), ...[-23, 0, 23].map((x) => box(x ? 4 : 9, 2, 18, x, -7, 5.8, PCB_BLUE)),
    ...[-13, 13].map((x) => rod("y", 19.4, 2, [x, -7, 14.7], PCB_BLUE, "plastic", 32, 16.6)),
  ],
};
const angle20: Sheet = { pose: "flat", solids: [foot(20, 20, 2, [[0, 3, 3.2]], ALU), box(20, 2, 20, 0, -9, 0, ALU, "metal"), rod("y", 5, 2.2, [0, -9, 13], "#4b4e57", "matte", 18)] };
const hinge: Sheet = {
  pose: "flat",
  solids: [foot(25, 32, 1.2, [-8, 8].flatMap((x) => [-11, 11].map((y): [number, number, number] => [x, y, 2.6])), "#d4a94a"), rod("x", 4.4, 25, [0, 0, 2.4], "#d4a94a", "metal"), ...[-8, 0, 8].map((x) => rod("x", 4.5, 0.4, [x + 4, 0, 2.4], "#8a6a22", "metal"))],
};
const velcro: Sheet = {
  pose: "flat",
  solids: [box(48, 16, 1.2, 0, 0, 22.8, "#17191f", "matte"), ...[-1, 1].map((s) => box(1.2, 16, 24, s * 23.4, 0, 0, "#17191f", "matte")), box(18, 16.2, 1.1, 8, 0, 23.4, "#2d3038", "matte"), box(5, 18, 2.4, -16, 0, 22.4, STEEL, "metal")],
};
const bumper: Sheet = { pose: "flat", solids: [foot(70, 6, 3, [[-30, -1, 3.2], [30, -1, 3.2]], "#22252b", 5.5), rod("x", 13, 80, [0, 1, 7], "#22252b", "matte", 28), ...[-40, 40].map((x): Solid => ({ k: "ball", d: 13, at: [x, 1, 7], color: "#22252b", finish: "matte" }))] };
const steelCaster: Sheet = {
  pose: "flat",
  solids: [foot(44, 22, 1.6, [[-17, 0, 3.2], [17, 0, 3.2]], ALU, 21.9), can(22, 13, 0, 0, 9, ALU, "metal", 32), can(24, 1.6, 0, 0, 8.4, "#9aa1ab", "metal", 32), { k: "ball", d: 19, at: [0, 0, 9.5], color: "#e6e9ed", finish: "metal" }],
};
const swivel: Sheet = {
  pose: "flat",
  solids: [
    foot(38, 32, 1.6, [-14, 14].flatMap((x) => [-11, 11].map((y): [number, number, number] => [x, y, 3.2])), ALU, 36.4),
    can(20, 4, 0, 0, 32.4, "#9aa1ab", "metal", 28),
    ...[-1, 1].map((s) => box(1.8, 14, 22, s * 8.4, -4, 11, ALU, "metal")),
    box(18.6, 16, 1.8, 0, -2, 31, ALU, "metal"),
    rod("x", 25, 13, [0, -5, 12.5], "#22252b", "matte", 36), rod("x", 13, 13.4, [0, -5, 12.5], "#9aa1ab"), rod("x", 4, 21, [0, -5, 12.5], STEEL, "metal", 8),
  ],
};
const splitter: Sheet = {
  pose: "flat",
  solids: [pcb(40, 22, PCB_GREEN, corners(40, 22, 2.6, 2.8), 1), ...terminal(6, 0, 5.4, "x", 1, "#c5281c", 5), ...terminal(6, 0, -5.4, "x", -1, "#17191f", 5)],
  silk: silk(40, 22, { texts: [text("5V", -17.4, 5, 1.8, true), text("GND", -17.4, -5, 1.6, true)] }),
};
const voltmeter: Sheet = {
  pose: "stand",
  solids: [box(30, 11, 7, 0, 0, 0, "#17191f", "plastic", 0.4), box(22.5, 10, 4, 0, 0, 7, "#17191f"), box(20, 8, 0.1, 0, 0, 11, "#3a0d0d", "glass"), ...[-6, 0, 6].flatMap((x) => [box(3, 0.7, 0.1, x, 2.6, 11.05, "#ff4b3a", "emissive"), box(3, 0.7, 0.1, x, -2.6, 11.05, "#ff4b3a", "emissive"), box(0.7, 5, 0.1, x + 1.6, 0, 11.05, "#ff4b3a", "emissive")])],
};
const fuse: Sheet = {
  pose: "flat",
  solids: [foot(16, 40, 3, [[0, -15, 3.2], [0, 15, 3.2]], "#17191f"), box(12, 22, 7, 0, 0, 3, "#17191f", "plastic", 0.6), box(5, 19, 9, 0, 0, 5, "#e0662a", "glass", 0.6), box(4, 18, 3, 0, 0, 11, "#e0662a")],
};

function breadboard(rows: number, w: number, l: number, rails: boolean): Sheet {
  const h = 8.5;
  const dots: [number, number][] = [];
  const x0 = 3 * P;
  for (const y of spread(rows)) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) dots.push([s * (x0 / 2 + i * P), y]);
  const rail = w / 2 - 4.4;
  if (rails) for (const y of spread(25)) for (const s of [-1, 1]) for (const k of [0, P]) dots.push([s * (rail + k - P / 2), y * (rows / 30) * 1.12]);
  return {
    pose: "flat",
    solids: [box(w, l, h, 0, 0, 0, "#f3f2ec", "plastic", 0.6), box(2.8, l, 0.1, 0, 0, h, "#d5d3c9", "matte"), ...(rails ? [-1, 1].map((s) => box(0.5, l, 0.1, s * (rail - 3.4), 0, h, "#c9c7bd", "matte")) : [])],
    silk: {
      size: [w, l],
      z: h,
      texts: [...["a", "b", "c", "d", "e"].flatMap((t, i) => [text(t, -(x0 / 2 + (4 - i) * P), l / 2 - 1.8, 1.4, false, "#8d8b82")]), ...["f", "g", "h", "i", "j"].map((t, i) => text(t, x0 / 2 + i * P, l / 2 - 1.8, 1.4, false, "#8d8b82"))],
      pads: [],
      dots,
      lines: [],
    },
  };
}

/** o mesmo motor com a plaquinha do encoder e o ímã no eixo de trás */
function withEncoder(motor: Sheet, back: number, d: number, axis: number): Sheet {
  return {
    ...motor,
    solids: [
      ...motor.solids,
      rod("x", d * 0.36, 3, [back - 4.5, 0, axis], "#1b1d22", "matte", 20),
      box(1.6, d, d, back - 7, 0, axis - d / 2, PCB_GREEN),
      box(4, d * 0.6, 2.4, back - 9.6, 0, axis - 1.2, WHITE),
    ],
  };
}

/** ficha de cada peça do catálogo que não vem da biblioteca LEGO */
export const SHEETS: Readonly<Record<string, Sheet>> = {
  "arduino-uno": classic(68.6, false),
  "arduino-mega": classic(101.5, true),
  "arduino-nano": nano,
  "esp32-devkit": esp32,
  "pi-pico": pico,
  "raspberry-pi-4": pi(false),
  "raspberry-pi-5": pi(true),
  "raspberry-pi-zero-2": piZero,
  mx1508,
  bts7960,
  "motor-37d": metalGear(37, 30, 24, 6),
  "tcrt-3x": bar(spread(3, 16), 50, 17, PCB_BLACK, "3 x TCRT5000"),
  vl53l1x: laser(PCB_BLACK, "L1X"),
  apds9960,
  mpu9250,
  pixy2,
  huskylens,
  ds3218: servo(20, 40.6, 36, 54, "#b3261e", true),
  rele: relay,
  botao: startButton,
  "fita-ws2812": ledStick,
  "oled-13": oled13,
  "lipo-2s": lipo2,
  "bateria-18650-3": cells(3, 18.4, 65, 60, 77, "#1d8f8a", "#1d8f8a"),
  mini360,
  "ubec-5v": ubec,
  "chave-geral": rocker,
  "suporte-tt": ttBracket,
  "suporte-n20": n20Bracket,
  "suporte-25d": faceBracket(22, 30, 27, 8, 8.5, 2),
  "suporte-37d": faceBracket(28, 44, 42, 13, 15.5, 6),
  "suporte-hcsr04": sonarBracket,
  "cantoneira-20": angle20,
  dobradica: hinge,
  "cinta-velcro": velcro,
  "para-choque": bumper,
  "roda-boba-metal": steelCaster,
  rodizio: swivel,
  "borne-distribuicao": splitter,
  voltimetro: voltmeter,
  "porta-fusivel": fuse,
  microbit,
  l298n,
  tb6612,
  drv8833,
  pca9685,
  tca9548a,
  "camera-pi": cameraPi,
  "lcd-1602": lcd1602,
  "power-bank": powerBank,
  fs90r: servo(12.2, 22.7, 22.5, 32.2, "#2f8f4e", false),
  "shield-l293d": l293d,
  lm2596,
  "hc-sr04": hcsr04,
  tcrt5000,
  "tcrt-5x": bar(spread(5, 16), 80, 17, PCB_BLACK, "5 x TCRT5000"),
  "qtr-8a": bar(spread(8, 9.525), 75, 12.7, PCB_GREEN, "QTR-8A", true),
  tcs34725,
  vl53l0x,
  "sharp-2y0a21": sharp,
  mpu6050,
  bno055,
  microswitch,
  sg90: servo(12.2, 22.7, 22.5, 32.2, "#2059c9", false),
  mg90s: servo(12.2, 22.8, 27, 32.5, "#22252c", false),
  mg996r: servo(20, 40.6, 36, 54, "#202228", true),
  "tt-motor": tt("#f2c31b"),
  "tt-motor-120": tt("#f2c31b"),
  "tt-motor-encoder": ttEncoder,
  "tt-motor-120-encoder": ttEncoder,
  "motor-25d": metalGear(25, 31, 21, 4),
  "motor-25d-encoder": withEncoder(metalGear(25, 31, 21, 4), -26, 24, 12.5),
  "motor-n20": n20,
  "motor-n20-encoder": withEncoder(n20, -17, 11.6, 5),
  oled,
  led: ledPart,
  buzzer,
  "bateria-18650": cells(2, 18.4, 65, 40, 77, "#1d8f8a", "#1d8f8a"),
  "pilhas-aa": cells(4, 14.3, 50.5, 63, 58, "#22242a", "#c08a4e"),
  "lipo-3s": lipo,
  "protoboard-400": breadboard(30, 55, 82, true),
  "protoboard-170": breadboard(17, 35, 47, false),
};

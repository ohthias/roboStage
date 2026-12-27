/**
 * Peças que se ajustam ao tamanho, com cara de maquete de cenógrafo: compensado
 * com as lâminas à vista, tinta fosca, lona, veludo e ferragem de verdade. Cada objeto do palco vira uma lista de
 * partes de medida real: mudar a largura de uma escada, de uma cortina ou de um
 * painel muda a quantidade de partes, e não só estica o desenho.
 *
 * É a única definição das peças. O 3D, a planta, a miniatura da biblioteca e a
 * lista de corte saem daqui. Sem three.js nem React.
 *
 * Medidas em mm, no eixo do objeto: x para a direita, y para a plateia, z para
 * cima, com a origem no centro da base. Toda parte cabe em w × d × h: é o volume
 * que a colisão e a conferência usam.
 */
import type { MaterialKind, StageObject, StageObjectKind, TextureKind } from "@/features/quickbrick/shared/lib/stage-core/contract";

export type P2 = readonly [number, number];
export type P3 = readonly [number, number, number];

/** acabamento calculado em `stage3d/surfaces.ts` */
export type SurfaceKind = "ply" | "ply-edge" | "paint" | "canvas" | "velvet" | "card" | "stone" | "brushed" | "clay" | "hazard" | "grille";
export type PieceTexture = TextureKind | SurfaceKind;

export interface PiecePart {
  name: string;
  /** `cyl` fica em pé; `rod` deita ao longo de x; `poly` é um contorno com espessura */
  shape: "box" | "cyl" | "rod" | "ball" | "poly" | "mesh" | "bar";
  size: P3;
  /** centro na planta e altura da base */
  at: P3;
  color: string;
  material: MaterialKind;
  texture: PieceTexture;
  /** chapa de compensado: o topo mostra as lâminas; "back" deixa também as costas sem tinta */
  ply?: boolean | "back";
  /** `bar`: pontas da barra, a partir de `at`; o diâmetro é `size[0]` */
  ends?: readonly [P3, P3];
  /** recortes do contorno */
  holes?: P2[][];
  /** malha de tecido: curva suave, vista dos dois lados; `plan` é o traço dela na planta */
  smooth?: boolean;
  plan?: P2[];
  /** giro na planta, graus horários */
  yaw?: number;
  /** cilindro: raio do topo sobre o da base (0 = cone) */
  taper?: number;
  sides?: number;
  /** cilindro oco: espessura da parede */
  wall?: number;
  /** contorno: `plan` em (x, y), `front` em (x, z), `side` em (y, z), a partir de `at` */
  face?: "plan" | "front" | "side";
  points?: P2[];
  verts?: P3[];
  tris?: P3[];
  /** acabamento desenhado, fora da lista de corte */
  detail?: boolean;
}

export interface Piece {
  parts: PiecePart[];
  /** o que se ajustou, em uma frase */
  fit: string;
}

export type PieceInput = Pick<StageObject, "id" | "kind" | "w" | "d" | "h" | "thickness" | "scale" | "color" | "material" | "texture">;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const near = (len: number, ideal: number, min = 1, max = 40) => clamp(Math.round(len / ideal), min, max);
const upTo = (len: number, limit: number, max = 40) => clamp(Math.ceil(len / limit - 1e-6), 1, max);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const mm = (v: number) => `${Math.round(v)} mm`;

/** clareia (k > 0) ou escurece (k < 0) uma cor #rrggbb */
export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  if (!Number.isFinite(n)) return hex;
  const to = k > 0 ? 255 : 0;
  const f = (s: number) => {
    const v = (n >> s) & 255;
    return Math.round(v + (to - v) * Math.abs(k));
  };
  return `#${((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1)}`;
}

/** sorteio que se repete: a mesma pedra continua a mesma ao abrir o arquivo */
function seeded(text: string) {
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Look {
  color: string;
  material: MaterialKind;
  texture: PieceTexture;
  ply?: boolean | "back";
}
export const RAW_PLY = "#dcbd90";
const PLY: Look = { color: RAW_PLY, material: "wood", texture: "ply", ply: true };
const PINE: Look = { color: "#d2a873", material: "wood", texture: "ply" };
const STEEL: Look = { color: "#a9adb2", material: "metal", texture: "brushed" };
const IRON: Look = { color: "#24262a", material: "metal", texture: "none" };
const BLACK: Look = { color: "#1b1b1c", material: "matte", texture: "paint" };
const FINISH: Record<MaterialKind, PieceTexture> = { matte: "paint", wood: "ply", fabric: "canvas", metal: "brushed", plastic: "none", glass: "none", emissive: "none" };

/** ripas e chapas de medida comum, em mm */
const SHEET = 1200;
const SLAT = 40;

function screenFrame(w: number, d: number, h: number) {
  const deep = Math.min(d, 60);
  return { deep, y: d / 2 - deep / 2, low: h * 0.28, e: Math.min(45, w / 24) };
}

/** onde a imagem 16:9 cai na tela de exibição, em mm, com o centro em x = 0 */
export function screenArea(w: number, d: number, h: number) {
  const { deep, y, low, e } = screenFrame(w, d, h);
  const [aw, ah] = [w - e * 2, h - low - e * 2];
  const iw = Math.min(aw, (ah * 16) / 9);
  return { w: iw, h: (iw * 9) / 16, y: y + deep * 0.3 + 2, z: low + e + ah / 2 };
}
/** altura da tela em que a área útil é exatamente 16:9 */
export const screenHeight = (w: number) => {
  const e = Math.min(45, w / 24);
  return (((w - e * 2) * 9) / 16 + e * 2) / 0.72;
};

export function buildPiece(o: PieceInput): Piece {
  const w = Math.max(1, o.w * o.scale);
  const d = Math.max(1, o.d * o.scale);
  const h = Math.max(1, o.h * o.scale);
  const t = Math.max(1, o.thickness * o.scale);
  // sem textura escolhida, o material diz o acabamento
  const body: Look = { color: o.color, material: o.material, texture: o.texture === "none" ? FINISH[o.material] : o.texture };
  const tone = (k: number): Look => ({ ...body, color: shade(o.color, k) });
  /** a mesma cor numa chapa: topo laminado à vista, se for madeira ou tinta */
  const board = (k = 0, back = false): Look => ({ ...tone(k), ply: o.material === "matte" || o.material === "wood" ? (back ? "back" : true) : undefined });
  const rnd = seeded(o.id);
  const parts: PiecePart[] = [];
  const add = (name: string, shape: PiecePart["shape"], size: P3, at: P3, look: Look, more: Partial<PiecePart> = {}) => {
    if (Math.min(...size) > 0.05) parts.push({ name, shape, size, at, ...look, ...more });
  };
  const box = (name: string, size: P3, at: P3, look: Look, more?: Partial<PiecePart>) => add(name, "box", size, at, look, more);
  /** contorno extrudado; as medidas saem dos pontos */
  const poly = (name: string, face: "plan" | "front" | "side", points: P2[], depth: number, at: P3, look: Look, more?: Partial<PiecePart>) => {
    const us = points.map((p) => p[0]);
    const vs = points.map((p) => p[1]);
    const u = Math.max(...us) - Math.min(...us);
    const v = Math.max(...vs) - Math.min(...vs);
    add(name, "poly", face === "plan" ? [u, v, depth] : face === "front" ? [u, depth, v] : [depth, u, v], at, look, { face, points, ...more });
  };
  /** posições de `n` peças de largura `s`, de ponta a ponta em `len` */
  const spread = (n: number, len: number, s: number) => (n < 2 ? [0] : Array.from({ length: n }, (_, i) => -len / 2 + s / 2 + (i * (len - s)) / (n - 1)));
  const cells = (n: number, len: number) => Array.from({ length: n }, (_, i) => -len / 2 + (len * (i + 0.5)) / n);
  /** barra redonda de um ponto a outro */
  const bar = (name: string, a: P3, b: P3, dia: number, look: Look, more?: Partial<PiecePart>) => {
    const at = [0, 1, 2].map((i) => (a[i] + b[i]) / 2) as unknown as P3;
    const rel = (q: P3) => [0, 1, 2].map((i) => q[i] - at[i]) as unknown as P3;
    add(name, "bar", [dia, dia, Math.hypot(...rel(b)) * 2], at, look, { ends: [rel(a), rel(b)], ...more });
  };
  /** pano franzido: as pregas são desiguais e abrem para baixo, como num tecido pesado */
  const drape = (name: string, width: number, top: number, depth: number, folds: number, at: P3, look: Look) => {
    const cols = folds * 10;
    const rows = 9;
    const seg = Array.from({ length: folds }, () => 0.72 + rnd() * 0.56);
    const total = seg.reduce((a, b) => a + b, 0);
    const lean = Array.from({ length: folds }, () => [0.62 + rnd() * 0.38, (rnd() - 0.5) * 0.5]);
    const verts: P3[] = [];
    for (let j = 0; j <= rows; j++) {
      const v = j / rows; // 0 no varão, 1 na barra
      let start = 0;
      let k = 0;
      for (let i = 0; i <= cols; i++) {
        const u = (i / cols) * folds;
        while (k < folds - 1 && u >= k + 1) start += seg[k++] / total;
        const f = u - k;
        const [amp, bias] = lean[k];
        const flare = 0.42 + 0.58 * v ** 0.7;
        const wave = Math.sin(f * Math.PI * 2 + bias * v * Math.sin(f * Math.PI * 2));
        const sway = Math.sin((i / cols) * Math.PI) * Math.sin(v * 2.4 + k) * depth * 0.05;
        verts.push([(start + (seg[k] / total) * (f + bias * 0.12 * v * Math.sin(f * Math.PI)) - 0.5) * width, clamp((depth / 2 - 1) * (amp * flare * wave) + sway, -depth / 2, depth / 2), top * (1 - v)]);
      }
    }
    const tris: P3[] = [];
    const w1 = cols + 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const q = j * w1 + i;
      tris.push([q, q + w1, q + 1], [q + 1, q + w1, q + w1 + 1]);
    }
    add(name, "mesh", [width, depth, top], at, look, { verts, tris, smooth: true, plan: verts.slice(-w1).map(([x, y]) => [x, y] as P2) });
  };
  /** vão com verga em arco abatido, a partir do pé, no centro */
  const arched = (aw: number, ah: number, rise = 0.2): P2[] => {
    const out: P2[] = [[-aw / 2, 0]];
    for (let i = 0; i <= 8; i++) {
      const x = -aw / 2 + (aw * i) / 8;
      out.push([x, ah - aw * rise * (2 * (i / 8) - 1) ** 2]);
    }
    return [...out, [aw / 2, 0]];
  };
  const shift = (pts: P2[], x: number, y: number) => pts.map(([a, b]) => [a + x, b + y] as P2);
  const disc = (r: number, n = 20): P2[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
  let fit = "";

  // pequeno demais para ter partes
  const whole = ["floor", "plate", "sphere", "cylinder"].includes(o.kind);
  const fine = ["building", "tree", "screen", "speaker"].includes(o.kind) && (Math.min(w, h) < 100 || d < 12);
  if (fine || (!whole && (Math.min(w, h) < 20 || d < 4))) {
    box("Volume", [w, d, h], [0, 0, 0], body);
    return { parts, fit: "volume simples: pequeno demais para ter partes" };
  }

  switch (o.kind) {
    case "floor":
    case "plate": {
      const nx = upTo(w, 500);
      const ny = upTo(d, 500);
      const gap = Math.min(2, w / nx / 20);
      cells(nx, w).forEach((x) => cells(ny, d).forEach((y) => box("Placa", [w / nx - gap, d / ny - gap, h], [x, y, 0], board((rnd() - 0.5) * 0.06))));
      fit = `${plural(nx * ny, "placa", "placas")} de ${mm(w / nx)} × ${mm(d / ny)}`;
      break;
    }

    case "platform": {
      const nx = upTo(w, SHEET);
      const ny = upTo(d, SHEET);
      const deck = h < 40 ? h : clamp(h * 0.12, 10, 18);
      const gap = Math.min(2, w / 100);
      for (const x of cells(nx, w)) for (const y of cells(ny, d)) box("Tampo", [w / nx - gap, d / ny - gap, deck], [x, y, h - deck], board());
      const low = h - deck;
      if (low > 0) {
        const bar = Math.min(18, w / 6, d / 6);
        const inset = Math.min(8, bar / 2);
        const fw = w - inset * 2;
        const fd = d - inset * 2;
        const frame = low <= 140 ? low : 90;
        const z = low - frame;
        for (const s of [-1, 1]) {
          box("Travessa longa", [fw, bar, frame], [0, s * (fd / 2 - bar / 2), z], PLY);
          box("Travessa lateral", [bar, fd - bar * 2, frame], [s * (fw / 2 - bar / 2), 0, z], PLY);
        }
        const ribs = upTo(fw, 400) - 1;
        for (let i = 1; i <= ribs; i++) box("Reforço", [bar, fd - bar * 2, frame * 0.8], [-fw / 2 + (fw * i) / (ribs + 1), 0, low - frame * 0.8], PLY);
        let legs = 0;
        if (z > 0) {
          const leg = Math.min(45, w / 5, d / 5);
          const lx = upTo(fw, 900) + 1;
          const ly = upTo(fd, 900) + 1;
          for (const x of spread(lx, fw - bar * 2, leg)) for (const y of spread(ly, fd - bar * 2, leg)) box("Pé", [leg, leg, low], [x, y, 0], PINE), legs++;
          for (const x of spread(lx, fw - bar * 2, leg)) if (h > 500) box("Trava", [bar, fd - bar * 2 - leg * 2, SLAT], [x, 0, low * 0.3], PINE);
        }
        fit = `${plural(nx * ny, "módulo", "módulos")}, ${plural(ribs, "reforço", "reforços")}${legs ? ` e ${legs} pés` : ", apoio direto no chão"}`;
      } else fit = plural(nx * ny, "chapa", "chapas");
      break;
    }

    case "ramp": {
      const cover = Math.min(15, h * 0.35);
      const end = d / 2 - (cover * d) / h; // onde a chapa inclinada toca o chão por baixo
      const back = Math.min(15, d / 10);
      const at = (y: number) => (h * (d / 2 - y)) / d;
      poly("Piso da rampa", "side", [[-d / 2, h], [d / 2, 0], [end, 0], [-d / 2, h - cover]], w, [0, 0, 0], tone(0));
      const ribs = upTo(w, 350) + 1;
      const y0 = -d / 2 + back;
      if (end - y0 > 5) for (const x of spread(ribs, w, back)) poly("Apoio lateral", "side", [[y0, at(y0) - cover], [end, 0], [y0, 0]], back, [x, 0, 0], PLY);
      box("Fundo", [w, back, h - cover], [0, -d / 2 + back / 2, 0], PLY);
      const strips = near(d, 110, 2, 60);
      for (let i = 1; i < strips; i++) {
        const y = -d / 2 + (d * i) / strips;
        const s = Math.min(9, d / 60);
        poly("Fita antiderrapante", "side", [[y - s, at(y - s) + 0.8], [y + s, at(y + s) + 0.8], [y + s, at(y + s)], [y - s, at(y - s)]], w * 0.92, [0, 0, 0], BLACK, { detail: true });
      }
      const deg = (Math.atan2(h, d) * 180) / Math.PI;
      fit = `inclinação de ${deg.toFixed(0)}° (1 para ${(d / h).toFixed(1).replace(".", ",")}), ${ribs} apoios`;
      break;
    }

    case "stairs": {
      const n = near(h, clamp(t, 60, 200), 2);
      const rise = h / n;
      const run = d / n;
      const tread = Math.min(18, rise * 0.35);
      const plank = Math.min(15, w / 10, run / 4);
      const sides = upTo(w, 700) + 1;
      const outline: P2[] = [[-d / 2 + plank, 0], [d / 2 - plank * 1.5, 0]];
      for (let i = 0; i < n; i++) {
        const front = d / 2 - run * i - plank * 1.5;
        outline.push([front, rise * (i + 1) - tread], [i === n - 1 ? -d / 2 + plank : front - run, rise * (i + 1) - tread]);
        box("Piso do degrau", [w, run, tread], [0, d / 2 - run * (i + 0.5), rise * (i + 1) - tread], board());
        box("Espelho", [w - plank * 2, plank, rise - tread], [0, front + plank / 2, rise * i], BLACK);
        box("Fita da borda", [w * 0.97, Math.min(22, run / 5), 0.8], [0, d / 2 - run * i - Math.min(18, run / 5), rise * (i + 1) - 0.4], BLACK, { detail: true });
      }
      for (const x of spread(sides, w, plank)) poly("Lateral recortada", "side", outline, plank, [x, 0, 0], PLY);
      box("Fundo", [w, plank, h - tread], [0, -d / 2 + plank / 2, 0], PLY);
      fit = `${n} degraus de ${mm(rise)} de altura e ${mm(run)} de piso`;
      break;
    }

    case "wall": {
      const n = upTo(w, 920);
      const mw = w / n;
      if (d < 12) {
        for (const x of cells(n, w)) box("Chapa", [mw - 1, d, h], [x, 0, 0], board(0, true));
        fit = plural(n, "chapa", "chapas");
        break;
      }
      const face = clamp(d * 0.25, 4, 10);
      const depth = Math.min(d - face - 2, SLAT);
      const y = d / 2 - 2 - face - depth / 2;
      const s = Math.min(SLAT, mw / 6, h / 6);
      const rails = upTo(h, 800) + 1;
      for (const x of cells(n, w)) {
        box("Chapa", [mw - 1, face, h], [x, d / 2 - 2 - face / 2, 0], board(0, true));
        for (const k of [-1, 1]) box("Montante", [s, depth, h], [x + k * (mw / 2 - s / 2 - 0.5), y, 0], PINE);
        for (const z of spread(rails, h, s)) box("Travessa", [mw - s * 2 - 1, depth, s], [x, y, z + h / 2 - s / 2], PINE);
      }
      // rodapé e friso à altura do peito: dão escala de sala
      const base = Math.min(90, h * 0.12);
      box("Rodapé", [w, 2, base], [0, d / 2 - 1, 0], tone(-0.12));
      if (h > 700) box("Friso", [w, 2, 22], [0, d / 2 - 1, h * 0.36], tone(-0.12));
      // com profundidade sobrando, a parede ganha pés para parar em pé sozinha
      const room = y - depth / 2 + d / 2;
      if (room > 90) for (const x of spread(n + 1, w, 18)) poly("Mão francesa", "side", [[y - depth / 2, Math.min(h * 0.7, room * 2)], [y - depth / 2, 0], [-d / 2, 0], [-d / 2, 30]], 18, [x, 0, 0], PLY);
      fit = `${plural(n, "módulo", "módulos")} de ${mm(mw)}${room > 90 ? `, com ${n + 1} apoios atrás` : ", sem apoio próprio"}`;
      break;
    }

    case "panel": {
      const n = upTo(w, 1000);
      const mw = w / n;
      const deep = Math.min(d, 38);
      const y = d / 2 - deep / 2;
      const e = Math.min(40, mw / 7, h / 7);
      const cloth = Math.min(3, deep * 0.25);
      const rows = upTo(h, 900);
      const skin: Look = o.material === "matte" && o.texture === "none" ? { ...body, material: "fabric", texture: "canvas" } : body;
      for (const x of cells(n, w)) {
        // lona pintada, esticada e virada por cima do chassi
        box("Lona", [mw - 1, cloth, h], [x, d / 2 - 1 - cloth / 2, 0], skin);
        for (const k of [-1, 1]) {
          box("Montante do chassi", [e, deep - cloth, h - 2], [x + k * (mw / 2 - e / 2 - 1), y - cloth / 2, 1], PINE);
          box("Travessa do chassi", [mw - e * 2 - 2, deep - cloth, e], [x, y - cloth / 2, k < 0 ? 1 : h - e - 1], PINE);
          // cantoneiras de compensado, como num chassi de teatro
          for (const z of [0, 1]) {
            const c = Math.min(e * 2.6, mw / 3);
            if (deep > 12) poly("Cantoneira", "front", [[0, 0], [-k * c, 0], [0, (z ? -1 : 1) * c]], 3, [x + k * (mw / 2 - 2), y - deep / 2 + 1.5, z ? h - 2 : 2], PLY);
          }
        }
        for (let i = 1; i < rows; i++) box("Travessa do chassi", [mw - e * 2 - 2, (deep - cloth) * 0.7, e], [x, y - cloth, (h * i) / rows - e / 2], PINE);
      }
      // telão: três linhas de morro em tons da cor escolhida, diferentes em cada painel
      if (o.texture === "none" && o.material === "matte" && w > 200 && h > 200) for (let k = 0; k < 3; k++) {
        const [f1, f2, p1, p2] = [1.1 + rnd() * 1.2, 2.6 + rnd() * 2, rnd() * 6, rnd() * 6];
        const steps = 48;
        const line = Array.from({ length: steps + 1 }, (_, i) => {
          const u = i / steps;
          const z = h * (0.46 - k * 0.135 + 0.075 * Math.sin(u * f1 * Math.PI + p1) + 0.035 * Math.sin(u * f2 * Math.PI + p2));
          return [(u - 0.5) * (w - 2), z] as P2;
        });
        poly("Pintura", "front", [[-(w - 2) / 2, 0], ...line, [(w - 2) / 2, 0]], 0.3, [0, d / 2 - 0.85 + k * 0.32, 0], { ...skin, color: shade(skin.color, [0.2, -0.16, -0.42][k]) }, { detail: true });
      }
      if (d >= 150) for (const x of spread(n + 1, w, 18)) poly("Esquadro de apoio", "side", [[y - deep / 2, Math.min(h * 0.6, d * 1.6)], [y - deep / 2, 0], [-d / 2, 0], [-d / 2, 26]], 18, [x, 0, 0], PLY);
      fit = `${plural(n, "chassi", "chassis")} de ${mm(mw)}${d >= 150 ? `, com ${n + 1} esquadros` : ""}`;
      break;
    }

    case "divider": {
      const n = Math.max(2, upTo(w, 450));
      const thick = Math.min(t, d, 30);
      const swing = Math.max(0, d - thick * 1.3);
      const cell = w / n;
      const yaw = (Math.atan2(swing, cell) * 180) / Math.PI;
      const c = Math.cos((yaw * Math.PI) / 180);
      const len = Math.max(20, (cell - thick * Math.sin((yaw * Math.PI) / 180)) / c - 2);
      const e = Math.min(26, len / 8, h / 9);
      const rails = upTo(h, 420) + 1;
      const lath: Look = { ...PINE, color: "#4a3324" };
      const paper: Look = { ...body, material: "fabric", texture: o.texture === "none" ? "canvas" : o.texture };
      cells(n, w).forEach((x, i) => {
        const a = i % 2 ? yaw : -yaw;
        const [cs, sn] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
        for (const k of [-1, 1]) box("Montante", [e, thick, h], [x + k * (len / 2 - e / 2) * cs, k * (len / 2 - e / 2) * sn, 0], lath, { yaw: a });
        for (const k of [-1, 1]) if (len > 160) box("Ripa", [e * 0.35, thick * 0.8, h - e], [x + (k * len) / 6 * cs, (k * len) / 6 * sn, e / 2], lath, { yaw: a });
        for (const z of spread(rails, h, e)) box("Travessa", [len - e * 2, thick, e], [x, 0, z + h / 2 - e / 2], lath, { yaw: a });
        box("Tecido", [len - e * 2, thick * 0.3, h - e], [x, 0, e / 2], paper, { yaw: a });
        // dobradiças de latão entre as folhas
        if (i) for (const z of [0.18, 0.82]) add("Dobradiça", "cyl", [Math.min(9, thick * 0.5), Math.min(9, thick * 0.5), Math.min(60, h * 0.08)], [x - cell / 2, (i % 2 ? -1 : 1) * (swing / 2) * 0.97, h * z], { ...STEEL, color: "#b08d3c" }, { detail: true, sides: 10 });
      });
      fit = `biombo de ${n} folhas${yaw > 3 ? `, dobradas a ${Math.round(yaw)}°` : ", aberto e reto"}`;
      break;
    }

    case "curtain": {
      const pipe = Math.min(clamp(d * 0.4, 10, 34), h * 0.1);
      const leaves = w > 1500 ? 2 : 1;
      const lw = w / leaves - (leaves > 1 ? 10 : 0);
      const n = near(lw, 118, 3, 40);
      const cloth: Look = { ...body, texture: o.texture === "none" && o.material === "fabric" ? "velvet" : body.texture };
      const drop = h - pipe * 1.35;
      for (let l = 0; l < leaves; l++) {
        const cx = leaves > 1 ? (l ? 1 : -1) * (w / 2 - lw / 2) : 0;
        drape("Tecido", lw, drop, d, n, [cx, 0, 0], cloth);
        // cadarços que amarram o pano no cano
        for (let i = 0; i < n; i++) add("Amarra", "rod", [7, pipe * 1.12, pipe * 1.35], [cx - lw / 2 + (lw * (i + 0.5)) / n, 0, drop], { color: "#d8cfbd", material: "fabric", texture: "canvas" }, { detail: true });
      }
      add("Cano", "rod", [w, pipe, pipe], [0, 0, h - pipe * 1.1], IRON);
      fit = `${leaves > 1 ? "duas folhas, " : ""}${n * leaves} pregas franzidas`;
      break;
    }

    case "pedestal": {
      const foot = clamp(h * 0.06, 4, 40);
      const gap = clamp(Math.min(w, d) * 0.05, 1, 18);
      const top = Math.min(18, h * 0.15);
      const n = upTo(h - foot - top, 900);
      const ph = (h - foot - top) / n;
      // recuo no pé e fresta embaixo do tampo: a linha de sombra separa os volumes
      box("Pé recuado", [w - gap * 4, d - gap * 4, foot], [0, 0, 0], BLACK);
      for (let i = 0; i < n; i++) box("Caixa", [w - gap, d - gap, ph - 3], [0, 0, foot + ph * i], tone(0));
      box("Miolo", [w - gap * 3, d - gap * 3, h - foot - 2], [0, 0, foot], BLACK, { detail: true });
      box("Tampo", [w, d, top], [0, 0, h - top], board());
      fit = `${plural(n, "caixa", "caixas")} de ${mm(ph)} com tampo solto`;
      break;
    }

    case "tunnel": {
      const side = Math.min(t, w / 2 - 1, h - 1);
      const rib = Math.min(18, d / 4);
      const n = upTo(d, 300) + 1;
      const [iw, ih] = [w / 2 - side, h - side];
      const arch: P2[] = [[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0], [iw + 1, 0], [iw + 1, ih + 1], [-iw - 1, ih + 1], [-iw - 1, 0]];
      for (const y of spread(n, d, rib)) poly("Arco", "front", arch, rib, [0, y, 0], PLY);
      const skin = side * 0.55;
      for (const k of [-1, 1]) box("Lateral", [skin, d - 2, ih], [k * (iw + skin / 2), 0, 0], board());
      box("Teto", [iw * 2 + skin * 2, d - 2, skin], [0, 0, ih], board());
      fit = `${n} arcos, vão livre de ${mm(iw * 2)} × ${mm(ih)}`;
      break;
    }

    case "obstacle": {
      const cap = Math.min(12, h * 0.1);
      const inset = Math.min(w, d) * 0.03;
      box("Bloco", [w - inset * 2, d - inset * 2, h - cap * 2], [0, 0, cap], { ...body, texture: o.texture === "none" ? "hazard" : o.texture });
      for (const z of [0, h - cap]) box("Tampa", [w, d, cap], [0, 0, z], PLY);
      fit = `bloco zebrado com tampas de ${mm(cap)}`;
      break;
    }

    case "tree": {
      // árvore de cenário: silhuetas recortadas em compensado, em planos separados
      const t9 = Math.min(12, d * 0.06, w * 0.05);
      const bark: Look = { color: "#6b5140", material: "matte", texture: "paint", ply: true };
      const ground = Math.min(15, h * 0.03);
      const n = clamp(Math.round(h / 260) + 2, 4, 9);
      const blob = (rx: number, rz: number, lobes: number): P2[] => {
        const ph = rnd() * 6.28;
        const size = Array.from({ length: lobes }, () => 0.7 + rnd() * 0.3);
        const wide = Array.from({ length: lobes }, () => 0.6 + rnd() * 0.8);
        const sum = wide.reduce((a, b) => a + b, 0);
        const from = wide.map((_, i) => wide.slice(0, i).reduce((a, b) => a + b, 0) / sum);
        return Array.from({ length: lobes * 7 }, (_, i) => {
          const k = Math.floor(i / 7);
          const f = (i % 7) / 7;
          const a = (from[k] + (f * wide[k]) / sum) * Math.PI * 2 + ph;
          const q = (size[k] * (1 - f) + size[(k + 1) % lobes] * f) * (0.86 + 0.14 * Math.sin(f * Math.PI) ** 0.6);
          return [Math.cos(a) * rx * q, Math.sin(a) * rz * q] as P2;
        });
      };
      poly("Base", "plan", blob(w * 0.34, d * 0.34, 9), ground, [0, 0, 0], { color: "#5d6b45", material: "matte", texture: "paint", ply: true });
      const tw = w * 0.07;
      const trunk: P2[] = [[-tw * 1.9, 0], [-tw * 1.0, h * 0.06], [-tw * 0.8, h * 0.24], [-w * 0.2, h * 0.5], [-w * 0.17, h * 0.52], [-tw * 0.35, h * 0.36], [-tw * 0.5, h * 0.72], [tw * 0.3, h * 0.72], [tw * 0.6, h * 0.42], [w * 0.2, h * 0.56], [w * 0.22, h * 0.53], [tw * 0.95, h * 0.3], [tw * 0.9, h * 0.08], [tw * 2.1, 0]];
      poly("Tronco", "front", trunk, t9 * 1.4, [0, 0, ground], bark);
      poly("Esquadro do tronco", "side", [[-d * 0.26, 0], [-d * 0.05, h * 0.06], [-d * 0.03, h * 0.4], [d * 0.03, h * 0.4], [d * 0.05, h * 0.06], [d * 0.26, 0]], t9 * 1.4, [0, 0, ground], bark);
      // cada copa num plano: as de trás maiores e mais escuras
      for (let i = 0; i < n; i++) {
        const back = i / (n - 1);
        const side = i === 0 ? 0 : i % 2 ? -1 : 1;
        const rx = w * (i === 0 ? 0.4 : 0.27 - back * 0.07);
        const rz = Math.min(h * (i === 0 ? 0.25 : 0.17 - back * 0.04), rx * 1.25);
        const x = side * (w / 2 - rx) * (0.98 - back * 0.45);
        const z = clamp(h * (i === 0 ? 0.72 : 0.5 + ((i * 0.37) % 0.42)), h * 0.34 + rz, h - rz);
        poly("Copa", "front", blob(rx, rz, 7 + (i % 3)), t9, [x, -d * 0.3 + back * d * 0.62, z], { ...tone(-0.3 + back * 0.42), ply: true });
      }
      poly("Copa atravessada", "side", blob(d * 0.46, h * 0.2, 8), t9, [0, 0, h * 0.64], { ...tone(-0.18), ply: true });
      add("Copa alta", "poly", [w * 0.4, t9, h * 0.2], [0, 0, h * 0.9], { ...tone(0.02), ply: true }, { face: "front", points: topped(blob(w * 0.21, h * 0.1, 7), h * 0.1) });
      fit = `${n + 2} copas recortadas em planos separados`;
      break;
    }

    case "rock": {
      const long = Math.max(w, d);
      const n = clamp(Math.round(long / Math.min(w, d)), 1, 6);
      const alongX = w >= d;
      for (let i = 0; i < n; i++) {
        const c = -long / 2 + (long * (i + 0.5)) / n;
        const hh = n === 1 || i === Math.floor(n / 2) ? h : h * (0.5 + rnd() * 0.4);
        const cell = long / n;
        const span = n === 1 ? cell : cell * 1.0;
        const size: P3 = alongX ? [span, d, hh] : [w, span, hh];
        add("Pedra", "mesh", size, alongX ? [c, 0, 0] : [0, c, 0], { ...tone(rnd() * 0.16 - 0.08), texture: o.texture === "none" ? "stone" : o.texture }, stone(rnd, size));
      }
      fit = `${plural(n, "bloco esculpido", "blocos esculpidos")}, sem dois iguais`;
      break;
    }

    case "building": {
      // sobrado colonial de cenário: fachada vazada, cunhais, telha capa e canal, fundo aberto
      const wall = Math.min(12, d * 0.08);
      const eave = Math.min(26, w * 0.05, d * 0.1);
      const roof = clamp(d * 0.34, h * 0.08, h * 0.24);
      const [bw, bd, bh] = [w - eave * 2, d - eave * 2, h - roof];
      const front = bd / 2;
      // a casa cresce como casa: pé-direito e janelas acompanham, e só depois entra mais um andar
      const floors = near(bh, Math.max(290, bh * 0.4), 1, 6);
      const fh = bh / floors;
      const cols = near(bw, Math.max(150, fh * 0.62), 1, 9) | 1;
      const cw = bw / cols;
      const trim: Look = { color: "#2f5a72", material: "matte", texture: "paint" };
      const ow = Math.min(cw * 0.48, fh * 0.34);
      const holes: P2[][] = [];
      const ring = Math.min(11, ow * 0.16);
      const mid = (cols - 1) / 2;
      let windows = 0;
      for (let f = 0; f < floors; f++) cells(cols, bw).forEach((x, i) => {
        const door = f === 0 && i === mid;
        const oh = door ? fh * 0.74 : fh * 0.5;
        const z = f * fh + (door ? 0 : fh * 0.28);
        const lo = door ? Math.max(z, 1) : z;
        holes.push(shift(arched(ow, oh), x, lo));
        // guarnição em volta do vão
        const outer = arched(ow + ring * 2, oh + ring);
        poly("Guarnição", "front", outer, 4, [x, front + 2, lo], trim, { holes: [shift(arched(ow, oh), 0, door ? 0.5 : ring * 0.4)], detail: true });
        const leaf: Look = { ...trim, color: door ? "#5a2e22" : "#dfe6e4" };
        poly(door ? "Porta" : "Vidraça", "front", arched(ow, oh), 3, [x, front - wall - 1.5, lo], door ? leaf : { color: "#39474f", material: "plastic", texture: "none" }, { detail: true });
        if (door) for (const k of [-1, 1]) for (const p of [0.12, 0.5]) box("Almofada", [ow * 0.34, 3, oh * 0.28], [x + k * ow * 0.23, front - wall + 1.5, lo + oh * p], { ...leaf, color: shade(leaf.color, 0.08) }, { detail: true });
        else {
          windows++;
          box("Caixilho", [ow * 0.05, 4, oh], [x, front - wall + 1, lo], leaf, { detail: true });
          for (const p of [0.33, 0.66]) box("Caixilho", [ow, 4, ow * 0.045], [x, front - wall + 1, lo + oh * p], leaf, { detail: true });
          box("Peitoril", [ow + ring * 3, 9, ring * 0.8], [x, front + 4.5, lo - ring * 0.8], trim, { detail: true });
        }
      });
      const outline: P2[] = [[-bw / 2, 0], [bw / 2, 0], [bw / 2, bh], [-bw / 2, bh]];
      poly("Fachada", "front", outline, wall, [0, front - wall / 2, 0], board(0, true), { holes });
      for (const k of [-1, 1]) {
        poly("Empena", "side", [[-bd / 2, 0], [bd / 2 - wall, 0], [bd / 2 - wall, bh], [0, bh + roof * 0.86], [-bd / 2, bh]], wall, [k * (bw / 2 - wall / 2), 0, 0], board());
        box("Cunhal", [Math.min(22, cw * 0.14), 5, bh], [k * (bw / 2 - Math.min(11, cw * 0.07)), front + 2.5, 0], trim, { detail: true });
      }
      box("Barrado", [bw, 3, Math.min(60, fh * 0.18)], [0, front + 1.5, 0], trim, { detail: true });
      box("Cimalha", [bw + eave, eave * 0.7, Math.min(16, fh * 0.06)], [0, front + eave * 0.35, bh - Math.min(16, fh * 0.06)], { ...trim, color: "#efe9dc" });
      for (let f = 1; f < floors; f++) box("Friso", [bw, 5, Math.min(9, fh * 0.03)], [0, front + 2.5, fh * f], trim, { detail: true });
      for (let f = 1; f <= floors; f++) box("Travamento", [bw - wall * 2, wall, Math.min(40, fh * 0.14)], [0, -bd / 2 + wall / 2, fh * f - Math.min(40, fh * 0.14)], PLY);
      const tile = clamp(w / 14, 14, 42);
      const rows = near(w, tile, 4, 60);
      const tw = w / rows;
      for (const k of [-1, 1]) {
        poly("Água do telhado", "side", k > 0 ? [[0, h - tw * 0.6 - 8], [0, h - tw * 0.6], [d / 2, bh + 6], [d / 2, bh]] : [[0, h - tw * 0.6 - 8], [0, h - tw * 0.6], [-d / 2, bh + 6], [-d / 2, bh]], w, [0, 0, 0], PLY);
        for (const x of cells(rows, w)) bar("Telha", [x, k * tw * 0.2, h - tw * 0.55], [x, k * (d / 2 - tw * 0.18), bh + 6 + tw * 0.1], tw * 0.86, { color: shade("#a5573c", [-0.16, -0.06, 0.03, 0.12][Math.floor(rnd() * 4)]), material: "matte", texture: "clay" }, { detail: true });
      }
      add("Cumeeira", "rod", [w, tw * 1.05, tw * 1.05], [0, 0, h - tw * 1.05], { color: "#94492f", material: "matte", texture: "clay" }, { detail: true });
      fit = `${plural(floors, "andar", "andares")}, porta e ${plural(windows, "janela", "janelas")}`;
      break;
    }

    case "furniture": {
      // tampo de compensado sobre cavaletes
      const top = Math.min(18, h * 0.1);
      const beam = Math.min(45, h * 0.12, w / 8);
      const leg = Math.min(28, beam * 0.8, d / 8);
      const n = near(w, 750, 2, 8);
      const zb = h - top - beam;
      box("Tampo", [w, d, top], [0, 0, h - top], board());
      const splay = Math.min(w / n / 2.4, h * 0.2);
      for (const x of spread(n, w * 0.94, splay * 2)) {
        box("Travessa do cavalete", [beam * 0.8, d * 0.88, beam], [x, 0, zb], PINE);
        for (const y of [-1, 1]) {
          for (const k of [-1, 1]) poly("Perna", "front", [[k * splay, 0], [k * (splay - leg * 1.4), 0], [-k * leg * 0.1, zb + beam * 0.6], [k * leg * 1.1, zb + beam * 0.6]], leg, [x, y * (d * 0.38), 0], PINE);
          box("Trava", [splay * 1.2, leg * 0.6, leg * 1.3], [x, y * (d * 0.38 - leg * 0.8), h * 0.26], PINE);
        }
      }
      fit = `tampo sobre ${n} cavaletes`;
      break;
    }

    case "decor": {
      // engrenagem de compensado em duas camadas, com raios vazados, presa num berço
      const r = Math.min(w, h * 0.9) / 2;
      const thick = Math.min(d * 0.16, r * 0.24, 24);
      const teeth = near(Math.PI * r * 2, 62, 10, 40);
      const zc = h - r;
      const gear = (k: number, tn: number): P2[] => Array.from({ length: tn }, (_, i) => ([[0.06, 0.845], [0.2, 0.96], [0.25, 1], [0.5, 1], [0.55, 0.96], [0.69, 0.845]] as const).map(([f, q]) => {
        const a = ((i + f) / tn) * Math.PI * 2 + 0.05;
        return [Math.cos(a) * r * k * q, Math.sin(a) * r * k * q] as P2;
      })).flat();
      const arms = clamp(Math.round(r / 45), 4, 8);
      const cuts: P2[][] = Array.from({ length: arms }, (_, i) => {
        const [a0, a1] = [((i + 0.14) / arms) * Math.PI * 2, ((i + 0.86) / arms) * Math.PI * 2];
        const arc = (q: number, from: number, to: number) => Array.from({ length: 7 }, (_, j) => { const a = from + ((to - from) * j) / 6; return [Math.cos(a) * r * q, Math.sin(a) * r * q] as P2; });
        return [...arc(0.68, a0, a1), ...arc(0.3, a1 - 0.12, a0 + 0.12)];
      });
      poly("Engrenagem", "front", gear(1, teeth), thick, [0, thick / 2, zc], board(), { holes: cuts });
      poly("Reforço", "front", disc(r * 0.24, 32), thick * 0.8, [0, thick * 1.4, zc], PLY);
      poly("Aro", "front", disc(r * 0.79, 48), thick * 0.5, [0, -thick * 0.25, zc], PLY, { holes: [disc(r * 0.68, 48)] });
      for (let i = 0; i < arms; i++) {
        const a = ((i + 0.5) / arms) * Math.PI * 2;
        poly("Parafuso", "front", disc(r * 0.025 + 1.5, 6), 4, [Math.cos(a) * r * 0.17, thick * 1.8 + 2, zc + Math.sin(a) * r * 0.17], STEEL, { detail: true });
      }
      poly("Eixo", "front", disc(r * 0.075, 20), Math.min(d * 0.6, thick * 4), [0, 0, zc], STEEL);
      const base = Math.min(18, h * 0.06);
      box("Base", [w * 0.8, d, base], [0, 0, 0], PLY);
      for (const k of [-1, 1]) poly("Mancal", "front", [[-w * 0.24, 0], [w * 0.24, 0], [r * 0.14, zc - base + r * 0.12], [-r * 0.14, zc - base + r * 0.12]], Math.min(12, d * 0.08), [0, k * Math.min(d * 0.32, thick * 2.6), base], PLY);
      fit = `engrenagem de ${teeth} dentes e ${arms} raios`;
      break;
    }

    case "box": {
      if (Math.min(w, d, h) < 120) {
        box("Bloco", [w, d, h], [0, 0, 0], board());
        fit = "bloco único";
        break;
      }
      // case de estrada: painel laminado, perfil de alumínio, cantos, fechos e alças
      const wheels = h > 420;
      const z0 = wheels ? Math.min(110, h * 0.16) : 0;
      const lip = 3; // os fechos ficam por cima do perfil
      const ch = h - z0;
      const e = clamp(Math.min(w, d, ch) * 0.075, 9, 30);
      const sink = e * 0.22 + 3;
      const cut = z0 + ch * 0.7;
      const panel: Look = o.material === "matte" || o.material === "plastic" ? { ...body, material: "plastic", texture: o.texture === "none" ? "paint" : o.texture } : body;
      box("Caixa", [w - sink * 2, d - sink * 2, cut - z0 - sink], [0, 0, z0 + sink], panel);
      box("Tampa", [w - sink * 2, d - sink * 2, h - cut - sink], [0, 0, cut], panel);
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const [a, b] of [[z0, cut - 1.5], [cut + 1.5, h]]) box("Perfil em pé", [e, e, b - a], [x * (w / 2 - e / 2 - lip), y * (d / 2 - e / 2 - lip), a], STEEL);
      for (const [z, eh] of [[z0, e], [cut - e * 0.8, e * 0.8 - 1.5], [cut + 1.5, e * 0.8], [h - e, e]]) for (const k of [-1, 1]) {
        box("Perfil longo", [w - e * 2, e * 0.9, eh], [0, k * (d / 2 - e * 0.45 - lip - 0.6), z], STEEL);
        box("Perfil lateral", [e * 0.9, d - e * 2, eh], [k * (w / 2 - e * 0.45 - lip - 0.6), 0, z], STEEL);
      }
      const c = e * 2.3;
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [z0, h - c]) add("Canto", "ball", [c, c, c], [x * (w / 2 - c / 2), y * (d / 2 - c / 2), z], { ...STEEL, color: "#8b9096" }, { detail: true });
      const latches = near(w, 380, 1, 6);
      const ls = Math.min(74, w / latches / 2.4, ch * 0.3);
      for (const x of latches > 1 ? spread(latches, w * 0.66, ls) : [0]) for (const k of [-1, 1]) {
        box("Fecho borboleta", [ls, 3, ls], [x, k * (d / 2 - 2.2), cut - ls / 2], { ...STEEL, color: "#c7cbd0" }, { detail: true });
        poly("Borboleta", "front", [[-ls * 0.3, -ls * 0.1], [-ls * 0.3, ls * 0.1], [0, ls * 0.04], [ls * 0.3, ls * 0.1], [ls * 0.3, -ls * 0.1], [0, -ls * 0.04]], 2, [x, k * (d / 2 - 0.6), cut], IRON, { detail: true });
      }
      const hs = Math.min(120, d * 0.4);
      for (const k of [-1, 1]) {
        box("Alça", [3, hs, hs * 0.72], [k * (w / 2 - sink), 0, z0 + ch * 0.22], { ...STEEL, color: "#c7cbd0" }, { detail: true });
        bar("Pegador", [k * (w / 2 - 5), -hs * 0.34, z0 + ch * 0.22 + hs * 0.36], [k * (w / 2 - 5), hs * 0.34, z0 + ch * 0.22 + hs * 0.36], 8, IRON, { detail: true });
      }
      if (wheels) for (const x of [-1, 1]) for (const y of [-1, 1]) {
        const at: P2 = [x * (w / 2 - z0 * 0.8), y * (d / 2 - z0 * 0.8)];
        box("Garfo do rodízio", [z0 * 0.42, z0 * 0.6, z0 * 0.5], [at[0], at[1], z0 * 0.5], STEEL, { detail: true });
        add("Rodízio", "rod", [z0 * 0.26, z0 * 0.86, z0 * 0.86], [at[0], at[1], 0], { color: "#2b4a6b", material: "plastic", texture: "none" });
      }
      fit = `case com ${plural(latches * 2, "fecho", "fechos")}, alças${wheels ? " e quatro rodízios" : ""}`;
      break;
    }

    case "cylinder": {
      if (h < 60) {
        add("Disco", "cyl", [w, d, h], [0, 0, 0], board(), { sides: 64 });
        fit = "disco";
        break;
      }
      // tambor cênico: pele curvada sobre discos de compensado
      const n = upTo(h, 450) + 1;
      const rib = Math.min(18, h * 0.08);
      const lip = Math.min(w, d) * 0.02;
      for (const z of spread(n, h, rib)) add("Disco", "cyl", [w, d, rib], [0, 0, z + h / 2 - rib / 2], { ...board(), texture: body.texture }, { sides: 64 });
      const seg = (h - rib * n) / (n - 1);
      for (let i = 0; i < n - 1; i++) add("Pele", "cyl", [w - lip * 2, d - lip * 2, seg], [0, 0, rib + (seg + rib) * i], tone(-0.03), { sides: 64 });
      for (let i = 0; i < 6; i++) for (let k = 0; k < n - 1; k++) {
        const a = (i / 6) * Math.PI * 2;
        add("Parafuso", "ball", [7, 7, 7], [Math.cos(a) * (w / 2 - lip - 2), Math.sin(a) * (d / 2 - lip - 2), rib + (seg + rib) * k + Math.min(22, seg * 0.12)], STEEL, { detail: true });
      }
      fit = `tambor com ${n} discos e ${plural(n - 1, "pele curvada", "peles curvadas")}`;
      break;
    }

    case "sphere": {
      // esfera fatiada: discos de compensado com espaço entre eles
      const n = clamp(Math.round(h / 24), 7, 30);
      const cell = h / n;
      const ts = cell * 0.62;
      for (let i = 0; i < n; i++) {
        const z = cell * i + (i / (n - 1)) * (cell - ts);
        const q = Math.sin(Math.acos(clamp(1 - (2 * (z + ts / 2)) / h, -1, 1)));
        add("Fatia", "cyl", [w * q, d * q, ts], [0, 0, z], board(), { sides: 56 });
      }
      add("Miolo", "cyl", [w * 0.3, d * 0.3, h * 0.94], [0, 0, h * 0.03], BLACK, { sides: 24 });
      fit = `${n} fatias de ${mm(ts)}`;
      break;
    }

    case "prism": {
      // periacto: prisma de teatro que gira e mostra um cenário em cada face
      const e = Math.min(18, h * 0.06, w * 0.08);
      const roll = h > 500 ? 60 : 0;
      const tri = (k: number): P2[] => [[0, (d / 2) * k], [(w / 2) * k, (-d / 2) * k], [(-w / 2) * k, (-d / 2) * k]];
      const ring = tri(1);
      const c: P2 = [0, -d / 6];
      for (const z of [roll, h - e]) poly("Triângulo", "plan", ring, e, [0, 0, z], PLY);
      const inner = ring.map(([x, y]) => [c[0] + (x - c[0]) * 0.9, c[1] + (y - c[1]) * 0.9] as P2);
      const faces: Look[] = [tone(0), { ...tone(0), color: "#e9e1d0" }, tone(-0.45)];
      inner.forEach((a, i) => {
        const b = inner[(i + 1) % 3];
        const pull = (q: P2, k: number): P2 => [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k];
        poly("Face", "plan", [a, b, pull(b, 0.93), pull(a, 0.93)], h - e * 2 - roll, [0, 0, e + roll], faces[i]);
        add("Montante", "cyl", [e * 0.9, e * 0.9, h - e * 2 - roll], [a[0] * 0.92, c[1] + (a[1] - c[1]) * 0.96, e + roll], PINE, { sides: 12 });
      });
      if (roll) for (const q of inner) add("Rodízio", "rod", [18, roll * 0.9, roll * 0.96], [q[0] * 0.8, c[1] + (q[1] - c[1]) * 0.8, 0], { color: "#2b4a6b", material: "plastic", texture: "none" });
      fit = `periacto de três faces${roll ? " sobre rodízios" : ""}`;
      break;
    }

    case "tube": {
      const wall = Math.min(t, w * 0.3, d * 0.3);
      const n = upTo(h, 1200);
      const kraft: Look = o.material === "metal" ? body : { ...body, texture: o.texture === "none" ? "card" : o.texture };
      for (let i = 0; i < n; i++) add("Trecho", "cyl", [w, d, h / n - (i < n - 1 ? 2 : 0)], [0, 0, (h * i) / n], kraft, { wall, sides: 56 });
      fit = `${plural(n, "trecho", "trechos")} de ${mm(h / n)}, parede de ${mm(wall)}`;
      break;
    }

    case "truss": {
      // treliça de alumínio de quatro banzos, com diagonais que acompanham a altura
      const dia = clamp(Math.min(w, d) * 0.15, 6, 50);
      const thin = dia * 0.42;
      const plateT = Math.min(10, h * 0.04);
      const [x1, y1] = [w / 2 - dia / 2, d / 2 - dia / 2];
      const corners: P2[] = [[-x1, y1], [x1, y1], [x1, -y1], [-x1, -y1]];
      for (const z of [0, h - plateT]) box("Chapa de união", [w, d, plateT], [0, 0, z], { ...STEEL, color: "#c3c7cc" });
      for (const [x, y] of corners) add("Banzo", "cyl", [dia, dia, h - plateT * 2], [x, y, plateT], STEEL, { sides: 20 });
      const n = near(h, Math.max(w, d) * 0.95, 2, 40);
      const step = (h - plateT * 2 - dia) / n;
      for (let i = 0; i < n; i++) corners.forEach((a, k) => {
        const b = corners[(k + 1) % 4];
        const [p, q] = (i + k) % 2 ? [a, b] : [b, a];
        const z = plateT + dia / 2 + step * i;
        bar("Diagonal", [p[0], p[1], z], [q[0], q[1], z + step], thin, STEEL);
      });
      fit = `treliça com ${n * 4} diagonais`;
      break;
    }

    case "screen": {
      const n = upTo(w, 1000);
      const { deep, y, low, e } = screenFrame(w, d, h);
      const tube = Math.min(34, deep * 0.6);
      box("Tela", [w - e * 2, 3, h - low - e * 2], [0, y + deep * 0.3, low + e], { ...body, texture: o.texture === "none" ? "canvas" : o.texture });
      for (const z of [low, h - e]) box("Borda preta", [w, 4, e], [0, y + deep * 0.3 + 0.6, z], BLACK);
      for (const k of [-1, 1]) box("Borda preta", [e, 4, h - low - e * 2], [k * (w / 2 - e / 2), y + deep * 0.3 + 0.6, low + e], BLACK);
      for (const x of spread(n + 1, w, tube)) add("Montante", "cyl", [tube, tube, h - 4], [x, y - deep * 0.15, 0], STEEL, { sides: 16 });
      for (const z of [low, h - tube]) add("Travessa", "rod", [w, tube, tube], [0, y - deep * 0.15, z], STEEL);
      drape("Saia", w * 0.99, low + 4, Math.min(deep * 0.5, 34), near(w, 105, 4, 60), [0, y + deep * 0.24, 0], { color: "#17171a", material: "fabric", texture: "velvet" });
      if (d >= 200) for (const x of spread(n + 1, w, tube)) bar("Escora", [x, y - deep * 0.2, h * 0.5], [x, -d / 2 + tube, tube / 2], tube * 0.8, STEEL);
      fit = `${plural(n, "vão", "vãos")} de tela a ${mm(low)} do chão, com saia preta`;
      break;
    }

    case "speaker": {
      const stand = h > w * 3;
      const ch = stand ? Math.min(w * 1.75, h * 0.42) : h;
      const z = h - ch;
      const cw = stand ? w * 0.86 : w;
      const cd = stand ? d * 0.8 : d;
      // gabinete com o fundo mais estreito, como caixa de PA
      const plan: P2[] = [[-cw / 2, cd / 2 - 8], [-cw / 2 + 8, cd / 2 - 1], [cw / 2 - 8, cd / 2 - 1], [cw / 2, cd / 2 - 8], [cw * 0.36, -cd / 2], [-cw * 0.36, -cd / 2]];
      poly("Gabinete", "plan", plan, ch, [0, 0, z], { ...body, texture: o.texture === "none" ? "stone" : o.texture });
      const n = near(ch, cw * 1.7, 1, 4);
      for (let i = 0; i < n; i++) {
        const cell = ch / n;
        const zc = z + cell * i;
        const s = Math.min(cw, cell * 0.8);
        box("Tela frontal", [cw * 0.88, 2, cell * 0.88], [0, cd / 2 - 0.5, zc + cell * 0.06], { color: "#3a3c40", material: "metal", texture: "grille" }, { detail: true });
        poly("Corneta", "front", shift(arched(s * 0.5, cell * 0.2, 0.05), 0, 0), 2.4, [0, cd / 2, zc + cell * 0.68], IRON, { detail: true });
        poly("Aro do falante", "front", disc(s * 0.36, 40), 2.4, [0, cd / 2, zc + cell * 0.35], { ...IRON, color: "#2c2e32" }, { holes: [disc(s * 0.33, 40)], detail: true });
        box("Plaqueta", [s * 0.16, 1.4, s * 0.035], [0, cd / 2 + 0.6, zc + cell * 0.075], { ...STEEL, color: "#d7dade" }, { detail: true });
      }
      if (stand) {
        const pole = Math.min(36, w * 0.1);
        add("Haste", "cyl", [pole, pole, z * 0.62], [0, 0, z * 0.38], { ...IRON, color: "#3b3d42" }, { sides: 20 });
        add("Tubo de baixo", "cyl", [pole * 1.3, pole * 1.3, z * 0.5], [0, 0, z * 0.1], IRON, { sides: 20 });
        add("Colar", "cyl", [pole * 2, pole * 2, pole * 1.2], [0, 0, z * 0.5], IRON, { sides: 20 });
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
          const [c, sn] = [Math.cos(a), Math.sin(a)];
          const [rx, ry] = [w / 2 - pole * 0.4, d / 2 - pole * 0.4];
          bar("Perna", [c * pole * 0.7, sn * pole * 0.7, z * 0.46], [c * rx, sn * ry, pole * 0.31], pole * 0.62, IRON);
          bar("Trava da perna", [c * pole * 0.6, sn * pole * 0.6, z * 0.13], [c * rx * 0.62, sn * ry * 0.62, z * 0.19], pole * 0.42, IRON);
        }
      }
      fit = `${plural(n, "via dupla", "vias duplas")}${stand ? " em tripé" : ", direto no chão"}`;
      break;
    }

    default:
      box("Volume", [w, d, h], [0, 0, 0], body);
  }
  return { parts, fit };
}

/** encosta o ponto mais alto do contorno na altura pedida */
function topped(points: P2[], top: number): P2[] {
  const lift = top - Math.max(...points.map((p) => p[1]));
  return points.map(([x, y]) => [x, y + lift]);
}

/** pedra talhada: um bloco cortado por planos ao acaso, com faces grandes e arestas vivas */
function stone(rnd: () => number, [w, d, h]: P3): Pick<PiecePart, "verts" | "tris"> {
  const planes: [number, number, number, number][] = [[0, 0, -1, 0.42]];
  const N = 15;
  for (let i = 0; i < N; i++) {
    // direções bem espalhadas, com um desvio que muda de pedra para pedra
    const z = 0.96 - (i / (N - 1)) * 1.35 + (rnd() - 0.5) * 0.16;
    const a = i * 2.39996 + rnd() * 0.9;
    const q = Math.sqrt(Math.max(0, 1 - z * z));
    const v = [Math.cos(a) * q, Math.sin(a) * q, z];
    const len = Math.hypot(...v);
    planes.push([v[0] / len, v[1] / len, v[2] / len, 0.8 + rnd() * 0.24]);
  }
  const verts: [number, number, number][] = [];
  const on: number[][] = planes.map(() => []);
  for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) for (let k = j + 1; k < planes.length; k++) {
    const [a, b, c] = [planes[i], planes[j], planes[k]];
    const x = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const [bc, ca, ab] = [x(b, c), x(c, a), x(a, b)];
    const det = a[0] * bc[0] + a[1] * bc[1] + a[2] * bc[2];
    if (Math.abs(det) < 1e-6) continue;
    const p = [0, 1, 2].map((m) => (a[3] * bc[m] + b[3] * ca[m] + c[3] * ab[m]) / det) as [number, number, number];
    if (planes.some((q) => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] > q[3] + 1e-6)) continue;
    const id = verts.push(p) - 1;
    for (const m of [i, j, k]) on[m].push(id);
  }
  const tris: [number, number, number][] = [];
  planes.forEach((pl, m) => {
    const ids = on[m];
    if (ids.length < 3) return;
    const c = [0, 1, 2].map((i) => ids.reduce((q, id) => q + verts[id][i], 0) / ids.length);
    const u = [0, 1, 2].map((i) => verts[ids[0]][i] - c[i]);
    const v = [pl[1] * u[2] - pl[2] * u[1], pl[2] * u[0] - pl[0] * u[2], pl[0] * u[1] - pl[1] * u[0]];
    const angle = (id: number) => {
      const q = [0, 1, 2].map((i) => verts[id][i] - c[i]);
      return Math.atan2(q[0] * v[0] + q[1] * v[1] + q[2] * v[2], q[0] * u[0] + q[1] * u[1] + q[2] * u[2]);
    };
    const loop = [...ids].sort((a, b) => angle(a) - angle(b));
    for (let i = 1; i < loop.length - 1; i++) tris.push([loop[0], loop[i], loop[i + 1]]);
  });
  const size = [w, d, h];
  for (const i of [0, 1, 2]) {
    const lo = Math.min(...verts.map((v) => v[i]));
    const span = Math.max(...verts.map((v) => v[i])) - lo;
    for (const v of verts) v[i] = ((v[i] - lo) / span - (i < 2 ? 0.5 : 0)) * size[i];
  }
  return { verts, tris };
}

/* ------------------------------------------------------------------ */
/*                     desenho em duas dimensões                      */
/* ------------------------------------------------------------------ */

const circle = (rx: number, ry: number, n: number): P2[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * rx, Math.sin((i / n) * Math.PI * 2) * ry]);

/** faces da parte, no eixo do objeto; `detailed` só muda a quantidade de lados do que é redondo */
export function partFaces(p: PiecePart, detailed = false): P3[][] {
  const [w, d, h] = p.size;
  const a = ((p.yaw ?? 0) * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const put = (x: number, y: number, z: number): P3 => [p.at[0] + x * c - y * s, p.at[1] + x * s + y * c, p.at[2] + z];
  /** liga dois contornos com a mesma quantidade de pontos */
  const loft = (lo: P3[], hi: P3[]) => [lo, hi, ...lo.map((q, i) => [q, lo[(i + 1) % lo.length], hi[(i + 1) % lo.length], hi[i]])];
  const n = detailed ? 24 : 12;
  if (p.shape === "mesh") return p.tris!.map((f) => f.map((i) => put(...(p.verts![i] as [number, number, number]))));
  if (p.shape === "poly") {
    const at = (u: number, v: number, k: number) => (p.face === "plan" ? put(u, v, k * h) : p.face === "front" ? put(u, (k - 0.5) * d, v) : put((k - 0.5) * w, u, v));
    return loft(p.points!.map(([u, v]) => at(u, v, 0)), p.points!.map(([u, v]) => at(u, v, 1)));
  }
  if (p.shape === "bar") {
    const [a0, b0] = p.ends!;
    const dir = [0, 1, 2].map((i) => b0[i] - a0[i]);
    const len = Math.hypot(...dir) || 1;
    const [x, y, z] = dir.map((v) => v / len);
    const u = Math.abs(z) < 0.9 ? [y, -x, 0] : [0, z, -y];
    const ul = Math.hypot(...u);
    const [ux, uy, uz] = u.map((v) => v / ul);
    const v = [y * uz - z * uy, z * ux - x * uz, x * uy - y * ux];
    const ring = (q: P3) => circle(w / 2, w / 2, 8).map(([m, k]) => put(q[0] + ux * m + v[0] * k, q[1] + uy * m + v[1] * k, q[2] + uz * m + v[2] * k));
    return loft(ring(a0), ring(b0));
  }
  if (p.shape === "rod") return loft(circle(d / 2, h / 2, 8).map(([y, z]) => put(-w / 2, y, z + h / 2)), circle(d / 2, h / 2, 8).map(([y, z]) => put(w / 2, y, z + h / 2)));
  if (p.shape === "ball") {
    const rows = 7;
    const ring = (i: number) => {
      const f = (i / rows) * Math.PI;
      return circle((Math.sin(f) * w) / 2, (Math.sin(f) * d) / 2, n).map(([x, y]) => put(x, y, h / 2 - (Math.cos(f) * h) / 2));
    };
    return Array.from({ length: rows }, (_, i) => loft(ring(i), ring(i + 1)).slice(2)).flat();
  }
  const base: P2[] = p.shape === "box" ? [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] : circle(w / 2, d / 2, p.sides ? Math.min(p.sides, n) : n);
  const k = p.shape === "box" ? 1 : Math.max(p.taper ?? 1, 0.001);
  return loft(base.map(([x, y]) => put(x, y, 0)), base.map(([x, y]) => put(x * k, y * k, h)));
}

function hull(pts: P2[]): P2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: P2[]) => {
    const out: P2[] = [];
    for (const q of list) {
      while (out.length > 1 && (out.at(-1)![0] - out.at(-2)![0]) * (q[1] - out.at(-2)![1]) - (out.at(-1)![1] - out.at(-2)![1]) * (q[0] - out.at(-2)![0]) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half(p.reverse())];
}

export interface Drawn {
  points: P2[];
  color: string;
  /** traço aberto (tecido), com esta espessura */
  line?: number;
}

/** contornos vistos de cima, do mais baixo para o mais alto */
export function topView(parts: PiecePart[]): Drawn[] {
  return parts
    .map((p) => {
      if (p.plan) return { points: p.plan.map(([x, y]) => [p.at[0] + x, p.at[1] + y] as P2), color: p.color, line: Math.max(6, p.size[1] * 0.14), z: p.at[2] + p.size[2] };
      const plan = p.shape === "poly" && p.face === "plan";
      const pts = plan ? p.points!.map(([x, y]) => [p.at[0] + x, p.at[1] + y] as P2) : hull(partFaces(p, true).flat().map((q) => [q[0], q[1]] as P2));
      return { points: pts, color: p.color, z: p.at[2] + (p.face === "side" || p.face === "front" ? Math.max(...p.points!.map((q) => q[1])) : p.size[2]) };
    })
    .sort((a, b) => a.z - b.z);
}

/* ------------------------------------------------------------------ */
/*                           lista de corte                           */
/* ------------------------------------------------------------------ */

export interface CutRow {
  name: string;
  qty: number;
  /** da maior para a menor; em barra redonda, comprimento e diâmetro */
  size: [number, number, number];
  material: MaterialKind;
}

/** partes iguais somadas, da maior para a menor */
export function cutList(parts: PiecePart[]): CutRow[] {
  const rows = new Map<string, CutRow>();
  for (const p of parts) {
    if (p.detail) continue;
    const size = (p.shape === "bar" ? [Math.hypot(...[0, 1, 2].map((i) => p.ends![1][i] - p.ends![0][i])), p.size[0], p.size[0]] : [...p.size]).map((v) => Math.round(v * 10) / 10).sort((a, b) => b - a) as [number, number, number];
    const key = [p.name, p.material, ...size].join("|");
    const hit = rows.get(key);
    if (hit) hit.qty++;
    else rows.set(key, { name: p.name, qty: 1, size, material: p.material });
  }
  return [...rows.values()].sort((a, b) => b.size[0] * b.size[1] - a.size[0] * a.size[1]);
}

/** tipos que a espessura muda de verdade */
export const THICKNESS_LABEL: Partial<Record<StageObjectKind, string>> = {
  divider: "Espessura",
  tube: "Parede",
  tunnel: "Lateral",
  stairs: "Altura do degrau",
};

/** Desenho de uma peça do elenco: o da peça do palco de onde ela veio ou, sem isso, caixa (objeto) e painel (cenário móvel). */
export type CastPiece = Pick<StageObject, "kind" | "thickness" | "material" | "texture"> & { /** mantém a mesma pedra, por exemplo */ id?: string };
const CAST_BOX: CastPiece = { kind: "box", thickness: 20, material: "matte", texture: "none" };
const CAST_PANEL: CastPiece = { kind: "panel", thickness: 20, material: "matte", texture: "none" };
export const castPiece = (participantKind: string, source?: CastPiece | null): CastPiece => source ?? (participantKind === "object" ? CAST_BOX : CAST_PANEL);

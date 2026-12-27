/**
 * Peças que se ajustam ao tamanho. Cada objeto do palco vira uma lista de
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

export interface PiecePart {
  name: string;
  /** `cyl` fica em pé; `rod` deita ao longo de x; `poly` é um contorno com espessura */
  shape: "box" | "cyl" | "rod" | "ball" | "poly" | "mesh";
  size: P3;
  /** centro na planta e altura da base */
  at: P3;
  color: string;
  material: MaterialKind;
  texture: TextureKind;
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

const PINE = { color: "#c9a26b", material: "wood", texture: "wood" } as const;
const STEEL = { color: "#64748b", material: "metal", texture: "none" } as const;
const BLACK = { color: "#1f2937", material: "matte", texture: "none" } as const;

/** a biblioteca procedural usa ripas e chapas de medida comum, em mm */
const SHEET = 1200;
const SLAT = 40;

export function buildPiece(o: PieceInput): Piece {
  const w = Math.max(1, o.w * o.scale);
  const d = Math.max(1, o.d * o.scale);
  const h = Math.max(1, o.h * o.scale);
  const t = Math.max(1, o.thickness * o.scale);
  const body = { color: o.color, material: o.material, texture: o.texture };
  const tone = (k: number) => ({ ...body, color: shade(o.color, k) });
  const parts: PiecePart[] = [];
  type Look = { color: string; material: MaterialKind; texture: TextureKind };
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
  const disc = (r: number, n = 20): P2[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
  let fit = "";

  // pequeno demais para ter partes
  const whole = ["floor", "plate", "sphere", "cylinder"].includes(o.kind);
  if (!whole && (Math.min(w, h) < 20 || d < 4)) {
    box("Volume", [w, d, h], [0, 0, 0], body);
    return { parts, fit: "volume simples: pequeno demais para ter partes" };
  }

  switch (o.kind) {
    case "floor":
    case "plate": {
      const nx = upTo(w, 500);
      const ny = upTo(d, 500);
      const gap = Math.min(2, w / nx / 20);
      cells(nx, w).forEach((x, i) => cells(ny, d).forEach((y, j) => box("Placa", [w / nx - gap, d / ny - gap, h], [x, y, 0], tone((i + j) % 2 ? -0.05 : 0))));
      fit = `${plural(nx * ny, "placa", "placas")} de ${mm(w / nx)} × ${mm(d / ny)}`;
      break;
    }

    case "platform": {
      const nx = upTo(w, SHEET);
      const ny = upTo(d, SHEET);
      const deck = h < 40 ? h : clamp(h * 0.12, 10, 18);
      const gap = Math.min(2, w / 100);
      for (const x of cells(nx, w)) for (const y of cells(ny, d)) box("Tampo", [w / nx - gap, d / ny - gap, deck], [x, y, h - deck], body);
      const low = h - deck;
      if (low > 0) {
        const bar = Math.min(18, w / 6, d / 6);
        const inset = Math.min(8, bar / 2);
        const fw = w - inset * 2;
        const fd = d - inset * 2;
        const frame = low <= 140 ? low : 90;
        const z = low - frame;
        for (const s of [-1, 1]) {
          box("Travessa longa", [fw, bar, frame], [0, s * (fd / 2 - bar / 2), z], PINE);
          box("Travessa lateral", [bar, fd - bar * 2, frame], [s * (fw / 2 - bar / 2), 0, z], PINE);
        }
        const ribs = upTo(fw, 400) - 1;
        for (let i = 1; i <= ribs; i++) box("Reforço", [bar, fd - bar * 2, frame * 0.8], [-fw / 2 + (fw * i) / (ribs + 1), 0, low - frame * 0.8], PINE);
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
      poly("Piso da rampa", "side", [[-d / 2, h], [d / 2, 0], [end, 0], [-d / 2, h - cover]], w, [0, 0, 0], body);
      const ribs = upTo(w, 350) + 1;
      const y0 = -d / 2 + back;
      if (end - y0 > 5) for (const x of spread(ribs, w, back)) poly("Apoio lateral", "side", [[y0, at(y0) - cover], [end, 0], [y0, 0]], back, [x, 0, 0], tone(-0.25));
      box("Fundo", [w, back, h - cover], [0, -d / 2 + back / 2, 0], tone(-0.25));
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
        box("Piso do degrau", [w, run, tread], [0, d / 2 - run * (i + 0.5), rise * (i + 1) - tread], body);
        box("Espelho", [w - plank * 2, plank, rise - tread], [0, front + plank / 2, rise * i], tone(-0.12));
        box("Fita da borda", [w * 0.96, Math.min(14, run / 5), 0.8], [0, d / 2 - run * i - Math.min(14, run / 5), rise * (i + 1) - 0.4], { ...BLACK, color: "#facc15" }, { detail: true });
      }
      for (const x of spread(sides, w, plank)) poly("Lateral recortada", "side", outline, plank, [x, 0, 0], tone(-0.3));
      box("Fundo", [w, plank, h - tread], [0, -d / 2 + plank / 2, 0], tone(-0.3));
      fit = `${n} degraus de ${mm(rise)} de altura e ${mm(run)} de piso`;
      break;
    }

    case "wall": {
      const n = upTo(w, 920);
      const mw = w / n;
      if (d < 12) {
        for (const x of cells(n, w)) box("Chapa", [mw - 1, d, h], [x, 0, 0], body);
        fit = plural(n, "chapa", "chapas");
        break;
      }
      const face = clamp(d * 0.25, 4, 10);
      const depth = Math.min(d - face - 2, SLAT);
      const y = d / 2 - 2 - face - depth / 2;
      const s = Math.min(SLAT, mw / 6, h / 6);
      const rails = upTo(h, 800) + 1;
      for (const x of cells(n, w)) {
        box("Chapa", [mw - 1, face, h], [x, d / 2 - 2 - face / 2, 0], body);
        for (const k of [-1, 1]) box("Montante", [s, depth, h], [x + k * (mw / 2 - s / 2 - 0.5), y, 0], PINE);
        for (const z of spread(rails, h, s)) box("Travessa", [mw - s * 2 - 1, depth, s], [x, y, z + h / 2 - s / 2], PINE);
      }
      const base = Math.min(70, h * 0.12);
      box("Rodapé", [w, 2, base], [0, d / 2 - 1, 0], tone(-0.3));
      box("Moldura", [w, 2, base * 0.4], [0, d / 2 - 1, h - base * 0.4], tone(-0.18));
      // com profundidade sobrando, a parede ganha pés para parar em pé sozinha
      const room = y - depth / 2 + d / 2;
      if (room > 90) for (const x of spread(n + 1, w, 18)) poly("Mão francesa", "side", [[y - depth / 2, Math.min(h * 0.7, room * 2)], [y - depth / 2, 0], [-d / 2, 0], [-d / 2, 30]], 18, [x, 0, 0], PINE);
      fit = `${plural(n, "módulo", "módulos")} de ${mm(mw)}${room > 90 ? `, com ${n + 1} apoios atrás` : ", sem apoio próprio"}`;
      break;
    }

    case "panel": {
      const n = upTo(w, 1000);
      const mw = w / n;
      const e = Math.min(25, mw / 8, h / 8);
      const board = Math.max(2, d * 0.4);
      const rows = upTo(h, 1000);
      const deep = Math.min(d, 40);
      const y = d / 2 - deep / 2;
      for (const x of cells(n, w)) {
        box("Lona", [mw - e * 2, Math.min(board, deep), h - e * 2], [x, y, e], body);
        box("Faixa", [mw - e * 2, 1, h * 0.14], [x, y + Math.min(board, deep) / 2, e], tone(-0.28), { detail: true });
        for (const k of [-1, 1]) {
          box("Perfil vertical", [e, deep, h], [x + k * (mw / 2 - e / 2), y, 0], STEEL);
          box("Perfil horizontal", [mw - e * 2, deep, e], [x, y, k < 0 ? 0 : h - e], STEEL);
        }
        for (let i = 1; i < rows; i++) box("Perfil horizontal", [mw - e * 2, deep * 0.3, e], [x, y - deep * 0.35, (h * i) / rows - e / 2], STEEL);
      }
      if (d >= 150) for (const x of spread(n + 1, w, 40)) box("Pé", [40, d - deep, 20], [x, -deep / 2, 0], STEEL);
      fit = `${plural(n, "quadro", "quadros")} de ${mm(mw)}${d >= 150 ? `, com ${n + 1} pés` : ""}`;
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
      const e = Math.min(30, len / 7, h / 8);
      const rails = upTo(h, 600) + 1;
      cells(n, w).forEach((x, i) => {
        const a = i % 2 ? yaw : -yaw;
        const [cs, sn] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
        for (const k of [-1, 1]) box("Montante", [e, thick, h], [x + k * (len / 2 - e / 2) * cs, k * (len / 2 - e / 2) * sn, 0], PINE, { yaw: a });
        for (const z of spread(rails, h, e)) box("Travessa", [len - e * 2, thick, e], [x, 0, z + h / 2 - e / 2], PINE, { yaw: a });
        box("Tecido", [len - e * 2, thick * 0.3, h - e], [x, 0, e / 2], tone(i % 2 ? -0.08 : 0), { yaw: a });
      });
      fit = `biombo de ${n} folhas${yaw > 3 ? `, dobradas a ${Math.round(yaw)}°` : ", aberto e reto"}`;
      break;
    }

    case "curtain": {
      const rod = Math.min(clamp(d * 0.5, 10, 30), h * 0.1);
      const leaves = w > 1500 ? 2 : 1;
      const cloth = Math.min(5, d * 0.2);
      const lw = w / leaves - (leaves > 1 ? 15 : 0);
      const n = near(lw, 110, 3, 60);
      const amp = Math.max(0, d / 2 - cloth);
      for (let l = 0; l < leaves; l++) {
        const cx = leaves > 1 ? (l ? 1 : -1) * (w / 2 - lw / 2) : 0;
        const steps = n * 8;
        // a segunda volta traz o avesso do tecido
        const wave = (side: number): P2[] => Array.from({ length: steps + 1 }, (_, i) => [-lw / 2 + (lw * i) / steps, Math.sin((i / 8) * Math.PI * 2) * amp + (side * cloth) / 2]);
        poly("Tecido", "plan", [...wave(-1), ...wave(1).reverse()], h - rod, [cx, 0, 0], body);
        for (let i = 0; i < n; i++) add("Argola", "rod", [6, rod * 1.0, rod], [cx - lw / 2 + (lw * (i + 0.5)) / n, 0, h - rod], { ...STEEL, color: "#d4a017" }, { detail: true });
      }
      add("Varão", "rod", [w, rod * 0.45, rod * 0.45], [0, 0, h - rod * 0.725], STEEL);
      fit = `${leaves > 1 ? "duas folhas, " : ""}${n * leaves} pregas`;
      break;
    }

    case "pedestal": {
      const base = clamp(h * 0.12, 6, 80);
      const cap = clamp(h * 0.08, 5, 50);
      const inset = clamp(Math.min(w, d) * 0.09, 2, 45);
      const sh = h - base - cap;
      box("Base", [w, d, base], [0, 0, 0], tone(-0.12));
      box("Coluna", [w - inset * 2, d - inset * 2, sh], [0, 0, base], body);
      box("Tampo", [w, d, cap], [0, 0, h - cap], tone(0.1));
      const [fw, fd] = [w - inset * 2, d - inset * 2];
      const rows = near(sh, 450, 1, 6);
      const e = Math.min(14, fw / 8, sh / 8);
      for (let r = 0; r < rows; r++) {
        const cell = sh / rows;
        for (const k of [-1, 1]) {
          box("Almofada", [fw - e * 4, inset * 0.35, cell - e * 3], [0, k * (fd / 2 + inset * 0.17), base + cell * r + e * 1.5], tone(-0.07), { detail: true });
          box("Almofada", [inset * 0.35, fd - e * 4, cell - e * 3], [k * (fw / 2 + inset * 0.17), 0, base + cell * r + e * 1.5], tone(-0.07), { detail: true });
        }
      }
      fit = `coluna de ${mm(sh)} com ${plural(rows, "almofada por lado", "almofadas por lado")}`;
      break;
    }

    case "tunnel": {
      const side = Math.min(t, w / 2 - 1, h - 1);
      const rib = Math.min(18, d / 4);
      const n = upTo(d, 300) + 1;
      const [iw, ih] = [w / 2 - side, h - side];
      const arch: P2[] = [[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0], [iw, 0], [iw, ih], [-iw, ih], [-iw, 0]];
      for (const y of spread(n, d, rib)) poly("Arco", "front", arch, rib, [0, y, 0], tone(-0.3));
      const skin = side * 0.55;
      for (const k of [-1, 1]) box("Lateral", [skin, d, ih], [k * (iw + skin / 2), 0, 0], body);
      box("Teto", [iw * 2 + skin * 2, d, skin], [0, 0, ih], tone(0.12));
      fit = `${n} arcos, vão livre de ${mm(iw * 2)} × ${mm(ih)}`;
      break;
    }

    case "obstacle": {
      const n = near(h, 45, 3, 15) | 1;
      const cut = Math.min(w, d) * 0.05;
      for (let i = 0; i < n; i++) box("Faixa", [w - (i % 2 ? cut : 0), d - (i % 2 ? cut : 0), h / n], [0, 0, (h * i) / n], i % 2 ? { ...body, color: "#f8fafc" } : body);
      fit = `${n} faixas de sinalização`;
      break;
    }

    case "tree": {
      const n = near(h * 0.72, w * 0.42 + 60, 2, 7);
      const trunk = Math.min(w, d) * 0.16;
      const bark = { color: "#7c4a21", material: "wood", texture: "wood" } as const;
      const foot = Math.min(20, h * 0.05);
      box("Pé em cruz", [w * 0.6, trunk * 0.8, foot], [0, 0, 0], bark);
      box("Pé em cruz", [trunk * 0.8, d * 0.6, foot], [0, 0, 0], bark);
      add("Tronco", "cyl", [trunk, trunk, h * 0.5], [0, 0, foot], bark, { taper: 0.7, sides: 8 });
      const z0 = h * 0.24;
      const step = (h - z0) / (n + 0.6);
      for (let i = 0; i < n; i++) {
        const k = 1 - (i / n) * 0.72;
        add("Copa", "cyl", [w * k, d * k, step * 1.6], [0, 0, z0 + step * i], tone(i % 2 ? 0.12 : -0.08), { taper: i === n - 1 ? 0 : 0.18, sides: 9, yaw: Math.abs(w - d) < w * 0.02 ? i * 23 : 0 });
      }
      fit = `copa de ${n} andares`;
      break;
    }

    case "rock": {
      const rnd = seeded(o.id);
      const long = Math.max(w, d);
      const n = clamp(Math.round(long / Math.min(w, d)), 1, 6);
      const alongX = w >= d;
      for (let i = 0; i < n; i++) {
        const c = -long / 2 + (long * (i + 0.5)) / n;
        const hh = n === 1 || i === Math.floor(n / 2) ? h : h * (0.5 + rnd() * 0.4);
        const cell = long / n;
        const span = n === 1 ? cell : cell * 1.0;
        const size: P3 = alongX ? [span, d, hh] : [w, span, hh];
        const m = stone(rnd, size);
        add("Pedra", "mesh", size, alongX ? [c, 0, 0] : [0, c, 0], tone(rnd() * 0.2 - 0.1), m);
      }
      fit = `${plural(n, "bloco esculpido", "blocos esculpidos")}, sem dois iguais`;
      break;
    }

    case "building": {
      const roof = clamp(h * 0.24, 1, w * 0.6);
      const eave = Math.min(20, w * 0.05, d * 0.05);
      const [bw, bd, bh] = [w - eave * 2, d - eave * 2, h - roof];
      box("Paredes", [bw, bd, bh], [0, 0, 0], body);
      poly("Telhado", "front", [[-w / 2, 0], [w / 2, 0], [0, roof]], d, [0, 0, bh], { color: "#b4412f", material: "matte", texture: "stripes" });
      const floors = near(bh, 270, 1, 8);
      const fh = bh / floors;
      const glass = { color: "#fde68a", material: "emissive", texture: "none" } as const;
      const out = Math.min(4, eave * 0.8);
      const cols = near(bw, 170, 1, 12);
      const colsD = near(bd, 170, 1, 12);
      const door = { h: Math.min(fh * 0.72, 210), w: Math.min(bw * 0.28, 110) };
      box("Porta", [door.w, out, door.h], [0, bd / 2 + out / 2, 0], { ...BLACK, color: "#5b3418" }, { detail: true });
      let windows = 0;
      for (let f = 0; f < floors; f++) {
        const [ww, wh, z] = [Math.min(80, (bw / cols) * 0.5), Math.min(100, fh * 0.42), fh * f + fh * 0.38];
        for (const x of cells(cols, bw)) for (const k of [-1, 1]) {
          if (k === 1 && f === 0 && Math.abs(x) < door.w / 2 + ww / 2 + 8) continue;
          box("Janela", [ww, out, wh], [x, k * (bd / 2 + out / 2), z], glass, { detail: true });
          windows++;
        }
        for (const y of cells(colsD, bd)) for (const k of [-1, 1]) box("Janela", [out, Math.min(80, (bd / colsD) * 0.5), wh], [k * (bw / 2 + out / 2), y, z], glass, { detail: true }), windows++;
        if (f) box("Friso", [bw + out * 2, bd + out * 2, Math.min(12, fh * 0.05)], [0, 0, fh * f], tone(-0.25), { detail: true });
      }
      fit = `${plural(floors, "andar", "andares")} e ${plural(windows, "janela", "janelas")}`;
      break;
    }

    case "furniture": {
      const top = Math.min(25, h * 0.12);
      const leg = Math.min(clamp(h * 0.09, 20, 60), w / 4, d / 4);
      const nx = upTo(w, 1200) + 1;
      box("Tampo", [w, d, top], [0, 0, h - top], body);
      const inset = Math.min(15, w * 0.03, d * 0.03);
      const [fw, fd] = [w - inset * 2, d - inset * 2];
      for (const x of spread(nx, fw, leg)) for (const k of [-1, 1]) box("Pé", [leg, leg, h - top], [x, k * (fd / 2 - leg / 2), 0], tone(-0.2));
      const apron = Math.min(70, h * 0.16);
      for (const k of [-1, 1]) {
        box("Saia longa", [fw - leg * 2, leg * 0.4, apron], [0, k * (fd / 2 - leg / 2), h - top - apron], tone(-0.1));
        box("Saia curta", [leg * 0.4, fd - leg * 2, apron], [k * (fw / 2 - leg / 2), 0, h - top - apron], tone(-0.1));
      }
      if (h > 550) for (const k of [-1, 1]) box("Trava", [leg * 0.5, fd - leg * 2, leg * 0.7], [k * (fw / 2 - leg / 2), 0, h * 0.2], tone(-0.2));
      fit = `${nx * 2} pés de ${mm(leg)}${h > 550 ? ", com travas" : ""}`;
      break;
    }

    case "decor": {
      const dia = Math.min(w, h * 0.72);
      const thick = Math.min(d * 0.4, dia * 0.25);
      const teeth = near(Math.PI * dia, 60, 8, 36);
      const base = Math.min(20, h * 0.07);
      add("Base", "cyl", [w * 0.7, d * 0.9, base], [0, 0, 0], STEEL);
      const pole = Math.min(w * 0.1, d * 0.5);
      add("Haste", "cyl", [pole, pole, h - dia * 0.9 - base], [0, 0, base], STEEL, { sides: 12 });
      const r = dia / 2;
      const rim: P2[] = Array.from({ length: teeth * 4 }, (_, i) => {
        const a = ((i + 0.5) / (teeth * 4)) * Math.PI * 2;
        const q = i % 4 < 2 ? r : r * 0.86;
        return [Math.cos(a) * q, Math.sin(a) * q];
      });
      poly("Engrenagem", "front", rim, thick, [0, 0, h - r], body);
      poly("Cubo", "front", disc(r * 0.55), thick * 1.25, [0, 0, h - r], tone(-0.25));
      poly("Eixo", "front", disc(r * 0.2, 12), thick * 1.5, [0, 0, h - r], { ...STEEL, color: "#e2e8f0" });
      fit = `engrenagem de ${teeth} dentes`;
      break;
    }

    case "box": {
      if (Math.min(w, d, h) < 80) {
        box("Bloco", [w, d, h], [0, 0, 0], body);
        fit = "bloco único";
        break;
      }
      const e = clamp(Math.min(w, d, h) * 0.1, 10, 45);
      const sink = e * 0.3;
      const slats = near(h - e * 2, 110, 1, 20);
      const sh = (h - e * 2) / slats;
      for (let i = 0; i < slats; i++) box("Ripa em volta", [w - sink * 2, d - sink * 2, sh - 1.5], [0, 0, e + sh * i], tone(i % 2 ? 0.06 : -0.04));
      box("Fundo", [w - sink * 2, d - sink * 2, e], [0, 0, 0], tone(-0.1));
      box("Tampa", [w - sink * 2, d - sink * 2, e - sink], [0, 0, h - e], tone(0.08));
      for (const x of [-1, 1]) for (const y of [-1, 1]) box("Canto", [e, e, h], [x * (w / 2 - e / 2), y * (d / 2 - e / 2), 0], tone(-0.28));
      for (const k of [-1, 1]) for (const z of [0, h - e]) {
        box("Quadro longo", [w - e * 2, e, e], [0, k * (d / 2 - e / 2), z], tone(-0.2));
        box("Quadro lateral", [e, d - e * 2, e], [k * (w / 2 - e / 2), 0, z], tone(-0.2));
      }
      fit = `caixa com ${plural(slats, "fileira", "fileiras")} de ripas`;
      break;
    }

    case "cylinder": {
      const n = h < 60 ? 0 : near(h, 200, 1, 12) + 1;
      const inset = n ? Math.min(w, d) * 0.03 : 0;
      const rim = n ? Math.min(6, h * 0.02) : 0;
      add("Corpo", "cyl", [w - inset * 2, d - inset * 2, h - rim * 2], [0, 0, rim], body, { sides: 40 });
      const ring = Math.min(18, h * 0.06);
      if (n) for (const z of spread(n, h, ring)) add("Aro", "cyl", [w, d, ring], [0, 0, z + h / 2 - ring / 2], tone(-0.25), { sides: 40, wall: inset * 2 });
      fit = n ? `tambor com ${n} aros` : "disco";
      break;
    }

    case "sphere": {
      const foot = Math.min(w, d, h) * 0.08;
      add("Esfera", "ball", [w, d, h], [0, 0, 0], body);
      add("Apoio", "cyl", [w * 0.5, d * 0.5, foot], [0, 0, 0], tone(-0.35), { sides: 32 });
      fit = "esfera com apoio";
      break;
    }

    case "prism": {
      const tri = (k: number): P2[] => [[0, (d / 2) * k], [(w / 2) * k, (-d / 2) * k], [(-w / 2) * k, (-d / 2) * k]];
      const e = Math.min(15, h * 0.08);
      const n = near(h, 300, 1, 10) + 1;
      poly("Corpo", "plan", tri(0.94), h - e, [0, 0, e / 2], body);
      for (const z of spread(n, h, e)) poly("Friso", "plan", tri(1), e, [0, 0, z + h / 2 - e / 2], tone(-0.25));
      fit = `${n} frisos`;
      break;
    }

    case "tube": {
      const wall = Math.min(t, w * 0.3, d * 0.3);
      const n = upTo(h, 600);
      const flange = Math.min(16, h * 0.05);
      for (let i = 0; i < n; i++) add("Trecho", "cyl", [w * 0.9, d * 0.9, h / n - (n === 1 ? 2 : 1)], [0, 0, (h * i) / n + 0.5], body, { wall, sides: 32 });
      for (const z of spread(n + 1, h, flange)) add("Flange", "cyl", [w, d, flange], [0, 0, z + h / 2 - flange / 2], tone(-0.25), { wall: wall + w * 0.05, sides: 32 });
      fit = `${plural(n, "trecho", "trechos")} e ${n + 1} flanges`;
      break;
    }

    case "screen": {
      const n = upTo(w, 1000);
      const deep = Math.min(d, 60);
      const y = d / 2 - deep / 2;
      const low = h * 0.3;
      const e = Math.min(18, w / 20);
      box("Saia preta", [w, deep, low], [0, y, 0], BLACK);
      for (const x of cells(n, w)) box("Módulo da tela", [w / n - 1, deep * 0.5, h - low - e], [x, y, low], { ...body, texture: "none" });
      for (const k of [-1, 1]) box("Moldura", [e, deep, h - low], [k * (w / 2 - e / 2), y, low], BLACK);
      box("Moldura", [w, deep, e], [0, y, h - e], BLACK);
      if (d >= 200) for (const x of spread(n + 1, w, 40)) poly("Apoio", "side", [[y - deep / 2, h * 0.45], [y - deep / 2, 0], [-d / 2, 0], [-d / 2, 30]], 40, [x, 0, 0], STEEL);
      fit = `${plural(n, "módulo", "módulos")} de tela a ${mm(low)} do chão`;
      break;
    }

    case "speaker": {
      const stand = h > w * 3;
      const ch = stand ? Math.min(w * 1.7, h * 0.45) : h;
      const z = h - ch;
      const cw = stand ? w * 0.85 : w;
      const cd = stand ? d * 0.75 : d;
      if (stand) {
        const foot = Math.min(30, h * 0.03);
        add("Base", "cyl", [w, d, foot], [0, 0, 0], BLACK, { sides: 28 });
        add("Haste", "cyl", [w * 0.12, w * 0.12, z - foot], [0, 0, foot], STEEL, { sides: 14 });
      }
      box("Caixa", [cw, cd * 0.94, ch], [0, -cd * 0.03, z], body);
      const n = near(ch, cw * 0.95, 1, 4);
      for (let i = 0; i < n; i++) {
        const r = Math.min(cw * 0.4, (ch / n) * 0.42) * (i === n - 1 && n > 1 ? 0.6 : 1);
        const zc = z + (ch * (i + 0.5)) / n;
        poly("Alto-falante", "front", disc(r), cd * 0.03, [0, cd * 0.455, zc], { ...STEEL, color: "#94a3b8" }, { detail: true });
        poly("Cone", "front", disc(r * 0.8), cd * 0.05, [0, cd * 0.465, zc], BLACK, { detail: true });
      }
      fit = `${plural(n, "alto-falante", "alto-falantes")}${stand ? " em pedestal" : ", direto no chão"}`;
      break;
    }

    default:
      box("Volume", [w, d, h], [0, 0, 0], body);
  }
  return { parts, fit };
}

/** pedra: icosaedro dividido, com cada ponto empurrado ao acaso e ajustado à medida */
function stone(rnd: () => number, [w, d, h]: P3): Pick<PiecePart, "verts" | "tris"> {
  const g = (1 + Math.sqrt(5)) / 2;
  const verts: [number, number, number][] = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
  let tris: [number, number, number][] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const seen = new Map<string, number>();
  const mid = (a: number, b: number) => {
    const k = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (!seen.has(k)) seen.set(k, verts.push([0, 1, 2].map((i) => (verts[a][i] + verts[b][i]) / 2) as [number, number, number]) - 1);
    return seen.get(k)!;
  };
  tris = tris.flatMap(([a, b, c]) => {
    const [x, y, z] = [mid(a, b), mid(b, c), mid(c, a)];
    return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]] as [number, number, number][];
  });
  const out = verts.map((v) => {
    const k = (0.78 + rnd() * 0.44) / Math.hypot(...v);
    return [v[0] * k, v[1] * k, Math.max(-0.45, v[2] * k)] as [number, number, number];
  });
  const size = [w, d, h];
  for (const i of [0, 1, 2]) {
    const lo = Math.min(...out.map((v) => v[i]));
    const span = Math.max(...out.map((v) => v[i])) - lo;
    for (const v of out) v[i] = ((v[i] - lo) / span - (i < 2 ? 0.5 : 0)) * size[i];
  }
  return { verts: out, tris };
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
}

/** contornos vistos de cima, do mais baixo para o mais alto */
export function topView(parts: PiecePart[]): Drawn[] {
  return parts
    .map((p) => {
      const plan = p.shape === "poly" && p.face === "plan";
      const pts = plan ? p.points!.map(([x, y]) => [p.at[0] + x, p.at[1] + y] as P2) : hull(partFaces(p, true).flat().map((q) => [q[0], q[1]] as P2));
      return { points: pts, color: p.color, z: p.at[2] + (p.face === "side" || p.face === "front" ? Math.max(...p.points!.map((q) => q[1])) : p.size[2]) };
    })
    .sort((a, b) => a.z - b.z);
}

/** vista isométrica, com as faces já na ordem de pintura e sombreadas */
export function isoView(parts: PiecePart[]): { faces: Drawn[]; box: [number, number, number, number] } {
  const flat = ([x, y, z]: P3): P2 => [(x - y) * 0.87, (x + y) / 2 - z];
  const list: (Drawn & { z: number })[] = [];
  for (const p of parts) {
    const faces = partFaces(p);
    const all = faces.flat();
    const mid = [0, 1, 2].map((i) => all.reduce((s, q) => s + q[i], 0) / all.length);
    const depth = mid[0] + mid[1] + mid[2] * 0.9;
    for (const f of faces) {
      // normal pela soma de Newell: serve para contorno que não é convexo
      const nrm = [0, 0, 0];
      f.forEach((q, i) => {
        const r = f[(i + 1) % f.length];
        nrm[0] += (q[1] - r[1]) * (q[2] + r[2]);
        nrm[1] += (q[2] - r[2]) * (q[0] + r[0]);
        nrm[2] += (q[0] - r[0]) * (q[1] + r[1]);
      });
      const len = Math.hypot(nrm[0], nrm[1], nrm[2]);
      if (len < 1e-6) continue;
      const c = [0, 1, 2].map((i) => f.reduce((s, q) => s + q[i], 0) / f.length);
      // vale o lado que aponta para fora da parte
      const out = nrm.reduce((s, v, i) => s + v * (c[i] - mid[i]), 0) < 0 ? -1 : 1;
      const [nx, ny, nz] = nrm.map((v) => (v * out) / len);
      if (nx + ny + nz * 1.2 <= 0.01 && p.face !== "plan") continue;
      const light = nz * 0.12 - Math.max(0, nx) * 0.34 - Math.max(0, ny) * 0.16;
      list.push({ points: f.map(flat), color: shade(p.color, clamp(light, -0.5, 0.2)), z: depth + (c[0] + c[1] + c[2] * 0.9) * 0.5 });
    }
  }
  list.sort((a, b) => a.z - b.z);
  const xs = list.flatMap((f) => f.points.map((q) => q[0]));
  const ys = list.flatMap((f) => f.points.map((q) => q[1]));
  if (!xs.length) return { faces: [], box: [0, 0, 1, 1] };
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { faces: list, box: [x, y, Math.max(...xs) - x, Math.max(...ys) - y] };
}

/* ------------------------------------------------------------------ */
/*                           lista de corte                           */
/* ------------------------------------------------------------------ */

export interface CutRow {
  name: string;
  qty: number;
  /** da maior para a menor */
  size: [number, number, number];
  material: MaterialKind;
}

/** partes iguais somadas, da maior para a menor */
export function cutList(parts: PiecePart[]): CutRow[] {
  const rows = new Map<string, CutRow>();
  for (const p of parts) {
    if (p.detail) continue;
    const size = [...p.size].map((v) => Math.round(v * 10) / 10).sort((a, b) => b - a) as [number, number, number];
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
const CAST_BOX: CastPiece = { kind: "box", thickness: 20, material: "plastic", texture: "none" };
const CAST_PANEL: CastPiece = { kind: "panel", thickness: 20, material: "matte", texture: "none" };
export const castPiece = (participantKind: string, source?: CastPiece | null): CastPiece => source ?? (participantKind === "object" ? CAST_BOX : CAST_PANEL);

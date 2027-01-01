import type { NamedTone, Tone } from "@/features/thinklab/types";

/**
 * Cores do ThinkLab, tiradas dos temas da Stage UI (`lightScheme`/`darkScheme`).
 * Ficam em hex, e não em variável CSS, porque o mesmo desenho sai em arquivo.
 */
export type Theme = "light" | "dark";

export type ToneColors = {
  /** Contorno e linhas. */
  line: string;
  /** Preenchimento claro. */
  soft: string;
  /** Preenchimento cheio e o texto em cima dele. */
  solid: string;
  onSolid: string;
};

export const PAPER = {
  light: { paper: "#fdfcf9", ink: "#1d1712", muted: "#6b6358", rule: "#e6e1d8", dots: "#d9d3c7" },
  dark: { paper: "#1d1a17", ink: "#f0ebe2", muted: "#a89f91", rule: "#3a352f", dots: "#37322c" },
} as const;

export const NAMED_TONES: { id: NamedTone; label: string }[] = [
  { id: "ink", label: "Tinta" },
  { id: "red", label: "Vermelho" },
  { id: "blue", label: "Azul" },
  { id: "yellow", label: "Amarelo" },
  { id: "green", label: "Verde" },
  { id: "sky", label: "Céu" },
  { id: "gray", label: "Pedra" },
];

const TONES: Record<Theme, Record<NamedTone, ToneColors>> = {
  light: {
    ink: { line: "#1d1712", soft: "#f0ede6", solid: "#1d1712", onSolid: "#fdfcf9" },
    red: { line: "#cf2a2a", soft: "#fbe6e2", solid: "#cf2a2a", onSolid: "#fff8f6" },
    blue: { line: "#1e459f", soft: "#e3eaf8", solid: "#1e459f", onSolid: "#f7f9ff" },
    yellow: { line: "#b57a00", soft: "#fff1cc", solid: "#fabd32", onSolid: "#3a2705" },
    green: { line: "#4f7a2a", soft: "#e8f1de", solid: "#4f7a2a", onSolid: "#f7fbf2" },
    sky: { line: "#2c6e9e", soft: "#e0eff8", solid: "#2c6e9e", onSolid: "#f5fbff" },
    gray: { line: "#857b6a", soft: "#efebe2", solid: "#ded6c4", onSolid: "#3d372b" },
  },
  dark: {
    ink: { line: "#f0ebe2", soft: "#322d28", solid: "#f0ebe2", onSolid: "#1d1712" },
    red: { line: "#ef6a63", soft: "#432220", solid: "#ce3135", onSolid: "#fff5f3" },
    blue: { line: "#8aa7ec", soft: "#222e4b", solid: "#466bc2", onSolid: "#f7f9ff" },
    yellow: { line: "#fabd32", soft: "#43351a", solid: "#fabd32", onSolid: "#33240a" },
    green: { line: "#93c266", soft: "#2a3820", solid: "#507c30", onSolid: "#fbfff7" },
    sky: { line: "#6faed4", soft: "#1f3544", solid: "#35779f", onSolid: "#f5fbff" },
    gray: { line: "#a89c86", soft: "#34302a", solid: "#665c49", onSolid: "#f3ecdc" },
  },
};

/** Séries de gráfico, em ordem fixa. Vizinhas distinguíveis para daltônicos nos dois temas. */
export const SERIES: Record<Theme, string[]> = {
  light: ["#2f5bbf", "#e5a11a", "#2f93c4", "#cf2a2a", "#8a4fb0", "#5c8a2f"],
  dark: ["#5279d1", "#c08416", "#3f97bd", "#dc4040", "#9a62c4", "#6f9d43"],
};

const HEX = /^#[0-9a-f]{6}$/i;

export const isNamedTone = (v: unknown): v is NamedTone => typeof v === "string" && Object.prototype.hasOwnProperty.call(TONES.light, v);
export const isTone = (v: unknown): v is Tone => isNamedTone(v) || (typeof v === "string" && HEX.test(v));

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function mix(a: string, b: string, t: number) {
  const [x, y] = [channels(a), channels(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

export function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Refaz a cor a partir dos números: o que foi digitado nunca entra como texto no SVG. */
const cleanHex = (v: string) => `#${channels(v).map((c) => c.toString(16).padStart(2, "0")).join("")}`;

/** Cor da equipe → as mesmas quatro partes, com contorno legível no papel. */
function custom(hex: string, theme: Theme): ToneColors {
  const { paper, ink } = PAPER[theme];
  let line = hex;
  for (let i = 0; i < 8 && contrast(line, paper) < 3; i++) line = mix(line, ink, 0.18);
  const dark = "#1d1712";
  const light = "#fdfcf9";
  return { line, soft: mix(paper, hex, 0.16), solid: hex, onSolid: contrast(hex, dark) > contrast(hex, light) ? dark : light };
}

/** Valor que não é cor vira tinta. */
export const toneColors = (tone: Tone, theme: Theme): ToneColors => (isNamedTone(tone) ? TONES[theme][tone] : HEX.test(tone) ? custom(cleanHex(tone), theme) : TONES[theme].ink);

/** Cor em hex qualquer → a cor nomeada mais parecida (quadros antigos). */
export function nearestTone(hex: unknown): NamedTone {
  if (typeof hex !== "string" || !HEX.test(hex)) return "ink";
  const [r, g, b] = channels(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const s = max === 0 ? 0 : d / max;
  if (s < 0.12 || d < 0.05) return "ink";
  if (s < 0.45 && Math.abs(max - 0.45) < 0.3) return max < 0.45 ? "ink" : "gray";
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h < 20 || h >= 290) return "red";
  if (h < 70) return "yellow";
  if (h < 172) return "green";
  if (h < 212) return "sky";
  return "blue";
}

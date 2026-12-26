/**
 * Identidade Stage UI das fichas do QuickDoc, compartilhada pela folha HTML
 * (pré-visualização/impressão) e pelo PDF. Cores fixas do lightScheme
 * (@robostage/stageui/styles.css): a folha é sempre papel, em qualquer tema.
 * A cor de destaque escolhida pela equipe entra no lugar do vermelho da marca
 * (sombra dura do cabeçalho, números das seções, caixas marcadas, destaque).
 */
import { asset } from "@/lib/assets";

export type RGB = [number, number, number];

export const STAGE = {
  paper: "#fdfcf8", // base-100
  paper2: "#f5f2ea", // base-200
  line: "#e6e1d5", // base-300
  rule: "#cfc8bb", // linhas de escrever (um pouco mais forte que base-300)
  ink: "#2b241d", // base-content
  ink2: "#5d554b",
  muted: "#8a8275",
  night: "#2b241d", // stage-night
  accent: "#fabd32", // amarelo dos stickers
} as const;

export function hexToRgb(hex: string, fallback: RGB = [207, 42, 42]): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Texto legível sobre a cor de destaque (branco ou tinta), por luminância relativa (WCAG). */
export function onAccent(hex: string): string {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const contrastWhite = 1.05 / (L + 0.05);
  const [ir, ig, ib] = hexToRgb(STAGE.ink);
  const Li = 0.2126 * lin(ir) + 0.7152 * lin(ig) + 0.0722 * lin(ib);
  const contrastInk = (L + 0.05) / (Li + 0.05);
  return contrastWhite >= contrastInk ? "#ffffff" : STAGE.ink;
}

/**
 * Cor de destaque para TEXTO pequeno sobre branco (números das seções):
 * se a cor da equipe for clara (amarelo, por exemplo), escurece com a tinta.
 */
export function accentInk(hex: string): string {
  if (onAccent(hex) === "#ffffff") return hex;
  const a = hexToRgb(hex);
  const ink = hexToRgb(STAGE.ink);
  return `#${a.map((c, i) => Math.round(c * 0.45 + ink[i] * 0.55).toString(16).padStart(2, "0")).join("")}`;
}

/** Arquivos TTF (Latin-1) embutidos no PDF; a Roboto Mono também vai na folha HTML via @font-face. */
export const QD_FONT_FILES = {
  regular: asset("/fonts/quickdoc/Roboto-Regular.ttf"),
  bold: asset("/fonts/quickdoc/Roboto-Bold.ttf"),
  black: asset("/fonts/quickdoc/Roboto-Black.ttf"),
  blackItalic: asset("/fonts/quickdoc/Roboto-BlackItalic.ttf"),
  mono: asset("/fonts/quickdoc/RobotoMono-Bold.ttf"),
} as const;

export type QdFontKey = keyof typeof QD_FONT_FILES;
/** Fontes já em base64, prontas para o VFS do jsPDF. */
export type QdFonts = Record<QdFontKey, string>;

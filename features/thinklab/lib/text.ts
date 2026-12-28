import type { Look } from "@/features/thinklab/types";
import { GLYPH_WIDTHS } from "./glyph-widths";

/**
 * Medida e quebra de texto sem navegador: a caixa tem o mesmo tamanho no
 * editor, no servidor e no arquivo exportado.
 */
export type TextStyle = { size: number; bold?: boolean; look: Look };

export const LINE_HEIGHT = 1.28;

const widthsFor = (s: TextStyle) => (s.look === "hand" ? GLYPH_WIDTHS.h : s.bold ? GLYPH_WIDTHS.b : GLYPH_WIDTHS.r);

export function measure(text: string, style: TextStyle) {
  const widths = widthsFor(style);
  let sum = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c >= 32 && c < 127) sum += widths[c - 32];
    else if (c >= 160 && c < 256) sum += widths[c - 160 + 95];
    else if (c === 0x200d || (c >= 0xfe00 && c <= 0xfe0f)) sum += 0;
    else sum += c > 0x2e80 ? 118 : 60;
  }
  return (sum * style.size) / 100;
}

/** Quebra em linhas; palavra maior que a caixa é partida. */
export function wrapText(text: string, maxWidth: number, style: TextStyle): string[] {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (let word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next, style) <= maxWidth) {
        line = next;
        continue;
      }
      if (line) out.push(line);
      while (measure(word, style) > maxWidth && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && measure(word.slice(0, cut), style) > maxWidth) cut--;
        out.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      line = word;
    }
    out.push(line);
  }
  return out;
}

/** Corta com reticências para caber em `maxWidth`. */
export function fitText(text: string, maxWidth: number, style: TextStyle) {
  if (measure(text, style) <= maxWidth) return text;
  let cut = text.length;
  while (cut > 1 && measure(`${text.slice(0, cut)}…`, style) > maxWidth) cut--;
  return `${text.slice(0, cut).trimEnd()}…`;
}

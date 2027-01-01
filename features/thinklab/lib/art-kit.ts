import type { NamedTone, PackId } from "@/features/thinklab/types";
import { n } from "./svg";

/** Régua e compasso das ilustrações: tipos e traços que todas as peças usam. */
export type ArtColors = { ink: string; paper: string; a: string; aSoft: string; onA: string; b: string; bSoft: string; onB: string; metal: string };

export type ArtOption =
  | { id: string; label: string; type: "choice"; choices: { value: string; label: string }[]; default: string }
  | { id: string; label: string; type: "number"; min: number; max: number; default: number }
  | { id: string; label: string; type: "text"; max: number; default: string };

export type ArtValues = Record<string, number | string | boolean>;

export type ArtPiece = {
  id: string;
  label: string;
  /** Título da prateleira no painel. */
  group: string;
  /** Coleção. As de competição aparecem para quem tem a liga no perfil. Ausente = peças de robótica. */
  pack?: PackId;
  /** Nasce como adesivo: borda clara e sombra dura. */
  sticker?: boolean;
  /** Cores com que nasce. */
  tones?: [NamedTone, NamedTone];
  tags?: string;
  /** Tamanho da área de desenho, em unidades da peça. */
  w: number;
  h: number;
  options?: ArtOption[];
  draw: (c: ArtColors, o: ArtValues) => string;
};

export const L = (c: ArtColors) => `stroke="${c.ink}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;
export const p = (d: string, fill: string, c: ArtColors) => `<path d="${d}" fill="${fill}" ${L(c)}/>`;
export const line = (d: string, c: ArtColors) => `<path d="${d}" fill="none" ${L(c)}/>`;
export const dot = (x: number, y: number, r: number, fill: string, c?: ArtColors) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${c ? ` ${L(c)}` : ""}/>`;
export const box = (x: number, y: number, w: number, h: number, r = 3) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
/** Canto recortado: arredonda só o alto à esquerda e o baixo à direita. */
export const cut = (x: number, y: number, w: number, h: number, r = 10) =>
  `M${x + r} ${y}H${x + w - 2}Q${x + w} ${y} ${x + w} ${y + 2}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + 2}Q${x} ${y + h} ${x} ${y + h - 2}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

export function gearPath(cx: number, cy: number, r: number, teeth: number) {
  const inner = r * (1 - Math.min(0.2, 2.2 / teeth));
  const step = (Math.PI * 2) / teeth;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    const pts: [number, number][] = [
      [inner, a - step * 0.3],
      [r, a - step * 0.17],
      [r, a + step * 0.17],
      [inner, a + step * 0.3],
    ];
    d += pts.map(([rad, ang], k) => `${i || k ? "L" : "M"}${n(cx + Math.cos(ang) * rad)} ${n(cy + Math.sin(ang) * rad)}`).join("");
  }
  return `${d}Z`;
}

export const treads = (x: number, y: number, w: number, h: number, c: ArtColors) =>
  p(box(x, y, w, h, 4), c.ink, c) + [0.25, 0.5, 0.75].map((t) => `<path d="M${x + 2} ${n(y + h * t)}h${w - 4}" stroke="${c.metal}" stroke-width="1.6"/>`).join("");

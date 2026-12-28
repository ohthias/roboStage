import rough from "roughjs";
import type { Box, DrawItem, Item, LineItem, Look, ShapeItem, TextItem } from "@/features/thinklab/types";
import { artPiece, artValues } from "./art";
import { chartSvg } from "./chart-svg";
import { boardBounds, headAngle, lineGeometry, linePath, shapeDetail, shapePath, textBox } from "./geometry";
import { iconEntry } from "./icons";
import { esc, n } from "./svg";
import { LINE_HEIGHT, fitText, measure, wrapText } from "./text";
import { PAPER, toneColors, type Theme } from "./tones";

/**
 * O único desenhista do ThinkLab: item → SVG em texto. O editor, a miniatura,
 * a página do Engrena e os arquivos exportados saem todos daqui, então o que se
 * vê é o que sai. Não usa o navegador, e todo texto passa por `esc`.
 */
export type RenderContext = { theme: Theme; look: Look; find: (id: string) => Item | undefined };

const FAMILY: Record<Look, string> = {
  clean: "var(--font-roboto), Roboto, Arial, sans-serif",
  hand: "&quot;Patrick Hand&quot;, Roboto, sans-serif",
};

let generator: ReturnType<typeof rough.generator> | null = null;

const seedOf = (id: string) => {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 100000;
  return h + 1;
};

type Stroke = { fill: string; stroke: string; width: number; dash?: boolean };

/** Um contorno no traço do quadro: limpo ou à mão (o preenchimento é sempre liso). */
function outline(d: string, s: Stroke, id: string, look: Look): string {
  const dash = s.dash ? ` stroke-dasharray="${s.width * 3.2} ${s.width * 2.6}"` : "";
  if (look === "clean" || s.stroke === "none")
    return `<path d="${d}" fill="${s.fill}" stroke="${s.stroke}" stroke-width="${s.width}" stroke-linejoin="round" stroke-linecap="round"${dash}/>`;
  generator ??= rough.generator();
  const drawable = generator.path(d, { roughness: 1.1, bowing: 1.1, seed: seedOf(id), stroke: s.stroke, strokeWidth: s.width, preserveVertices: true, disableMultiStroke: !!s.dash });
  const strokes = generator.toPaths(drawable).map((p) => `<path d="${p.d}" fill="none" stroke="${s.stroke}" stroke-width="${s.width}" stroke-linecap="round"${dash}/>`);
  return (s.fill === "none" ? "" : `<path d="${d}" fill="${s.fill}"/>`) + strokes.join("");
}

export function textBlock(lines: string[], box: Box, o: { size: number; bold?: boolean; align: "left" | "center" | "right"; fill: string; look: Look; middle?: boolean }) {
  const lh = o.size * LINE_HEIGHT;
  const top = o.middle ? box.y + (box.h - lines.length * lh) / 2 : box.y;
  const x = o.align === "left" ? box.x : o.align === "right" ? box.x + box.w : box.x + box.w / 2;
  const anchor = o.align === "left" ? "" : ` text-anchor="${o.align === "right" ? "end" : "middle"}"`;
  const spans = lines.map((l, i) => `<tspan x="${n(x)}" y="${n(top + lh * i + lh * 0.5 + o.size * 0.35)}">${esc(l) || " "}</tspan>`).join("");
  return `<text font-family="${FAMILY[o.look]}" font-size="${o.size}"${o.bold && o.look === "clean" ? ' font-weight="700"' : ""} fill="${o.fill}"${anchor}>${spans}</text>`;
}

function fills(item: { tone: ShapeItem["tone"]; fill: ShapeItem["fill"] }, theme: Theme) {
  const t = toneColors(item.tone, theme);
  const p = PAPER[theme];
  switch (item.fill) {
    case "solid":
      return { fill: t.solid, stroke: item.tone === "yellow" || item.tone === "gray" ? t.line : t.solid, text: t.onSolid };
    case "paper":
      return { fill: p.paper, stroke: t.line, text: p.ink };
    case "none":
      return { fill: "none", stroke: t.line, text: p.ink };
    default:
      return { fill: t.soft, stroke: t.line, text: p.ink };
  }
}

export const shapeLines = (item: ShapeItem, look: Look) => wrapText(item.text, textBox(item.shape, item).w, { size: item.size, bold: item.bold, look });

function shapeSvg(item: ShapeItem, ctx: RenderContext) {
  const c = fills(item, ctx.theme);
  const path = shapePath(item.shape, item);
  const stroke = { fill: c.fill, stroke: c.stroke, width: 1.75, dash: item.dash };
  let out = item.stamp ? `<path d="${path}" transform="translate(4 4)" fill="${PAPER[ctx.theme].ink}"/>` : "";
  out += outline(path, stroke, item.id, ctx.look);
  const detail = shapeDetail(item.shape, item);
  if (detail) out += outline(detail, { ...stroke, fill: "none", stroke: item.fill === "solid" ? c.text : c.stroke }, `${item.id}d`, ctx.look);
  if (item.text) {
    const box = textBox(item.shape, item);
    out += textBlock(shapeLines(item, ctx.look), box, { size: item.size, bold: item.bold, align: item.align, fill: c.text, look: ctx.look, middle: true });
  }
  return out;
}

export const textLines = (item: TextItem, look: Look) =>
  item.wrap ? wrapText(item.text, item.w, { size: item.size, bold: item.bold, look }) : item.text.split("\n");

function arrowHead(x: number, y: number, angle: number, weight: number, color: string) {
  const len = 7 + weight * 2.6;
  const at = (a: number, l: number) => `${n(x - Math.cos(angle + a) * l)} ${n(y - Math.sin(angle + a) * l)}`;
  return `<path d="M${n(x)} ${n(y)}L${at(0.42, len)}L${at(0, len * 0.68)}L${at(-0.42, len)}Z" fill="${color}" stroke="${color}" stroke-width="1" stroke-linejoin="round"/>`;
}

function lineSvg(item: LineItem, ctx: RenderContext) {
  const color = toneColors(item.tone, ctx.theme).line;
  const g = lineGeometry(item, ctx.find);
  let out = outline(linePath(g), { fill: "none", stroke: color, width: item.weight, dash: item.dash }, item.id, ctx.look);
  const [first, last] = [g.points[0], g.points[g.points.length - 1]];
  if (item.headB) out += arrowHead(last.x, last.y, headAngle(g, "b"), item.weight, color);
  if (item.headA) out += arrowHead(first.x, first.y, headAngle(g, "a"), item.weight, color);
  if (item.label) {
    const style = { size: 13, look: ctx.look };
    const lines = wrapText(item.label, 160, style);
    const w = Math.max(...lines.map((l) => measure(l, style))) + 10;
    const h = lines.length * 13 * LINE_HEIGHT + 4;
    const box = { x: g.labelAt.x - w / 2, y: g.labelAt.y - h / 2, w, h };
    out += `<rect x="${n(box.x)}" y="${n(box.y)}" width="${n(w)}" height="${n(h)}" rx="3" fill="${PAPER[ctx.theme].paper}"/>${textBlock(lines, box, { size: 13, align: "center", fill: PAPER[ctx.theme].ink, look: ctx.look, middle: true })}`;
  }
  return out;
}

function drawSvg(item: DrawItem, ctx: RenderContext) {
  const pts = item.points.map(([x, y]) => ({ x: item.x + x * item.w, y: item.y + y * item.h }));
  if (pts.length < 2) return "";
  const c = fills(item, ctx.theme);
  const color = toneColors(item.tone, ctx.theme).line;
  // Curva pelos pontos médios: o traço solto fica liso sem perder a forma.
  let d = `M${n(pts[0].x)} ${n(pts[0].y)}`;
  if (item.closed || pts.length === 2) d += pts.slice(1).map((p) => `L${n(p.x)} ${n(p.y)}`).join("") + (item.closed ? "Z" : "");
  else {
    for (let i = 1; i < pts.length - 1; i++) d += `Q${n(pts[i].x)} ${n(pts[i].y)} ${n((pts[i].x + pts[i + 1].x) / 2)} ${n((pts[i].y + pts[i + 1].y) / 2)}`;
    d += `L${n(pts[pts.length - 1].x)} ${n(pts[pts.length - 1].y)}`;
  }
  const dash = item.dash ? ` stroke-dasharray="${item.weight * 3.2} ${item.weight * 2.6}"` : "";
  let out = `<path d="${d}" fill="${item.closed ? c.fill : "none"}" stroke="${color}" stroke-width="${item.weight}" stroke-linejoin="round" stroke-linecap="round"${dash}/>`;
  if (item.head) {
    const [a, b] = [pts[Math.max(0, pts.length - 4)], pts[pts.length - 1]];
    out += arrowHead(b.x, b.y, Math.atan2(b.y - a.y, b.x - a.x), item.weight, color);
  }
  return out;
}

/** Encaixa uma arte de `w × h` unidades na caixa, sem deformar. */
function fit(box: Box, w: number, h: number, flip?: boolean) {
  const s = Math.min(box.w / w, box.h / h);
  const x = box.x + (box.w - w * s) / 2;
  const y = box.y + (box.h - h * s) / 2;
  return `translate(${n(flip ? x + w * s : x)} ${n(y)}) scale(${(flip ? -s : s).toFixed(4)} ${s.toFixed(4)})`;
}

/** Endereços que um quadro pode mostrar: arquivo do site ou imagem embutida. */
export const isSafeImage = (src: unknown): src is string =>
  typeof src === "string" && (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src) || /^\/(?!\/)[\w\-./%() ]+$/.test(src));

function body(item: Item, ctx: RenderContext): string {
  const { theme, look } = ctx;
  const p = PAPER[theme];
  switch (item.type) {
    case "shape":
      return shapeSvg(item, ctx);
    case "text":
      return textBlock(textLines(item, look), item, { size: item.size, bold: item.bold, align: item.align, fill: item.tone === "ink" ? p.ink : toneColors(item.tone, theme).line, look });
    case "line":
      return lineSvg(item, ctx);
    case "draw":
      return drawSvg(item, ctx);
    case "chart":
      return chartSvg(item.chart, item, { theme, look, family: FAMILY[look] });
    case "art": {
      const piece = artPiece(item.art);
      if (!piece) return "";
      const [a, b] = [toneColors(item.tone, theme), toneColors(item.tone2, theme)];
      const values = artValues(piece, item.options);
      const colors = { ink: PAPER.light.ink, paper: PAPER.light.paper, a: a.solid, aSoft: a.soft, onA: a.onSolid, b: b.solid, bSoft: b.soft, onB: b.onSolid, metal: "#cfc7b8" };
      let back = "";
      if (theme === "dark") {
        // Contorno escuro em papel escuro some: a peça vira adesivo, com borda clara, como os stickers da Stage UI.
        const edge = "#e9e3d6";
        const all = Object.fromEntries(Object.keys(colors).map((k) => [k, edge])) as typeof colors;
        back = piece.draw(all, values).replaceAll('stroke-width="2.5"', 'stroke-width="7"');
        if (item.tone === "ink") Object.assign(colors, { a: "#4a433b", onA: "#fdfcf9" });
        if (item.tone2 === "ink") Object.assign(colors, { b: "#4a433b", onB: "#fdfcf9" });
      }
      return `<g transform="${fit(item, piece.w, piece.h, item.flip)}">${back}${piece.draw(colors, values)}</g>`;
    }
    case "icon": {
      const icon = iconEntry(item.icon);
      if (!icon) return "";
      return `<g transform="${fit(item, 24, 24)}" fill="none" stroke="${item.tone === "ink" ? p.ink : toneColors(item.tone, theme).line}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icon.body}</g>`;
    }
    case "emoji": {
      const size = Math.min(item.w, item.h) * 0.86;
      return `<text x="${n(item.x + item.w / 2)}" y="${n(item.y + item.h / 2 + size * 0.35)}" text-anchor="middle" font-size="${n(size)}" font-family="&quot;Apple Color Emoji&quot;, &quot;Segoe UI Emoji&quot;, &quot;Noto Color Emoji&quot;, sans-serif">${esc(item.emoji)}</text>`;
    }
    case "image": {
      if (!isSafeImage(item.src)) return `<path d="${shapePath("card", item)}" fill="${p.rule}"/>`;
      const id = `tl-${esc(item.id)}`;
      const clip = item.round ? `<clipPath id="${id}"><path d="${shapePath("card", item)}"/></clipPath>` : "";
      return `${clip}<image href="${esc(item.src)}" x="${n(item.x)}" y="${n(item.y)}" width="${n(item.w)}" height="${n(item.h)}" preserveAspectRatio="xMidYMid ${item.round ? "slice" : "meet"}"${item.round ? ` clip-path="url(#${id})"` : ""}/>`;
    }
    case "resource": {
      const box = { x: item.x + 16, y: item.y + 12, w: item.w - 30, h: item.h };
      const style = { size: 15, bold: true, look };
      const all = wrapText(item.title, box.w, style);
      const lines = all.length > 2 ? [all[0], fitText(all.slice(1).join(" "), box.w, style)] : all;
      let out = outline(shapePath("card", item), { fill: p.paper, stroke: p.muted, width: 1.25 }, item.id, look);
      out += textBlock([item.label], { ...box, h: 16 }, { size: 12, align: "left", fill: p.muted, look });
      out += textBlock(lines, { ...box, y: box.y + 18 }, { size: 15, bold: true, align: "left", fill: p.ink, look });
      const foot = item.y + item.h - 14;
      if (item.total) {
        const w = box.w - 44;
        out += `<path d="M${n(box.x)} ${n(foot - 4)}h${n(w)}" stroke="${p.rule}" stroke-width="5" stroke-linecap="round"/>`;
        if (item.done) out += `<path d="M${n(box.x)} ${n(foot - 4)}h${n(w * Math.min(1, item.done / item.total))}" stroke="${toneColors("green", theme).line}" stroke-width="5" stroke-linecap="round"/>`;
        out += textBlock([`${item.done ?? 0}/${item.total}`], { x: box.x, y: foot - 12, w: box.w, h: 16 }, { size: 12, align: "right", fill: p.muted, look });
      } else if (item.status) out += textBlock([fitText(item.status, box.w, { size: 12, look })], { ...box, y: foot - 12, h: 16 }, { size: 12, align: "left", fill: p.muted, look });
      return out;
    }
  }
}

export function itemSvg(item: Item, ctx: RenderContext): string {
  const inner = body(item, ctx);
  return item.opacity !== undefined && item.opacity < 1 ? `<g opacity="${n(item.opacity)}">${inner}</g>` : inner;
}

export type SvgOptions = {
  theme?: Theme;
  /** `transparent` tira o papel. */
  background?: "paper" | "transparent";
  padding?: number;
  /** Conteúdo de `<style>` (fontes embutidas na exportação). */
  css?: string;
  title?: string;
  /** Menor área desenhada: um item sozinho não vira um gigante na miniatura. */
  minWidth?: number;
};

/** Fora do site a variável da fonte não existe: fica só o nome dela. */
export const portable = (svg: string) => svg.replaceAll("var(--font-roboto), Roboto", "Roboto");

/** Quadro (ou parte dele) → arquivo SVG. */
export function boardSvg(board: { look: Look; items: Item[] }, options: SvgOptions = {}): { svg: string; width: number; height: number } {
  const { theme = "light", background = "paper", padding = 32, css, title, minWidth = 0 } = options;
  const map = new Map(board.items.map((i) => [i.id, i]));
  const ctx: RenderContext = { theme, look: board.look, find: (id) => map.get(id) };
  const b = boardBounds(board.items) ?? { x: 0, y: 0, w: 320, h: 180 };
  let box = { x: b.x - padding, y: b.y - padding, w: b.w + padding * 2, h: b.h + padding * 2 };
  if (box.w < minWidth) {
    const h = Math.max(box.h, (minWidth * 9) / 16);
    box = { x: box.x - (minWidth - box.w) / 2, y: box.y - (h - box.h) / 2, w: minWidth, h };
  }
  const width = Math.ceil(box.w);
  const height = Math.ceil(box.h);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(box.x)} ${n(box.y)} ${width} ${height}" width="${width}" height="${height}">` +
    (title ? `<title>${esc(title)}</title>` : "") +
    (css ? `<style>${css}</style>` : "") +
    (background === "paper" ? `<rect x="${n(box.x)}" y="${n(box.y)}" width="${width}" height="${height}" fill="${PAPER[theme].paper}"/>` : "") +
    board.items.map((i) => itemSvg(i, ctx)).join("") +
    "</svg>";
  return { svg, width, height };
}

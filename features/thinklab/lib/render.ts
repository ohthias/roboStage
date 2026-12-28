import rough from "roughjs";
import type { Box, DrawItem, Item, LineItem, Look, ShapeItem, TextItem } from "@/features/thinklab/types";
import { artPiece, artValues } from "./art";
import { chartSvg } from "./chart-svg";
import { FRAME_HEAD, boardBounds, center, headAngle, lineGeometry, linePath, shapeDetail, shapePath, textBox } from "./geometry";
import { brushPath } from "./brush";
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
  stage: "var(--font-roboto), Roboto, Arial, sans-serif",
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
  if (look !== "hand" || s.stroke === "none")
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
  return `<text font-family="${FAMILY[o.look]}" font-size="${o.size}"${o.bold && o.look !== "hand" ? ' font-weight="700"' : ""} fill="${o.fill}"${anchor}>${spans}</text>`;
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

/** Contorno do traço "Palco", o mesmo dos cartões da Stage UI. */
const STAGE_LINE = 2.25;

/** Sombra dura do "Palco": acompanha o tamanho, para um pino não virar um borrão. */
const drop = (item: ShapeItem) => (item.fill === "none" || item.shape === "frame" ? 0 : item.stamp ? 7 : n(Math.min(4, Math.min(item.w, item.h) * 0.12)));

/**
 * No "Palco" quem desenha a forma é a tinta; a cor vai no preenchimento e na sombra.
 * Forma cheia já é cor: a sombra dela é de tinta.
 */
function stageColors(item: ShapeItem, theme: Theme) {
  const c = fills(item, theme);
  const ink = PAPER[theme].ink;
  const solid = toneColors(item.tone, theme).solid;
  const plain = item.fill === "solid" || item.tone === "ink";
  return { ...c, stroke: item.fill === "none" ? c.stroke : ink, shadow: plain ? (theme === "dark" ? "#8c8272" : ink) : solid };
}

function shapeSvg(item: ShapeItem, ctx: RenderContext) {
  if (item.shape === "frame") return frameSvg(item, ctx);
  const stage = ctx.look === "stage";
  const c = stage ? stageColors(item, ctx.theme) : { ...fills(item, ctx.theme), shadow: PAPER[ctx.theme].ink };
  const path = shapePath(item.shape, item);
  const stroke = { fill: c.fill, stroke: c.stroke, width: stage ? Math.min(STAGE_LINE, Math.max(1.5, item.h * 0.12)) : 1.75, dash: item.dash };
  const by = stage ? drop(item) : item.stamp ? 4 : 0;
  let out = by ? `<path d="${path}" transform="translate(${by} ${by})" fill="${c.shadow}"${stage ? ` stroke="${c.shadow}" stroke-width="${stroke.width}" stroke-linejoin="round"` : ""}/>` : "";
  out += outline(path, stroke, item.id, ctx.look);
  const detail = shapeDetail(item.shape, item);
  if (detail) out += outline(detail, { ...stroke, fill: "none", stroke: item.fill === "solid" ? c.text : c.stroke }, `${item.id}d`, ctx.look);
  if (item.text) {
    const box = textBox(item.shape, item);
    out += textBlock(shapeLines(item, ctx.look), box, { size: item.size, bold: item.bold, align: item.align, fill: c.text, look: ctx.look, middle: true });
  }
  return out;
}

/** Moldura: junta um pedaço do quadro debaixo de um nome. */
function frameSvg(item: ShapeItem, ctx: RenderContext) {
  const t = toneColors(item.tone, ctx.theme);
  const p = PAPER[ctx.theme];
  const stage = ctx.look === "stage";
  const line = stage ? p.ink : t.line;
  const width = stage ? STAGE_LINE : 1.75;
  let out = outline(shapePath("card", item), { fill: item.fill === "none" ? "none" : item.fill === "paper" ? p.paper : t.soft, stroke: line, width, dash: item.dash }, item.id, ctx.look);
  if (!item.text) return out;
  const style = { size: 14, bold: true, look: ctx.look };
  const name = fitText(item.text.replace(/\s+/g, " "), item.w - 40, style);
  const tag = { x: item.x, y: item.y, w: Math.min(item.w, measure(name, style) + 30), h: FRAME_HEAD - 2 };
  out += outline(shapePath("card", tag), { fill: t.solid, stroke: line, width }, `${item.id}t`, ctx.look);
  return out + textBlock([name], { ...tag, x: tag.x + 15 }, { size: 14, bold: true, align: "left", fill: t.onSolid, look: ctx.look, middle: true });
}

/** Tarja inclinada: a marca de destaque da Stage UI. */
function tag(box: Box, fill: string, border?: string) {
  const c = `${n(box.x + box.w / 2)} ${n(box.y + box.h / 2)}`;
  return { open: `<g transform="rotate(-1.5 ${c})">`, rect: `<rect x="${n(box.x)}" y="${n(box.y)}" width="${n(box.w)}" height="${n(box.h)}" fill="${fill}"${border ? ` stroke="${border}" stroke-width="1.5"` : ""}/>`, close: "</g>" };
}

export const textLines = (item: TextItem, look: Look) =>
  item.wrap ? wrapText(item.text, item.w, { size: item.size, bold: item.bold, look }) : item.text.split("\n");

function arrowHead(x: number, y: number, angle: number, weight: number, color: string, stage = false) {
  const len = stage ? 9 + weight * 2.4 : 7 + weight * 2.6;
  const open = stage ? 0.52 : 0.42;
  const at = (a: number, l: number) => `${n(x - Math.cos(angle + a) * l)} ${n(y - Math.sin(angle + a) * l)}`;
  return `<path d="M${n(x)} ${n(y)}L${at(open, len)}L${at(0, len * (stage ? 0.86 : 0.68))}L${at(-open, len)}Z" fill="${color}" stroke="${color}" stroke-width="${stage ? 1.75 : 1}" stroke-linejoin="round"/>`;
}

/** Quanto a ponta recua para não entrar debaixo da borda e da sombra da forma. */
function clear(item: Item | undefined, at: { x: number; y: number }, angle: number) {
  if (item?.type !== "shape") return 0;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  // Que borda ela toca: a de baixo e a da direita têm a sombra.
  const flat = Math.abs(at.y - item.y - item.h / 2) / item.h > Math.abs(at.x - item.x - item.w / 2) / item.w;
  const shaded = flat ? at.y > item.y + item.h / 2 : at.x > item.x + item.w / 2;
  return Math.min(16, (1.5 + (shaded ? drop(item) : 0)) / Math.max(0.3, Math.abs(flat ? sin : cos)));
}

function lineSvg(item: LineItem, ctx: RenderContext) {
  const stage = ctx.look === "stage";
  const t = toneColors(item.tone, ctx.theme);
  const color = t.line;
  const p = PAPER[ctx.theme];
  const g = lineGeometry(item, ctx.find);
  const weight = stage ? item.weight + 0.5 : item.weight;
  const ends = { a: headAngle(g, "a"), b: headAngle(g, "b") };
  if (stage) {
    // As pontas param na sombra, e o traço, dentro da ponta: nada fica cortado.
    g.points = g.points.map((q) => ({ ...q }));
    for (const [k, i] of [["a", 0], ["b", g.points.length - 1]] as const) {
      const back = clear(item[k].item ? ctx.find(item[k].item!) : undefined, g.points[i], ends[k]);
      g.points[i].x -= Math.cos(ends[k]) * back;
      g.points[i].y -= Math.sin(ends[k]) * back;
    }
  }
  const [first, last] = [g.points[0], g.points[g.points.length - 1]].map((q) => ({ ...q }));
  if (stage) {
    const inset = 5 + weight;
    if (item.headB) (g.points[g.points.length - 1].x -= Math.cos(ends.b) * inset), (g.points[g.points.length - 1].y -= Math.sin(ends.b) * inset);
    if (item.headA) (g.points[0].x -= Math.cos(ends.a) * inset), (g.points[0].y -= Math.sin(ends.a) * inset);
  }
  let out = outline(linePath(g, stage ? 12 : 9), { fill: "none", stroke: color, width: weight, dash: item.dash }, item.id, ctx.look);
  if (item.headB) out += arrowHead(last.x, last.y, ends.b, weight, color, stage);
  if (item.headA) out += arrowHead(first.x, first.y, ends.a, weight, color, stage);
  // Pino de encaixe onde a seta sai de uma forma.
  else if (stage && item.headB && item.a.item && ctx.find(item.a.item)?.type === "shape") out += `<circle cx="${n(first.x - Math.cos(ends.a) * 3)}" cy="${n(first.y - Math.sin(ends.a) * 3)}" r="${n(2.6 + weight * 0.7)}" fill="${p.paper}" stroke="${color}" stroke-width="2"/>`;
  if (item.label) {
    const style = { size: 13, bold: stage, look: ctx.look };
    const lines = wrapText(item.label, 160, style);
    const w = Math.max(...lines.map((l) => measure(l, style))) + (stage ? 14 : 10);
    const h = lines.length * 13 * LINE_HEIGHT + 4;
    const box = { x: g.labelAt.x - w / 2, y: g.labelAt.y - h / 2, w, h };
    if (stage) {
      const c = item.tone === "ink" ? toneColors("yellow", ctx.theme) : t;
      const m = tag(box, c.solid, p.paper);
      out += m.open + m.rect + textBlock(lines, box, { size: 13, bold: true, align: "center", fill: c.onSolid, look: ctx.look, middle: true }) + m.close;
    } else out += `<rect x="${n(box.x)}" y="${n(box.y)}" width="${n(w)}" height="${n(h)}" rx="3" fill="${p.paper}"/>${textBlock(lines, box, { size: 13, align: "center", fill: p.ink, look: ctx.look, middle: true })}`;
  }
  return out;
}

function drawSvg(item: DrawItem, ctx: RenderContext) {
  const pts = item.points.map(([x, y]) => ({ x: item.x + x * item.w, y: item.y + y * item.h }));
  if (pts.length < 2) return "";
  const c = fills(item, ctx.theme);
  const color = toneColors(item.tone, ctx.theme).line;
  if (item.pen === "brush" && !item.closed) return `<path d="${brushPath(pts, item.weight * 1.8)}" fill="${color}" stroke="${color}" stroke-width="0.75" stroke-linejoin="round"/>`;
  // Curva pelos pontos médios: o traço solto fica liso sem perder a forma.
  let d = `M${n(pts[0].x)} ${n(pts[0].y)}`;
  if (item.closed || pts.length === 2) d += pts.slice(1).map((p) => `L${n(p.x)} ${n(p.y)}`).join("") + (item.closed ? "Z" : "");
  else {
    for (let i = 1; i < pts.length - 1; i++) d += `Q${n(pts[i].x)} ${n(pts[i].y)} ${n((pts[i].x + pts[i + 1].x) / 2)} ${n((pts[i].y + pts[i + 1].y) / 2)}`;
    d += `L${n(pts[pts.length - 1].x)} ${n(pts[pts.length - 1].y)}`;
  }
  const dash = item.dash ? ` stroke-dasharray="${item.weight * 3.2} ${item.weight * 2.6}"` : "";
  // Marca-texto: a cor viva da Stage UI, transparente, com a ponta reta.
  if (item.pen === "marker") return `<path d="${d}" fill="none" stroke="${toneColors(item.tone, ctx.theme).solid}" stroke-opacity="0.45" stroke-width="${item.weight * 5}" stroke-linejoin="round"/>`;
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

/**
 * Endereços que um quadro pode mostrar: imagem do próprio site (`/images/`) ou
 * embutida. Outro caminho do site não serve: `/api/...` seria chamado com a
 * sessão de quem abre, e a resposta iria dentro do arquivo exportado.
 */
export const isSafeImage = (src: unknown): src is string =>
  typeof src === "string" && (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src) || (/^\/images\/[\w\-./() ]+$/.test(src) && !src.includes("..")));

const EDGE = "#fffdf8";
const flat = <T extends object>(colors: T, one: string) => Object.fromEntries(Object.keys(colors).map((k) => [k, one])) as T;

/** Peça inteira numa cor só e mais gorda: a borda recortada do adesivo e a sombra dele. */
const silhouette = (svg: string, color: string, width: number) =>
  svg
    .replace(/#[0-9a-f]{6}\b/gi, color)
    .replace(/stroke-width="([\d.]+)"/g, (all, v) => (v === "2.5" ? `stroke-width="${width}"` : Number(v) >= 8 ? `stroke-width="${Number(v) + width - 2.5}"` : all));

function textSvg(item: TextItem, ctx: RenderContext) {
  const { theme, look } = ctx;
  const p = PAPER[theme];
  const lines = textLines(item, look);
  const style = { size: item.size, bold: item.bold, align: item.align, look };
  if (!item.mark || !item.text.trim()) return textBlock(lines, item, { ...style, fill: item.tone === "ink" ? p.ink : toneColors(item.tone, theme).line });
  const c = toneColors(item.tone === "ink" ? "yellow" : item.tone, theme);
  const lh = item.size * LINE_HEIGHT;
  const pad = item.size * 0.34;
  let out = "";
  lines.forEach((l, i) => {
    if (!l) return;
    const w = measure(l, style);
    const x = item.align === "left" ? item.x : item.align === "right" ? item.x + item.w - w : item.x + (item.w - w) / 2;
    const box = { x: x - pad, y: item.y + lh * i, w: w + pad * 2, h: lh };
    const m = tag(box, c.solid);
    out += m.open + m.rect + textBlock([l], { x, y: box.y, w, h: lh }, { ...style, align: "left", fill: c.onSolid }) + m.close;
  });
  return out;
}

function body(item: Item, ctx: RenderContext): string {
  const { theme, look } = ctx;
  const p = PAPER[theme];
  switch (item.type) {
    case "shape":
      return shapeSvg(item, ctx);
    case "text":
      return textSvg(item, ctx);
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
      if (item.cut || theme === "dark") {
        // Contorno escuro em papel escuro some: no tema escuro toda peça ganha a borda clara do adesivo.
        const edge = silhouette(piece.draw(flat(colors, EDGE), values), EDGE, item.cut ? 9 : 7);
        const shade = theme === "dark" ? "#0c0a08" : PAPER.light.ink;
        const k = Math.min(item.w / piece.w, item.h / piece.h) || 1;
        const by = n(Math.min(4, 3.5 / k));
        back = item.cut ? `<g transform="translate(${n(item.flip ? -by : by)} ${by})">${silhouette(piece.draw(flat(colors, shade), values), shade, 9)}</g>${edge}` : edge;
      }
      if (theme === "dark") {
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
      // O tamanho entra no id: dois quadros copiados têm itens com o mesmo id na mesma página.
      const id = `tl-${esc(item.id)}-${[item.x, item.y, item.w, item.h].map((v) => Math.round(v)).join("_")}`;
      const clip = item.round ? `<clipPath id="${id}"><path d="${shapePath("card", item)}"/></clipPath>` : "";
      return `${clip}<image href="${esc(item.src)}" x="${n(item.x)}" y="${n(item.y)}" width="${n(item.w)}" height="${n(item.h)}" preserveAspectRatio="xMidYMid ${item.round ? "slice" : "meet"}"${item.round ? ` clip-path="url(#${id})"` : ""}/>`;
    }
    case "resource": {
      const box = { x: item.x + 16, y: item.y + 12, w: item.w - 30, h: item.h };
      const style = { size: 15, bold: true, look };
      const all = wrapText(item.title, box.w, style);
      const lines = all.length > 2 ? [all[0], fitText(all.slice(1).join(" "), box.w, style)] : all;
      const card = shapePath("card", item);
      let out = look === "stage" ? `<path d="${card}" transform="translate(4 4)" fill="${toneColors("blue", theme).solid}" stroke="${toneColors("blue", theme).solid}" stroke-width="${STAGE_LINE}"/>` : "";
      out += outline(card, look === "stage" ? { fill: p.paper, stroke: p.ink, width: STAGE_LINE } : { fill: p.paper, stroke: p.muted, width: 1.25 }, item.id, look);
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
  let inner = body(item, ctx);
  if (item.rot) inner = `<g transform="rotate(${n(item.rot)} ${n(center(item).x)} ${n(center(item).y)})">${inner}</g>`;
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
  /** O que está escrito no desenho, para leitor de tela. */
  desc?: string;
  /** Menor área desenhada: um item sozinho não vira um gigante na miniatura. */
  minWidth?: number;
};

/** Fora do site a variável da fonte não existe: fica só o nome dela. */
export const portable = (svg: string) => svg.replaceAll("var(--font-roboto), Roboto", "Roboto");

/** Quadro (ou parte dele) → arquivo SVG. */
export function boardSvg(board: { look: Look; items: Item[] }, options: SvgOptions = {}): { svg: string; width: number; height: number } {
  const { theme = "light", background = "paper", padding = 32, css, title, desc, minWidth = 0 } = options;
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
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(box.x)} ${n(box.y)} ${width} ${height}" width="${width}" height="${height}"${title ? ' role="img"' : ""}>` +
    (title ? `<title>${esc(title)}</title>${desc ? `<desc>${esc(desc)}</desc>` : ""}` : "") +
    (css ? `<style>${css}</style>` : "") +
    (background === "paper" ? `<rect x="${n(box.x)}" y="${n(box.y)}" width="${width}" height="${height}" fill="${PAPER[theme].paper}"/>` : "") +
    board.items.map((i) => itemSvg(i, ctx)).join("") +
    "</svg>";
  return { svg, width, height };
}

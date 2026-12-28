import type { Box, ChartSpec, Look } from "@/features/thinklab/types";
import { formatNumber, formatValue, ticks } from "./chart-core";
import { esc, n } from "./svg";
import { fitText, measure } from "./text";
import { PAPER, SERIES, luminance, toneColors, type Theme } from "./tones";

/**
 * Gráfico do quadro, em SVG puro. O tamanho da caixa muda o espaço, nunca o
 * corpo do texto: um gráfico esticado continua legível.
 */
type Ctx = { theme: Theme; look: Look; family: string };

const LABEL = 12;

export function chartSvg(chart: ChartSpec, box: Box, ctx: Ctx): string {
  const c = PAPER[ctx.theme];
  const style = { size: LABEL, look: ctx.look };
  const color = (i: number) => {
    const tone = chart.series[i]?.tone;
    return tone ? toneColors(tone, ctx.theme).solid : SERIES[ctx.theme][i % 6];
  };
  const text = (s: string, x: number, y: number, o: { size?: number; bold?: boolean; fill?: string; anchor?: string } = {}) =>
    `<text x="${n(x)}" y="${n(y)}" font-family="${ctx.family}" font-size="${o.size ?? LABEL}"${o.bold ? ' font-weight="700"' : ""} fill="${o.fill ?? c.muted}"${o.anchor ? ` text-anchor="${o.anchor}"` : ""}>${esc(s)}</text>`;

  let out = "";
  let top = box.y;
  const { x, w } = box;
  const bottom = box.y + box.h;

  if (chart.title) {
    if (ctx.look === "stage") {
      // Título na tarja, como os destaques dos títulos do site.
      const y = toneColors("yellow", ctx.theme);
      const name = fitText(chart.title, w - 20, { size: 17, bold: true, look: ctx.look });
      const tw = measure(name, { size: 17, bold: true, look: ctx.look }) + 18;
      out += `<g transform="rotate(-1.2 ${n(x + tw / 2)} ${n(top + 12)})"><rect x="${n(x)}" y="${n(top)}" width="${n(tw)}" height="25" fill="${y.solid}"/>${text(name, x + 9, top + 18.5, { size: 17, bold: true, fill: y.onSolid })}</g>`;
      top += 38;
    } else {
      out += text(fitText(chart.title, w, { size: 17, bold: true, look: ctx.look }), x, top + 15, { size: 17, bold: true, fill: c.ink });
      top += 28;
    }
  }

  // Legenda: só com mais de uma série (na rosca, uma por fatia).
  const donut = chart.kind === "donut" ? donutSlices(chart) : null;
  const legend = donut ? [] : chart.series.length > 1 ? chart.series.map((s, i) => ({ name: s.name, color: color(i) })) : [];
  if (legend.length) {
    let lx = x;
    let ly = top + 10;
    for (const l of legend) {
      const name = fitText(l.name, w - 18, style);
      const lw = 16 + measure(name, style) + 16;
      if (lx > x && lx + lw - 16 > x + w) {
        lx = x;
        ly += 18;
      }
      out += `<rect x="${n(lx)}" y="${n(ly - 9)}" width="10" height="10" rx="2" fill="${l.color}"/>${text(name, lx + 15, ly)}`;
      lx += lw;
    }
    top = ly + 14;
  }

  const area: Box = { x, y: top, w, h: Math.max(40, bottom - top) };
  if (donut) return out + donutSvg(donut, chart, area, { ...ctx, text });
  if (chart.kind === "radar") return out + radarSvg(chart, area, color, { ...ctx, text });
  return out + (chart.kind === "hbar" ? barsH(chart, area, color, { ...ctx, text }) : cartesian(chart, area, color, { ...ctx, text }));
}

type Draw = Ctx & { text: (s: string, x: number, y: number, o?: { size?: number; bold?: boolean; fill?: string; anchor?: string }) => string };

const num = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** Barra: canto recortado e contorno de tinta no "Palco"; ponta arredondada nos outros traços. */
function bar(d: Ctx, x: number, y: number, w: number, h: number, dir: "up" | "down" | "right" | "left", fill: string, round = true) {
  if (d.look !== "stage") return softBar(x, y, w, h, dir, fill, round);
  const c = round ? Math.min(10, w / 2.2, h / 1.5) : 0;
  const X = x + w;
  const Y = y + h;
  const path = {
    up: `M${n(x)} ${n(Y)}V${n(y + c)}Q${n(x)} ${n(y)} ${n(x + c)} ${n(y)}H${n(X)}V${n(Y)}Z`,
    down: `M${n(x)} ${n(y)}H${n(X)}V${n(Y - c)}Q${n(X)} ${n(Y)} ${n(X - c)} ${n(Y)}H${n(x)}Z`,
    right: `M${n(x)} ${n(y)}H${n(X)}V${n(Y - c)}Q${n(X)} ${n(Y)} ${n(X - c)} ${n(Y)}H${n(x)}Z`,
    left: `M${n(X)} ${n(y)}H${n(x + c)}Q${n(x)} ${n(y)} ${n(x)} ${n(y + c)}V${n(Y)}H${n(X)}Z`,
  }[dir];
  return `<path d="${path}" fill="${fill}" stroke="${PAPER[d.theme].ink}" stroke-width="1.75" stroke-linejoin="round"/>`;
}

function softBar(x: number, y: number, w: number, h: number, dir: "up" | "down" | "right" | "left", fill: string, round = true) {
  const q = round ? Math.min(4, w / 2, h / 2) : 0;
  const X = x + w;
  const Y = y + h;
  const d = {
    up: `M${n(x)} ${n(Y)}V${n(y + q)}Q${n(x)} ${n(y)} ${n(x + q)} ${n(y)}H${n(X - q)}Q${n(X)} ${n(y)} ${n(X)} ${n(y + q)}V${n(Y)}Z`,
    down: `M${n(x)} ${n(y)}V${n(Y - q)}Q${n(x)} ${n(Y)} ${n(x + q)} ${n(Y)}H${n(X - q)}Q${n(X)} ${n(Y)} ${n(X)} ${n(Y - q)}V${n(y)}Z`,
    right: `M${n(x)} ${n(y)}H${n(X - q)}Q${n(X)} ${n(y)} ${n(X)} ${n(y + q)}V${n(Y - q)}Q${n(X)} ${n(Y)} ${n(X - q)} ${n(Y)}H${n(x)}Z`,
    left: `M${n(X)} ${n(y)}H${n(x + q)}Q${n(x)} ${n(y)} ${n(x)} ${n(y + q)}V${n(Y - q)}Q${n(x)} ${n(Y)} ${n(x + q)} ${n(Y)}H${n(X)}Z`,
  }[dir];
  return `<path d="${d}" fill="${fill}"/>`;
}

/** Ponto da linha: pino com contorno de tinta no "Palco", anel da cor do papel nos outros. */
const mark = (d: Ctx, fill: string) => (d.look === "stage" ? `r="4.5" fill="${fill}" stroke="${PAPER[d.theme].ink}" stroke-width="1.75"` : `r="4" fill="${fill}" stroke="${PAPER[d.theme].paper}" stroke-width="2"`);

function range(chart: ChartSpec) {
  const stacked = chart.kind === "stacked";
  const values = stacked
    ? chart.labels.flatMap((_, i) => {
        const v = chart.series.map((s) => s.values[i]).filter(num);
        return [v.filter((a) => a > 0).reduce((a, b) => a + b, 0), v.filter((a) => a < 0).reduce((a, b) => a + b, 0)];
      })
    : chart.series.flatMap((s) => s.values.filter(num));
  if (num(chart.goal)) values.push(chart.goal);
  const marks = ticks(Math.min(0, ...values), Math.max(0, ...values));
  return { marks, lo: marks[0], hi: marks[marks.length - 1] };
}

const goalText = (chart: ChartSpec) => `${chart.goalLabel || "Meta"} ${formatValue(chart.goal!, chart.unit)}`;

function cartesian(chart: ChartSpec, area: Box, color: (i: number) => string, d: Draw) {
  const c = PAPER[d.theme];
  const style = { size: LABEL, look: d.look };
  const { marks, lo, hi } = range(chart);
  const lines = chart.kind === "line" || chart.kind === "area";
  const labelsOfAxis = marks.map((m) => formatNumber(m));
  const left = Math.max(...labelsOfAxis.map((l) => measure(l, style))) + 10;
  const unitRow = chart.unit ? 16 : 6;
  const plot: Box = { x: area.x + left, y: area.y + unitRow + (chart.values ? 8 : 0), w: Math.max(20, area.w - left - 4), h: 0 };
  plot.h = Math.max(20, area.y + area.h - 22 - plot.y);
  const Y = (v: number) => plot.y + plot.h - ((v - lo) / (hi - lo)) * plot.h;
  const count = Math.max(1, chart.labels.length);
  const band = plot.w / count;
  const X = (i: number) => plot.x + band * (i + 0.5);

  let out = chart.unit ? d.text(chart.unit, area.x, area.y + 9) : "";
  marks.forEach((m, i) => {
    const zero = Math.abs(m) < 1e-9;
    out += `<path d="M${n(plot.x)} ${n(Y(m))}H${n(plot.x + plot.w)}" stroke="${zero ? c.muted : c.rule}" stroke-width="1"/>${d.text(labelsOfAxis[i], plot.x - 8, Y(m) + 4, { anchor: "end" })}`;
  });

  // Rótulos do eixo: pula quando não cabem, sem inclinar.
  const widest = Math.max(...chart.labels.map((l) => measure(l, style)), 1);
  const every = Math.max(1, Math.ceil(Math.min(widest + 10, 90) / band));
  chart.labels.forEach((l, i) => {
    if (i % every === 0) out += d.text(fitText(l, band * every - 6, style), X(i), plot.y + plot.h + 17, { anchor: "middle" });
  });

  const goal = num(chart.goal)
    ? `<path d="M${n(plot.x)} ${n(Y(chart.goal))}H${n(plot.x + plot.w)}" stroke="${c.ink}" stroke-width="1.5" stroke-dasharray="6 4"/>${halo(d, goalText(chart), plot.x + 4, Y(chart.goal) - 6, "start")}`
    : "";
  // A meta passa por cima das barras e por baixo das linhas.
  if (lines) {
    out += goal;
    chart.series.forEach((s, si) => {
      const pts = s.values.map((v, i) => (num(v) ? { x: X(i), y: Y(v), v } : null));
      const runs: { x: number; y: number; v: number }[][] = [[]];
      pts.forEach((p) => (p ? runs[runs.length - 1].push(p) : runs[runs.length - 1].length && runs.push([])));
      for (const run of runs.filter((r) => r.length)) {
        const path = run.map((p, i) => `${i ? "L" : "M"}${n(p.x)} ${n(p.y)}`).join("");
        if (chart.kind === "area") out += `<path d="${path}L${n(run[run.length - 1].x)} ${n(Y(0))}L${n(run[0].x)} ${n(Y(0))}Z" fill="${color(si)}" fill-opacity="0.14"/>`;
        out += `<path d="${path}" fill="none" stroke="${color(si)}" stroke-width="${d.look === "stage" ? 3 : 2.25}" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      const shown = pts.filter((p) => p !== null);
      const dots = shown.length <= 24;
      shown.forEach((p, i) => {
        const last = i === shown.length - 1;
        if (dots || last) out += `<circle cx="${n(p.x)}" cy="${n(p.y)}" ${mark(d, color(si))}/>`;
        if (chart.values && (last || (chart.series.length === 1 && band > measure(formatNumber(p.v), style) + 6)))
          out += halo(d, formatNumber(p.v), p.x, p.y - 10);
      });
    });
  } else if (chart.kind === "stacked") {
    const bw = Math.min(44, band * 0.62);
    chart.labels.forEach((_, i) => {
      let up = 0;
      let down = 0;
      const parts = chart.series.map((s, si) => ({ v: s.values[i], si })).filter((p) => num(p.v) && p.v !== 0);
      const lastUp = parts.filter((p) => p.v! > 0).at(-1)?.si;
      for (const { v, si } of parts as { v: number; si: number }[]) {
        const from = v > 0 ? up : down;
        const y0 = Y(from);
        const y1 = Y(from + v);
        const h = Math.max(1, Math.abs(y1 - y0) - 2);
        out += bar(d, X(i) - bw / 2, Math.min(y0, y1) + (v > 0 ? 0 : 2), bw, h, v > 0 ? "up" : "down", color(si), si === lastUp || v < 0);
        const label = formatNumber(v);
        if (chart.values && chart.series.length > 1 && h > 17 && measure(label, style) < bw - 6) out += d.text(label, X(i), (y0 + y1) / 2 + 4, { anchor: "middle", fill: onFill(color(si)) });
        if (v > 0) up += v;
        else down += v;
      }
      if (chart.values && up) out += d.text(formatNumber(up), X(i), Y(up) - 6, { anchor: "middle", fill: c.ink, bold: true });
    });
  } else {
    const k = chart.series.length;
    const slot = Math.min(44, (band * 0.72) / k);
    chart.series.forEach((s, si) =>
      s.values.forEach((v, i) => {
        if (!num(v)) return;
        const bx = X(i) - (slot * k) / 2 + slot * si + 1;
        const y0 = Y(0);
        const y1 = Y(v);
        out += bar(d, bx, Math.min(y0, y1), Math.max(2, slot - 2), Math.max(1, Math.abs(y1 - y0)), v >= 0 ? "up" : "down", color(si));
        const label = formatNumber(v);
        if (chart.values && measure(label, style) < Math.max(slot, k === 1 ? band : 0) + 2) out += halo(d, label, bx + (slot - 2) / 2, v >= 0 ? y1 - 6 : y1 + 14);
      }),
    );
  }

  return lines ? out : out + goal;
}

/** Texto sobre linhas: contorno da cor do papel, para nunca brigar com a grade. */
function halo(d: Draw, s: string, x: number, y: number, anchor = "middle") {
  const c = PAPER[d.theme];
  return `<g stroke="${c.paper}" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke">${d.text(s, x, y, { anchor, fill: c.ink, bold: true })}</g>`;
}

const onFill = (hex: string) => (luminance(hex) > 0.36 ? "#1d1712" : "#fdfcf9");

function barsH(chart: ChartSpec, area: Box, color: (i: number) => string, d: Draw) {
  const c = PAPER[d.theme];
  const style = { size: LABEL, look: d.look };
  const { marks, lo, hi } = range(chart);
  const left = Math.min(area.w * 0.4, Math.max(...chart.labels.map((l) => measure(l, style)), 10) + 10);
  const right = chart.values ? Math.max(...chart.series.flatMap((s) => s.values.filter(num).map((v) => measure(formatNumber(v), { ...style, bold: true }))), 0) + 10 : 6;
  const goal = num(chart.goal);
  const plot: Box = { x: area.x + left, y: area.y + (goal ? 18 : 4), w: Math.max(20, area.w - left - right), h: 0 };
  plot.h = Math.max(20, area.y + area.h - 20 - plot.y);
  const X = (v: number) => plot.x + ((v - lo) / (hi - lo)) * plot.w;
  const band = plot.h / Math.max(1, chart.labels.length);
  let out = "";
  const step = Math.max(...marks.map((m) => measure(formatNumber(m), style))) + 12;
  const every = Math.max(1, Math.ceil(step / (plot.w / Math.max(1, marks.length - 1))));
  marks.forEach((m, i) => {
    out += `<path d="M${n(X(m))} ${n(plot.y)}V${n(plot.y + plot.h)}" stroke="${Math.abs(m) < 1e-9 ? c.muted : c.rule}" stroke-width="1"/>`;
    if (i % every === 0) out += d.text(i === marks.length - 1 || i + every >= marks.length ? formatValue(m, chart.unit) : formatNumber(m), X(m), plot.y + plot.h + 16, { anchor: "middle" });
  });
  const k = chart.series.length;
  const slot = Math.min(30, (band * 0.72) / k);
  chart.labels.forEach((l, i) => {
    const cy = plot.y + band * (i + 0.5);
    out += d.text(fitText(l, left - 10, style), plot.x - 8, cy + 4, { anchor: "end" });
    chart.series.forEach((s, si) => {
      const v = s.values[i];
      if (!num(v)) return;
      const by = cy - (slot * k) / 2 + slot * si + 1;
      out += bar(d, Math.min(X(0), X(v)), by, Math.max(1, Math.abs(X(v) - X(0))), Math.max(2, slot - 2), v >= 0 ? "right" : "left", color(si));
      if (chart.values && slot > 12) out += halo(d, formatNumber(v), v >= 0 ? X(v) + 5 : X(0) + 5, by + slot / 2 + 3, "start");
    });
  });
  if (goal) out += `<path d="M${n(X(chart.goal!))} ${n(plot.y)}V${n(plot.y + plot.h)}" stroke="${c.ink}" stroke-width="1.5" stroke-dasharray="6 4"/>${halo(d, goalText(chart), X(chart.goal!), plot.y - 5)}`;
  return out;
}

/** Fatias em ordem; da sexta em diante, tudo que sobra vira "Outros". */
function donutSlices(chart: ChartSpec) {
  const all = chart.labels.map((name, i) => ({ name, v: chart.series[0]?.values[i] ?? 0 })).filter((s) => s.v > 0);
  if (all.length <= 6) return all;
  const rest = all.slice(5).reduce((a, b) => a + b.v, 0);
  return [...all.slice(0, 5), { name: "Outros", v: rest }];
}

function donutSvg(slices: { name: string; v: number }[], chart: ChartSpec, area: Box, d: Draw) {
  const c = PAPER[d.theme];
  const style = { size: LABEL, look: d.look };
  const total = slices.reduce((a, b) => a + b.v, 0);
  const side = area.w > area.h * 1.25;
  const size = side ? Math.min(area.h, area.w * 0.55) : Math.min(area.w, area.h - slices.length * 20 - 8);
  const R = Math.max(24, size / 2 - 2);
  const cx = side ? area.x + R + 2 : area.x + area.w / 2;
  const cy = area.y + R + 2;
  const inner = R * 0.62;
  let a = -Math.PI / 2;
  let out = "";
  slices.forEach((s, i) => {
    const sweep = (s.v / total) * Math.PI * 2;
    const fill = SERIES[d.theme][i % 6];
    const at = (rad: number, ang: number) => `${n(cx + Math.cos(ang) * rad)} ${n(cy + Math.sin(ang) * rad)}`;
    out +=
      slices.length === 1
        ? `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n((R + inner) / 2)}" fill="none" stroke="${fill}" stroke-width="${n(R - inner)}"/>`
        : `<path d="M${at(R, a)}A${n(R)} ${n(R)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${at(R, a + sweep)}L${at(inner, a + sweep)}A${n(inner)} ${n(inner)} 0 ${sweep > Math.PI ? 1 : 0} 0 ${at(inner, a)}Z" fill="${fill}" stroke="${d.look === "stage" ? c.ink : c.paper}" stroke-width="2" stroke-linejoin="round"/>`;
    a += sweep;
  });
  const size2 = Math.min(24, Math.max(13, inner * 0.42));
  // Somar porcentagens não diz nada: o centro fica livre.
  if (chart.unit !== "%") out += d.text(fitText(formatValue(total, chart.unit), inner * 1.8, { size: size2, bold: true, look: d.look }), cx, cy + size2 * 0.36, { size: size2, bold: true, fill: c.ink, anchor: "middle" });
  const lx = side ? cx + R + 20 : area.x;
  let ly = side ? cy - (slices.length * 20) / 2 + 14 : cy + R + 24;
  const lw = area.x + area.w - lx;
  slices.forEach((s, i) => {
    const value = `${Math.round((s.v / total) * 100)}%`;
    const vw = measure(value, { ...style, bold: true });
    out += `<rect x="${n(lx)}" y="${n(ly - 9)}" width="10" height="10" rx="2" fill="${SERIES[d.theme][i % 6]}"/>${d.text(value, lx + 16, ly, { bold: true, fill: c.ink })}${d.text(fitText(s.name, lw - 24 - vw, style), lx + 22 + vw, ly)}`;
    ly += 20;
  });
  return out;
}

function radarSvg(chart: ChartSpec, area: Box, color: (i: number) => string, d: Draw) {
  const c = PAPER[d.theme];
  const style = { size: LABEL, look: d.look };
  const count = Math.max(3, chart.labels.length);
  const { marks, hi } = range(chart);
  const side = Math.min(area.w * 0.28, Math.max(...chart.labels.map((l) => measure(l, style)), 10) + 8);
  const R = Math.max(24, Math.min(area.w / 2 - side, area.h / 2 - 20));
  const cx = area.x + area.w / 2;
  const cy = area.y + area.h / 2 + 2;
  const at = (i: number, t: number) => {
    const ang = -Math.PI / 2 + (i / count) * Math.PI * 2;
    return { x: cx + Math.cos(ang) * R * t, y: cy + Math.sin(ang) * R * t };
  };
  const ring = (t: number) => Array.from({ length: count }, (_, i) => at(i, t)).map((p, i) => `${i ? "L" : "M"}${n(p.x)} ${n(p.y)}`).join("") + "Z";
  let out = "";
  for (const m of marks) if (m > 0) out += `<path d="${ring(m / hi)}" fill="none" stroke="${c.rule}" stroke-width="1"/>`;
  chart.labels.forEach((l, i) => {
    const p = at(i, 1);
    const q = at(i, 1 + 9 / R);
    out += `<path d="M${n(cx)} ${n(cy)}L${n(p.x)} ${n(p.y)}" stroke="${c.rule}" stroke-width="1"/>`;
    const anchor = Math.abs(p.x - cx) < 4 ? "middle" : p.x > cx ? "start" : "end";
    out += d.text(fitText(l, side + (anchor === "middle" ? R : 0), style), q.x, q.y + (Math.abs(p.x - cx) < 4 ? (p.y < cy ? 0 : 10) : 4), { anchor });
  });
  chart.series.forEach((s, si) => {
    const pts = Array.from({ length: count }, (_, i) => at(i, Math.max(0, Math.min(1, (s.values[i] ?? 0) / hi))));
    out += `<path d="${pts.map((p, i) => `${i ? "L" : "M"}${n(p.x)} ${n(p.y)}`).join("")}Z" fill="${color(si)}" fill-opacity="0.13" stroke="${color(si)}" stroke-width="2.25" stroke-linejoin="round"/>`;
    pts.forEach((p, i) => {
      out += `<circle cx="${n(p.x)}" cy="${n(p.y)}" ${mark(d, color(si))}/>`;
      if (chart.values && chart.series.length === 1 && num(s.values[i])) out += halo(d, formatNumber(s.values[i]!), p.x, p.y - 9);
    });
  });
  return out;
}

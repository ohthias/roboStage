/**
 * Arquivos para a cortadora a laser: DXF e SVG em mm. Furos saem como círculos e cantos
 * como arcos de verdade, não como pedacinhos de reta. Corte na camada CORTE; o nome da
 * peça, na camada MARCA, para gravar fraco ou apagar.
 */
import * as THREE from "three";

type P2 = readonly [number, number];
type Seg = { a: P2; b: P2; arc?: { c: P2; r: number; ccw: boolean } };
type Contour = { circle: { c: P2; r: number } } | { segs: Seg[] };
export interface Drawing {
  contours: Contour[];
  /** nome gravado na peça */
  label: string;
  /** caixa: x, y, largura e altura */
  box: { x: number; y: number; w: number; h: number };
}

const EPS = 1e-6;
const same = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4;

function contour(path: THREE.Path): Contour {
  const [only] = path.curves;
  if (path.curves.length === 1 && only instanceof THREE.EllipseCurve && Math.abs(only.xRadius - only.yRadius) < EPS && Math.abs(only.aEndAngle - only.aStartAngle) > Math.PI * 2 - 1e-4) return { circle: { c: [only.aX, only.aY], r: only.xRadius } };
  const segs: Seg[] = [];
  const line = (a: P2, b: P2) => {
    if (!same(a, b)) segs.push({ a, b });
  };
  for (const c of path.curves) {
    const [p, q] = [c.getPoint(0), c.getPoint(1)];
    const [a, b]: [P2, P2] = [[p.x, p.y], [q.x, q.y]];
    // o caminho do three.js pode ter um salto entre dois trechos: vira reta
    const last = segs[segs.length - 1];
    if (last) line(last.b, a);
    if (c instanceof THREE.EllipseCurve && Math.abs(c.xRadius - c.yRadius) < EPS) {
      if (!same(a, b)) segs.push({ a, b, arc: { c: [c.aX, c.aY], r: c.xRadius, ccw: !c.aClockwise } });
    } else if (c instanceof THREE.LineCurve) line(a, b);
    else c.getPoints(96).reduce((from, to) => (line([from.x, from.y], [to.x, to.y]), to));
  }
  if (segs.length) line(segs[segs.length - 1].b, segs[0].a);
  return { segs };
}

export function drawing(shape: THREE.Shape, label = ""): Drawing {
  const b = new THREE.Box2().setFromPoints(shape.getPoints(64));
  return { contours: [shape, ...shape.holes].map(contour), label, box: { x: b.min.x, y: b.min.y, w: b.max.x - b.min.x, h: b.max.y - b.min.y } };
}

/** leva o desenho a outro lugar; `turn` gira um quarto de volta */
export function moveDrawing(d: Drawing, x: number, y: number, turn = false): Drawing {
  const f = ([a, b]: P2): P2 => (turn ? [-b + x, a + y] : [a + x, b + y]);
  const { box: q } = d;
  return {
    label: d.label,
    contours: d.contours.map((c) => ("circle" in c ? { circle: { c: f(c.circle.c), r: c.circle.r } } : { segs: c.segs.map((s) => ({ a: f(s.a), b: f(s.b), ...(s.arc ? { arc: { ...s.arc, c: f(s.arc.c) } } : {}) })) })),
    box: turn ? { x: -(q.y + q.h) + x, y: q.x + y, w: q.h, h: q.w } : { ...q, x: q.x + x, y: q.y + y },
  };
}

const n = (v: number) => String(Math.round(v * 1e4) / 1e4 + 0);
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/×/g, "x").replace(/[^\x20-\x7e]/g, "").slice(0, 60);
/** altura e lugar do nome: rente à borda de baixo, onde há menos furos */
const mark = ({ label, box }: Drawing) => {
  const h = Math.min(4, box.h * 0.12, (box.w * 0.8) / (Math.max(4, label.length) * 0.75));
  return { h, x: box.x + box.w * 0.1, y: box.y + Math.min(3, box.h * 0.06) };
};

export interface CutOptions {
  /** grava o nome de cada peça */
  marks?: boolean;
}

/** DXF R12, o formato mais aceito; ele não guarda a unidade: 1 = 1 mm */
export function toDxf(list: Drawing[], { marks = true }: CutOptions = {}): string {
  const out: (string | number)[] = ["999", "Medidas em mm", "0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1009", "0", "ENDSEC"];
  const layer = (name: string, color: number) => ["0", "LAYER", "2", name, "70", 0, "62", color, "6", "CONTINUOUS"];
  out.push("0", "SECTION", "2", "TABLES", "0", "TABLE", "2", "LTYPE", "70", 1, "0", "LTYPE", "2", "CONTINUOUS", "70", 0, "3", "Solid line", "72", 65, "73", 0, "40", "0.0", "0", "ENDTAB", "0", "TABLE", "2", "LAYER", "70", 2, ...layer("CORTE", 1), ...layer("MARCA", 5), "0", "ENDTAB", "0", "ENDSEC");
  out.push("0", "SECTION", "2", "ENTITIES");
  const deg = (c: P2, p: P2) => ((Math.atan2(p[1] - c[1], p[0] - c[0]) * 180) / Math.PI + 360) % 360;
  for (const d of list) {
    for (const c of d.contours) {
      if ("circle" in c) {
        out.push("0", "CIRCLE", "8", "CORTE", "10", n(c.circle.c[0]), "20", n(c.circle.c[1]), "30", "0", "40", n(c.circle.r));
        continue;
      }
      for (const { a, b, arc } of c.segs) {
        if (!arc) out.push("0", "LINE", "8", "CORTE", "10", n(a[0]), "20", n(a[1]), "30", "0", "11", n(b[0]), "21", n(b[1]), "31", "0");
        // no DXF o arco sempre anda no sentido anti-horário
        else out.push("0", "ARC", "8", "CORTE", "10", n(arc.c[0]), "20", n(arc.c[1]), "30", "0", "40", n(arc.r), "50", n(deg(arc.c, arc.ccw ? a : b)), "51", n(deg(arc.c, arc.ccw ? b : a)));
      }
    }
    if (marks && d.label) {
      const m = mark(d);
      out.push("0", "TEXT", "8", "MARCA", "10", n(m.x), "20", n(m.y), "30", "0", "40", n(m.h), "1", plain(d.label));
    }
  }
  out.push("0", "ENDSEC", "0", "EOF");
  return out.join("\r\n") + "\r\n";
}

/** caminho SVG de um contorno; y cresce para baixo no SVG */
export function svgPath(c: Contour): string {
  if ("circle" in c) {
    const { c: [x, y], r } = c.circle;
    return `M${n(x - r)} ${n(-y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
  }
  if (!c.segs.length) return "";
  const step = ({ a, b, arc }: Seg) => {
    if (!arc) return `L${n(b[0])} ${n(-b[1])}`;
    const turn = (Math.atan2(b[1] - arc.c[1], b[0] - arc.c[0]) - Math.atan2(a[1] - arc.c[1], a[0] - arc.c[0])) * (arc.ccw ? 1 : -1);
    const big = (turn + Math.PI * 4) % (Math.PI * 2) > Math.PI + 1e-6;
    return `A${n(arc.r)} ${n(arc.r)} 0 ${big ? 1 : 0} ${arc.ccw ? 0 : 1} ${n(b[0])} ${n(-b[1])}`;
  };
  const [x, y] = c.segs[0].a;
  return `M${n(x)} ${n(-y)}${c.segs.map(step).join("")}Z`;
}
const xml = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

/** SVG no tamanho real; `sheet` mostra a chapa inteira */
export function toSvg(list: Drawing[], { marks = true }: CutOptions = {}, sheet?: { w: number; h: number }): string {
  const lo = [Math.min(...list.map((d) => d.box.x)), Math.min(...list.map((d) => d.box.y))];
  const hi = [Math.max(...list.map((d) => d.box.x + d.box.w)), Math.max(...list.map((d) => d.box.y + d.box.h))];
  const view = sheet ? { x: 0, y: -sheet.h, w: sheet.w, h: sheet.h } : { x: lo[0] - 1, y: -hi[1] - 1, w: hi[0] - lo[0] + 2, h: hi[1] - lo[1] + 2 };
  const cut = list.map((d) => `<path d="${d.contours.map(svgPath).join("")}"/>`).join("");
  const text = marks
    ? list.filter((d) => d.label).map((d) => {
        const m = mark(d);
        return `<text x="${n(m.x)}" y="${n(-m.y)}" font-size="${n(m.h * 1.35)}">${xml(d.label)}</text>`;
      }).join("")
    : "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${n(view.w)}mm" height="${n(view.h)}mm" viewBox="${n(view.x)} ${n(view.y)} ${n(view.w)} ${n(view.h)}"><g id="CORTE" fill="none" stroke="#ff0000" stroke-width="0.1">${cut}</g><g id="MARCA" fill="#0000ff" font-family="Arial, sans-serif">${text}</g></svg>\n`;
}

/* ------------------------- folha de corte ------------------------- */

export interface CutSheet {
  /** espessura, mm */
  t: number;
  items: Drawing[];
}
export interface Nest {
  sheets: CutSheet[];
  /** maiores que a chapa */
  tooBig: string[];
}
const EDGE = 5;
const GAP = 3;

/** arruma as peças em chapas de `w` × `h`, em fileiras, separadas por espessura */
export function nest(pieces: { drawing: Drawing; t: number; n: number }[], w: number, h: number): Nest {
  const tooBig = new Set<string>();
  const sheets: (CutSheet & { rows: { y: number; h: number; x: number }[] })[] = [];
  const [W, H] = [w - 2 * EDGE, h - 2 * EDGE];
  const all = pieces
    .flatMap((p) => Array.from({ length: p.n }, () => p))
    .map((p) => {
      const { box } = p.drawing;
      // deitada ocupa fileiras mais baixas, se couber
      const turn = box.h > box.w ? box.h <= W && box.w <= H : !(box.w <= W && box.h <= H);
      const [pw, ph] = turn ? [box.h, box.w] : [box.w, box.h];
      return { ...p, turn, pw, ph };
    })
    .filter((p) => {
      const ok = p.pw <= W && p.ph <= H;
      if (!ok) tooBig.add(p.drawing.label);
      return ok;
    })
    .sort((a, b) => a.t - b.t || b.ph - a.ph || b.pw - a.pw);
  for (const p of all) {
    let done = false;
    const place = (s: (typeof sheets)[number], x: number, y: number) => {
      const q = moveDrawing(p.drawing, 0, 0, p.turn);
      s.items.push(moveDrawing(q, EDGE + x - q.box.x, EDGE + y - q.box.y));
      done = true;
    };
    for (const s of sheets) {
      if (done || s.t !== p.t) continue;
      const row = s.rows.find((r) => r.h >= p.ph && r.x + p.pw <= W);
      if (row) {
        place(s, row.x, row.y);
        row.x += p.pw + GAP;
        continue;
      }
      const last = s.rows[s.rows.length - 1];
      const y = last.y + last.h + GAP;
      if (y + p.ph <= H) {
        place(s, 0, y);
        s.rows.push({ y, h: p.ph, x: p.pw + GAP });
      }
    }
    if (!done) {
      const s = { t: p.t, items: [], rows: [{ y: 0, h: p.ph, x: p.pw + GAP }] };
      sheets.push(s);
      place(s, 0, 0);
    }
  }
  return { sheets: sheets.map(({ t, items }) => ({ t, items })), tooBig: [...tooBig] };
}

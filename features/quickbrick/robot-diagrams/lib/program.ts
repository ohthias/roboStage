/**
 * Fluxo do Programa: passos escritos em lista, com decisões e repetições, que
 * viram fluxograma e pseudocódigo. Sem arrastar caixa: o desenho se arruma sozinho
 * e funciona no celular.
 */
import { obj, plural, text, uid, type Issue } from "./shared";

export type StepKind = "acao" | "esperar" | "decisao" | "repetir";
export type Step = { id: string; kind: StepKind; text: string; /** decisão: "sim"; repetição: o que se repete */ yes: Step[]; no: Step[] };
export type Program = { start: string; steps: Step[] };
export const STEP_LABEL: Record<StepKind, string> = { acao: "Fazer", esperar: "Esperar até", decisao: "Se", repetir: "Repetir" };
export const MAX_STEPS = 80;
export const MAX_DEPTH = 4;
const KINDS = Object.keys(STEP_LABEL) as StepKind[];

export const newStep = (kind: StepKind): Step => ({ id: uid(), kind, text: "", yes: [], no: [] });
export const branches = (s: Step): ("yes" | "no")[] => (s.kind === "decisao" ? ["yes", "no"] : s.kind === "repetir" ? ["yes"] : []);

export function sanitizeProgram(raw: unknown): Program {
  const seen = new Set<string>();
  let total = 0;
  const read = (v: unknown, depth: number): Step[] => {
    if (!Array.isArray(v) || depth > MAX_DEPTH) return [];
    const out: Step[] = [];
    for (const r of v) {
      if (total >= MAX_STEPS) break;
      const s = obj(r);
      if (!KINDS.includes(s.kind as StepKind)) continue;
      total++;
      let id = text(s.id, 40) || uid();
      if (seen.has(id)) id = uid();
      seen.add(id);
      const kind = s.kind as StepKind;
      // No último nível não há onde pôr o que vem dentro.
      const yes = kind === "decisao" || kind === "repetir" ? read(s.yes, depth + 1) : [];
      out.push({ id, kind, text: text(s.text, 160), yes, no: kind === "decisao" ? read(s.no, depth + 1) : [] });
    }
    return out;
  };
  const d = obj(raw);
  return { start: text(d.start, 80, "Botão de início"), steps: read(d.steps, 1) };
}

export const allSteps = (list: Step[]): Step[] => list.flatMap((s) => [s, ...allSteps(s.yes), ...allSteps(s.no)]);
/** Troca a lista em que o passo `id` está. */
export function editList(list: Step[], id: string, change: (list: Step[], index: number) => Step[]): Step[] {
  const i = list.findIndex((s) => s.id === id);
  if (i >= 0) return change(list, i);
  return list.map((s) => (s.yes.length || s.no.length ? { ...s, yes: editList(s.yes, id, change), no: editList(s.no, id, change) } : s));
}
export const patchStep = (list: Step[], id: string, patch: Partial<Step>) => editList(list, id, (l, i) => l.map((s, j) => (j === i ? { ...s, ...patch } : s)));

export function pseudocode(p: Program): string {
  const lines: string[] = [`início: ${p.start || "Botão de início"}`];
  const write = (list: Step[], pad: string) => {
    if (!list.length) lines.push(`${pad}(nada)`);
    for (const s of list) {
      const t = s.text.trim() || "…";
      if (s.kind === "acao") lines.push(`${pad}${t}`);
      else if (s.kind === "esperar") lines.push(`${pad}esperar até ${t}`);
      else if (s.kind === "repetir") {
        lines.push(`${pad}repetir ${t}:`);
        write(s.yes, `${pad}    `);
      } else {
        lines.push(`${pad}se ${t}:`);
        write(s.yes, `${pad}    `);
        if (s.no.length) {
          lines.push(`${pad}senão:`);
          write(s.no, `${pad}    `);
        }
      }
    }
  };
  write(p.steps, "");
  lines.push("fim");
  return lines.join("\n");
}

export function programIssues(p: Program): Issue[] {
  const all = allSteps(p.steps);
  const out: Issue[] = [];
  const blank = all.filter((s) => !s.text.trim()).length;
  if (blank) out.push({ id: "vazio", level: "warning", text: `${plural(blank, "passo sem texto", "passos sem texto")}.` });
  if (all.some((s) => s.kind === "decisao" && !s.yes.length && !s.no.length)) out.push({ id: "decisao", level: "warning", text: "Há um “Se” sem nada dentro: os dois caminhos fazem a mesma coisa." });
  if (all.some((s) => s.kind === "repetir" && !s.yes.length)) out.push({ id: "laco", level: "warning", text: "Há um “Repetir” vazio." });
  const forever = p.steps.findIndex((s) => s.kind === "repetir" && /\b(sempre|para sempre|infinit)/i.test(s.text));
  if (forever >= 0 && forever < p.steps.length - 1) out.push({ id: "sempre", level: "error", text: "O que vem depois de “repetir para sempre” nunca acontece." });
  return out;
}

/* ------------------------------------------------------------------ desenho */

export type Shape = { id: string; kind: StepKind | "inicio" | "fim"; x: number; y: number; w: number; h: number; lines: string[] };
export type Edge = { points: [number, number][]; arrow: boolean; label?: { x: number; y: number; text: string } };
export type Chart = { width: number; height: number; shapes: Shape[]; edges: Edge[] };

const W = 168;
const GAP = 26;
const SIDE = 28;
const LINE = 16;
/** Quebra em linhas de até `max` letras, no máximo 4. */
export function wrap(s: string, max = 22): string[] {
  const out: string[] = [];
  let cur = "";
  for (const word of (s.trim() || "…").split(/\s+/)) {
    if (cur && `${cur} ${word}`.length > max) {
      out.push(cur);
      cur = word;
    } else cur = cur ? `${cur} ${word}` : word;
  }
  out.push(cur);
  return out.length > 4 ? [...out.slice(0, 3), `${out[3].slice(0, max - 1)}…`] : out.map((l) => (l.length > max + 4 ? `${l.slice(0, max + 3)}…` : l));
}

type Size = { left: number; right: number; height: number };
const boxHeight = (s: Step) => wrap(s.kind === "esperar" ? `Esperar até ${s.text}` : s.kind === "repetir" ? `Repetir ${s.text}` : s.text, s.kind === "decisao" ? 18 : 22).length * LINE + (s.kind === "decisao" ? 44 : 22);

/** `left` e `right` são medidos a partir do eixo por onde o fluxo desce. */
function sizeOf(s: Step): Size {
  const h = boxHeight(s);
  if (s.kind === "decisao") {
    const [y, n] = [sizeList(s.yes), sizeList(s.no)];
    return { left: Math.max(W / 2, y.left + y.right + SIDE / 2), right: Math.max(W / 2, n.left + n.right + SIDE / 2), height: h + GAP + Math.max(y.height, n.height) + GAP / 2 };
  }
  if (s.kind === "repetir") {
    const b = sizeList(s.yes);
    return { left: Math.max(W / 2, b.left) + SIDE, right: Math.max(W / 2, b.right) + SIDE, height: h + GAP + b.height + GAP };
  }
  return { left: W / 2, right: W / 2, height: h };
}
function sizeList(list: Step[]): Size {
  if (!list.length) return { left: SIDE, right: SIDE, height: 0 };
  const sizes = list.map(sizeOf);
  return { left: Math.max(...sizes.map((s) => s.left)), right: Math.max(...sizes.map((s) => s.right)), height: sizes.reduce((h, s) => h + s.height, 0) + GAP * (list.length - 1) };
}

export function layoutProgram(p: Program): Chart {
  const shapes: Shape[] = [];
  const edges: Edge[] = [];
  const body = sizeList(p.steps);
  const cx = Math.max(body.left, W / 2) + 12;
  const line = (points: [number, number][], arrow = true, label?: Edge["label"]) => edges.push({ points, arrow, label });

  const list = (steps: Step[], x: number, y: number): number => {
    let at = y;
    steps.forEach((s, i) => {
      if (i) {
        line([[x, at], [x, at + GAP]]);
        at += GAP;
      }
      at = step(s, x, at);
    });
    return at;
  };
  const step = (s: Step, x: number, y: number): number => {
    const h = boxHeight(s);
    const label = s.kind === "esperar" ? `Esperar até ${s.text.trim() || "…"}` : s.kind === "repetir" ? `Repetir ${s.text.trim() || "…"}` : s.text;
    shapes.push({ id: s.id, kind: s.kind, x: x - W / 2, y, w: W, h, lines: wrap(label, s.kind === "decisao" ? 18 : 22) });
    if (s.kind === "decisao") {
      const [ys, ns] = [sizeList(s.yes), sizeList(s.no)];
      const [lx, rx] = [Math.min(x - W / 2 - 1, x - ys.right - SIDE / 2), Math.max(x + W / 2 + 1, x + ns.left + SIDE / 2)];
      const mid = y + h / 2;
      const top = y + h + GAP;
      const bottom = y + h + GAP + Math.max(ys.height, ns.height) + GAP / 2;
      line([[x - W / 2, mid], [lx, mid], [lx, top]], s.yes.length > 0, { x: x - W / 2 - 4, y: mid - 6, text: "sim" });
      line([[x + W / 2, mid], [rx, mid], [rx, top]], s.no.length > 0, { x: x + W / 2 + 4, y: mid - 6, text: "não" });
      const [ye, ne] = [list(s.yes, lx, top), list(s.no, rx, top)];
      line([[lx, ye], [lx, bottom], [x, bottom]], false);
      line([[rx, ne], [rx, bottom], [x, bottom]], false);
      return bottom;
    }
    if (s.kind === "repetir") {
      const b = sizeList(s.yes);
      const side = Math.max(W / 2, b.left) + SIDE / 2;
      const out = Math.max(W / 2, b.right) + SIDE / 2;
      line([[x, y + h], [x, y + h + GAP]], s.yes.length > 0);
      const end = list(s.yes, x, y + h + GAP);
      const bottom = end + GAP;
      line([[x, end], [x, end + GAP / 2], [x - side, end + GAP / 2], [x - side, y + h / 2], [x - W / 2, y + h / 2]]);
      line([[x + W / 2, y + h / 2], [x + out, y + h / 2], [x + out, bottom], [x, bottom]], false, { x: x + W / 2 + 4, y: y + h / 2 - 6, text: "fim" });
      return bottom;
    }
    return y + h;
  };

  const startLines = wrap(p.start || "Início");
  const startH = startLines.length * LINE + 16;
  shapes.push({ id: "inicio", kind: "inicio", x: cx - W / 2, y: 8, w: W, h: startH, lines: startLines });
  let y = 8 + startH;
  line([[cx, y], [cx, y + GAP]]);
  y += GAP;
  if (p.steps.length) {
    y = list(p.steps, cx, y);
    line([[cx, y], [cx, y + GAP]]);
    y += GAP;
  }
  shapes.push({ id: "fim", kind: "fim", x: cx - 44, y, w: 88, h: 32, lines: ["Fim"] });
  return { width: cx + Math.max(body.right, W / 2) + 12, height: y + 40, shapes, edges };
}

export function summarizeProgram(raw: unknown): string {
  const all = allSteps(sanitizeProgram(raw).steps);
  const n = (k: StepKind) => all.filter((s) => s.kind === k).length;
  return [plural(all.length, "passo", "passos"), n("decisao") > 0 && plural(n("decisao"), "decisão", "decisões"), n("repetir") > 0 && plural(n("repetir"), "repetição", "repetições")].filter(Boolean).join(", ");
}

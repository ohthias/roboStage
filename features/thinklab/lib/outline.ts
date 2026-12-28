import type { Item, LineItem, NamedTone, OutlineMode, ShapeItem, TextItem } from "@/features/thinklab/types";
import { growToText, newId, sizeText } from "./board";
import { FRAME_HEAD } from "./geometry";
import { layered } from "./layout";
import { measure } from "./text";

/**
 * "Escrever": texto simples vira diagrama.
 *
 * Fluxo: uma linha por passo. Pergunta (termina em "?") vira decisão, e as
 * linhas recuadas embaixo dela são os caminhos, com o rótulo antes dos dois
 * pontos ("sim: Seguir a linha"). "-> Passo" volta para um passo já escrito.
 * Mapa e árvore: o recuo diz quem sai de quem. Linha do tempo e escada:
 * "quando: o quê". Ciclo: a primeira linha é o nome, as recuadas são as etapas.
 * Colunas: sem recuo é a coluna, recuado é o cartão. Causas: o problema em
 * cima, as causas recuadas e os detalhes delas um passo mais para dentro.
 */
export type OutlineLine = { text: string; children: OutlineLine[] };

export const OUTLINE_EXAMPLES: Record<OutlineMode, string> = {
  flow: `Início
Ler os sensores de cor
Os dois veem branco?
  sim: Seguir em frente
  não: Corrigir a direção
Chegou na base?
  não: -> Ler os sensores de cor
Fim`,
  map: `Robô 2027
  Base
    Duas rodas grandes
    Peso baixo
  Anexos
    Garra
    Empurrador
  Programação
    Seguidor de linha
    Giro com giroscópio
  Testes
    10 saídas por dia`,
  timeline: `Janeiro: Montar a base
Fevereiro: Testar os anexos
Março: Regional
Maio: Ajustar a estratégia
Junho: Nacional`,
  tree: `Equipe
  Robô
    Montagem
    Programação
    Pilotos
  Projeto
    Pesquisa
    Protótipo
  Comunicação
    Redes
    Caderno`,
  cycle: `Ciclo de treino
  Escolher a missão
  Montar o anexo
  Fazer 10 saídas
  Olhar os números
  Ajustar`,
  columns: `A fazer
  Trocar os pneus
  Treinar a troca de anexo
Fazendo
  Seguidor de linha
Pronto
  Base montada
  Garra testada`,
  stairs: `Base: Robô anda reto
Sensores: Segue a linha
Anexos: Resolve 3 missões
Ritmo: 10 saídas sem erro
Regional: Pronto para competir`,
  fish: `O robô erra a segunda saída
  Construção
    Roda solta no eixo
    Anexo balança
  Programação
    Tempo no lugar de sensor
    Giro sem correção
  Bateria
    Testes com cargas diferentes
  Mesa
    Tapete dobrado
    Parede fora do lugar
  Pilotos
    Cada um alinha de um jeito
  Medição
    Poucas repetições`,
};

export function parseOutline(text: string): OutlineLine[] {
  const root: OutlineLine[] = [];
  const stack: { indent: number; node: OutlineLine }[] = [];
  for (const raw of text.split("\n").slice(0, 200)) {
    const body = raw.replace(/\t/g, "  ");
    const clean = body.trim().replace(/^[-*•]\s+(?!>)/, "");
    if (!clean) continue;
    const indent = body.length - body.trimStart().length;
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const node: OutlineLine = { text: clean.slice(0, 300), children: [] };
    (stack.length ? stack[stack.length - 1].node.children : root).push(node);
    stack.push({ indent, node });
  }
  return root;
}

const key = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function split(text: string): { label?: string; rest: string } {
  const m = /^([^:]{1,40}):\s+(.*)$/.exec(text) ?? /^([^:]{1,40}):$/.exec(text);
  return m ? { label: m[1].trim(), rest: (m[2] ?? "").trim() } : { rest: text };
}

const jumpOf = (text: string) => /^(?:->|=>|→)\s*(.+)$/.exec(text)?.[1] ?? null;
const EDGE_WORDS = /^(inicio|comeco|fim|termino|final|largada|chegada)$/;

type Flow = { nodes: { id: string; text: string; kind: "step" | "decision" | "edge" }[]; edges: { from: string; to: string; label?: string }[] };

export function readFlow(lines: OutlineLine[]): Flow {
  const flow: Flow = { nodes: [], edges: [] };
  const byText = new Map<string, string>();
  const jumps: { from: Out; to: string }[] = [];
  type Out = { from: string; label?: string };

  const link = (outs: Out[], to: string) => {
    for (const o of outs) flow.edges.push({ from: o.from, to, label: o.label });
  };
  const walk = (list: OutlineLine[], entry: Out[]): Out[] => {
    let outs = entry;
    for (const line of list) {
      const jump = jumpOf(line.text);
      if (jump) {
        for (const from of outs) jumps.push({ from, to: key(jump) });
        outs = [];
        continue;
      }
      const decision = line.text.endsWith("?") || (line.children.length > 1 && line.children.some((c) => split(c.text).label));
      const id = `n${flow.nodes.length}`;
      flow.nodes.push({ id, text: line.text, kind: decision ? "decision" : EDGE_WORDS.test(key(line.text)) ? "edge" : "step" });
      if (!byText.has(key(line.text))) byText.set(key(line.text), id);
      link(outs, id);
      if (!line.children.length) {
        outs = [{ from: id }];
        continue;
      }
      // Cada filho com rótulo abre um caminho; sem rótulo, continua o anterior.
      const branches: { label?: string; steps: OutlineLine[] }[] = [];
      for (const child of line.children) {
        const { label, rest } = decision ? split(child.text) : { label: undefined, rest: child.text };
        if (label || !branches.length || !decision) branches.push({ label, steps: [] });
        const steps = branches[branches.length - 1].steps;
        if (rest) steps.push({ text: rest, children: child.children });
        else steps.push(...child.children);
      }
      outs = branches.flatMap((b) => walk(b.steps, [{ from: id, label: b.label }]));
      if (decision && branches.length === 1) {
        const other: Record<string, string> = { sim: "não", nao: "sim", s: "não", n: "sim" };
        outs = [{ from: id, label: other[key(branches[0].label ?? "")] }, ...outs];
      }
    }
    return outs;
  };
  walk(lines, []);
  for (const j of jumps) {
    const to = byText.get(j.to) ?? [...byText].find(([k]) => k.startsWith(j.to))?.[1];
    if (to) flow.edges.push({ from: j.from.from, to, label: j.from.label });
  }
  return flow;
}

const shape = (over: Partial<ShapeItem> & { text: string }): ShapeItem => ({ id: newId(), type: "shape", shape: "card", x: 0, y: 0, w: 168, h: 52, tone: "ink", fill: "paper", size: 15, align: "center", ...over });

const fitWidth = (text: string, min: number, max: number, pad: number, size = 15, bold = false) => Math.round(Math.max(min, Math.min(max, measure(text, { size, bold, look: "clean" }) + pad)));

/** Texto → itens, já agrupados, a partir de (0, 0). */
export function outlineItems(text: string, mode: OutlineMode, group = newId()): Item[] {
  const lines = parseOutline(text);
  if (!lines.length) return [];
  const items = BUILD[mode](lines);
  return items.map((i) => ({ ...i, group }));
}

function flowItems(lines: OutlineLine[]): Item[] {
  const flow = readFlow(lines);
  const nodes = flow.nodes.map((v) => {
    const base =
      v.kind === "decision"
        ? shape({ text: v.text, shape: "diamond", tone: "yellow", fill: "solid", w: fitWidth(v.text, 150, 210, 70), h: 84 })
        : v.kind === "edge"
          ? shape({ text: v.text, shape: "pill", tone: "ink", fill: "solid", w: fitWidth(v.text, 110, 200, 44), h: 42 })
          : shape({ text: v.text, w: fitWidth(v.text, 130, 200, 36) });
    return { v, item: growToText(base, "clean") };
  });
  const byId = new Map(nodes.map((x) => [x.v.id, x.item]));
  // Volta para um passo de antes: tracejada, para não se confundir com o caminho.
  const rank = (id: string) => Number(id.slice(1));
  const links: LineItem[] = flow.edges.map((e) => line(byId.get(e.from)!.id, byId.get(e.to)!.id, { label: e.label, headB: true, ...(rank(e.to) <= rank(e.from) ? { dash: true } : {}) }));
  const placed = layered(nodes.map((x) => x.item), links.map((l) => ({ id: l.id, from: l.a.item!, to: l.b.item! })), "down");
  return [
    ...links.map((l) => {
      const way = placed.lines.get(l.id);
      return way ? { ...l, a: { ...l.a, side: way.a }, b: { ...l.b, side: way.b }, ...(way.bend === undefined ? {} : { bend: Math.round(way.bend) }) } : l;
    }),
    ...nodes.map((x) => ({ ...x.item, x: Math.round(placed.at.get(x.item.id)!.x), y: Math.round(placed.at.get(x.item.id)!.y) })),
  ];
}

export const line = (from: string, to: string, over: Partial<LineItem> = {}): LineItem => ({
  id: newId(),
  type: "line",
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  a: { x: 0, y: 0, item: from },
  b: { x: 0, y: 0, item: to },
  route: "elbow",
  tone: "ink",
  weight: 1.75,
  ...over,
});

const BRANCH_TONES: NamedTone[] = ["red", "blue", "yellow", "green", "sky"];

function mapItems(lines: OutlineLine[]): Item[] {
  // Várias linhas sem recuo: a primeira é o centro.
  const top: OutlineLine = lines.length === 1 ? lines[0] : { text: lines[0].text, children: [...lines[0].children, ...lines.slice(1)] };
  const nodes: Item[] = [];
  const links: Item[] = [];
  const root = growToText(shape({ text: top.text, tone: "ink", fill: "solid", size: 18, bold: true, w: fitWidth(top.text, 140, 240, 44, 18, true), h: 60 }), "clean");
  nodes.push(root);
  const cx = root.w / 2;
  const half = Math.ceil(top.children.length / 2);
  const both = top.children.length > 3;

  type Placed = { item: ShapeItem | TextItem; height: number; kids: Placed[]; tone: NamedTone };
  const build = (l: OutlineLine, depth: number, tone: NamedTone): Placed => {
    const item =
      depth === 1
        ? growToText(shape({ text: l.text, tone, fill: "soft", bold: true, w: fitWidth(l.text, 90, 190, 32, 15, true), h: 40 }), "clean")
        : sizeText({ id: newId(), type: "text", x: 0, y: 0, w: 190, h: 0, text: l.text, tone: "ink", size: 14, align: "left", ...(measure(l.text, { size: 14, look: "clean" }) > 190 ? { wrap: true } : {}) }, "clean");
    const kids = l.children.map((c) => build(c, depth + 1, tone));
    return { item, kids, tone, height: Math.max(item.h + (depth === 1 ? 18 : 10), kids.reduce((s, k) => s + k.height, 0)) };
  };
  const place = (node: Placed, parent: Item, edge: number, y: number, dir: 1 | -1) => {
    const it = node.item;
    it.x = Math.round(dir > 0 ? edge : edge - it.w);
    it.y = Math.round(y + node.height / 2 - it.h / 2);
    nodes.push(it);
    links.push(line(parent.id, it.id, { route: "curve", tone: node.tone, weight: parent.id === root.id ? 2.5 : 1.75, a: { x: 0, y: 0, item: parent.id, side: dir > 0 ? "right" : "left" }, b: { x: 0, y: 0, item: it.id, side: dir > 0 ? "left" : "right" } }));
    let ky = y + (node.height - node.kids.reduce((s, k) => s + k.height, 0)) / 2;
    for (const k of node.kids) {
      place(k, it, dir > 0 ? it.x + it.w + 52 : it.x - 52, ky, dir);
      ky += k.height;
    }
  };
  const sides: [OutlineLine[], 1 | -1][] = both ? [[top.children.slice(0, half), 1], [top.children.slice(half), -1]] : [[top.children, 1]];
  for (const [kids, dir] of sides) {
    const placed = kids.map((k) => build(k, 1, BRANCH_TONES[top.children.indexOf(k) % BRANCH_TONES.length]));
    let y = root.h / 2 - placed.reduce((s, p) => s + p.height, 0) / 2;
    for (const p of placed) {
      place(p, root, dir > 0 ? cx + root.w / 2 + 76 : cx - root.w / 2 - 76, y, dir);
      y += p.height;
    }
  }
  return [...links, ...nodes];
}

function timelineItems(lines: OutlineLine[]): Item[] {
  const step = 190;
  const items: Item[] = [
    { id: newId(), type: "line", x: 0, y: 0, w: 0, h: 0, a: { x: -40, y: 0 }, b: { x: step * lines.length - 40, y: 0 }, route: "straight", headB: true, tone: "ink", weight: 2.5 },
  ];
  lines.forEach((l, i) => {
    const { label, rest } = split(l.text);
    const x = i * step + step / 2 - 40;
    const tone = BRANCH_TONES[i % BRANCH_TONES.length];
    const above = i % 2 === 0;
    const body = [rest || (label ? "" : l.text), ...l.children.map((c) => `• ${c.text}`)].filter(Boolean).join("\n");
    const card = growToText(shape({ text: body || label || "", tone, fill: "soft", w: 164, h: 52, size: 14, align: l.children.length ? "left" : "center" }), "clean");
    card.x = x - card.w / 2;
    card.y = above ? -44 - card.h : 44;
    const pin = shape({ text: "", shape: "ellipse", tone, fill: "solid", x: x - 8, y: -8, w: 16, h: 16 });
    items.push(line(pin.id, card.id, { route: "straight", tone, a: { x: 0, y: 0, item: pin.id, side: above ? "top" : "bottom" }, b: { x: 0, y: 0, item: card.id, side: above ? "bottom" : "top" } }), pin, card);
    if (label && body) {
      const when = sizeText({ id: newId(), type: "text", x: 0, y: 0, w: 0, h: 0, text: label, tone: "ink", size: 15, bold: true, align: "left" }, "clean");
      items.push({ ...when, x: Math.round(x - when.w / 2), y: above ? 16 : -16 - when.h });
    }
  });
  return items;
}

/** Assunto único em cima; várias linhas soltas ficam lado a lado. */
function treeItems(lines: OutlineLine[]): Item[] {
  const nodes: ShapeItem[] = [];
  const links: LineItem[] = [];
  const add = (l: OutlineLine, depth: number, tone: NamedTone, parent?: ShapeItem) => {
    const { label, rest } = split(l.text);
    const text = label && rest ? `${label}\n${rest}` : l.text;
    const wide = Math.max(...text.split("\n").map((t) => fitWidth(t, 104, 190, 34, 15, depth < 2)));
    const node = growToText(shape({ text, w: wide, h: 46, bold: depth < 2 || undefined, tone: depth ? tone : "ink", fill: depth < 2 ? "solid" : "paper" }), "clean");
    nodes.push(node);
    if (parent) links.push(line(parent.id, node.id, { tone: "ink", weight: 2, a: { x: 0, y: 0, item: parent.id, side: "bottom" }, b: { x: 0, y: 0, item: node.id, side: "top" } }));
    l.children.forEach((c, i) => add(c, depth + 1, depth ? tone : BRANCH_TONES[i % BRANCH_TONES.length], node));
  };
  lines.forEach((l, i) => add(l, lines.length > 1 ? 1 : 0, BRANCH_TONES[i % BRANCH_TONES.length]));
  const placed = layered(nodes, links.map((l) => ({ id: l.id, from: l.a.item!, to: l.b.item! })), "down");
  return [...links, ...nodes.map((v) => ({ ...v, x: Math.round(placed.at.get(v.id)!.x), y: Math.round(placed.at.get(v.id)!.y) }))];
}

function cycleItems(lines: OutlineLine[]): Item[] {
  const named = lines.length === 1 && lines[0].children.length > 0;
  const steps = named ? lines[0].children : lines;
  const nodes = steps.map((l, i) => growToText(shape({ text: [l.text, ...l.children.map((c) => c.text)].join("\n"), tone: BRANCH_TONES[i % BRANCH_TONES.length], fill: "soft", bold: true, w: fitWidth(l.text, 120, 170, 36, 15, true), h: 50 }), "clean"));
  const tall = Math.max(...nodes.map((v) => v.h));
  // Raio que deixa espaço para a seta entre duas etapas vizinhas.
  const R = Math.max(118, (nodes.length * (tall + 74)) / (Math.PI * 2), nodes.length > 2 ? 150 : 0);
  nodes.forEach((v, i) => {
    const a = -Math.PI / 2 + (i / nodes.length) * Math.PI * 2;
    v.x = Math.round(Math.cos(a) * R * 1.4 - v.w / 2);
    v.y = Math.round(Math.sin(a) * R - v.h / 2);
  });
  const links = nodes.length > 1 ? nodes.map((v, i) => line(v.id, nodes[(i + 1) % nodes.length].id, { route: nodes.length === 2 ? "curve" : "straight", headB: true, weight: 2.5, ...(nodes.length === 2 ? { a: { x: 0, y: 0, item: v.id, side: i ? ("left" as const) : ("right" as const) }, b: { x: 0, y: 0, item: nodes[1 - i].id, side: i ? ("left" as const) : ("right" as const) } } : {}) })) : [];
  if (!named) return [...links, ...nodes];
  const title = sizeText({ id: newId(), type: "text", x: 0, y: 0, w: Math.min(190, R * 1.2), h: 0, text: lines[0].text, tone: "ink", size: 20, bold: true, align: "center", wrap: true, mark: true }, "clean");
  return [...links, ...nodes, { ...title, x: Math.round(-title.w / 2), y: Math.round(-title.h / 2) }];
}

function columnItems(lines: OutlineLine[]): Item[] {
  const [w, gap, pad] = [216, 22, 14];
  const columns = lines.map((l, i) => {
    const x = i * (w + gap);
    let y = FRAME_HEAD + pad;
    const cards = l.children.map((c) => {
      const card = growToText(shape({ text: [c.text, ...c.children.map((k) => `• ${k.text}`)].join("\n"), x: x + pad, y, w: w - pad * 2, h: 46, size: 14, align: "left", tone: BRANCH_TONES[i % BRANCH_TONES.length] }), "clean");
      y += card.h + 12;
      return card;
    });
    return { l, x, cards, h: Math.max(y + 4, 120) };
  });
  const h = Math.max(...columns.map((c) => c.h));
  return columns.flatMap((c, i): Item[] => [shape({ text: c.l.text, shape: "frame", tone: BRANCH_TONES[i % BRANCH_TONES.length], fill: "soft", x: c.x, y: 0, w, h, size: 14 }), ...c.cards]);
}

/** Degraus de bloco, cada um mais alto que o anterior. */
function stairItems(lines: OutlineLine[]): Item[] {
  const items: Item[] = [];
  const w = 158;
  const rise = Math.max(34, Math.min(56, 260 / lines.length));
  lines.forEach((l, i) => {
    const { label, rest } = split(l.text);
    const tone = BRANCH_TONES[i % BRANCH_TONES.length];
    const h = 60 + i * rise;
    items.push(shape({ text: label && rest ? label : String(i + 1), shape: "brick", tone, fill: "solid", bold: true, size: 17, x: i * (w + 6), y: -h, w, h }));
    const note = sizeText({ id: newId(), type: "text", x: i * (w + 6) + 4, y: 0, w: w - 14, h: 0, text: [label && rest ? rest : l.text, ...l.children.map((c) => `• ${c.text}`)].join("\n"), tone: "ink", size: 14, align: "left", wrap: true }, "clean");
    items.push({ ...note, y: Math.round(-h - note.h - 12) });
  });
  return items;
}

/** Espinha de peixe: causas em cima e embaixo, na ordem em que foram escritas. */
function fishItems(lines: OutlineLine[]): Item[] {
  const top: OutlineLine = lines.length === 1 ? lines[0] : { text: lines[0].text, children: [...lines[0].children, ...lines.slice(1)] };
  const causes = top.children;
  const up = Math.ceil(causes.length / 2);
  const step = 236;
  const lean = 92;
  const reach = Math.max(1, up) * step;
  const most = Math.max(1, ...causes.map((c) => c.children.length));
  const arm = Math.max(150, 70 + most * 44);
  const free = (ax: number, ay: number, bx: number, by: number, over: Partial<LineItem>): LineItem => ({ ...line("", ""), a: { x: ax, y: ay }, b: { x: bx, y: by }, route: "straight", ...over });
  const head = growToText(shape({ text: top.text, tone: "red", fill: "solid", size: 16, bold: true, w: 190, h: 88 }), "clean");
  const items: Item[] = [free(0, 0, reach + 40, 0, { headB: true, weight: 3.5 }), { ...head, x: reach + 44, y: Math.round(-head.h / 2) }];
  causes.forEach((c, i) => {
    const above = i < up;
    const k = above ? i : i - up;
    const tone = BRANCH_TONES[i % BRANCH_TONES.length];
    const foot = (k + 1) * step - 30;
    const tag = growToText(shape({ text: c.text, tone, fill: tone === "yellow" ? "solid" : "soft", bold: true, w: fitWidth(c.text, 110, 170, 32, 15, true), h: 40 }), "clean");
    tag.x = Math.round(foot - lean - tag.w / 2);
    tag.y = above ? -arm - tag.h : arm;
    items.push(free(foot - lean, above ? -arm : arm, foot, 0, { tone, weight: 2.5 }), tag);
    // Os detalhes ficam à esquerda do osso, seguindo a inclinação dele.
    c.children.forEach((d, j) => {
      const note = sizeText({ id: newId(), type: "text", x: 0, y: 0, w: 118, h: 0, text: d.text, tone: "ink", size: 13, align: "right", wrap: true }, "clean");
      const mid = arm - 34 - j * ((arm - 50) / Math.max(1, c.children.length));
      const y = above ? -mid : mid;
      const x = foot - (mid / arm) * lean - 12;
      items.push({ ...note, x: Math.round(x - note.w), y: Math.round(y - note.h / 2) });
    });
  });
  return items;
}

const BUILD: Record<OutlineMode, (lines: OutlineLine[]) => Item[]> = { flow: flowItems, map: mapItems, timeline: timelineItems, tree: treeItems, cycle: cycleItems, columns: columnItems, stairs: stairItems, fish: fishItems };

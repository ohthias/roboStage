import type { ArtItem, Board, ChartItem, Item, LineItem, NamedTone, ShapeItem, TextItem } from "@/features/thinklab/types";
import { newId, sizeText } from "./board";
import { EMPTY_CHART } from "./chart-core";
import { OUTLINE_EXAMPLES, line, outlineItems } from "./outline";

/**
 * Pontos de partida. Cada um é montado na hora com os mesmos itens que a pessoa
 * cria à mão, então tudo nele se edita. Exemplos são de robótica, não de empresa.
 */
export type TemplateId = "fluxo" | "mapa" | "linha-do-tempo" | "ishikawa" | "5w2h" | "swot" | "empatia" | "ciclo" | "grafico" | "robo";

export type Template = { id: TemplateId; name: string; hint: string; build: () => Pick<Board, "items" | "outlines"> };

const shape = (x: number, y: number, w: number, h: number, text: string, over: Partial<ShapeItem> = {}): ShapeItem => ({ id: newId(), type: "shape", shape: "card", x, y, w, h, text, tone: "ink", fill: "paper", size: 14, align: "center", ...over });
const text = (x: number, y: number, value: string, over: Partial<TextItem> = {}): TextItem => sizeText({ id: newId(), type: "text", x, y, w: 0, h: 0, text: value, tone: "ink", size: 14, align: "left", ...over }, "clean");
const free = (ax: number, ay: number, bx: number, by: number, over: Partial<LineItem> = {}): LineItem => ({ ...line("", ""), a: { x: ax, y: ay }, b: { x: bx, y: by }, route: "straight", ...over });
const art = (id: string, x: number, y: number, w: number, h: number, tone: NamedTone, tone2: NamedTone, options?: ArtItem["options"]): ArtItem => ({ id: newId(), type: "art", art: id, x, y, w, h, tone, tone2, ...(options ? { options } : {}) });

const written = (mode: "flow" | "map" | "timeline") => () => {
  const group = newId();
  return { items: outlineItems(OUTLINE_EXAMPLES[mode], mode, group), outlines: { [group]: { mode, text: OUTLINE_EXAMPLES[mode] } } };
};

function ishikawa(): Item[] {
  const causes: [string, NamedTone, string[]][] = [
    ["Construção", "red", ["Roda solta no eixo", "Anexo balança"]],
    ["Programação", "blue", ["Tempo no lugar de sensor", "Giro sem correção"]],
    ["Bateria", "yellow", ["Testes com cargas diferentes"]],
    ["Mesa", "green", ["Tapete dobrado", "Parede fora do lugar"]],
    ["Pilotos", "sky", ["Cada um alinha de um jeito"]],
    ["Medição", "gray", ["Poucas repetições"]],
  ];
  const items: Item[] = [free(0, 260, 760, 260, { headB: true, weight: 3 }), shape(764, 216, 190, 88, "O robô erra a segunda saída", { tone: "red", fill: "solid", size: 16, bold: true })];
  causes.forEach(([name, tone, list], i) => {
    const up = i < 3;
    const x = 70 + (i % 3) * 235;
    const y = up ? 40 : 480;
    items.push(free(x + 66, up ? y + 40 : y, x + 160, 260, { tone, weight: 2.25 }), shape(x, y, 132, 40, name, { tone, fill: "soft", bold: true, size: 15 }));
    list.forEach((cause, k) => items.push(text(x + 118 + (up ? k * 20 : (list.length - 1 - k) * 20 - 6), up ? y + 62 + k * 44 : y - 84 + k * 44, cause, { size: 13, wrap: true, w: 112 })));
  });
  return items;
}

function fiveW(): Item[] {
  const rows: [string, string, NamedTone][] = [
    ["O quê?", "Trocar o seguidor de linha por giroscópio na saída 2", "red"],
    ["Por quê?", "A linha some perto da missão e o robô perde 4 s", "blue"],
    ["Quem?", "Ana programa, Leo testa", "yellow"],
    ["Onde?", "Mesa da escola, metade norte", "green"],
    ["Quando?", "Até sexta, antes do simulado", "sky"],
    ["Como?", "10 saídas com cada versão, registradas no LabTest", "red"],
    ["Quanto custa?", "Nada: só tempo de treino", "gray"],
  ];
  return [
    text(0, 0, "Plano de ação", { size: 24, bold: true }),
    ...rows.flatMap(([q, a, tone], i): Item[] => [shape(0, 50 + i * 66, 150, 56, q, { tone, fill: tone === "yellow" || tone === "gray" ? "soft" : "solid", bold: true, size: 15 }), shape(160, 50 + i * 66, 460, 56, a, { shape: "rect", align: "left", tone: "gray" })]),
  ];
}

function quadrants(title: string, cells: [string, NamedTone, string][]): Item[] {
  const [w, h] = [310, 190];
  return [
    text(0, 0, title, { size: 24, bold: true }),
    ...cells.flatMap(([name, tone, body], i): Item[] => {
      const x = (i % 2) * (w + 12);
      const y = 50 + Math.floor(i / 2) * (h + 12);
      return [shape(x, y, w, h, "", { tone, fill: "soft" }), text(x + 18, y + 16, name, { size: 16, bold: true }), text(x + 18, y + 46, body, { size: 14, wrap: true, w: w - 36 })];
    }),
  ];
}

function empathy(): Item[] {
  const [w, h] = [290, 170];
  const cells: [string, NamedTone, string][] = [
    ["Pensa e sente", "red", "“Tenho medo de errar na frente de todo mundo.”"],
    ["Vê", "blue", "Fila de espera, placas pequenas"],
    ["Ouve", "yellow", "Avisos rápidos demais"],
    ["Fala e faz", "green", "Pede ajuda a quem estiver perto"],
  ];
  return [
    ...cells.flatMap(([name, tone, body], i): Item[] => {
      const x = (i % 2) * (w + 14);
      const y = Math.floor(i / 2) * (h + 14);
      const right = i % 2 === 1;
      return [shape(x, y, w, h, "", { tone, fill: "soft" }), text(right ? x + 92 : x + 16, y + 14, name, { size: 16, bold: true }), text(right ? x + 92 : x + 16, y + 42, body, { wrap: true, w: 180 })];
    }),
    shape(w - 63, h - 63, 140, 140, "", { shape: "ellipse", fill: "paper" }),
    art("pessoa", w - 38, h - 52, 90, 112, "blue", "yellow"),
    shape(0, h * 2 + 28, w, 74, "Dores: ", { align: "left", tone: "gray", shape: "rect" }),
    shape(w + 14, h * 2 + 28, w, 74, "Ganhos: ", { align: "left", tone: "gray", shape: "rect" }),
  ];
}

function cycle(): Item[] {
  const steps: [string, NamedTone, string][] = [
    ["Entender o problema", "red", "lupa"],
    ["Ter ideias", "yellow", "ideia"],
    ["Construir", "blue", "chave"],
    ["Testar", "green", "cronometro"],
    ["Melhorar", "sky", "engrenagem"],
  ];
  const R = 200;
  const nodes = steps.map(([name, tone], i) => {
    const a = -Math.PI / 2 + (i / steps.length) * Math.PI * 2;
    return shape(Math.round(Math.cos(a) * R * 1.15 - 70), Math.round(Math.sin(a) * R + 26), 140, 46, name, { tone, fill: "soft", bold: true });
  });
  return [
    ...nodes.map((v, i) => line(v.id, nodes[(i + 1) % nodes.length].id, { route: "straight", headB: true, weight: 2.25 })),
    ...nodes,
    ...nodes.map((v, i) => art(steps[i][2], v.x + 36, i === 2 || i === 3 ? v.y + v.h + 8 : v.y - 74, 66, 66, steps[i][1], i % 2 ? "ink" : "gray")),
    sizeText({ ...text(-80, 20, "Ciclo de engenharia", { size: 20, bold: true, align: "center" }), wrap: true, w: 160 }, "clean"),
  ];
}

function robot(): Item[] {
  const body = art("robo", 220, 40, 260, 282, "red", "yellow", { rodas: "2", frente: "garra", sensores: 2 });
  const note = (x: number, y: number, title: string, sub: string, tx: number, ty: number, left: boolean): Item[] => {
    const v = shape(x, y, 170, 62, `${title}\n${sub}`, { align: "left", size: 13, tone: "gray" });
    return [{ ...line("", ""), a: { x: 0, y: 0, item: v.id, side: left ? "right" : "left" }, b: { x: tx, y: ty }, route: "straight", weight: 1.5 }, v];
  };
  return [
    text(0, 0, "Anatomia do robô", { size: 24, bold: true }),
    body,
    ...note(0, 70, "Garra", "Pega e solta sem motor extra", 286, 86, true),
    ...note(0, 200, "Rodas de 56 mm", "Meia volta = 8,8 cm", 240, 212, true),
    ...note(530, 100, "Sensores de cor", "Leem a linha a 8 mm do chão", 384, 142, false),
    ...note(530, 230, "Hub no centro", "Peso em cima do eixo", 388, 214, false),
  ];
}

const chart = (): Item[] => [
  { id: newId(), type: "chart", x: 0, y: 0, w: 520, h: 320, chart: { ...EMPTY_CHART, goal: 300 } } satisfies ChartItem,
];

export const TEMPLATES: Template[] = [
  { id: "fluxo", name: "Fluxograma", hint: "Lógica de uma saída ou de um programa", build: written("flow") },
  { id: "grafico", name: "Gráfico", hint: "Números digitados, colados ou do LabTest", build: () => ({ items: chart() }) },
  { id: "mapa", name: "Mapa de ideias", hint: "Do assunto para os detalhes", build: written("map") },
  { id: "robo", name: "Anatomia do robô", hint: "Ilustração com legendas", build: () => ({ items: robot() }) },
  { id: "ishikawa", name: "Causa e efeito", hint: "Ishikawa: por que isso acontece?", build: () => ({ items: ishikawa() }) },
  { id: "5w2h", name: "5W2H", hint: "O que, quem, quando, como", build: () => ({ items: fiveW() }) },
  {
    id: "swot",
    name: "SWOT",
    hint: "Forças, fraquezas e o que vem de fora",
    build: () => ({
      items: quadrants("SWOT da equipe", [
        ["Forças", "green", "O que já fazemos bem"],
        ["Fraquezas", "red", "O que ainda nos atrapalha"],
        ["Oportunidades", "blue", "O que podemos aproveitar"],
        ["Ameaças", "yellow", "O que pode dar errado"],
      ]),
    }),
  },
  { id: "empatia", name: "Mapa de empatia", hint: "Quem vive o problema", build: () => ({ items: empathy() }) },
  { id: "ciclo", name: "Ciclo de engenharia", hint: "Para o caderno e o portfólio", build: () => ({ items: cycle() }) },
  { id: "linha-do-tempo", name: "Linha do tempo", hint: "Temporada, etapas e entregas", build: written("timeline") },
];

export const templateBoard = (id: unknown): Board | null => {
  const t = TEMPLATES.find((x) => x.id === id);
  return t ? { version: 2, look: "clean", ...t.build() } : null;
};

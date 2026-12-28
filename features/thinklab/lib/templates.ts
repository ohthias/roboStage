import type { ArtItem, Board, Box, ChartItem, Item, LeagueKey, LineItem, NamedTone, OutlineMode, ShapeItem, TextItem } from "@/features/thinklab/types";
import { artPiece, pieceTones } from "./art";
import { newId, sizeText } from "./board";
import { EMPTY_CHART } from "./chart-core";
import { boardBounds } from "./geometry";
import { OUTLINE_EXAMPLES, line, outlineItems } from "./outline";

/**
 * Pontos de partida. Cada um é montado na hora com os mesmos itens que a pessoa
 * cria à mão, então tudo nele se edita. Exemplos são de robótica, não de empresa.
 */
export type Template = { id: string; /** Só para quem tem a liga no perfil. */ pack?: LeagueKey; name: string; hint: string; build: () => Pick<Board, "items" | "outlines"> };

const shape = (x: number, y: number, w: number, h: number, text: string, over: Partial<ShapeItem> = {}): ShapeItem => ({ id: newId(), type: "shape", shape: "card", x, y, w, h, text, tone: "ink", fill: "paper", size: 14, align: "center", ...over });
const text = (x: number, y: number, value: string, over: Partial<TextItem> = {}): TextItem => sizeText({ id: newId(), type: "text", x, y, w: 0, h: 0, text: value, tone: "ink", size: 14, align: "left", ...over }, "clean");
const free = (ax: number, ay: number, bx: number, by: number, over: Partial<LineItem> = {}): LineItem => ({ ...line("", ""), a: { x: ax, y: ay }, b: { x: bx, y: by }, route: "straight", ...over });
const art = (id: string, x: number, y: number, w: number, h: number, tone: NamedTone, tone2: NamedTone, options?: ArtItem["options"]): ArtItem => ({ id: newId(), type: "art", art: id, x, y, w, h, tone, tone2, ...(options ? { options } : {}) });

const written = (mode: OutlineMode, source = OUTLINE_EXAMPLES[mode], extra?: (box: Box) => Item[]) => () => {
  const group = newId();
  const items = outlineItems(source, mode, group);
  return { items: [...items, ...(extra?.(boardBounds(items)!) ?? [])], outlines: { [group]: { mode, text: source } } };
};
/** Adesivo com as cores próprias dele, com altura `h`. */
const sticker = (id: string, x: number, y: number, h: number, over: Partial<ArtItem> = {}): ArtItem => {
  const piece = artPiece(id)!;
  return { id: newId(), type: "art", art: id, x: Math.round(x), y: Math.round(y), w: Math.round((piece.w * h) / piece.h), h, ...pieceTones(piece), cut: true, ...over };
};
const heading = (x: number, y: number, value: string) => text(x, y, value, { size: 26, bold: true, mark: true });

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
    heading(0, 0, "Plano de ação"),
    ...rows.flatMap(([q, a, tone], i): Item[] => [shape(0, 50 + i * 66, 150, 56, q, { tone, fill: "solid", bold: true, size: 15 }), shape(160, 50 + i * 66, 460, 56, a, { shape: "rect", align: "left", tone: "gray" })]),
  ];
}

function quadrants(title: string, cells: [string, NamedTone, string][]): Item[] {
  const [w, h] = [310, 190];
  return [
    heading(0, 0, title),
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

function cycle(): Pick<Board, "items" | "outlines"> {
  const text = "Ciclo de engenharia\n  Entender o problema\n  Ter ideias\n  Construir\n  Testar\n  Melhorar";
  const group = newId();
  const items = outlineItems(text, "cycle", group);
  const steps = items.filter((i): i is ShapeItem => i.type === "shape");
  const pieces: [string, NamedTone, NamedTone][] = [["lupa", "sky", "red"], ["ideia", "yellow", "red"], ["chave", "red", "yellow"], ["cronometro", "green", "yellow"], ["engrenagem", "blue", "yellow"]];
  // Fora do grupo: reescrever o texto do ciclo não apaga as peças.
  const out = steps.map((v, i) => {
    const c = { x: v.x + v.w / 2, y: v.y + v.h / 2 };
    const side = Math.abs(c.x) < 20 ? 0 : Math.sign(c.x);
    return { ...art(pieces[i][0], Math.round(side ? (side > 0 ? v.x + v.w + 12 : v.x - 76) : c.x - 32), Math.round(side ? c.y - 32 : v.y - 74), 64, 64, pieces[i][1], pieces[i][2]), cut: true };
  });
  return { items: [...items, ...out], outlines: { [group]: { mode: "cycle", text } } };
}

function robot(): Item[] {
  const body = art("robo", 220, 40, 260, 282, "red", "yellow", { rodas: "2", frente: "garra", sensores: 2 });
  const note = (x: number, y: number, title: string, sub: string, tx: number, ty: number, left: boolean): Item[] => {
    const v = shape(x, y, 170, 62, `${title}\n${sub}`, { align: "left", size: 13, tone: "gray" });
    return [{ ...line("", ""), a: { x: 0, y: 0, item: v.id, side: left ? "right" : "left" }, b: { x: tx, y: ty }, route: "straight", weight: 1.5 }, v];
  };
  return [
    heading(0, 0, "Anatomia do robô"),
    body,
    ...note(0, 70, "Garra", "Pega e solta sem motor extra", 286, 86, true),
    ...note(0, 200, "Rodas de 56 mm", "Meia volta = 8,8 cm", 240, 212, true),
    ...note(530, 100, "Sensores de cor", "Leem a linha a 8 mm do chão", 384, 142, false),
    ...note(530, 230, "Hub no centro", "Peso em cima do eixo", 388, 214, false),
  ];
}

/** Dois conjuntos e o que eles têm em comum. */
function venn(): Item[] {
  const d = 300;
  return [
    heading(0, 0, "O que muda entre dois robôs"),
    shape(0, 70, d, d, "", { shape: "ellipse", tone: "blue", fill: "soft", opacity: 0.85 }),
    shape(190, 70, d, d, "", { shape: "ellipse", tone: "yellow", fill: "soft", opacity: 0.85 }),
    text(36, 176, "Rodas grandes\nMais veloz\nErra no giro", { size: 15 }),
    text(206, 176, "Mesmo hub\nMesma base", { size: 15, bold: true }),
    text(330, 176, "Esteiras\nMais força\nSobe a rampa", { size: 15 }),
    shape(42, 372, 120, 36, "Robô A", { tone: "blue", fill: "solid", bold: true }),
    shape(330, 372, 120, 36, "Robô B", { tone: "yellow", fill: "solid", bold: true }),
  ];
}

/** Pirâmide de blocos: a base sustenta o resto. */
function pyramid(): Item[] {
  const rows: [string, NamedTone][] = [["Recorde", "red"], ["Repetir sem errar", "yellow"], ["Missões", "green"], ["Andar reto e virar certo", "sky"], ["Robô firme, bateria cheia", "blue"]];
  return rows.map(([name, tone], i) => {
    const w = 150 + i * 90;
    return shape(255 - w / 2, i * 62, w, 60, name, { shape: "brick", tone, fill: "solid", bold: true, size: 15 });
  });
}

function matrix(): Item[] {
  const [w, h] = [270, 170];
  const cells: [string, NamedTone][] = [["Fazer já", "green"], ["Planejar", "blue"], ["Se sobrar tempo", "yellow"], ["Deixar para lá", "gray"]];
  const note = (x: number, y: number, value: string) => shape(x, y, 128, 56, value, { shape: "note", tone: "yellow", fill: "solid", size: 13 });
  return [
    heading(40, -64, "O que fazer primeiro"),
    ...cells.map(([name, tone], i) => shape(40 + (i % 2) * (w + 16), Math.floor(i / 2) * (h + 16), w, h, name, { shape: "frame", tone, fill: "soft", align: "left" })),
    note(76, 66, "Trocar o cabo solto"),
    note(364, 66, "Refazer o anexo da garra"),
    note(76, 252, "Decorar o robô"),
    free(20, h * 2 + 16, 20, 0, { headB: true, weight: 2.5 }),
    free(40, h * 2 + 38, w * 2 + 56, h * 2 + 38, { headB: true, weight: 2.5 }),
    { ...text(-66, h - 4, "Impacto", { size: 15, bold: true }), rot: -90 },
    text(w - 8, h * 2 + 50, "Trabalho que dá", { size: 15, bold: true }),
  ];
}

function scenes(): Item[] {
  const list: [string, string, string][] = [
    ["Cena 1", "Luz apaga. O robô entra sozinho.", "art-refletor"],
    ["Cena 2", "Começa a música e ele acorda a cidade.", "art-nota"],
    ["Cena 3", "Os dois robôs dançam juntos.", "art-robo"],
    ["Cena 4", "O telão mostra o que a equipe sonhou.", "art-telao"],
    ["Cena 5", "Tudo dá errado de propósito.", "art-mascaras"],
    ["Cena 6", "Final: pose e agradecimento.", "art-palco"],
  ];
  const [w, h] = [228, 214];
  return [
    heading(0, -66, "Roteiro da apresentação"),
    ...list.flatMap(([name, body, piece], i): Item[] => {
      const x = (i % 3) * (w + 22);
      const y = Math.floor(i / 3) * (h + 24);
      const a = sticker(piece, 0, y + 44, 92);
      return [shape(x, y, w, h, name, { shape: "frame", tone: (["red", "yellow", "blue"] as const)[i % 3], fill: "paper", align: "left" }), { ...a, x: Math.round(x + (w - a.w) / 2) }, text(x + 16, y + 150, body, { size: 14, wrap: true, w: w - 32 })];
    }),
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
  { id: "ishikawa", name: "Causa e efeito", hint: "Ishikawa: por que isso acontece?", build: written("fish") },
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
  { id: "ciclo", name: "Ciclo de engenharia", hint: "Para o caderno e o portfólio", build: cycle },
  { id: "linha-do-tempo", name: "Linha do tempo", hint: "Temporada, etapas e entregas", build: written("timeline") },
  { id: "arvore", name: "Árvore da equipe", hint: "Quem cuida do quê", build: written("tree") },
  { id: "quadro", name: "Colunas", hint: "A fazer, fazendo, pronto", build: written("columns") },
  { id: "escada", name: "Escada de metas", hint: "Um degrau por conquista", build: written("stairs") },
  { id: "matriz", name: "Impacto e esforço", hint: "O que fazer primeiro", build: () => ({ items: matrix() }) },
  { id: "venn", name: "Comparar dois", hint: "O que é só de um e o que é dos dois", build: () => ({ items: venn() }) },
  { id: "piramide", name: "Pirâmide de blocos", hint: "Da base até o recorde", build: () => ({ items: pyramid() }) },
];

/** Um ponto de partida por competição. Só aparecem para quem tem a liga no perfil. */
TEMPLATES.push(
  {
    id: "fll-saidas",
    pack: "fll",
    name: "Saídas da base",
    hint: "FLL: o que cada saída resolve em 2min30",
    build: written("columns", "Saída 1\n  Leva o anexo da garra\n  Duas missões do lado esquerdo\n  Volta para a base\nTroca de anexo\n  Ana tira, Leo encaixa\n  Meta: 5 segundos\nSaída 2\n  Missão do fundo da mesa\n  Termina do outro lado\nSe algo falhar\n  Pular para a saída 2", (b) => [sticker("fll-base", b.x + b.w - 96, b.y + b.h - 118, 92)]),
  },
  {
    id: "obr-resgate-logica",
    pack: "obr-resgate",
    name: "Lógica da pista",
    hint: "OBR Resgate: linha, marca verde e obstáculo",
    build: written("flow", "Largada\nLer os sensores\nTem obstáculo?\n  sim: Desviar e achar a linha\n    -> Ler os sensores\nTem marca verde?\n  sim: Virar para o lado da marca\n    -> Ler os sensores\nFita da sala de resgate?\n  não: Seguir a linha\n    -> Ler os sensores\nResgatar as vítimas\nChegada", (b) => [sticker("obr-seguidor", b.x - 150, b.y + 40, 130), sticker("obr-verde", b.x - 140, b.y + 300, 92, { options: { lado: "direita" } })]),
  },
  { id: "obr-artistica-roteiro", pack: "obr-artistica", name: "Roteiro de cenas", hint: "OBR Artística: uma moldura por cena", build: () => ({ items: scenes() }) },
  {
    id: "ftc-partida",
    pack: "ftc",
    name: "Plano de partida",
    hint: "FTC: do autônomo ao fim do teleoperado",
    build: written("timeline", "Antes: Alinhar o robô e escolher o autônomo\nAutônomo: Rota sem piloto\n  Pontuar o que já vem no robô\n  Parar no lugar certo\nTeleoperado: Pilotos assumem\n  Coletar\n  Pontuar\nReta final: Largar tudo e garantir os pontos do fim\nDepois: Conferir a bateria e anotar", (b) => [sticker("ftc-robo", b.x - 150, b.y + b.h / 2 - 66, 132)]),
  },
  {
    id: "wro-carro-logica",
    pack: "wro",
    name: "Lógica do carro autônomo",
    hint: "WRO Future Engineers: pilares e voltas",
    build: written("flow", "Largada\nSeguir pela pista\nTem pilar?\n  vermelho: Passar pela direita\n    -> Seguir pela pista\n  verde: Passar pela esquerda\n    -> Seguir pela pista\n  não: Contar a curva\nFez três voltas?\n  não: -> Seguir pela pista\nParar\nFim", (b) => [sticker("wro-carro", b.x - 170, b.y + 20, 104), sticker("wro-pilares", b.x - 150, b.y + 230, 100)]),
  },
  {
    id: "frc-ciclo",
    pack: "frc",
    name: "Ciclo de pontuação",
    hint: "FRC: onde o tempo de cada volta vai embora",
    build: written("cycle", "Ciclo na partida\n  Coletar\n  Atravessar o campo\n  Alinhar com o alvo\n  Pontuar\n  Voltar", (b) => [sticker("frc-robo", b.x + b.w + 40, b.y + b.h / 2 - 62, 124)]),
  },
);

export const templatesFor = (leagues: LeagueKey[]) => [...TEMPLATES.filter((t) => t.pack && leagues.includes(t.pack)), ...TEMPLATES.filter((t) => !t.pack)];

export const templateBoard = (id: unknown): Board | null => {
  const t = TEMPLATES.find((x) => x.id === id);
  return t ? { version: 2, look: "stage", ...t.build() } : null;
};

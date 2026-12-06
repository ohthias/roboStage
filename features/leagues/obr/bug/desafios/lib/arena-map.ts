/**
 * Configuração ILUSTRATIVA de arena para o mapa de missão (não é a arena oficial
 * de nenhuma rodada). Grade de ladrilhos de 30 cm; coordenadas em cm com origem
 * no canto superior esquerdo do mapa e y crescendo para baixo (vista superior).
 */
import { SPECS } from "./rules-2026";

export type MapSection = "inicial" | "sala" | "final";

export type TileKind =
  | "start"
  | "passage"
  | "gap"
  | "intersection"
  | "obstacle"
  | "checkpoint"
  | "ramp"
  | "seesaw"
  | "bump"
  | "finish"
  | "plain";

export type MapTile = { c: number; r: number; kind: TileKind; section: MapSection };

export const TILE = SPECS.tile.sizeCm;
export const COLS = 8;
export const ROWS = 5;

export const ROOM = { c: 4, r: 0, w: 3, h: 3 };

export const TILES: MapTile[] = [
  { c: 0, r: 4, kind: "start", section: "inicial" },
  { c: 1, r: 4, kind: "passage", section: "inicial" },
  { c: 2, r: 4, kind: "gap", section: "inicial" },
  { c: 3, r: 4, kind: "intersection", section: "inicial" },
  { c: 4, r: 4, kind: "plain", section: "inicial" },
  { c: 3, r: 3, kind: "obstacle", section: "inicial" },
  { c: 3, r: 2, kind: "checkpoint", section: "inicial" },
  { c: 3, r: 1, kind: "ramp", section: "inicial" },
  { c: 6, r: 3, kind: "seesaw", section: "final" },
  { c: 6, r: 4, kind: "bump", section: "final" },
  { c: 7, r: 4, kind: "finish", section: "final" },
];

/** Ficha curta de cada elemento (o capítulo traz a ficha completa). */
export const TILE_INFO: Record<TileKind | "room", { name: string; points: string; text: string; anchor: string }> = {
  start: { name: "Ladrilho de partida", points: "5 ao ser superado", text: "O robô começa aqui. A partida também é um checkpoint.", anchor: "checkpoints" },
  passage: { name: "Passagem", points: "0", text: "Abertura de pelo menos 25 × 25 cm em linha reta. Não pontua, mas não atravessar é Falha de Progresso.", anchor: "passagens" },
  gap: { name: "Gap", points: "10 por ladrilho", text: "Interrupção da linha em trecho reto: até 15 cm (N1) ou 20 cm (N2).", anchor: "gap" },
  intersection: { name: "Interseção com marcação", points: "10", text: "Verde 2,5 × 2,5 cm antes do cruzamento indica o lado, em relação a quem chega.", anchor: "intersecoes" },
  plain: { name: "Ramificação", points: "—", text: "Um dos ramos do cruzamento. Seguir por aqui seria tomar o caminho errado.", anchor: "intersecoes" },
  obstacle: { name: "Obstáculo", points: "20", text: "Barreira fixa de pelo menos 15 cm de altura. Desviar sem deslocar e voltar à linha correta.", anchor: "obstaculos" },
  checkpoint: { name: "Checkpoint", points: "5/3/1/0 por ladrilho", text: "Marcadores laranja; sem elementos pontuáveis. Ponto de reinício após falha.", anchor: "checkpoints" },
  ramp: { name: "Rampa", points: "10 por ladrilho", text: "Inclinação de até 25° ± 1°, largura de cerca de 30 cm.", anchor: "rampas" },
  seesaw: { name: "Gangorra", points: "20", text: "Ladrilho reto que gira no pivô central, cerca de 20° ± 2° para cada lado.", anchor: "gangorra" },
  bump: { name: "Lombada", points: "10 por ladrilho", text: "Detrito branco e fixo de até 1 cm de altura.", anchor: "lombadas" },
  finish: { name: "Chegada", points: "até 60", text: "Faixa vermelha de 25 mm: parar sobre ela e ficar imóvel por 5 s.", anchor: "chegada" },
  room: { name: "Sala de Resgate", points: "fatores ×1,3", text: "Entrada com faixa prateada, saída com faixa preta. Duas vivas e uma morta.", anchor: "resgate" },
};

const center = (c: number, r: number) => ({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 });

/** Trajeto ilustrativo (pontos em cm) para a animação do hero. */
export const ROUTE: { x: number; y: number }[] = [
  center(0, 4),
  center(3, 4),
  center(3, 1),
  { x: ROOM.c * TILE, y: center(3, 1).y }, // faixa prateada
  { x: 150, y: 45 },
  { x: 175, y: 30 },
  { x: 195, y: 60 },
  { x: 195, y: ROOM.h * TILE }, // faixa preta
  center(6, 3),
  center(6, 4),
  center(7, 4),
];

export const SECTION_LABEL: Record<MapSection, string> = { inicial: "Percurso inicial", sala: "Sala de resgate", final: "Trajeto final" };

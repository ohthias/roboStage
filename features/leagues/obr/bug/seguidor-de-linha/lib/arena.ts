/**
 * .BUG — mini-cenários didáticos derivados do Manual Nacional OBR Resgate 2026,
 * versão 1.0 (outubro de 2026). Não é simulador oficial de arbitragem e não
 * calcula resultado de partida: os pontos citados são exemplos do manual.
 */

/** Marcações verdes ANTES da interseção, vistas na direção de chegada. */
export type GreenBefore = "none" | "left" | "right" | "both";

export type TurnAction = "left" | "right" | "straight" | "uturn";

/**
 * Regra das interseções:
 * - uma marcação antes, à esquerda/direita → virar para esse lado;
 * - duas marcações antes → retornar pelo caminho de origem (beco sem saída);
 * - sem marcação antes → seguir reto, mesmo que haja verde DEPOIS.
 * O verde posterior não entra na decisão (o parâmetro existe para deixar isso explícito).
 */
export function decideIntersection(before: GreenBefore, greenAfter = false): TurnAction {
  void greenAfter;
  switch (before) {
    case "left":
      return "left";
    case "right":
      return "right";
    case "both":
      return "uturn";
    default:
      return "straight";
  }
}

/** Comprimento máximo do gap em reta (cm) na edição nacional de 2026. */
export const GAP_MAX_CM = { 1: 15, 2: 20 } as const;
export type ArenaLevel = keyof typeof GAP_MAX_CM;

export function maxGapCm(level: ArenaLevel) {
  return GAP_MAX_CM[level];
}

/** O gap está dentro do limite do nível? */
export function gapWithinRules(lengthCm: number, level: ArenaLevel) {
  return lengthCm > 0 && lengthCm <= GAP_MAX_CM[level];
}

/** Especificações citadas no conteúdo (manual 2026 v1.0). */
export const ARENA_SPECS = {
  lineWidthCm: [1, 2] as const,
  greenMarkerCm: 2.5,
  /** Pontos de exemplo por perigo superado conforme o manual. */
  points: { intersection: 10, deadEnd: 10, gapTile: 10, obstacle: 20 },
};

export type ScenarioKind = "curve" | "green-left" | "green-right" | "green-after" | "dead-end" | "gap" | "obstacle" | "ramp";

export type ScenarioOption = {
  id: string;
  label: string;
  correct: boolean;
  /** Animação após confirmar. */
  motion: TurnAction | "follow-curve" | "straight-off" | "stop" | "spin" | "search" | "around" | "push" | "climb" | "wrong-line";
};

export type Scenario = {
  kind: ScenarioKind;
  title: string;
  prompt: string;
  options: ScenarioOption[];
  feedback: string;
  /** Vista lateral (rampa) em vez de top-down. */
  side?: boolean;
};

export const SCENARIOS: Scenario[] = [
  {
    kind: "curve",
    title: "Curva de 90 graus",
    prompt: "O que fazer ao detectar que a linha se deslocou rapidamente para a direita?",
    options: [
      { id: "a", label: "Corrigir e ajustar a velocidade", correct: true, motion: "follow-curve" },
      { id: "b", label: "Continuar reto sem observar", correct: false, motion: "straight-off" },
      { id: "c", label: "Desligar os sensores", correct: false, motion: "stop" },
    ],
    feedback: "A correção deve considerar a posição da linha e os limites do movimento.",
  },
  {
    kind: "green-left",
    title: "Interseção com marcação verde à esquerda",
    prompt: "Marcação verde antes da interseção, à esquerda.",
    options: [
      { id: "a", label: "Virar à esquerda", correct: decideIntersection("left") === "left", motion: "left" },
      { id: "b", label: "Seguir reto", correct: decideIntersection("left") === "straight", motion: "straight" },
      { id: "c", label: "Virar à direita", correct: decideIntersection("left") === "right", motion: "right" },
    ],
    feedback: "A marcação anterior indica a esquerda.",
  },
  {
    kind: "green-right",
    title: "Interseção com marcação verde à direita",
    prompt: "Marcação verde antes da interseção, à direita.",
    options: [
      { id: "a", label: "Virar à esquerda", correct: decideIntersection("right") === "left", motion: "left" },
      { id: "b", label: "Seguir reto", correct: decideIntersection("right") === "straight", motion: "straight" },
      { id: "c", label: "Virar à direita", correct: decideIntersection("right") === "right", motion: "right" },
    ],
    feedback: "A marcação anterior indica a direita.",
  },
  {
    kind: "green-after",
    title: "Interseção sem marcação",
    prompt: "Há verde somente após o cruzamento.",
    options: [
      { id: "a", label: "Seguir reto", correct: decideIntersection("none", true) === "straight", motion: "straight" },
      { id: "b", label: "Virar para a marcação", correct: false, motion: "left" },
      { id: "c", label: "Retornar", correct: decideIntersection("none", true) === "uturn", motion: "uturn" },
    ],
    feedback: "O verde posterior não indica a decisão desse cruzamento.",
  },
  {
    kind: "dead-end",
    title: "Beco sem saída",
    prompt: "Duas marcas verdes antes do cruzamento.",
    options: [
      { id: "a", label: "Retornar", correct: decideIntersection("both") === "uturn", motion: "uturn" },
      { id: "b", label: "Virar à esquerda", correct: decideIntersection("both") === "left", motion: "left" },
      { id: "c", label: "Seguir reto", correct: decideIntersection("both") === "straight", motion: "straight" },
    ],
    feedback: "As duas marcações indicam que o robô deve voltar pelo caminho de onde veio.",
  },
  {
    kind: "gap",
    title: "Gap — a linha desapareceu",
    prompt: "A linha desapareceu após um trecho reto.",
    options: [
      { id: "a", label: "Investigar e tentar reencontrar a continuação dentro de limites seguros", correct: true, motion: "search" },
      { id: "b", label: "Virar aleatoriamente", correct: false, motion: "spin" },
      { id: "c", label: "Acelerar indefinidamente", correct: false, motion: "straight-off" },
    ],
    feedback: "A orientação anterior pode ajudar a reencontrar a linha. A busca deve ter limites e distinguir outras causas de perda.",
  },
  {
    kind: "obstacle",
    title: "Obstáculo",
    prompt: "Um objeto bloqueia a linha.",
    options: [
      { id: "a", label: "Contornar e retornar ao caminho correto", correct: true, motion: "around" },
      { id: "b", label: "Empurrar o objeto", correct: false, motion: "push" },
      { id: "c", label: "Seguir qualquer outra linha", correct: false, motion: "wrong-line" },
    ],
    feedback: "O objetivo é superar o obstáculo sem deslocá-lo e retomar o trajeto correto.",
  },
  {
    kind: "ramp",
    title: "Rampa",
    prompt: "As leituras mudam ao entrar na rampa.",
    side: true,
    options: [
      { id: "a", label: "Investigar altura dos sensores, tração e montagem", correct: true, motion: "climb" },
      { id: "b", label: "Aumentar todos os ganhos sem medir", correct: false, motion: "stop" },
      { id: "c", label: "Ignorar as leituras", correct: false, motion: "stop" },
    ],
    feedback: "A causa pode ser mecânica ou óptica. Identifique-a antes de modificar o código.",
  },
];

export const WRONG_FEEDBACK = "Observe novamente a direção de chegada e as informações que os sensores conseguem identificar.";

/**
 * Minicenários didáticos (excertos, não arenas completas). Coordenadas em cm,
 * desacopladas do SVG. `expectedDecision` é usado só para dar feedback ao
 * aluno; não alimenta nenhum "motor" de navegação.
 */
import { decideJunction, type Action, type Heading, type Junction } from "./intersection";
import type { Level } from "./rules-2026";

export type ChallengeKind =
  | "gap"
  | "intersection-marked"
  | "intersection-unmarked"
  | "dead-end"
  | "curve"
  | "obstacle"
  | "bump"
  | "ramp"
  | "seesaw"
  | "passage"
  | "rescue"
  | "checkpoint"
  | "finish";

export type Scenario<G = unknown> = {
  id: string;
  kind: ChallengeKind;
  level: Level;
  title: string;
  geometry: G;
  entryPose: { x: number; y: number; heading: Heading };
  expectedDecision: string;
  successCriterion: string;
  sourcePages: number[];
  seed: number;
  mode: "illustration" | "experiment";
};

const HALF_ROBOT = "mais da metade do robô no ladrilho seguinte, seguindo a linha no sentido correto";

export type IntersectionScene = Scenario<Junction> & { feedback: string; greenAfter?: boolean };

function inter(id: string, title: string, kind: ChallengeKind, j: Junction, feedback: string, greenAfter = false): IntersectionScene {
  const expected = decideJunction(j);
  return {
    id,
    kind,
    level: 1,
    title,
    geometry: j,
    entryPose: { x: 15, y: 0, heading: j.arrival },
    expectedDecision: expected ?? "follow-line",
    successCriterion: HALF_ROBOT,
    sourcePages: [32, 33, 34],
    seed: 0,
    mode: "illustration",
    feedback,
    greenAfter,
  };
}

const CROSS: Heading[] = ["N", "E", "S", "W"];

export const INTERSECTION_SCENES: IntersectionScene[] = [
  inter("verde-esquerda", "Verde anterior esquerdo", "intersection-marked", { branches: CROSS, arrival: "N", markers: [{ a: "S", b: "W" }] }, "A marcação indica a ramificação à esquerda do robô."),
  inter("verde-direita", "Verde anterior direito", "intersection-marked", { branches: ["N", "E", "S"], arrival: "N", markers: [{ a: "S", b: "E" }] }, "A ramificação à direita é a escolha correta."),
  inter("sem-verde", "Sem verde anterior", "intersection-unmarked", { branches: CROSS, arrival: "N", markers: [] }, "Siga em frente; uma interseção não significa que seja necessário virar."),
  inter("verde-depois", "Verde somente depois", "intersection-unmarked", { branches: CROSS, arrival: "N", markers: [{ a: "N", b: "W" }] }, "Prossiga reto. A posição da marcação no sentido da chegada importa.", true),
  inter("dois-verdes", "Dois verdes anteriores", "dead-end", { branches: CROSS, arrival: "N", markers: [{ a: "S", b: "W" }, { a: "S", b: "E" }] }, "Retorne pela linha de onde veio."),
  inter("curva", "Curva simples (não é interseção)", "curve", { branches: ["S", "E"], arrival: "N", markers: [] }, "Não é um cruzamento: a linha apenas muda de direção. O robô segue a curva, à direita."),
];

/** Resposta esperada no laboratório (a curva é resolvida seguindo a linha). */
export function expectedAction(scene: IntersectionScene): Action {
  const d = decideJunction(scene.geometry);
  if (d) return d;
  // curva: a saída é o ramo que não é a chegada
  const from = scene.geometry.arrival === "N" ? "S" : scene.geometry.arrival === "S" ? "N" : scene.geometry.arrival === "E" ? "W" : "E";
  const out = scene.geometry.branches.find((b) => b !== from) ?? scene.geometry.arrival;
  const order: Heading[] = ["N", "E", "S", "W"];
  const diff = (order.indexOf(out) - order.indexOf(scene.geometry.arrival) + 4) % 4;
  return diff === 0 ? "straight" : diff === 1 ? "right" : diff === 3 ? "left" : "uturn";
}

export const WRONG_BRANCH = "Seguir a ramificação errada caracteriza Falha de Progresso.";

export type ObstacleTrajectory = "A" | "B" | "C";

export const OBSTACLE_TRAJECTORIES: Record<ObstacleTrajectory, { label: string; valid: boolean; failure?: string; feedback: string }> = {
  A: { label: "Desvio com retorno correto", valid: true, feedback: "A trajetória válida precisa respeitar a barreira, a sequência do percurso e o sentido da linha." },
  B: { label: "Desvio com retorno a outra linha", valid: false, failure: "linha errada", feedback: "Reencontrar uma linha errada é falha." },
  C: { label: "Trajetória que desloca o obstáculo", valid: false, failure: "obstáculo deslocado", feedback: "Deslocar o obstáculo é falha, mesmo se o robô prosseguir." },
};

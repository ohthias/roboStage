/**
 * Decodificação de cruzamentos relativa ao sentido de chegada.
 * A cena é descrita no "mundo" (N/L/S/O); a decisão nunca usa a tela.
 */

export type Heading = "N" | "E" | "S" | "W";
export type Action = "left" | "right" | "straight" | "uturn";

const ORDER: Heading[] = ["N", "E", "S", "W"];

export function rotate(h: Heading, quarterTurnsClockwise: number): Heading {
  const i = ORDER.indexOf(h);
  return ORDER[(((i + quarterTurnsClockwise) % 4) + 4) % 4];
}

/** Lado (no mundo) à esquerda/direita de quem anda no sentido `heading`. */
export function sideOf(heading: Heading, side: "left" | "right"): Heading {
  return rotate(heading, side === "left" ? -1 : 1);
}

/** Marcação verde: em qual quadrante do cruzamento ela está (canto entre dois ramos). */
export type Marker = { a: Heading; b: Heading };

export type Junction = {
  /** Ramos que saem do centro. */
  branches: Heading[];
  /** Sentido em que o robô se move ao chegar (vem do ramo oposto). */
  arrival: Heading;
  markers: Marker[];
};

/** 2 ramos = curva ou reta; 3 ou 4 = interseção. */
export function isIntersection(j: Pick<Junction, "branches">): boolean {
  return new Set(j.branches).size >= 3;
}

const has = (m: Marker, h: Heading) => m.a === h || m.b === h;

/**
 * Marcação ANTES do cruzamento: fica no quadrante do ramo de chegada
 * (oposto ao sentido de movimento). Devolve os lados relativos ao robô.
 */
export function markersBefore(j: Junction): { left: boolean; right: boolean } {
  const from = rotate(j.arrival, 2);
  const L = sideOf(j.arrival, "left");
  const R = sideOf(j.arrival, "right");
  return {
    left: j.markers.some((m) => has(m, from) && has(m, L)),
    right: j.markers.some((m) => has(m, from) && has(m, R)),
  };
}

/** Tabela do manual (pp. 32–34): esquerda, direita, reto, retorno. */
export function decide(before: { left: boolean; right: boolean }): Action {
  if (before.left && before.right) return "uturn";
  if (before.left) return "left";
  if (before.right) return "right";
  return "straight";
}

export function decideJunction(j: Junction): Action | null {
  return isIntersection(j) ? decide(markersBefore(j)) : null;
}

/** Gira a cena inteira (ramos, chegada e marcações) sem mudar a decisão. */
export function rotateJunction(j: Junction, quarterTurns: number): Junction {
  return {
    branches: j.branches.map((b) => rotate(b, quarterTurns)),
    arrival: rotate(j.arrival, quarterTurns),
    markers: j.markers.map((m) => ({ a: rotate(m.a, quarterTurns), b: rotate(m.b, quarterTurns) })),
  };
}

/** Sentido de saída (mundo) para uma ação. */
export function exitHeading(arrival: Heading, action: Action): Heading {
  switch (action) {
    case "left":
      return sideOf(arrival, "left");
    case "right":
      return sideOf(arrival, "right");
    case "straight":
      return arrival;
    case "uturn":
      return rotate(arrival, 2);
  }
}

export const ACTION_LABEL: Record<Action, string> = { left: "Esquerda", right: "Direita", straight: "Seguir reto", uturn: "Retornar" };

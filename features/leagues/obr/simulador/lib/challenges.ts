/** Desafios prontos do simulador, sem carregar as arenas (menu "/" e aulas). Espelha `EXAMPLES`. */
export const SIMULATOR_CHALLENGES = [
  { id: "iniciante", label: "Primeira pista", level: "Iniciante", goal: "Seguir a linha pelas curvas e parar na faixa vermelha." },
  { id: "intermediaria", label: "Subida e cruzamentos", level: "Intermediária", goal: "Passar por gaps, virar na marcação verde, subir e descer a rampa." },
  { id: "avancada", label: "Ponte e resgate", level: "Avançada", goal: "Cruzar a ponte, atravessar a sala, desviar do obstáculo e, se conseguir, salvar as vítimas." },
] as const;
export type SimulatorChallenge = (typeof SIMULATOR_CHALLENGES)[number];
export const challengeHref = (c: Pick<SimulatorChallenge, "id">) => `/obr/simulador?arena=ex:${c.id}`;

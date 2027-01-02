/** Desafios prontos do simulador, sem carregar as arenas (menu "/" e aulas). Espelha `EXAMPLES`. */
export const SIMULATOR_CHALLENGES = [
  { id: "iniciante", label: "Primeira pista", level: "Iniciante", goal: "Seguir a linha pelas curvas e parar na faixa vermelha." },
  { id: "falhada", label: "Linha falhada", level: "Iniciante", goal: "Seguir ondas e uma linha tracejada sem se perder nas falhas." },
  { id: "intermediaria", label: "Subida e cruzamentos", level: "Intermediária", goal: "Passar por gaps, virar na marcação verde, subir e descer a rampa." },
  { id: "angulos", label: "Ângulos e ziguezagues", level: "Intermediária", goal: "Fazer cantos de 90°, degraus e ziguezagues sem perder a linha." },
  { id: "gangorras", label: "Gangorras e lombadas", level: "Intermediária", goal: "Atravessar duas gangorras e três lombadas sem sair da linha." },
  { id: "tarefas", label: "Tudo ao mesmo tempo", level: "Intermediária", goal: "Seguir a linha em uma tarefa enquanto o programa principal vigia o obstáculo e a marcação verde." },
  { id: "avancada", label: "Ponte e resgate", level: "Avançada", goal: "Desviar do obstáculo, cruzar a ponte, atravessar a sala e, se conseguir, salvar as vítimas." },
  { id: "maratona", label: "Maratona", level: "Avançada", goal: "Pista longa, com falhas na linha, obstáculo, cruzamentos, lombadas, subida e descida." },
] as const;
export type SimulatorChallenge = (typeof SIMULATOR_CHALLENGES)[number];
export const challengeHref = (c: Pick<SimulatorChallenge, "id">) => `/obr/simulador?arena=ex:${c.id}`;

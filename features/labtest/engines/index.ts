// ---------------------------------------------------------------------------
// Test Engines — comportamentos reutilizáveis de execução. Um motor define a
// forma da tela de registro e quais partes estruturadas ele usa; os
// protocolos só escolhem o motor e descrevem campos e métricas.
//
// Implementados nesta versão: mission, navigation, mechanism, cycle,
// performance, rubric e match. Measurement e reliability continuam cobertos
// pelo CalibraBot existente e entram aqui quando forem migrados.
// ---------------------------------------------------------------------------

import type { EngineId } from "@/features/labtest/core/types";

export interface EngineDefinition {
  id: EngineId;
  label: string;
  description: string;
  /** Partes do registro que a tela deste motor sabe editar. */
  parts: ("values" | "items" | "cycles" | "scenes" | "events" | "scores" | "match")[];
}

export const ENGINES: Record<EngineId, EngineDefinition> = {
  mission: {
    id: "mission",
    label: "Missão",
    description: "Missões e tarefas individuais: resultado, tempo, pontos e falhas.",
    parts: ["values", "items"],
  },
  navigation: {
    id: "navigation",
    label: "Navegação",
    description: "Percursos e trajetórias: tempo, desvios, intervenções.",
    parts: ["values", "items"],
  },
  mechanism: {
    id: "mechanism",
    label: "Mecanismo",
    description: "Mecanismos e subsistemas: acionamento, repetibilidade e falhas.",
    parts: ["values"],
  },
  cycle: {
    id: "cycle",
    label: "Ciclos",
    description: "Ciclos repetitivos com etapas cronometradas.",
    parts: ["values", "cycles"],
  },
  performance: {
    id: "performance",
    label: "Apresentação",
    description: "Cenas, sincronização e movimentos de uma apresentação.",
    parts: ["values", "scenes", "events", "items"],
  },
  rubric: {
    id: "rubric",
    label: "Avaliação qualitativa",
    description: "Notas por critério configurável.",
    parts: ["values", "scores"],
  },
  match: {
    id: "match",
    label: "Partida",
    description: "Partida completa pelas regras de uma temporada.",
    parts: ["values", "match"],
  },
};

export function getEngine(id: EngineId): EngineDefinition {
  return ENGINES[id];
}

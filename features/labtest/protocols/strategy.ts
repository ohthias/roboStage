// ---------------------------------------------------------------------------
// Protocolo de comparação de estratégias (FLL Challenge, Future Edition e
// FTC). Não tem tentativas próprias: reúne testes já registrados em grupos
// ("estratégias") e compara o desempenho observado. A pontuação planejada é
// só uma estimativa da equipe e aparece separada do observado.
// ---------------------------------------------------------------------------

import type { ProtocolDefinition } from "@/features/labtest/core/types";

export function strategyProtocol(base: {
  id: string;
  competition: string;
  modality: string;
  description: string;
  name?: string;
}): ProtocolDefinition {
  return {
    id: base.id,
    version: 1,
    name: base.name ?? "Comparação de estratégias",
    cta: "Comparar estratégias",
    category: "strategy",
    description: base.description,
    competition: base.competition,
    modality: base.modality,
    engine: "match",
    status: "available",
    compares: true,
    settings: [
      { key: "de", label: "A partir de", type: "text", description: "Opcional: considerar só execuções desde esta data (AAAA-MM-DD)." },
      { key: "ate", label: "Até", type: "text", description: "Opcional (AAAA-MM-DD)." },
    ],
    recordFields: [],
    askOutcome: false,
    failureTypes: [],
    successCriteria: "Estratégia com mais pontos observados, com consistência e amostra suficientes.",
    metrics: [],
    features: [],
    view: { primaryMetric: "score", areas: ["overview", "analysis", "versions", "conclusions"] },
  };
}

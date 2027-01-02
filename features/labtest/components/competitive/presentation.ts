// Como os protocolos aparecem para a equipe: categoria de treino, chamada
// para ação e os indicadores principais. Nenhum conceito interno (motor,
// adaptador, schema) chega à interface.

import type { ProtocolCategory, ProtocolDefinition } from "@/features/labtest/core/types";

export const CATEGORY_META: Record<ProtocolCategory, { label: string; hint: string }> = {
  missions: { label: "Missões", hint: "Uma missão ou uma saída, repetida até ficar confiável." },
  rounds: { label: "Rounds", hint: "O percurso ou o round inteiro, como no dia da competição." },
  operation: { label: "Operação", hint: "Ciclos, transições e o trabalho de quem opera o robô." },
  rehearsal: { label: "Ensaios", hint: "Cenas, sincronização, transições e o palco." },
  matches: { label: "Partidas", hint: "Autônomo, partida e treino com a aliança." },
  strategy: { label: "Estratégia", hint: "Compara testes que vocês já fizeram." },
  legacy: { label: "Outros", hint: "" },
};

export const CATEGORY_ORDER: ProtocolCategory[] = ["missions", "rounds", "matches", "operation", "rehearsal", "strategy", "legacy"];

export const categoryOf = (p: ProtocolDefinition): ProtocolCategory => p.category ?? "legacy";

/** Protocolos agrupados por categoria, na ordem de treino. */
export function groupByCategory(protocols: ProtocolDefinition[]) {
  return CATEGORY_ORDER.map((category) => ({
    category,
    ...CATEGORY_META[category],
    protocols: protocols.filter((p) => categoryOf(p) === category),
  })).filter((g) => g.protocols.length > 0);
}

/** Até três indicadores principais (o principal primeiro, sem os qualitativos). */
export function mainIndicators(p: ProtocolDefinition, max = 3): string[] {
  if (p.compares) return ["Pontuação média", "Consistência", "Planejado × observado"].slice(0, max);
  const primary = p.metrics.find((m) => m.key === p.view.primaryMetric);
  const rest = p.metrics.filter((m) => m !== primary && !m.qualitative);
  return [primary, ...rest]
    .filter((m): m is NonNullable<typeof m> => Boolean(m))
    .slice(0, max)
    .map((m) => m.label);
}

/** Texto do botão: a chamada de treino do protocolo, ou "Criar teste". */
export const ctaOf = (p: ProtocolDefinition) => p.cta ?? `Criar teste de ${p.name.toLowerCase()}`;

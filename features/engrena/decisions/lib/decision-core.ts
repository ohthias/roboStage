/** Registros de decisão (navegador e servidor). */

export const DECISION_STATUSES = ["proposta", "decidida", "revisada", "substituida"] as const;
export type DecisionStatus = (typeof DECISION_STATUSES)[number];

export const DECISION_STATUS_META: Record<DecisionStatus, { label: string; tone: string; hint: string }> = {
  proposta: { label: "Proposta", tone: "badge-info", hint: "Ainda em discussão" },
  decidida: { label: "Decidida", tone: "badge-success", hint: "Vale a partir de agora" },
  revisada: { label: "Revisada", tone: "badge-warning", hint: "Foi ajustada depois" },
  substituida: { label: "Substituída", tone: "badge-ghost", hint: "Outra decisão tomou o lugar" },
};

export const MAX_ALTERNATIVES = 8;

/** Registros de decisão (navegador e servidor). */
import type { ToolTagTone } from "@/components/kit";


export const DECISION_STATUSES = ["proposta", "decidida", "revisada", "substituida"] as const;
export type DecisionStatus = (typeof DECISION_STATUSES)[number];

export const DECISION_STATUS_META: Record<DecisionStatus, { label: string; tone: ToolTagTone; hint: string }> = {
  proposta: { label: "Proposta", tone: "info", hint: "Ainda em discussão" },
  decidida: { label: "Decidida", tone: "success", hint: "Vale a partir de agora" },
  revisada: { label: "Revisada", tone: "warning", hint: "Foi ajustada depois" },
  substituida: { label: "Substituída", tone: "paper", hint: "Outra decisão tomou o lugar" },
};

export const MAX_ALTERNATIVES = 8;

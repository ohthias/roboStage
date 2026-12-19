/**
 * Tarefas recorrentes do Kanban (sem dependência de servidor).
 * Ao concluir um card com repetição, nasce o próximo com o prazo avançado.
 */

export type CardRecurrence = { every: "day" | "week" | "month"; interval: number; until?: string | null };

export const RECURRENCE_LABEL: Record<CardRecurrence["every"], [string, string]> = {
  day: ["dia", "dias"],
  week: ["semana", "semanas"],
  month: ["mês", "meses"],
};

export function describeRecurrence(r: CardRecurrence | null | undefined) {
  if (!r) return "Não repete";
  const [one, many] = RECURRENCE_LABEL[r.every];
  const base = r.interval === 1 ? `Toda ${r.every === "month" ? "mês" : one}`.replace("Toda mês", "Todo mês").replace("Toda dia", "Todo dia") : `A cada ${r.interval} ${many}`;
  return r.until ? `${base} até ${new Date(`${r.until}T12:00:00`).toLocaleDateString("pt-BR")}` : base;
}

export function cleanRecurrence(value: unknown): CardRecurrence | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (v.every !== "day" && v.every !== "week" && v.every !== "month") return null;
  const interval = Math.min(Math.max(Math.floor(Number(v.interval) || 1), 1), 52);
  const until = typeof v.until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.until) ? v.until : null;
  return { every: v.every, interval, until };
}

/** Próxima data a partir de `from` (ou null se passou do limite). */
export function nextOccurrence(from: Date, r: CardRecurrence): Date | null {
  const next = new Date(from);
  if (r.every === "day") next.setDate(next.getDate() + r.interval);
  else if (r.every === "week") next.setDate(next.getDate() + 7 * r.interval);
  else {
    const day = next.getDate();
    next.setDate(1);
    next.setMonth(next.getMonth() + r.interval);
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(day, last));
  }
  if (r.until && next.getTime() > new Date(`${r.until}T23:59:59`).getTime()) return null;
  return next;
}

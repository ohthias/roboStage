/**
 * Eventos recorrentes do calendário (navegador e servidor). O banco guarda só
 * a série (primeira ocorrência + regra); as ocorrências são calculadas para o
 * intervalo pedido — não há uma linha por ocorrência.
 */

export type EventRecurrence = {
  freq: "daily" | "weekly" | "monthly";
  interval: number;
  until?: string | null;
  count?: number | null;
  /** Dias da semana (0 = domingo) para "weekly". Vazio = o dia do início. */
  byWeekday?: number[];
};

export const MAX_OCCURRENCES = 400;

export function cleanEventRecurrence(value: unknown): EventRecurrence | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (v.freq !== "daily" && v.freq !== "weekly" && v.freq !== "monthly") return null;
  const interval = Math.min(Math.max(Math.floor(Number(v.interval) || 1), 1), 30);
  const until = typeof v.until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.until) ? v.until : null;
  const count = v.count === null || v.count === undefined ? null : Math.min(Math.max(Math.floor(Number(v.count) || 0), 1), MAX_OCCURRENCES);
  const byWeekday =
    v.freq === "weekly" && Array.isArray(v.byWeekday)
      ? [...new Set(v.byWeekday.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
      : [];
  return { freq: v.freq, interval, until, count, byWeekday };
}

const WEEKDAY = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export function describeEventRecurrence(r: EventRecurrence | null | undefined) {
  if (!r) return "Não repete";
  const every =
    r.freq === "daily"
      ? r.interval === 1 ? "Todo dia" : `A cada ${r.interval} dias`
      : r.freq === "weekly"
        ? `${r.interval === 1 ? "Toda semana" : `A cada ${r.interval} semanas`}${r.byWeekday?.length ? ` (${r.byWeekday.map((d) => WEEKDAY[d]).join(", ")})` : ""}`
        : r.interval === 1 ? "Todo mês" : `A cada ${r.interval} meses`;
  const end = r.until ? ` até ${new Date(`${r.until}T12:00:00`).toLocaleDateString("pt-BR")}` : r.count ? `, ${r.count} vezes` : "";
  return every + end;
}

/**
 * Inícios das ocorrências que caem em [from, to]. Duração e horário são os da
 * primeira ocorrência. Limite de segurança: MAX_OCCURRENCES por série.
 */
export function occurrencesBetween(start: Date, r: EventRecurrence, from: Date, to: Date): Date[] {
  const out: Date[] = [];
  const until = r.until ? new Date(`${r.until}T23:59:59`).getTime() : Infinity;
  const limit = to.getTime();
  let n = 0;
  const push = (d: Date) => {
    n++;
    if (d.getTime() >= from.getTime() && d.getTime() <= limit) out.push(new Date(d));
  };
  const done = (d: Date) => d.getTime() > limit || d.getTime() > until || (r.count ? n >= r.count : false) || n >= MAX_OCCURRENCES;

  if (r.freq === "weekly" && r.byWeekday?.length) {
    // Semana a semana (a partir da semana do início), nos dias escolhidos.
    const weekStart = new Date(start);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    for (let w = 0; ; w += r.interval) {
      for (const wd of r.byWeekday) {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + w * 7 + wd);
        d.setHours(start.getHours(), start.getMinutes(), start.getSeconds(), 0);
        if (d.getTime() < start.getTime()) continue;
        if (done(d)) return out;
        push(d);
      }
    }
  }
  for (let i = 0; ; i++) {
    const d = new Date(start);
    if (r.freq === "daily") d.setDate(d.getDate() + i * r.interval);
    else if (r.freq === "weekly") d.setDate(d.getDate() + i * 7 * r.interval);
    else {
      const day = start.getDate();
      d.setDate(1);
      d.setMonth(start.getMonth() + i * r.interval);
      d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    }
    if (done(d)) return out;
    push(d);
  }
}

export const REMINDER_OPTIONS = [
  { value: 0, label: "Na hora" },
  { value: 15, label: "15 min antes" },
  { value: 60, label: "1 hora antes" },
  { value: 24 * 60, label: "1 dia antes" },
  { value: 2 * 24 * 60, label: "2 dias antes" },
  { value: 7 * 24 * 60, label: "1 semana antes" },
];

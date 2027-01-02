/**
 * Eventos recorrentes do calendário (navegador e servidor). O banco guarda só
 * a série (primeira ocorrência + regra); as ocorrências são calculadas para o
 * intervalo pedido: não há uma linha por ocorrência.
 *
 * As contas são no horário de Brasília (ver lib/day.ts): "toda terça às 22h" é
 * quarta em UTC, e com a data do servidor cairia no dia errado.
 */
import { BRASILIA_OFFSET, DAY_MS, daysBetween, isDayKey, weekday } from "@/lib/day";

export type EventRecurrence = {
  freq: "daily" | "weekly" | "monthly";
  interval: number;
  until?: string | null;
  count?: number | null;
  /** Dias da semana (0 = domingo) para "weekly". Vazio = o dia do início. */
  byWeekday?: number[];
  /** Dias (AAAA-MM-DD) tirados da série: ocorrência excluída ou editada sozinha. */
  except?: string[];
};

/** Teto de ocorrências num pedido e de repetições de uma série com fim por contagem. */
export const MAX_OCCURRENCES = 400;

export function cleanEventRecurrence(value: unknown): EventRecurrence | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (v.freq !== "daily" && v.freq !== "weekly" && v.freq !== "monthly") return null;
  const interval = Math.min(Math.max(Math.floor(Number(v.interval) || 1), 1), 30);
  const until = isDayKey(v.until) ? v.until : null;
  const count = v.count === null || v.count === undefined ? null : Math.min(Math.max(Math.floor(Number(v.count) || 0), 1), MAX_OCCURRENCES);
  const byWeekday =
    v.freq === "weekly" && Array.isArray(v.byWeekday)
      ? [...new Set(v.byWeekday.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
      : [];
  const except = Array.isArray(v.except) ? [...new Set(v.except.filter(isDayKey))].sort().slice(-MAX_OCCURRENCES) : [];
  return { freq: v.freq, interval, until, count, byWeekday, ...(except.length && { except }) };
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
  const end = r.until ? ` até ${r.until.split("-").reverse().join("/")}` : r.count ? `, ${r.count} ${r.count === 1 ? "vez" : "vezes"}` : "";
  return every + end;
}

/**
 * Inícios das ocorrências que caem em [from, to]. Duração e horário são os da
 * primeira. `floating` = evento de dia inteiro (a data não tem fuso).
 */
export function occurrencesBetween(start: Date, r: EventRecurrence, from: Date, to: Date, floating = false): Date[] {
  const shift = floating ? 0 : BRASILIA_OFFSET;
  // Daqui para baixo, os métodos UTC leem o relógio de Brasília.
  const first = new Date(start.getTime() - shift);
  const lo = from.getTime() - shift;
  const hi = to.getTime() - shift;
  const until = r.until ? Date.parse(`${r.until}T23:59:59.999Z`) : Infinity;
  const except = new Set(r.except ?? []);
  const days = r.freq === "weekly" && r.byWeekday?.length ? r.byWeekday : null;
  const base = new Date(first);
  if (days) base.setUTCDate(base.getUTCDate() - base.getUTCDay());

  // Série sem contagem começa perto do intervalo: uma de dez anos atrás não custa dez anos de contas.
  const gap = lo - first.getTime();
  const step = r.freq === "daily" ? r.interval * DAY_MS : r.freq === "weekly" ? r.interval * 7 * DAY_MS : r.interval * 31 * DAY_MS;
  let i = r.count || gap <= 0 ? 0 : Math.max(0, Math.floor(gap / step) - 1);

  const out: Date[] = [];
  let n = 0;
  for (; ; i++) {
    const batch: Date[] = [];
    if (days) {
      for (const wd of days) {
        const d = new Date(base);
        d.setUTCDate(d.getUTCDate() + i * 7 * r.interval + wd);
        if (d.getTime() >= first.getTime()) batch.push(d);
      }
      if (!batch.length && base.getTime() + i * 7 * r.interval * DAY_MS > hi) return out;
    } else {
      const d = new Date(first);
      if (r.freq === "daily") d.setUTCDate(d.getUTCDate() + i * r.interval);
      else if (r.freq === "weekly") d.setUTCDate(d.getUTCDate() + i * 7 * r.interval);
      else {
        d.setUTCDate(1);
        d.setUTCMonth(first.getUTCMonth() + i * r.interval);
        d.setUTCDate(Math.min(first.getUTCDate(), new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
      }
      batch.push(d);
    }
    for (const d of batch) {
      const t = d.getTime();
      if (t > hi || t > until || (r.count && n >= r.count) || out.length >= MAX_OCCURRENCES) return out;
      n++;
      if (t >= lo && !except.has(d.toISOString().slice(0, 10))) out.push(new Date(t + shift));
    }
  }
}

/** Em quantas ocorrências a série já passou antes de `day` (para partir uma série com contagem). */
export function occurrencesBefore(start: Date, r: EventRecurrence, day: string, floating = false): number {
  const end = Date.parse(`${day}T00:00:00Z`) + (floating ? 0 : BRASILIA_OFFSET) - 1;
  return occurrencesBetween(start, { ...r, except: [] }, start, new Date(end), floating).length;
}

/** A série mudou de dia: os dias da semana escolhidos andam junto. */
export function shiftWeekdays(r: EventRecurrence | null, fromDay: string, toDay: string): EventRecurrence | null {
  if (!r?.byWeekday?.length || r.byWeekday.includes(weekday(toDay))) return r;
  const delta = daysBetween(fromDay, toDay);
  return { ...r, byWeekday: [...new Set(r.byWeekday.map((d) => (((d + delta) % 7) + 7) % 7))].sort() };
}

export const REMINDER_OPTIONS = [
  { value: 0, label: "Na hora" },
  { value: 15, label: "15 min antes" },
  { value: 60, label: "1 hora antes" },
  { value: 24 * 60, label: "1 dia antes" },
  { value: 2 * 24 * 60, label: "2 dias antes" },
  { value: 7 * 24 * 60, label: "1 semana antes" },
];

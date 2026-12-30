/**
 * Dias e horas da bancada, sempre no horário de Brasília (regras em lib/day.ts).
 */
import { BRASILIA_OFFSET, DAY_MS, dueDay, dueIn, floatingDay, formatDay, formatTime } from "@/lib/day";

type When = string | Date;
/**
 * Número do dia (dias desde 1970). `dateOnly` = o valor é só uma data (prazo ou
 * evento de dia inteiro): meia-noite UTC ainda seria "ontem" em Brasília.
 */
export const dayNumber = (v: When, dateOnly = false) => Math.floor((new Date(v).getTime() - (dateOnly ? 0 : BRASILIA_OFFSET)) / DAY_MS);
export const daysFromToday = (v: When, now = new Date(), dateOnly = false) => dayNumber(v, dateOnly) - dayNumber(now);

export const timeLabel = formatTime;
export const shortDate = (v: When, dateOnly = false) => formatDay(dateOnly ? floatingDay(v) : floatingDay(new Date(new Date(v).getTime() - BRASILIA_OFFSET)), { day: "numeric", month: "short" }).replace(".", "");

const relative = (d: number, date: () => string) => {
  if (d === 0) return "hoje";
  if (d === 1) return "amanhã";
  if (d === -1) return "ontem";
  if (d > 1 && d < 7) return `em ${d} dias`;
  if (d < -1 && d > -14) return `há ${-d} dias`;
  return date();
};
/** "hoje", "amanhã", "em 3 dias", "ontem", "há 5 dias" ou "12 de mar". */
export const dayLabel = (v: When, now = new Date(), dateOnly = false): string => relative(daysFromToday(v, now, dateOnly), () => shortDate(v, dateOnly));
/** O mesmo, para o prazo de uma tarefa ou meta. */
export const dueLabel = (v: When, now = new Date()): string => relative(dueIn(v, now), () => shortDate(`${dueDay(v)}T00:00:00Z`, true));

export function greeting(now = new Date()): string {
  const hour = new Date(now.getTime() - BRASILIA_OFFSET).getUTCHours();
  return hour < 5 ? "Boa noite" : hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

export type Due = "atrasadas" | "hoje" | "semana" | "depois" | "sem-prazo";
export const DUE_LABEL: Record<Due, string> = { atrasadas: "Atrasadas", hoje: "Para hoje", semana: "Próximos 7 dias", depois: "Depois", "sem-prazo": "Sem prazo" };
export const DUE_ORDER = Object.keys(DUE_LABEL) as Due[];

/** Prazo só com a data vale até o fim do dia; com hora marcada, até a hora. */
export function dueOf(dueAt: string | null, now = new Date()): Due {
  if (!dueAt) return "sem-prazo";
  const d = dueIn(dueAt, now);
  const timed = new Date(dueAt).getTime() % DAY_MS !== 0;
  if (d < 0 || (timed && new Date(dueAt) < now)) return "atrasadas";
  return d === 0 ? "hoje" : d <= 7 ? "semana" : "depois";
}

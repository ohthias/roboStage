/**
 * Dias e horas da bancada, sempre no horário de Brasília (UTC−3, sem horário de
 * verão). O servidor roda em UTC: com a data local dele, um treino às 22h
 * apareceria como "amanhã".
 */
const DAY = 86_400_000;
const OFFSET = 3 * 3_600_000;
const TZ = "America/Sao_Paulo";

const toDate = (v: string | Date) => (typeof v === "string" ? new Date(v) : v);
/** Número do dia (dias desde 1970) em Brasília. */
export const dayNumber = (v: string | Date) => Math.floor((toDate(v).getTime() - OFFSET) / DAY);
export const daysFromToday = (v: string | Date, now = new Date()) => dayNumber(v) - dayNumber(now);

export const timeLabel = (v: string | Date) => toDate(v).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
export const shortDate = (v: string | Date) => toDate(v).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: TZ }).replace(".", "");

/** "hoje", "amanhã", "em 3 dias", "ontem", "há 5 dias" ou "12 de mar". */
export function dayLabel(v: string | Date, now = new Date()): string {
  const d = daysFromToday(v, now);
  if (d === 0) return "hoje";
  if (d === 1) return "amanhã";
  if (d === -1) return "ontem";
  if (d > 1 && d < 7) return `em ${d} dias`;
  if (d < -1 && d > -14) return `há ${-d} dias`;
  return shortDate(v);
}

export function greeting(now = new Date()): string {
  const hour = new Date(now.getTime() - OFFSET).getUTCHours();
  return hour < 5 ? "Boa noite" : hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

export type Due = "atrasadas" | "hoje" | "semana" | "depois" | "sem-prazo";
export const DUE_LABEL: Record<Due, string> = { atrasadas: "Atrasadas", hoje: "Para hoje", semana: "Próximos 7 dias", depois: "Depois", "sem-prazo": "Sem prazo" };
export const DUE_ORDER = Object.keys(DUE_LABEL) as Due[];

export function dueOf(dueAt: string | null, now = new Date()): Due {
  if (!dueAt) return "sem-prazo";
  if (new Date(dueAt).getTime() < now.getTime()) return "atrasadas";
  const d = daysFromToday(dueAt, now);
  return d <= 0 ? "hoje" : d <= 7 ? "semana" : "depois";
}

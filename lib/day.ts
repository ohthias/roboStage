/**
 * Dias e horas do painel, sempre no horário de Brasília (UTC−3, sem horário de
 * verão desde 2019). O servidor roda em UTC: com a data local dele, um treino às
 * 22h cairia no dia seguinte.
 *
 * Três tipos de valor, três regras:
 * - hora marcada (treino às 19h): um instante. O dia é o de Brasília.
 * - dia inteiro (`allDay`): vale a data escrita, sem fuso.
 * - prazo (tarefa, meta): o campo de data grava 00:00 UTC. É só o dia.
 *
 * Um dia é a chave "AAAA-MM-DD". Código puro: serve ao servidor e ao navegador.
 */
export const DAY_MS = 86_400_000;
export const BRASILIA_OFFSET = 3 * 3_600_000;
export const BRASILIA_TZ = "America/Sao_Paulo";

type When = string | Date;
const time = (v: When) => (typeof v === "string" ? new Date(v) : v).getTime();
const slice = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Dia de um instante, em Brasília. */
export const dayKey = (v: When) => slice(time(v) - BRASILIA_OFFSET);
/** Dia de um valor que é só data (evento de dia inteiro). */
export const floatingDay = (v: When) => slice(time(v));
/** Dia de um prazo. Meia-noite UTC em ponto é "só o dia"; com hora, é o dia em Brasília. */
export const dueDay = (v: When) => (time(v) % DAY_MS === 0 ? floatingDay(v) : dayKey(v));

export const isDayKey = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && slice(Date.parse(`${v}T00:00:00Z`)) === v;
const ms = (key: string) => Date.parse(`${key}T00:00:00Z`);
export const addDays = (key: string, n: number) => slice(ms(key) + n * DAY_MS);
/** Dias de `a` até `b`. */
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY_MS);
/** 0 = domingo. */
export const weekday = (key: string) => new Date(ms(key)).getUTCDay();
export const monthOf = (key: string) => key.slice(0, 7);
export const addMonths = (key: string, n: number) => {
  const d = new Date(ms(`${key.slice(0, 7)}-01`));
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return `${slice(d.getTime()).slice(0, 8)}${String(Math.min(Number(key.slice(8)), last)).padStart(2, "0")}`;
};
/** Domingo da semana. */
export const weekStart = (key: string) => addDays(key, -weekday(key));

export const formatDay = (key: string, options: Intl.DateTimeFormatOptions) => new Date(ms(key)).toLocaleDateString("pt-BR", { ...options, timeZone: "UTC" });
export const formatTime = (v: When) => new Date(time(v)).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: BRASILIA_TZ });

/** Começo do dia em Brasília, como instante. */
export const startOfDay = (key: string) => new Date(ms(key) + BRASILIA_OFFSET);
/** Minutos desde a meia-noite de Brasília. */
export const minutesOfDay = (v: When) => {
  const t = (time(v) - BRASILIA_OFFSET) % DAY_MS;
  return Math.floor((t < 0 ? t + DAY_MS : t) / 60_000);
};

/** Instante → campo `datetime-local` ("AAAA-MM-DDTHH:mm"), em Brasília. */
export const toField = (v: When, floating = false) => new Date(time(v) - (floating ? 0 : BRASILIA_OFFSET)).toISOString().slice(0, 16);
/**
 * Valor de um campo de data e hora → instante. Sem fuso escrito, é horário de
 * Brasília; de dia inteiro, é só a data.
 */
export function fromField(value: string, floating = false): Date {
  const v = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?$/.test(v)) return new Date(v);
  return new Date(`${v.length === 10 ? `${v}T00:00` : v}${floating ? "Z" : "-03:00"}`);
}

/* ------------------------------------------------------------------ prazos */

/** Dias até o prazo: 0 = hoje, negativo = atrasado. */
export const dueIn = (due: When, now: When = new Date()) => daysBetween(dayKey(now), dueDay(due));
/** O prazo vale até o fim do dia. */
export const isLate = (due: When | null | undefined, now: When = new Date()) => due != null && dueIn(due, now) < 0;
export const formatDue = (due: When, options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" }) => formatDay(dueDay(due), options).replace(/\./g, "");
/** Limite para comparar no banco: o que vence antes disto está atrasado (prazos são meia-noite UTC). */
export const lateBefore = (now: When = new Date()) => new Date(ms(dayKey(now)));

/**
 * Situação dos eventos. Calendário e sincronização são coisas diferentes: um
 * evento pode estar acontecendo sem nenhum placar publicado na FIRST.
 */
import { datePart, localDateIn } from "./timezones";
import type { CalendarStatus, DataStatus, QsEvent, QsMatch } from "./types";

const H = 3600_000;

export const CALENDAR_LABEL: Record<CalendarStatus, string> = {
  em_andamento: "Em andamento",
  hoje: "Hoje",
  em_breve: "Em breve",
  programado: "Programado",
  encerrado: "Encerrado",
  cancelado: "Cancelado",
};

export const DATA_LABEL: Record<DataStatus, string> = {
  sem_dados: "Sem dados",
  aguardando_resultados: "Aguardando resultados",
  agenda_nao_publicada: "Agenda não publicada",
  parcial: "Dados parciais",
  sincronizado: "Sincronizado",
  desatualizado: "Desatualizado",
};

/** Ordem para listas: o que acontece agora primeiro. */
export const CALENDAR_ORDER: Record<CalendarStatus, number> = {
  em_andamento: 0,
  hoje: 1,
  em_breve: 2,
  programado: 3,
  encerrado: 4,
  cancelado: 5,
};

export const isLive = (s: CalendarStatus) => s === "em_andamento" || s === "hoje";

type EventTimes = Pick<QsEvent, "startUtc" | "endUtc" | "cancelled" | "timezone" | "dateStart">;

/**
 * - cancelado: só quando a fonte oficial informa;
 * - encerrado: passou o fim do período programado;
 * - hoje: é o primeiro dia (no fuso do evento) e a primeira partida ainda não começou;
 * - em andamento: dentro do período programado;
 * - em breve: começa nas próximas 48 h;
 * - programado: o resto.
 */
export function calendarStatus(event: EventTimes, now: Date, firstMatchUtc?: string): CalendarStatus {
  if (event.cancelled) return "cancelado";
  const start = event.startUtc ? Date.parse(event.startUtc) : NaN;
  const end = event.endUtc ? Date.parse(event.endUtc) : NaN;
  const t = now.getTime();
  if (Number.isNaN(start)) return "programado";
  if (!Number.isNaN(end) && t > end) return "encerrado";
  if (t >= start) {
    const firstDay = datePart(event.dateStart);
    const today = event.timezone ? localDateIn(now, event.timezone) : undefined;
    const beforeFirstMatch = !firstMatchUtc || t < Date.parse(firstMatchUtc);
    if (firstDay && today === firstDay && beforeFirstMatch) return "hoje";
    return "em_andamento";
  }
  if (start - t <= 48 * H) return "em_breve";
  return "programado";
}

/** Estado dos dados competitivos de um evento. */
export function dataStatus(args: {
  calendar: CalendarStatus;
  matches: QsMatch[];
  hasRankings: boolean;
  stale: boolean;
  anyFailed: boolean;
}): DataStatus {
  const { calendar, matches, hasRankings, stale, anyFailed } = args;
  const played = matches.filter((m) => m.played).length;
  if (stale) return "desatualizado";
  if (matches.length === 0) {
    if (calendar === "programado" || calendar === "em_breve") return "agenda_nao_publicada";
    if (calendar === "cancelado") return "sem_dados";
    return hasRankings ? "parcial" : "aguardando_resultados";
  }
  if (played === 0 && calendar !== "programado" && calendar !== "em_breve") return "aguardando_resultados";
  if (anyFailed) return "parcial";
  return "sincronizado";
}

/** Progresso das qualificatórias (null quando não dá para calcular). */
export function matchProgress(matches: QsMatch[]): { played: number; total: number; ratio: number } | null {
  const quals = matches.filter((m) => m.level === "qual");
  if (!quals.length) return null;
  const played = quals.filter((m) => m.played).length;
  return { played, total: quals.length, ratio: played / quals.length };
}

/** Primeira partida programada (UTC), para distinguir "hoje" de "em andamento". */
export function firstMatchStart(matches: QsMatch[]): string | undefined {
  let best: number | undefined;
  for (const m of matches) {
    const t = m.scheduledUtc ? Date.parse(m.scheduledUtc) : NaN;
    if (!Number.isNaN(t) && (best === undefined || t < best)) best = t;
  }
  return best === undefined ? undefined : new Date(best).toISOString();
}

/**
 * Eventos de robótica do NECTA, sem rede e sem banco. Datas são "AAAA-MM-DD" e
 * horas "HH:MM", sempre no horário de Brasília (UTC−3, sem horário de verão):
 * nada aqui depende do fuso do servidor ou do aparelho.
 */
export const EVENT_TYPES = ["torneio", "etapa", "seletiva", "festival", "inscricao", "prazo", "outro"] as const;
export const EVENT_FORMATS = ["presencial", "online", "hibrido"] as const;
export const EVENT_STATUSES = ["confirmado", "a_confirmar", "adiado", "cancelado"] as const;
export const LEAGUES = ["FLL", "FTC", "FRC", "OBR", "WRO", "Outra"] as const;
export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export type EventFormat = (typeof EVENT_FORMATS)[number];
export type EventStatus = (typeof EVENT_STATUSES)[number];
export type League = (typeof LEAGUES)[number];

export const TYPE_LABEL: Record<EventType, string> = { torneio: "Torneio", etapa: "Etapa", seletiva: "Seletiva", festival: "Festival", inscricao: "Inscrições", prazo: "Prazo", outro: "Evento" };
export const FORMAT_LABEL: Record<EventFormat, string> = { presencial: "Presencial", online: "Online", hibrido: "Presencial e online" };
export const STATUS_LABEL: Record<EventStatus, string> = { confirmado: "Confirmado", a_confirmar: "Data a confirmar", adiado: "Adiado", cancelado: "Cancelado" };

export type NectaEvent = {
  slug: string;
  title: string;
  description: string | null;
  cover: string | null;
  start: string;
  startTime: string | null;
  end: string;
  endTime: string | null;
  /** Sem hora: ocupa o dia inteiro ou a hora ainda não saiu (`timeUnknown`). */
  allDay: boolean;
  timeUnknown: boolean;
  league: League | null;
  modality: string | null;
  type: EventType;
  stage: string | null;
  format: EventFormat | null;
  city: string | null;
  uf: string | null;
  venue: string | null;
  url: string | null;
  registrationDeadline: string | null;
  status: EventStatus;
};

/** Colunas `event_*` propostas para a tabela `news` (docs/necta/proposta-eventos.sql). */
export type EventColumns = {
  event_start: string | null;
  event_start_time: string | null;
  event_end: string | null;
  event_end_time: string | null;
  event_all_day: boolean | null;
  event_league: string | null;
  event_modality: string | null;
  event_type: string | null;
  event_stage: string | null;
  event_format: string | null;
  event_city: string | null;
  event_uf: string | null;
  event_venue: string | null;
  event_url: string | null;
  event_registration_deadline: string | null;
  event_status: string | null;
};
export const EVENT_COLUMNS = "event_start,event_start_time,event_end,event_end_time,event_all_day,event_league,event_modality,event_type,event_stage,event_format,event_city,event_uf,event_venue,event_url,event_registration_deadline,event_status";

const day = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.slice(0, 10) : "";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : null;
  return d && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : null;
};
const hour = (v: unknown): string | null => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d/.test(v) ? v.slice(0, 5) : null);
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const one = <T extends string>(v: unknown, list: readonly T[]): T | null => list.find((x) => x.toLowerCase() === text(v)?.toLowerCase()) ?? null;
/** Só http(s): o link sai como `href` e no .ics. */
const link = (v: unknown): string | null => {
  try {
    const u = new URL(text(v) ?? "");
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
};

/** Publicação → evento. Sem data de início válida não entra: a data nunca é deduzida do texto. */
export function toEvent(news: { slug: string; title: string; description?: string; cover?: string }, row: Partial<EventColumns>): NectaEvent | null {
  const start = day(row.event_start);
  if (!start) return null;
  const last = day(row.event_end);
  const end = last && last >= start ? last : start;
  const startTime = row.event_all_day ? null : hour(row.event_start_time);
  const endTime = startTime ? hour(row.event_end_time) : null;
  return {
    slug: news.slug,
    title: news.title,
    description: news.description ?? null,
    cover: news.cover ?? null,
    start,
    startTime,
    end,
    endTime: endTime && (end > start || endTime > startTime!) ? endTime : null,
    allDay: !startTime,
    timeUnknown: !startTime && !row.event_all_day,
    league: one(row.event_league, LEAGUES) ?? (text(row.event_league) ? "Outra" : null),
    modality: text(row.event_modality),
    type: one(row.event_type, EVENT_TYPES) ?? "outro",
    stage: text(row.event_stage),
    format: one(row.event_format, EVENT_FORMATS),
    city: text(row.event_city),
    uf: one(row.event_uf, UFS),
    venue: text(row.event_venue),
    url: link(row.event_url),
    registrationDeadline: day(row.event_registration_deadline),
    status: one(row.event_status, EVENT_STATUSES) ?? "a_confirmar",
  };
}

/* ---------------------------------------------------------------------- datas */

export const brasiliaToday = (now = new Date()) => new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const daysUntil = (d: string, today: string) => Math.round((Date.parse(d) - Date.parse(today)) / 86_400_000);

const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC", ...o });
export const monthLabel = (month: string) => fmt(`${month}-01`, { month: "long", year: "numeric" });

/** "12 de abril de 2027", "12 a 14 de abril de 2027", "30 de abril a 2 de maio de 2027". */
export function dateLabel(e: Pick<NectaEvent, "start" | "end">): string {
  const long = (d: string) => fmt(d, { day: "numeric", month: "long", year: "numeric" });
  if (e.start === e.end) return long(e.start);
  if (e.start.slice(0, 7) === e.end.slice(0, 7)) return `${Number(e.start.slice(8))} a ${long(e.end)}`;
  return `${e.start.slice(0, 4) === e.end.slice(0, 4) ? fmt(e.start, { day: "numeric", month: "long" }) : long(e.start)} a ${long(e.end)}`;
}
export const timeLabel = (e: Pick<NectaEvent, "startTime" | "endTime" | "timeUnknown">) =>
  e.startTime ? `${e.startTime}${e.endTime ? ` às ${e.endTime}` : ""}, horário de Brasília` : e.timeUnknown ? "Horário a confirmar" : "Dia inteiro";
export const placeLabel = (e: Pick<NectaEvent, "venue" | "city" | "uf" | "format">) => [e.venue, [e.city, e.uf].filter(Boolean).join(", ")].filter(Boolean).join(" · ") || (e.format === "online" ? "Online" : null);

/* -------------------------------------------------------------------- filtros */

export type EventView = "mes" | "lista";
export type EventFilters = { q: string; league: League | null; type: EventType | null; uf: string | null; format: EventFormat | null; view: EventView | null; month: string | null };

type Params = { get(name: string): string | null };
export function readFilters(p: Params): EventFilters {
  const month = p.get("mes") ?? "";
  return {
    q: (p.get("busca") ?? "").slice(0, 80),
    league: one(p.get("liga"), LEAGUES),
    type: one(p.get("tipo"), EVENT_TYPES),
    uf: one(p.get("uf"), UFS),
    format: one(p.get("formato"), EVENT_FORMATS),
    view: one(p.get("ver"), ["mes", "lista"] as const),
    month: /^20\d{2}-(0[1-9]|1[0-2])$/.test(month) ? month : null,
  };
}
export function writeFilters(f: EventFilters): string {
  const p = new URLSearchParams();
  for (const [k, v] of [["busca", f.q.trim()], ["liga", f.league], ["tipo", f.type], ["uf", f.uf], ["formato", f.format], ["ver", f.view], ["mes", f.month]] as const) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** O calendário é a seção Eventos da página do NECTA. */
export const eventsHref = (f?: EventFilters) => `/news?categoria=eventos${f ? writeFilters(f).replace("?", "&") : ""}#lista`;

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function filterEvents(events: readonly NectaEvent[], f: EventFilters): NectaEvent[] {
  const words = plain(f.q).split(/\s+/).filter(Boolean);
  return events.filter((e) => {
    if (f.league && e.league !== f.league) return false;
    if (f.type && e.type !== f.type) return false;
    if (f.uf && e.uf !== f.uf) return false;
    // Híbrido atende quem quer presencial e quem quer online.
    if (f.format && e.format !== f.format && !(e.format === "hibrido" && f.format !== "hibrido")) return false;
    const hay = plain([e.title, e.description, e.league, e.modality, e.stage, e.city, e.uf, e.venue, TYPE_LABEL[e.type]].filter(Boolean).join(" "));
    return words.every((w) => hay.includes(w));
  });
}

export const byDate = (a: NectaEvent, b: NectaEvent) => a.start.localeCompare(b.start) || (a.startTime ?? "").localeCompare(b.startTime ?? "") || a.title.localeCompare(b.title, "pt-BR");
export const upcoming = (events: readonly NectaEvent[], today: string) => events.filter((e) => e.end >= today).sort(byDate);
export const onDay = (e: NectaEvent, d: string) => e.start <= d && d <= e.end;
/** Inscrições que terminam nos próximos `within` dias. Cancelado não entra. */
export const closingSoon = (events: readonly NectaEvent[], today: string, within = 21) =>
  events
    .filter((e) => e.registrationDeadline && e.status !== "cancelado" && e.end >= today && e.registrationDeadline >= today && daysUntil(e.registrationDeadline, today) <= within)
    .sort((a, b) => a.registrationDeadline!.localeCompare(b.registrationDeadline!));
/** Semanas do mês, de domingo a sábado. */
export function monthGrid(month: string): string[][] {
  const first = `${month}-01`;
  const start = addDays(first, -new Date(`${first}T00:00:00Z`).getUTCDay());
  const weeks: string[][] = [];
  for (let d = start; d.slice(0, 7) <= month && weeks.length < 6; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  return weeks;
}
export const shiftMonth = (month: string, by: number) => {
  const n = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + by;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
};

/* -------------------------------------------------- compromisso no calendário */

/** Início e fim como instantes. Dia inteiro: 00h às 20h de Brasília, que caem no mesmo dia também em UTC. */
export function toInstants(e: Pick<NectaEvent, "start" | "startTime" | "end" | "endTime">): { startAt: Date; endAt: Date | null } {
  const at = (d: string, t: string) => new Date(`${d}T${t}:00-03:00`);
  if (!e.startTime) return { startAt: at(e.start, "00:00"), endAt: e.end > e.start ? at(e.end, "20:00") : null };
  return { startAt: at(e.start, e.startTime), endAt: e.endTime ? at(e.end, e.endTime) : e.end > e.start ? at(e.end, "20:00") : null };
}

/** O que faz a pessoa mudar os planos: datas, situação e lugar. Texto e capa não geram aviso. */
export type EventSnapshot = Pick<NectaEvent, "start" | "startTime" | "end" | "endTime" | "allDay" | "timeUnknown" | "status" | "venue" | "city" | "uf" | "format">;
export const snapshotOf = (e: NectaEvent): EventSnapshot => ({ start: e.start, startTime: e.startTime, end: e.end, endTime: e.endTime, allDay: e.allDay, timeUnknown: e.timeUnknown, status: e.status, venue: e.venue, city: e.city, uf: e.uf, format: e.format });
export const snapshotKey = (s: EventSnapshot) => [s.start, s.startTime, s.end, s.endTime, s.status, s.venue, s.city, s.uf, s.format].map((v) => v ?? "").join("|");

/** Frases do que mudou. Vazio = nada que importe. */
export function changesBetween(from: EventSnapshot, to: EventSnapshot): string[] {
  const out: string[] = [];
  if (from.status !== to.status) out.push(to.status === "cancelado" ? "O evento foi cancelado." : to.status === "adiado" ? "O evento foi adiado." : `Situação: ${STATUS_LABEL[to.status].toLowerCase()}.`);
  if (from.start !== to.start || from.end !== to.end) out.push(`Data: de ${dateLabel(from)} para ${dateLabel(to)}.`);
  if (from.startTime !== to.startTime || from.endTime !== to.endTime) out.push(`Horário: ${timeLabel(to)}.`);
  if (placeLabel(from) !== placeLabel(to)) out.push(`Local: ${placeLabel(to) ?? "a confirmar"}.`);
  return out;
}

/* ------------------------------------------------------------------ iCalendar */

export const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
/** Linha de no máximo 75 bytes, sem partir um caractere ao meio (RFC 5545). */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      size = 0;
    }
    cur += ch;
    size += n;
  }
  return [...out, cur].join("\r\n ");
}
export const icsUtc = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
export const icsLines = (lines: string[]) => lines.map(fold).join("\r\n") + "\r\n";

export function toIcs(e: NectaEvent, site: string, now = new Date()): string {
  const compact = (d: string) => d.replace(/-/g, "");
  const { startAt, endAt } = toInstants(e);
  const page = `${site}/news/${encodeURIComponent(e.slug)}`;
  const when = e.allDay ? [`DTSTART;VALUE=DATE:${compact(e.start)}`, `DTEND;VALUE=DATE:${compact(addDays(e.end, 1))}`] : [`DTSTART:${icsUtc(startAt)}`, ...(endAt ? [`DTEND:${icsUtc(endAt)}`] : [])];
  const status = { confirmado: "CONFIRMED", a_confirmar: "TENTATIVE", adiado: "TENTATIVE", cancelado: "CANCELLED" }[e.status];
  const prefix = e.status === "cancelado" || e.status === "adiado" ? `[${STATUS_LABEL[e.status]}] ` : "";
  const place = placeLabel(e);
  return icsLines([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//RoboStage//NECTA//PT-BR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:${encodeURIComponent(e.slug)}@necta.robostage.com.br`,
      `DTSTAMP:${icsUtc(now)}`,
      ...when,
      `SUMMARY:${icsText(prefix + e.title)}`,
      `DESCRIPTION:${icsText([e.description, e.timeUnknown ? "Horário a confirmar." : null, e.url ? `Página oficial: ${e.url}` : null, `Mais no RoboStage: ${page}`].filter(Boolean).join("\n"))}`,
      ...(place ? [`LOCATION:${icsText(place)}`] : []),
      `URL:${page}`,
      `STATUS:${status}`,
      "TRANSP:OPAQUE",
      "END:VEVENT",
      "END:VCALENDAR",
  ]);
}

/* ----------------------------------------------------------- dados estruturados */

export function toJsonLd(e: NectaEvent, site: string) {
  const iso = (d: string, t: string | null) => (t ? `${d}T${t}:00-03:00` : d);
  const page = `${site}/news/${encodeURIComponent(e.slug)}`;
  const place = { "@type": "Place", name: e.venue ?? e.city ?? "Local a confirmar", address: { "@type": "PostalAddress", ...(e.city ? { addressLocality: e.city } : {}), ...(e.uf ? { addressRegion: e.uf } : {}), addressCountry: "BR" } };
  const online = { "@type": "VirtualLocation", url: e.url ?? page };
  const mode = { presencial: "Offline", online: "Online", hibrido: "Mixed" }[e.format ?? "presencial"];
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    ...(e.description ? { description: e.description } : {}),
    ...(e.cover ? { image: [e.cover] } : {}),
    startDate: iso(e.start, e.startTime),
    endDate: iso(e.end, e.endTime),
    // "A confirmar" não tem equivalente no schema.org: fica como agendado, sem inventar.
    eventStatus: `https://schema.org/${{ confirmado: "EventScheduled", a_confirmar: "EventScheduled", adiado: "EventPostponed", cancelado: "EventCancelled" }[e.status]}`,
    eventAttendanceMode: `https://schema.org/${mode}EventAttendanceMode`,
    location: e.format === "online" ? online : e.format === "hibrido" ? [place, online] : place,
    url: page,
    ...(e.url ? { sameAs: e.url } : {}),
  };
}
/** `<` escapado: um título com `</script>` não fecha a tag. */
export const jsonLdText = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/** Ligas da conta (códigos como "OBR Resgate") → liga do evento. */
export function leaguesOf(codes: readonly string[]): League[] {
  const all = codes.map((c) => plain(c).replace(/®/g, ""));
  return LEAGUES.filter((l) => l !== "Outra" && all.some((c) => new RegExp(`\\b${l.toLowerCase()}`).test(c)));
}

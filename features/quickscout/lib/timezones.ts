/**
 * Fusos horários dos eventos. A FTC Events API informa o fuso no formato do
 * Windows ("E. South America Standard Time") e as datas/horários no horário
 * local do evento, sem deslocamento. Aqui convertemos para IANA e para UTC.
 */

/** Windows → IANA (tabela do CLDR, só os fusos onde há eventos da FTC). */
const WINDOWS_TO_IANA: Record<string, string> = {
  "Dateline Standard Time": "Etc/GMT+12",
  "Hawaiian Standard Time": "Pacific/Honolulu",
  "Alaskan Standard Time": "America/Anchorage",
  "Pacific Standard Time": "America/Los_Angeles",
  "Pacific Standard Time (Mexico)": "America/Tijuana",
  "US Mountain Standard Time": "America/Phoenix",
  "Mountain Standard Time": "America/Denver",
  "Mountain Standard Time (Mexico)": "America/Mazatlan",
  "Central America Standard Time": "America/Guatemala",
  "Central Standard Time": "America/Chicago",
  "Central Standard Time (Mexico)": "America/Mexico_City",
  "Canada Central Standard Time": "America/Regina",
  "SA Pacific Standard Time": "America/Bogota",
  "Eastern Standard Time": "America/New_York",
  "Eastern Standard Time (Mexico)": "America/Cancun",
  "US Eastern Standard Time": "America/Indianapolis",
  "Venezuela Standard Time": "America/Caracas",
  "Atlantic Standard Time": "America/Halifax",
  "SA Western Standard Time": "America/La_Paz",
  "Pacific SA Standard Time": "America/Santiago",
  "Newfoundland Standard Time": "America/St_Johns",
  "E. South America Standard Time": "America/Sao_Paulo",
  "SA Eastern Standard Time": "America/Cayenne",
  "Argentina Standard Time": "America/Argentina/Buenos_Aires",
  "Montevideo Standard Time": "America/Montevideo",
  "Paraguay Standard Time": "America/Asuncion",
  "Bahia Standard Time": "America/Bahia",
  "Tocantins Standard Time": "America/Araguaina",
  "Central Brazilian Standard Time": "America/Cuiaba",
  "UTC-02": "Etc/GMT+2",
  "Azores Standard Time": "Atlantic/Azores",
  UTC: "Etc/UTC",
  "Coordinated Universal Time": "Etc/UTC",
  "GMT Standard Time": "Europe/London",
  "Greenwich Standard Time": "Atlantic/Reykjavik",
  "Morocco Standard Time": "Africa/Casablanca",
  "W. Europe Standard Time": "Europe/Berlin",
  "Central Europe Standard Time": "Europe/Budapest",
  "Romance Standard Time": "Europe/Paris",
  "Central European Standard Time": "Europe/Warsaw",
  "W. Central Africa Standard Time": "Africa/Lagos",
  "GTB Standard Time": "Europe/Bucharest",
  "E. Europe Standard Time": "Europe/Chisinau",
  "FLE Standard Time": "Europe/Kiev",
  "Israel Standard Time": "Asia/Jerusalem",
  "Egypt Standard Time": "Africa/Cairo",
  "South Africa Standard Time": "Africa/Johannesburg",
  "Turkey Standard Time": "Europe/Istanbul",
  "Jordan Standard Time": "Asia/Amman",
  "Arabic Standard Time": "Asia/Baghdad",
  "Arab Standard Time": "Asia/Riyadh",
  "Russian Standard Time": "Europe/Moscow",
  "E. Africa Standard Time": "Africa/Nairobi",
  "Iran Standard Time": "Asia/Tehran",
  "Arabian Standard Time": "Asia/Dubai",
  "Azerbaijan Standard Time": "Asia/Baku",
  "Pakistan Standard Time": "Asia/Karachi",
  "India Standard Time": "Asia/Calcutta",
  "Nepal Standard Time": "Asia/Katmandu",
  "Central Asia Standard Time": "Asia/Almaty",
  "Bangladesh Standard Time": "Asia/Dhaka",
  "SE Asia Standard Time": "Asia/Bangkok",
  "China Standard Time": "Asia/Shanghai",
  "Singapore Standard Time": "Asia/Singapore",
  "Taipei Standard Time": "Asia/Taipei",
  "W. Australia Standard Time": "Australia/Perth",
  "Korea Standard Time": "Asia/Seoul",
  "Tokyo Standard Time": "Asia/Tokyo",
  "Cen. Australia Standard Time": "Australia/Adelaide",
  "AUS Central Standard Time": "Australia/Darwin",
  "E. Australia Standard Time": "Australia/Brisbane",
  "AUS Eastern Standard Time": "Australia/Sydney",
  "New Zealand Standard Time": "Pacific/Auckland",
};

/** Fuso padrão por país, quando o país tem um só fuso relevante. */
const COUNTRY_DEFAULT: Record<string, string> = {
  Brazil: "America/Sao_Paulo",
  Brasil: "America/Sao_Paulo",
  Chile: "America/Santiago",
  Colombia: "America/Bogota",
  Peru: "America/Lima",
  Argentina: "America/Argentina/Buenos_Aires",
  Paraguay: "America/Asuncion",
  Uruguay: "America/Montevideo",
  Romania: "Europe/Bucharest",
  "United Kingdom": "Europe/London",
  Spain: "Europe/Madrid",
  Portugal: "Europe/Lisbon",
  Germany: "Europe/Berlin",
  France: "Europe/Paris",
  Netherlands: "Europe/Amsterdam",
  Poland: "Europe/Warsaw",
  Israel: "Asia/Jerusalem",
  Egypt: "Africa/Cairo",
  Nigeria: "Africa/Lagos",
  India: "Asia/Kolkata",
  China: "Asia/Shanghai",
  Taiwan: "Asia/Taipei",
  Japan: "Asia/Tokyo",
  Korea: "Asia/Seoul",
  "South Korea": "Asia/Seoul",
  Singapore: "Asia/Singapore",
  "New Zealand": "Pacific/Auckland",
  Jamaica: "America/Jamaica",
  Libya: "Africa/Tripoli",
  Qatar: "Asia/Qatar",
  Kazakhstan: "Asia/Almaty",
  Vietnam: "Asia/Ho_Chi_Minh",
  Thailand: "Asia/Bangkok",
  Morocco: "Africa/Casablanca",
  Cyprus: "Asia/Nicosia",
  "South Africa": "Africa/Johannesburg",
  Ghana: "Africa/Accra",
};

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Converte o fuso oficial (Windows ou IANA) para IANA. */
export function resolveTimeZone(raw: string | undefined, country?: string): string | undefined {
  const value = raw?.trim();
  if (value) {
    const mapped = WINDOWS_TO_IANA[value];
    if (mapped && isValidTimeZone(mapped)) return mapped;
    if (value.includes("/") && isValidTimeZone(value)) return value;
  }
  const byCountry = country ? COUNTRY_DEFAULT[country.trim()] : undefined;
  return byCountry && isValidTimeZone(byCountry) ? byCountry : undefined;
}

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function partsInZone(date: Date, timeZone: string): Parts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const get = (type: string) => Number(fmt.formatToParts(date).find((p) => p.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
}

/** Deslocamento do fuso (minutos a somar ao UTC) naquele instante. */
export function zoneOffsetMinutes(date: Date, timeZone: string): number {
  const p = partsInZone(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/;

/**
 * "2026-11-14T09:30:00" no horário local do fuso → instante UTC.
 * Duas passadas resolvem a virada do horário de verão.
 */
export function zonedLocalToUtc(local: string, timeZone: string): Date | undefined {
  const m = LOCAL_RE.exec(local);
  if (!m) return undefined;
  const [, y, mo, d, h = "0", mi = "0", s = "0"] = m;
  const naive = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  let guess = naive - zoneOffsetMinutes(new Date(naive), timeZone) * 60000;
  guess = naive - zoneOffsetMinutes(new Date(guess), timeZone) * 60000;
  return new Date(guess);
}

/** Data local (AAAA-MM-DD) do instante no fuso. */
export function localDateIn(date: Date, timeZone: string): string {
  const p = partsInZone(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Só a data (AAAA-MM-DD) de um texto local ou ISO. */
export function datePart(value: string | undefined): string | undefined {
  const m = value ? LOCAL_RE.exec(value) : null;
  return m ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
}

/** Horário local sem fuso ("…T09:30:00") convertido para ISO UTC, se possível. */
export function localToUtcIso(local: string | undefined, timeZone: string | undefined): string | undefined {
  if (!local || !timeZone) return undefined;
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(local)) {
    const d = new Date(local);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  return zonedLocalToUtc(local, timeZone)?.toISOString();
}

/**
 * Período programado do evento em UTC: do início do primeiro dia ao fim do
 * último, no fuso do evento. Sem fuso, margem de ±14 h (o pior caso do globo)
 * para nunca marcar como encerrado um evento que ainda acontece.
 */
export function eventWindowUtc(
  dateStart: string | undefined,
  dateEnd: string | undefined,
  timeZone: string | undefined,
): { startUtc?: string; endUtc?: string; unknownZone: boolean } {
  const start = datePart(dateStart);
  const end = datePart(dateEnd) ?? start;
  if (!start || !end) return { unknownZone: !timeZone };
  if (timeZone) {
    const s = zonedLocalToUtc(`${start}T00:00:00`, timeZone);
    const e = zonedLocalToUtc(`${end}T23:59:59`, timeZone);
    return { startUtc: s?.toISOString(), endUtc: e?.toISOString(), unknownZone: false };
  }
  const s = new Date(`${start}T00:00:00Z`).getTime() - 14 * 3600_000;
  const e = new Date(`${end}T23:59:59Z`).getTime() + 12 * 3600_000;
  return { startUtc: new Date(s).toISOString(), endUtc: new Date(e).toISOString(), unknownZone: true };
}

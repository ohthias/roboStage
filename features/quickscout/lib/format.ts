/** Formatação para a interface. `undefined` sempre vira "—", nunca "0". */

export const NA = "—";

export function num(v: number | undefined | null, digits = 1): string {
  if (v === undefined || v === null || !Number.isFinite(v)) return NA;
  return v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export const int = (v: number | undefined | null) => num(v, 0);

export const pct = (v: number | undefined | null) => (v === undefined || v === null || !Number.isFinite(v) ? NA : `${Math.round(v * 100)}%`);

export function signed(v: number | undefined, digits = 1) {
  if (v === undefined || !Number.isFinite(v)) return NA;
  const s = num(Math.abs(v), digits);
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s;
}

/** "14–15 nov. 2026" a partir das datas locais do evento. */
export function dateRange(start?: string, end?: string): string {
  if (!start) return "Data a definir";
  const d = (s: string) => new Date(`${s}T12:00:00Z`);
  const fmt = (s: string, opts: Intl.DateTimeFormatOptions) => d(s).toLocaleDateString("pt-BR", { timeZone: "UTC", ...opts });
  if (!end || end === start) return fmt(start, { day: "numeric", month: "short", year: "numeric" });
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  if (sameMonth) return `${fmt(start, { day: "numeric" })}–${fmt(end, { day: "numeric", month: "short", year: "numeric" })}`;
  return `${fmt(start, { day: "numeric", month: "short" })} – ${fmt(end, { day: "numeric", month: "short", year: "numeric" })}`;
}

/** Hora no fuso do evento (ou do aparelho, se o fuso for desconhecido). */
export function timeIn(iso: string | undefined, timeZone?: string): string {
  if (!iso) return NA;
  try {
    return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone });
  } catch {
    return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
}

export function dateTimeIn(iso: string | undefined, timeZone?: string): string {
  if (!iso) return NA;
  const opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" };
  try {
    return new Date(iso).toLocaleString("pt-BR", { ...opts, timeZone });
  } catch {
    return new Date(iso).toLocaleString("pt-BR", opts);
  }
}

/** "há 3 min", "há 2 h", "em 12 min". */
export function relative(iso: string | undefined, now = Date.now()): string {
  if (!iso) return NA;
  const diff = Date.parse(iso) - now;
  const abs = Math.abs(diff);
  const m = Math.round(abs / 60000);
  const label = m < 1 ? "agora" : m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} dias`;
  if (label === "agora") return diff >= 0 ? "em instantes" : "agora";
  return diff >= 0 ? `em ${label}` : `há ${label}`;
}

export const place = (e: { city?: string; stateProv?: string; country?: string }, countryName: (c?: string) => string) =>
  [e.city, e.stateProv, countryName(e.country)].filter(Boolean).join(", ");

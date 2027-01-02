const DAY_MS = 86_400_000;
/** O Brasil não tem horário de verão desde 2019: Brasília é sempre UTC−3. */
const BRASILIA_MS = -3 * 3_600_000;

/** Dia do Torque nº 1. Não muda depois de publicado. */
export const FIRST_DAY = "2026-12-26";

export const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v);

/** "2026-12-26", no horário de Brasília */
export const dayKey = (now: number) => new Date(now + BRASILIA_MS).toISOString().slice(0, 10);
/** O primeiro é 1. */
export const dayNumber = (day: string) => Math.round((Date.parse(day) - Date.parse(FIRST_DAY)) / DAY_MS) + 1;
export const dayOf = (number: number) => new Date(Date.parse(FIRST_DAY) + (number - 1) * DAY_MS).toISOString().slice(0, 10);
export const previousDay = (day: string) => new Date(Date.parse(day) - DAY_MS).toISOString().slice(0, 10);
export const msToMidnight = (now: number) => DAY_MS - ((((now + BRASILIA_MS) % DAY_MS) + DAY_MS) % DAY_MS);

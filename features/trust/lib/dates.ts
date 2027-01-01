const zone = "America/Sao_Paulo";
const day = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: zone });
const full = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: zone });
export const formatDay = (d: Date | string) => day.format(new Date(d));
export const formatMoment = (d: Date | string) => full.format(new Date(d));

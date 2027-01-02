/** Leitura segura do jsonb: o que está salvo pode ser antigo ou vir de fora. */
export const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
export const text = (v: unknown, max: number, fallback = "") => (typeof v === "string" ? v.slice(0, max) : fallback);
export const num = (v: unknown, min: number, max: number, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
export const oneOf = <T extends string>(v: unknown, all: readonly T[], fallback: T): T => (all.includes(v as T) ? (v as T) : fallback);

/** Id curto. Só precisa ser único dentro do diagrama. */
export const uid = () => Math.random().toString(36).slice(2, 10);
/** Lista com teto e ids únicos (dois itens com o mesmo id travam a edição). */
export function rows<T extends { id: string }>(v: unknown, max: number, read: (raw: Record<string, unknown>, id: string) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const raw of v) {
    if (out.length >= max) break;
    const r = obj(raw);
    let id = text(r.id, 40);
    if (!id || seen.has(id)) id = `${id || "i"}-${out.length}`;
    const item = read(r, id);
    if (!item) continue;
    seen.add(id);
    out.push(item);
  }
  return out;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const fmt = (n: number, digits = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits });
export const clock = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
/** Troca de lugar o item com o vizinho. */
export function move<T>(list: T[], i: number, step: -1 | 1): T[] {
  const j = i + step;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
export type Issue = { id: string; level: "error" | "warning"; text: string };

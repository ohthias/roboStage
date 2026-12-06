/**
 * .BUG — progresso das jornadas salvo só neste navegador (chave versionada
 * por jornada). Nenhum dado pessoal; falhas do storage (modo privado, cota,
 * bloqueio) viram estado vazio em vez de erro.
 */

export const PROGRESS_KEYS = {
  seguidorDeLinha: "robostage:bug:seguidor-de-linha:progresso:v1",
  desafios: "robostage:bug:desafios-arena:progresso:v1",
} as const;

/** Compatibilidade com a primeira versão do Seguidor de Linha. */
export const PROGRESS_KEY = PROGRESS_KEYS.seguidorDeLinha;

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function parseProgress(raw: string | null, validIds: readonly string[]): string[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as unknown;
    const list = (data && typeof data === "object" && "done" in data ? (data as { done: unknown }).done : null) as unknown;
    if (!Array.isArray(list)) return [];
    return validIds.filter((id) => list.includes(id));
  } catch {
    return [];
  }
}

export function loadProgress(storage: StorageLike | null | undefined, validIds: readonly string[], key: string = PROGRESS_KEY): string[] {
  try {
    return parseProgress(storage?.getItem(key) ?? null, validIds);
  } catch {
    return [];
  }
}

/** Grava; devolve false se o storage não estiver disponível. */
export function saveProgress(storage: StorageLike | null | undefined, done: readonly string[], key: string = PROGRESS_KEY): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify({ done }));
    return true;
  } catch {
    return false;
  }
}

export function clearProgress(storage: StorageLike | null | undefined, key: string = PROGRESS_KEY): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function toggleId(list: readonly string[], id: string, order: readonly string[]): string[] {
  const set = new Set(list);
  if (set.has(id)) set.delete(id);
  else set.add(id);
  return order.filter((x) => set.has(x));
}

/** Lê/grava um objeto JSON qualquer (respostas do quiz), com versão na chave. */
export function loadJson<T>(storage: StorageLike | null | undefined, key: string, fallback: T, guard: (v: unknown) => v is T): T {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw) as unknown;
    return guard(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

export function saveJson(storage: StorageLike | null | undefined, key: string, value: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** localStorage quando existir e estiver acessível. */
export function browserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

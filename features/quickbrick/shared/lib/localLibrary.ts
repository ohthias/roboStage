/**
 * Biblioteca local de arquivos de uma ferramenta (várias arenas, várias
 * apresentações) guardada no localStorage do navegador.
 *
 *   `${ns}:library`   índice [{ id, name, updatedAt }]
 *   `${ns}:doc:<id>`  conteúdo de cada arquivo
 *   `${ns}:current`   id do arquivo aberto
 *
 * Um `legacyKey` (formato antigo, um arquivo só) vira o primeiro item da
 * biblioteca e continua sendo atualizado com o arquivo aberto, porque outras
 * telas leem dele (o Mapa de palco importa a pista do Criador de Arenas).
 */

export interface LibraryItem {
  id: string;
  name: string;
  updatedAt: number;
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface LibraryOptions<T> {
  ns: string;
  legacyKey?: string;
  sanitize: (raw: unknown) => T | null;
  fallback: () => T;
  nameOf: (doc: T) => string;
  /** id e relógio injetáveis (testes) */
  newId?: () => string;
  now?: () => number;
}

const rid = () => Math.random().toString(36).slice(2, 10);

export function createLibrary<T>(kv: KV, opts: LibraryOptions<T>) {
  const { ns, legacyKey, sanitize, fallback, nameOf } = opts;
  const newId = opts.newId ?? rid;
  const now = opts.now ?? Date.now;
  const kIndex = `${ns}:library`;
  const kCur = `${ns}:current`;
  const kDoc = (id: string) => `${ns}:doc:${id}`;

  const read = (k: string): unknown => {
    try {
      const raw = kv.getItem(k);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const write = (k: string, v: unknown) => {
    try {
      kv.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  };

  function list(): LibraryItem[] {
    const raw = read(kIndex);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((x): x is LibraryItem => !!x && typeof x.id === "string" && typeof x.name === "string")
      .map((x) => ({ id: x.id, name: x.name, updatedAt: Number(x.updatedAt) || 0 }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }
  const setList = (items: LibraryItem[]) => write(kIndex, items);

  function load(id: string): T | null {
    return sanitize(read(kDoc(id)));
  }

  function save(id: string, doc: T) {
    const name = nameOf(doc).trim() || "Sem nome";
    const items = list();
    const at = now();
    const next = items.some((i) => i.id === id)
      ? items.map((i) => (i.id === id ? { ...i, name, updatedAt: at } : i))
      : [{ id, name, updatedAt: at }, ...items];
    const ok = write(kDoc(id), doc) && setList(next);
    if (legacyKey && kv.getItem(kCur) === JSON.stringify(id)) write(legacyKey, doc);
    return ok;
  }

  function create(doc: T): string {
    const id = newId();
    save(id, doc);
    return id;
  }

  function remove(id: string) {
    setList(list().filter((i) => i.id !== id));
    try {
      kv.removeItem(kDoc(id));
    } catch {
      /* ignora */
    }
  }

  function setCurrent(id: string) {
    write(kCur, id);
    const doc = load(id);
    if (legacyKey && doc) write(legacyKey, doc);
  }

  /** Abre o arquivo atual (ou migra o formato antigo, ou cria um novo). */
  function init(): { id: string; doc: T } {
    const cur = read(kCur);
    if (typeof cur === "string") {
      const doc = load(cur);
      if (doc) return { id: cur, doc };
    }
    const items = list();
    for (const it of items) {
      const doc = load(it.id);
      if (doc) {
        setCurrent(it.id);
        return { id: it.id, doc };
      }
    }
    const legacy = legacyKey ? sanitize(read(legacyKey)) : null;
    const doc = legacy ?? fallback();
    const id = create(doc);
    setCurrent(id);
    return { id, doc };
  }

  return { list, load, save, create, remove, setCurrent, init };
}

export type Library<T> = ReturnType<typeof createLibrary<T>>;

/** Nome livre para a cópia: "Arena", "Arena (cópia)", "Arena (cópia 2)"… */
export function copyName(name: string, taken: string[]) {
  const base = name.replace(/ \(cópia(?: \d+)?\)$/, "");
  let n = 1;
  let candidate = `${base} (cópia)`;
  while (taken.includes(candidate)) candidate = `${base} (cópia ${++n})`;
  return candidate;
}

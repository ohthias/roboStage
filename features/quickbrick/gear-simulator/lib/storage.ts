/**
 * Armazenamento local dos projetos (IndexedDB), sem conta nem servidor.
 * Se o IndexedDB não estiver disponível (modo privado antigo, cotas), cai
 * para o localStorage.
 */
import type { GearProject } from "../types";

const DB_NAME = "robostage-gear-simulator";
const STORE = "projects";
const CURRENT_KEY = "robostage-gear-simulator:current";
const FALLBACK_KEY = "robostage-gear-simulator:projects";

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt: string;
  gears: number;
}

function hasIDB() {
  return typeof indexedDB !== "undefined";
}

let dbPromise: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const r = fn(t.objectStore(STORE));
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      }),
  );
}

function readFallback(): Record<string, GearProject> {
  try {
    return JSON.parse(localStorage.getItem(FALLBACK_KEY) ?? "{}");
  } catch {
    return {};
  }
}
function writeFallback(all: Record<string, GearProject>) {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(all));
  } catch {
    /* cota cheia: não há o que fazer além de avisar na interface */
  }
}

export async function saveProject(p: GearProject): Promise<void> {
  if (hasIDB()) {
    try {
      await tx("readwrite", (s) => s.put(p));
      return;
    } catch {
      /* cai para o localStorage */
    }
  }
  const all = readFallback();
  all[p.id] = p;
  writeFallback(all);
}

export async function loadProject(id: string): Promise<GearProject | null> {
  if (hasIDB()) {
    try {
      const p = await tx<GearProject | undefined>("readonly", (s) => s.get(id));
      if (p) return p;
    } catch {
      /* fallback */
    }
  }
  return readFallback()[id] ?? null;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  let items: GearProject[] = [];
  if (hasIDB()) {
    try {
      items = await tx<GearProject[]>("readonly", (s) => s.getAll());
    } catch {
      items = [];
    }
  }
  const fb = Object.values(readFallback()).filter((p) => !items.some((i) => i.id === p.id));
  return [...items, ...fb]
    .map((p) => ({ id: p.id, name: p.name, updatedAt: p.updatedAt, gears: p.gears.length }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteProject(id: string): Promise<void> {
  if (hasIDB()) {
    try {
      await tx("readwrite", (s) => s.delete(id));
    } catch {
      /* fallback */
    }
  }
  const all = readFallback();
  if (all[id]) {
    delete all[id];
    writeFallback(all);
  }
}

export function getCurrentId(): string | null {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}
export function setCurrentId(id: string) {
  try {
    localStorage.setItem(CURRENT_KEY, id);
  } catch {
    /* ignore */
  }
}

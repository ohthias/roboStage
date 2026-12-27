/**
 * Persistência local no navegador (IndexedDB), compartilhada pelo StageMap e pelo StageMotion.
 *
 * Lojas:
 * - stages:   palcos (StageSpec) do Design de Palcos
 * - shows:    apresentações (ShowDoc) do Criador de Cenas
 * - versions: cópias de segurança automáticas/manuais { id, docId, kind, at, label, data }
 * - blobs:    arquivos binários (áudio, modelos 3D)
 * - kv:       pequenos valores (último projeto aberto, preferências)
 *
 * Nada aqui exige conta: tudo fica no aparelho. Se o IndexedDB não estiver disponível
 * (modo privado restrito, testes), cai para um armazenamento em memória.
 */

import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";

const DB_NAME = "robostage-quickbrick";
const DB_VERSION = 1;
export type StoreName = "stages" | "shows" | "versions" | "blobs" | "kv";
const STORES: StoreName[] = ["stages", "shows", "versions", "blobs", "kv"];

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memory = new Map<StoreName, Map<string, unknown>>(STORES.map((s) => [s, new Map()]));

function open(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await open();
  if (!db) return memory.get(store)!.get(key) as T | undefined;
  return wrap(db.transaction(store, "readonly").objectStore(store).get(key)) as Promise<T | undefined>;
}

export async function idbPut<T>(store: StoreName, key: string, value: T): Promise<void> {
  const db = await open();
  if (!db) {
    memory.get(store)!.set(key, value);
    return;
  }
  await wrap(db.transaction(store, "readwrite").objectStore(store).put(value, key));
}

export async function idbDelete(store: StoreName, key: string): Promise<void> {
  const db = await open();
  if (!db) {
    memory.get(store)!.delete(key);
    return;
  }
  await wrap(db.transaction(store, "readwrite").objectStore(store).delete(key));
}

export async function idbAll<T>(store: StoreName): Promise<{ key: string; value: T }[]> {
  const db = await open();
  if (!db) return [...memory.get(store)!.entries()].map(([key, value]) => ({ key, value: value as T }));
  const os = db.transaction(store, "readonly").objectStore(store);
  const [keys, values] = await Promise.all([wrap(os.getAllKeys()), wrap(os.getAll())]);
  return keys.map((k, i) => ({ key: String(k), value: values[i] as T }));
}

/* ------------------------------------------------------------------ */
/*                              versões                               */
/* ------------------------------------------------------------------ */

export interface VersionEntry<T = unknown> {
  id: string;
  docId: string;
  kind: "stage" | "show";
  at: string;
  label: string;
  auto: boolean;
  data: T;
}

const MAX_AUTO_VERSIONS = 15;

export async function saveVersion<T>(kind: "stage" | "show", docId: string, data: T, label: string, auto: boolean) {
  const id = `${docId}:${Date.now()}`;
  await idbPut<VersionEntry<T>>("versions", id, { id, docId, kind, at: new Date().toISOString(), label, auto, data });
  if (auto) {
    const all = (await listVersions(docId)).filter((v) => v.auto);
    for (const old of all.slice(MAX_AUTO_VERSIONS)) await idbDelete("versions", old.id);
  }
}

export async function listVersions<T = unknown>(docId: string): Promise<VersionEntry<T>[]> {
  const all = await idbAll<VersionEntry<T>>("versions");
  return all
    .map((e) => e.value)
    .filter((v) => v.docId === docId)
    .sort((a, b) => b.at.localeCompare(a.at));
}

/* ------------------------------------------------------------------ */
/*                              arquivos                              */
/* ------------------------------------------------------------------ */

export const putBlob = (key: string, blob: Blob) => idbPut("blobs", key, blob);
export const getBlob = (key: string) => idbGet<Blob>("blobs", key);

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

export function base64ToBlob(b64: string, type = "application/octet-stream"): Blob {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return new Blob([out], { type });
}

/** estimativa de uso do armazenamento do navegador */
export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e ? { usage: e.usage ?? 0, quota: e.quota ?? 0 } : null;
  } catch {
    return null;
  }
}

export function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 ** 2).toFixed(1)} MB`;
}

/** tira a imagem do telão de dentro do arquivo importado e guarda no navegador */
export async function storeScreenImage(spec: StageSpec): Promise<StageSpec> {
  if (!spec.screenImage?.data) return spec;
  const { data, ...image } = spec.screenImage;
  await putBlob(image.blobKey, base64ToBlob(data, image.mime));
  return { ...spec, screenImage: image };
}

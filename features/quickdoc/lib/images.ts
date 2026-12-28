/**
 * Fotos dos documentos, no IndexedDB deste navegador. Ficam fora do
 * localStorage porque um relatório com fotos passaria do limite dele.
 */
import type { ImageMap } from "@/features/quickdoc/types";

const DB = "robostage-quickdoc";
const STORE = "images";
type Saved = { dataUrl: string; at: number };

let opening: Promise<IDBDatabase> | null = null;
function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const putImage = (id: string, dataUrl: string) => run("readwrite", (s) => s.put({ dataUrl, at: Date.now() } satisfies Saved, id));

export async function getImages(ids: readonly string[]): Promise<ImageMap> {
  const out: ImageMap = {};
  await Promise.all(
    ids.map(async (id) => {
      const v = await run<Saved | undefined>("readonly", (s) => s.get(id));
      if (typeof v?.dataUrl === "string" && v.dataUrl.startsWith("data:image/")) out[id] = v.dataUrl;
    }),
  );
  return out;
}

const DAY = 86_400_000;

/** Apaga as fotos que nenhum documento usa. As de hoje ficam: outra aba pode estar com elas. */
export async function sweepImages(used: ReadonlySet<string>) {
  const keys = (await run("readonly", (s) => s.getAllKeys())) as string[];
  for (const id of keys) {
    if (used.has(id)) continue;
    const v = await run<Saved | undefined>("readonly", (s) => s.get(id));
    if (v && Date.now() - v.at > DAY) await run("readwrite", (s) => s.delete(id));
  }
}

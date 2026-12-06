import "server-only";

/**
 * Cache compartilhado em duas camadas:
 *   L1 — memória da instância (segundos), poupa idas ao banco;
 *   L2 — Postgres/Neon (`quickscout_cache`), comum a todas as instâncias.
 *
 * O lease (`tryLease`) garante que só uma instância por vez busca um recurso
 * na FIRST; as outras servem o último dado válido enquanto isso.
 */
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { quickscoutCache } from "@/db/schema";

export type CacheEntry<T = unknown> = {
  key: string;
  payload: T | null;
  lastModified?: string;
  fetchedAt?: Date;
  checkedAt?: Date;
  expiresAt?: Date;
  unchangedCount: number;
  status: string;
  refreshRequestedAt?: Date;
};

const L1_MAX_AGE_MS = 15_000;
const l1 = new Map<string, { at: number; entry: CacheEntry }>();

function l1Get(key: string, now: number) {
  const hitEntry = l1.get(key);
  if (!hitEntry || now - hitEntry.at > L1_MAX_AGE_MS) return undefined;
  return hitEntry.entry;
}
function l1Set(entry: CacheEntry, now: number) {
  l1.set(entry.key, { at: now, entry });
  if (l1.size > 500) {
    const oldest = [...l1.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 100);
    for (const [k] of oldest) l1.delete(k);
  }
}

/** Sem banco (ex.: modo simulado sem DATABASE_URL), fica só a memória. */
let dbAvailable = true;

export async function getEntry<T>(key: string, now = Date.now()): Promise<CacheEntry<T> | undefined> {
  const mem = l1Get(key, now);
  if (mem) return mem as CacheEntry<T>;
  if (!dbAvailable) return undefined;
  try {
    const row = (await db.select().from(quickscoutCache).where(eq(quickscoutCache.key, key)).limit(1))[0];
    if (!row) return undefined;
    const entry: CacheEntry<T> = {
      key,
      payload: (row.payload as T) ?? null,
      lastModified: row.lastModified ?? undefined,
      fetchedAt: row.fetchedAt ?? undefined,
      checkedAt: row.checkedAt ?? undefined,
      expiresAt: row.expiresAt ?? undefined,
      unchangedCount: row.unchangedCount,
      status: row.status,
      refreshRequestedAt: row.refreshRequestedAt ?? undefined,
    };
    l1Set(entry, now);
    return entry;
  } catch {
    dbAvailable = false;
    setTimeout(() => (dbAvailable = true), 30_000).unref?.();
    return undefined;
  }
}

export async function putEntry(
  entry: CacheEntry & { season: number; eventCode?: string; resource: string },
  now = Date.now(),
): Promise<void> {
  l1Set(entry, now);
  if (!dbAvailable) return;
  const values = {
    key: entry.key,
    season: entry.season,
    eventCode: entry.eventCode ?? null,
    resource: entry.resource,
    payload: entry.payload as never,
    lastModified: entry.lastModified ?? null,
    fetchedAt: entry.fetchedAt ?? null,
    checkedAt: entry.checkedAt ?? null,
    expiresAt: entry.expiresAt ?? null,
    unchangedCount: entry.unchangedCount,
    status: entry.status,
    leaseUntil: null,
    updatedAt: new Date(now),
  };
  try {
    await db
      .insert(quickscoutCache)
      .values(values)
      .onConflictDoUpdate({ target: quickscoutCache.key, set: { ...values, key: undefined } as never });
  } catch {
    // Falha de escrita não pode derrubar a resposta: o L1 segue valendo.
  }
}

/** Reserva o recurso para esta instância por `seconds`. */
export async function tryLease(key: string, meta: { season: number; eventCode?: string; resource: string }, seconds = 20, now = Date.now()): Promise<boolean> {
  if (!dbAvailable) return true;
  const until = new Date(now + seconds * 1000);
  try {
    const inserted = await db
      .insert(quickscoutCache)
      .values({ key, season: meta.season, eventCode: meta.eventCode ?? null, resource: meta.resource, leaseUntil: until })
      .onConflictDoNothing()
      .returning({ key: quickscoutCache.key });
    if (inserted.length) return true;
    const updated = await db
      .update(quickscoutCache)
      .set({ leaseUntil: until })
      .where(and(eq(quickscoutCache.key, key), or(isNull(quickscoutCache.leaseUntil), lt(quickscoutCache.leaseUntil, new Date(now)))))
      .returning({ key: quickscoutCache.key });
    return updated.length > 0;
  } catch {
    return true;
  }
}

/**
 * Pedido de atualização manual: vale no máximo uma vez a cada `cooldownSec`
 * para todos os visitantes juntos. Devolve se o pedido foi aceito.
 */
export async function claimRefresh(key: string, cooldownSec: number, now = Date.now()): Promise<boolean> {
  const limit = new Date(now - cooldownSec * 1000);
  if (!dbAvailable) {
    const mem = l1Get(key, now);
    if (mem?.refreshRequestedAt && mem.refreshRequestedAt > limit) return false;
    if (mem) mem.refreshRequestedAt = new Date(now);
    return true;
  }
  try {
    const updated = await db
      .update(quickscoutCache)
      .set({ refreshRequestedAt: new Date(now), expiresAt: new Date(now) })
      .where(and(eq(quickscoutCache.key, key), or(isNull(quickscoutCache.refreshRequestedAt), lt(quickscoutCache.refreshRequestedAt, limit))))
      .returning({ key: quickscoutCache.key });
    if (updated.length) l1.delete(key);
    return updated.length > 0;
  } catch {
    return false;
  }
}

/** Para testes e para o modo simulado. */
export function clearMemoryCache() {
  l1.clear();
  dbAvailable = true;
}

export async function cacheKeysFor(season: number, eventCode: string): Promise<string[]> {
  try {
    const rows = await db
      .select({ key: quickscoutCache.key })
      .from(quickscoutCache)
      .where(and(eq(quickscoutCache.season, season), eq(quickscoutCache.eventCode, eventCode), sql`${quickscoutCache.resource} <> 'analytics'`));
    return rows.map((r) => r.key);
  } catch {
    return [];
  }
}

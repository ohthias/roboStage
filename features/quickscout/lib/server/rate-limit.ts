import "server-only";

/**
 * Limite de requisições distribuído (janela fixa no Postgres/Neon, com um
 * UPSERT atômico por chamada). Vale para todas as instâncias serverless.
 * Se o banco falhar, cai para um limitador em memória por instância — mais
 * frouxo, mas nunca libera chamadas ilimitadas à FIRST.
 *
 * Chaves de visitante usam o IP com hash (SHA-256 + sal do servidor): o IP
 * em si não é guardado.
 */
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { serverSalt } from "@/lib/security/secrets";

export type RateResult = { ok: boolean; remaining: number; retryAfterSec: number };

const memory = new Map<string, { start: number; count: number }>();

function memoryHit(key: string, limit: number, windowSec: number, now: number): RateResult {
  const w = memory.get(key);
  if (!w || now - w.start >= windowSec * 1000) {
    memory.set(key, { start: now, count: 1 });
    if (memory.size > 5000) {
      for (const [k, v] of memory) if (now - v.start >= windowSec * 1000) memory.delete(k);
    }
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  w.count++;
  const retry = Math.ceil((w.start + windowSec * 1000 - now) / 1000);
  return { ok: w.count <= limit, remaining: Math.max(0, limit - w.count), retryAfterSec: w.count <= limit ? 0 : retry };
}

/** Conta uma requisição na janela e diz se ainda cabe no limite. `shared: false` conta só nesta instância. */
export async function hit(key: string, limit: number, windowSec = 60, now = Date.now(), shared = true): Promise<RateResult> {
  if (!shared) return memoryHit(key, limit, windowSec, now);
  const windowStart = new Date(now - (now % (windowSec * 1000)));
  try {
    const rows = await db.execute<{ count: number; window_start: string | Date }>(sql`
      INSERT INTO quickscout_rate_limits (key, window_start, count)
      VALUES (${key}, ${windowStart.toISOString()}, 1)
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN quickscout_rate_limits.window_start < ${windowStart.toISOString()} THEN 1 ELSE quickscout_rate_limits.count + 1 END,
        window_start = CASE WHEN quickscout_rate_limits.window_start < ${windowStart.toISOString()} THEN ${windowStart.toISOString()}::timestamptz ELSE quickscout_rate_limits.window_start END
      RETURNING count, window_start
    `);
    const row = (Array.isArray(rows) ? rows[0] : (rows as { rows?: { count: number }[] }).rows?.[0]) as { count: number } | undefined;
    const count = Number(row?.count ?? 1);
    const retry = Math.ceil((windowStart.getTime() + windowSec * 1000 - now) / 1000);
    return { ok: count <= limit, remaining: Math.max(0, limit - count), retryAfterSec: count <= limit ? 0 : retry };
  } catch {
    return memoryHit(key, limit, windowSec, now);
  }
}

/** Identificador anônimo do visitante (hash do IP, nunca o IP). */
export function visitorKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = fwd || req.headers.get("x-real-ip") || "unknown";
  const salt = serverSalt("quickscout", process.env.QUICKSCOUT_RATE_SALT);
  return createHash("sha256").update(`${salt}:${ip}`).digest("base64url").slice(0, 22);
}

/** Só para testes. */
export function resetMemoryLimiter() {
  memory.clear();
}

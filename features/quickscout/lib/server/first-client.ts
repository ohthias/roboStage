import "server-only";

/**
 * Cliente privado da FIRST FTC Events API v2.0.
 *
 * Segurança:
 * - hostname fixo e caminhos montados só a partir da allowlist `OPERATIONS`,
 *   com parâmetros já validados — nenhuma URL vem do visitante (sem SSRF);
 * - o cabeçalho Authorization só é montado aqui e só vai para FIRST_ORIGIN;
 * - redirecionamentos não são seguidos (o cabeçalho não vaza para outro host);
 * - mensagens de erro saem genéricas: nada de corpo, cabeçalho ou URL da FIRST.
 *
 * Robustez: timeout, limite de tamanho da resposta, concorrência máxima,
 * orçamento global por minuto (rate-limit.ts), backoff exponencial com
 * Retry-After, circuit breaker e parada total em 401/403.
 */
import { authorizationHeader, FIRST_BASE_URL, FIRST_ORIGIN, limits } from "./config";
import { hit } from "./rate-limit";
import type { UpstreamState } from "../types";

export type OperationParams = {
  season: number;
  eventCode?: string;
  teamNumber?: number;
  level?: "qual" | "playoff";
  page?: number;
};

/** Allowlist: cada operação monta um caminho fixo a partir de parâmetros validados. */
export const OPERATIONS = {
  season: (p: OperationParams) => `${p.season}`,
  events: (p: OperationParams) => `${p.season}/events`,
  eventDetail: (p: OperationParams) => `${p.season}/events?eventCode=${req(p.eventCode)}`,
  teamEvents: (p: OperationParams) => `${p.season}/events?teamNumber=${reqNum(p.teamNumber)}`,
  eventTeams: (p: OperationParams) => `${p.season}/teams?eventCode=${req(p.eventCode)}&page=${p.page ?? 1}`,
  team: (p: OperationParams) => `${p.season}/teams?teamNumber=${reqNum(p.teamNumber)}`,
  seasonTeams: (p: OperationParams) => `${p.season}/teams?page=${p.page ?? 1}`,
  rankings: (p: OperationParams) => `${p.season}/rankings/${req(p.eventCode)}`,
  scheduleHybrid: (p: OperationParams) => `${p.season}/schedule/${req(p.eventCode)}/${reqLevel(p.level)}/hybrid`,
  scores: (p: OperationParams) => `${p.season}/scores/${req(p.eventCode)}/${reqLevel(p.level)}`,
  alliances: (p: OperationParams) => `${p.season}/alliances/${req(p.eventCode)}`,
  awards: (p: OperationParams) => `${p.season}/awards/${req(p.eventCode)}`,
  teamAwards: (p: OperationParams) => `${p.season}/awards/${reqNum(p.teamNumber)}`,
  advancement: (p: OperationParams) => `${p.season}/advancement/${req(p.eventCode)}`,
} as const;

export type Operation = keyof typeof OPERATIONS;

function req(code: string | undefined) {
  if (!code || !/^[A-Z0-9]{3,20}$/.test(code)) throw new UpstreamError("indisponivel", 400, "Parâmetro inválido.");
  return code;
}
function reqNum(n: number | undefined) {
  if (!n || !Number.isInteger(n) || n < 1 || n > 99999) throw new UpstreamError("indisponivel", 400, "Parâmetro inválido.");
  return n;
}
function reqLevel(l: string | undefined) {
  if (l !== "qual" && l !== "playoff") throw new UpstreamError("indisponivel", 400, "Parâmetro inválido.");
  return l;
}

/** Monta a URL final e confere que continua no host oficial. */
export function buildUrl(op: Operation, params: OperationParams): URL {
  if (!Number.isInteger(params.season) || params.season < 2019 || params.season > 2100) {
    throw new UpstreamError("indisponivel", 400, "Parâmetro inválido.");
  }
  const url = new URL(OPERATIONS[op](params), FIRST_BASE_URL);
  if (url.origin !== FIRST_ORIGIN || !url.pathname.startsWith("/v2.0/") || url.username || url.password) {
    throw new UpstreamError("indisponivel", 400, "Destino não permitido.");
  }
  return url;
}

export class UpstreamError extends Error {
  constructor(
    public state: UpstreamState,
    public status: number,
    message: string,
    public retryAfterSec?: number,
  ) {
    super(message);
  }
}

export type FetchResult =
  | { notModified: true; lastModified?: string }
  | { notModified: false; data: unknown; lastModified?: string };

/* ------------------------------------------------ estado compartilhado */

type Breaker = { failures: number; openUntil: number; authBlockedUntil: number; authState?: UpstreamState; retryUntil: number };
const breaker: Breaker = { failures: 0, openUntil: 0, authBlockedUntil: 0, retryUntil: 0 };
let active = 0;
const waiters: (() => void)[] = [];

async function acquire(max: number) {
  if (active < max) {
    active++;
    return;
  }
  await new Promise<void>((resolve) => waiters.push(resolve));
  active++;
}
function release() {
  active--;
  waiters.shift()?.();
}

/** Estado atual (para a interface): sem detalhes internos. */
export function upstreamState(now = Date.now()): UpstreamState {
  if (breaker.authBlockedUntil > now) return breaker.authState ?? "credenciais_invalidas";
  if (breaker.retryUntil > now) return "limite_atingido";
  if (breaker.openUntil > now) return "indisponivel";
  return "ok";
}

export function resetBreaker() {
  breaker.failures = 0;
  breaker.openUntil = 0;
  breaker.authBlockedUntil = 0;
  breaker.retryUntil = 0;
  breaker.authState = undefined;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function parseRetryAfter(value: string | null, now: number): number | undefined {
  if (!value) return undefined;
  const secs = Number(value);
  if (Number.isFinite(secs)) return Math.min(3600, Math.max(1, Math.round(secs)));
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.min(3600, Math.max(1, Math.round((date - now) / 1000)));
}

async function readLimited(res: Response, maxBytes: number): Promise<string> {
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new UpstreamError("indisponivel", 502, "Resposta grande demais.");
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new UpstreamError("indisponivel", 502, "Resposta grande demais.");
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export type FetchFn = typeof fetch;

/**
 * Busca uma operação da allowlist. `ifModifiedSince` usa o Last-Modified
 * guardado; 304 volta como `notModified`.
 */
export async function fetchFirst(
  op: Operation,
  params: OperationParams,
  opts: { ifModifiedSince?: string; fetchImpl?: FetchFn; now?: () => number } = {},
): Promise<FetchResult> {
  const now = opts.now ?? Date.now;
  const cfg = limits();
  const state = upstreamState(now());
  if (state === "credenciais_invalidas" || state === "acesso_bloqueado") {
    throw new UpstreamError(state, state === "acesso_bloqueado" ? 403 : 401, "Integração indisponível no momento.");
  }
  if (state === "limite_atingido") throw new UpstreamError(state, 429, "Limite de consultas atingido.", Math.ceil((breaker.retryUntil - now()) / 1000));
  if (state === "indisponivel") throw new UpstreamError(state, 503, "A FIRST está indisponível no momento.");

  const url = buildUrl(op, params);
  const budget = await hit("upstream:first", cfg.upstreamPerMinute, 60, now());
  if (!budget.ok) throw new UpstreamError("limite_atingido", 429, "Limite de consultas atingido.", budget.retryAfterSec);

  const headers: Record<string, string> = { Authorization: authorizationHeader(), Accept: "application/json" };
  if (opts.ifModifiedSince) headers["If-Modified-Since"] = opts.ifModifiedSince;
  const doFetch = opts.fetchImpl ?? fetch;

  await acquire(cfg.maxConcurrent);
  try {
    let attempt = 0;
    for (;;) {
      let res: Response;
      try {
        res = await doFetch(url, {
          method: "GET",
          headers,
          redirect: "manual",
          cache: "no-store",
          signal: AbortSignal.timeout(cfg.timeoutMs),
        });
      } catch {
        if (attempt < 2) {
          await sleep(backoff(attempt++));
          continue;
        }
        trip(now());
        throw new UpstreamError("indisponivel", 503, "A FIRST está indisponível no momento.");
      }

      const lastModified = res.headers.get("last-modified") ?? undefined;
      if (res.status === 304) {
        breaker.failures = 0;
        return { notModified: true, lastModified };
      }
      if (res.ok) {
        const text = await readLimited(res, cfg.maxResponseBytes);
        breaker.failures = 0;
        if (!text.trim()) return { notModified: false, data: {}, lastModified };
        try {
          return { notModified: false, data: JSON.parse(text), lastModified };
        } catch {
          throw new UpstreamError("indisponivel", 502, "Resposta inválida da FIRST.");
        }
      }
      // Descarta o corpo sem ler (nunca repassamos mensagens da FIRST).
      await res.body?.cancel().catch(() => {});
      if (res.status === 401 || res.status === 403) {
        // Não insistir com as mesmas credenciais: pausa longa.
        breaker.authBlockedUntil = now() + 30 * 60_000;
        breaker.authState = res.status === 403 ? "acesso_bloqueado" : "credenciais_invalidas";
        console.error(`[quickscout] FIRST respondeu ${res.status}; integração pausada por 30 min.`);
        throw new UpstreamError(breaker.authState, res.status, "Integração indisponível no momento.");
      }
      if (res.status === 404) throw new UpstreamError("ok", 404, "Não encontrado na FIRST.");
      if (res.status === 400 || res.status === 501) throw new UpstreamError("indisponivel", 400, "Consulta não suportada.");
      if (res.status === 429 || res.status === 503) {
        const retry = parseRetryAfter(res.headers.get("retry-after"), now());
        if (retry !== undefined) breaker.retryUntil = now() + retry * 1000;
        if (res.status === 503 && attempt < 2 && (retry ?? 0) <= 5) {
          await sleep(retry ? retry * 1000 : backoff(attempt++));
          continue;
        }
        if (res.status === 503) trip(now());
        throw new UpstreamError(res.status === 429 ? "limite_atingido" : "indisponivel", res.status, "A FIRST pediu para aguardar.", retry);
      }
      if (res.status >= 500 && attempt < 2) {
        await sleep(backoff(attempt++));
        continue;
      }
      trip(now());
      throw new UpstreamError("indisponivel", 502, "A FIRST está indisponível no momento.");
    }
  } finally {
    release();
  }
}

function backoff(attempt: number) {
  return Math.min(4000, 400 * 2 ** attempt) + Math.floor(Math.random() * 200);
}

/** Circuit breaker: 5 falhas seguidas abrem o circuito por 60 s. */
function trip(now: number) {
  breaker.failures++;
  if (breaker.failures >= 5) {
    breaker.openUntil = now + 60_000;
    breaker.failures = 0;
  }
}

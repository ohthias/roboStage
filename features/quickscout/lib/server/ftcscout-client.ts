import "server-only";

/**
 * Cliente privado do FTCScout (api.ftcscout.org): REST v1 e uma consulta
 * GraphQL fixa. O FTCScout espelha a FTC Events API da FIRST para todos os
 * eventos do mundo e não exige chave.
 *
 * Segurança:
 * - hostname fixo e caminhos montados só a partir da allowlist `OPERATIONS`,
 *   com parâmetros já validados — nenhuma URL vem do visitante (sem SSRF);
 * - a consulta GraphQL é um texto fixo; o visitante só influencia as
 *   variáveis, já validadas;
 * - redirecionamentos não são seguidos;
 * - mensagens de erro saem genéricas: nada de corpo, cabeçalho ou URL.
 *
 * Robustez e boa vizinhança (o FTCScout pede para não abusar da API):
 * timeout, limite de tamanho da resposta, concorrência máxima, orçamento
 * global por minuto (rate-limit.ts), requisições condicionais (ETag),
 * backoff exponencial com Retry-After e circuit breaker.
 */
import { FTCSCOUT_GRAPHQL_URL, FTCSCOUT_ORIGIN, FTCSCOUT_REST_BASE, limits, userAgent } from "./config";
import { hit } from "./rate-limit";
import type { UpstreamState } from "../types";

export type OperationParams = {
  season: number;
  eventCode?: string;
  teamNumber?: number;
  /** Texto de pesquisa (já validado por `searchQuerySchema`). */
  query?: string;
};

/** Elenco do evento com nomes e cidades (o REST só devolve os números). */
export const ROSTER_QUERY =
  "query QuickScoutRoster($season: Int!, $code: String!) { eventByCode(season: $season, code: $code) { teams { teamNumber team { number name schoolName rookieYear location { city state country } } } } }";

type RestOp = { kind: "rest"; path: (p: OperationParams) => string };
type GraphqlOp = { kind: "graphql"; query: string; variables: (p: OperationParams) => Record<string, unknown> };

/** Allowlist: cada operação monta um caminho fixo a partir de parâmetros validados. */
export const OPERATIONS = {
  events: { kind: "rest", path: (p) => `events/search/${p.season}` },
  eventDetail: { kind: "rest", path: (p) => `events/${p.season}/${req(p.eventCode)}` },
  eventMatches: { kind: "rest", path: (p) => `events/${p.season}/${req(p.eventCode)}/matches` },
  eventTeams: { kind: "rest", path: (p) => `events/${p.season}/${req(p.eventCode)}/teams` },
  eventAwards: { kind: "rest", path: (p) => `events/${p.season}/${req(p.eventCode)}/awards` },
  eventRoster: { kind: "graphql", query: ROSTER_QUERY, variables: (p) => ({ season: p.season, code: req(p.eventCode) }) },
  team: { kind: "rest", path: (p) => `teams/${reqNum(p.teamNumber)}` },
  teamEvents: { kind: "rest", path: (p) => `teams/${reqNum(p.teamNumber)}/events/${p.season}` },
  teamAwards: { kind: "rest", path: (p) => `teams/${reqNum(p.teamNumber)}/awards?season=${p.season}` },
  teamSearch: { kind: "rest", path: (p) => `teams/search?${new URLSearchParams({ searchText: reqQuery(p.query), limit: "10" })}` },
} as const satisfies Record<string, RestOp | GraphqlOp>;

export type Operation = keyof typeof OPERATIONS;

function req(code: string | undefined) {
  if (!code || !/^[A-Z0-9]{3,20}$/.test(code)) throw new UpstreamError("indisponivel", 400, "Parâmetro inválido.");
  return code;
}
function reqNum(n: number | undefined) {
  if (!n || !Number.isInteger(n) || n < 1 || n > 99999) throw new UpstreamError("indisponivel", 400, "Parâmetro inválido.");
  return n;
}
function reqQuery(q: string | undefined) {
  const v = q?.trim();
  if (!v || v.length < 2 || v.length > 60 || !/^[\p{L}\p{N} .,'’()&\-/#]+$/u.test(v)) throw new UpstreamError("indisponivel", 400, "Parâmetro inválido.");
  return v;
}

export type UpstreamRequest = { url: URL; method: "GET" | "POST"; body?: string };

/** Monta a requisição final e confere que continua no host do FTCScout. */
export function buildRequest(op: Operation, params: OperationParams): UpstreamRequest {
  if (!Number.isInteger(params.season) || params.season < 2019 || params.season > 2100) {
    throw new UpstreamError("indisponivel", 400, "Parâmetro inválido.");
  }
  const spec: RestOp | GraphqlOp = OPERATIONS[op];
  if (spec.kind === "graphql") {
    const url = new URL(FTCSCOUT_GRAPHQL_URL);
    return { url, method: "POST", body: JSON.stringify({ query: spec.query, variables: spec.variables(params) }) };
  }
  const url = new URL(spec.path(params), FTCSCOUT_REST_BASE);
  if (url.origin !== FTCSCOUT_ORIGIN || !url.pathname.startsWith("/rest/v1/") || url.username || url.password) {
    throw new UpstreamError("indisponivel", 400, "Destino não permitido.");
  }
  return { url, method: "GET" };
}

/** Compatibilidade: só a URL. */
export const buildUrl = (op: Operation, params: OperationParams) => buildRequest(op, params).url;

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

/** `validator` = ETag (ou Last-Modified) para a próxima requisição condicional. */
export type FetchResult =
  | { notModified: true; lastModified?: string }
  | { notModified: false; data: unknown; lastModified?: string };

/* ------------------------------------------------ estado compartilhado */

type Breaker = { failures: number; openUntil: number; blockedUntil: number; retryUntil: number };
const breaker: Breaker = { failures: 0, openUntil: 0, blockedUntil: 0, retryUntil: 0 };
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
  if (breaker.blockedUntil > now) return "acesso_bloqueado";
  if (breaker.retryUntil > now) return "limite_atingido";
  if (breaker.openUntil > now) return "indisponivel";
  return "ok";
}

export function resetBreaker() {
  breaker.failures = 0;
  breaker.openUntil = 0;
  breaker.blockedUntil = 0;
  breaker.retryUntil = 0;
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

const isEtag = (v: string) => /^(W\/)?"/.test(v);

/**
 * Busca uma operação da allowlist. `ifModifiedSince` recebe o validador
 * guardado (ETag ou Last-Modified); 304 volta como `notModified`.
 */
export async function fetchUpstream(
  op: Operation,
  params: OperationParams,
  opts: { ifModifiedSince?: string; fetchImpl?: FetchFn; now?: () => number } = {},
): Promise<FetchResult> {
  const now = opts.now ?? Date.now;
  const cfg = limits();
  const state = upstreamState(now());
  if (state === "acesso_bloqueado") throw new UpstreamError(state, 403, "Integração indisponível no momento.");
  if (state === "limite_atingido") throw new UpstreamError(state, 429, "Limite de consultas atingido.", Math.ceil((breaker.retryUntil - now()) / 1000));
  if (state === "indisponivel") throw new UpstreamError(state, 503, "O FTCScout está indisponível no momento.");

  const request = buildRequest(op, params);
  const budget = await hit("upstream:ftcscout", cfg.upstreamPerMinute, 60, now());
  if (!budget.ok) throw new UpstreamError("limite_atingido", 429, "Limite de consultas atingido.", budget.retryAfterSec);

  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": userAgent() };
  if (request.body) headers["Content-Type"] = "application/json";
  if (opts.ifModifiedSince) {
    if (isEtag(opts.ifModifiedSince)) headers["If-None-Match"] = opts.ifModifiedSince;
    else headers["If-Modified-Since"] = opts.ifModifiedSince;
  }
  const doFetch = opts.fetchImpl ?? fetch;

  await acquire(cfg.maxConcurrent);
  try {
    let attempt = 0;
    for (;;) {
      let res: Response;
      try {
        res = await doFetch(request.url, {
          method: request.method,
          headers,
          body: request.body,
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
        throw new UpstreamError("indisponivel", 503, "O FTCScout está indisponível no momento.");
      }

      const validator = res.headers.get("etag") ?? res.headers.get("last-modified") ?? undefined;
      if (res.status === 304) {
        breaker.failures = 0;
        return { notModified: true, lastModified: validator };
      }
      if (res.ok) {
        const text = await readLimited(res, cfg.maxResponseBytes);
        breaker.failures = 0;
        if (!text.trim()) return { notModified: false, data: [], lastModified: validator };
        let data: unknown;
        try {
          data = JSON.parse(text);
        } catch {
          throw new UpstreamError("indisponivel", 502, "Resposta inválida do FTCScout.");
        }
        if (request.method === "POST") {
          const gql = data as { data?: { eventByCode?: unknown } | null; errors?: unknown[] };
          if (Array.isArray(gql.errors) && gql.errors.length && !gql.data) throw new UpstreamError("indisponivel", 400, "Consulta não suportada.");
          if (gql.data && gql.data.eventByCode === null) throw new UpstreamError("ok", 404, "Não encontrado no FTCScout.");
        }
        return { notModified: false, data, lastModified: validator };
      }
      // Descarta o corpo sem ler (nunca repassamos mensagens de terceiros).
      await res.body?.cancel().catch(() => {});
      if (res.status === 403) {
        // Bloqueio explícito: não insistir. Pausa longa.
        breaker.blockedUntil = now() + 15 * 60_000;
        console.error("[quickscout] FTCScout respondeu 403; integração pausada por 15 min.");
        throw new UpstreamError("acesso_bloqueado", 403, "Integração indisponível no momento.");
      }
      if (res.status === 404) throw new UpstreamError("ok", 404, "Não encontrado no FTCScout.");
      // 400 = temporada que o FTCScout ainda não conhece, ou parâmetro recusado.
      if (res.status === 400 || res.status === 501) throw new UpstreamError("ok", 404, "Consulta não suportada.");
      if (res.status === 429 || res.status === 503) {
        const retry = parseRetryAfter(res.headers.get("retry-after"), now());
        if (retry !== undefined) breaker.retryUntil = now() + retry * 1000;
        if (res.status === 503 && attempt < 2 && (retry ?? 0) <= 5) {
          await sleep(retry ? retry * 1000 : backoff(attempt++));
          continue;
        }
        if (res.status === 429 && retry === undefined) breaker.retryUntil = now() + 60_000;
        if (res.status === 503) trip(now());
        throw new UpstreamError(res.status === 429 ? "limite_atingido" : "indisponivel", res.status, "O FTCScout pediu para aguardar.", retry);
      }
      if (res.status >= 500 && attempt < 2) {
        await sleep(backoff(attempt++));
        continue;
      }
      trip(now());
      throw new UpstreamError("indisponivel", 502, "O FTCScout está indisponível no momento.");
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

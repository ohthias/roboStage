import "server-only";

/**
 * Casca comum dos endpoints internos do QuickScout: limite por visitante,
 * validação, erros sanitizados e cabeçalhos. CORS não é proteção: os limites
 * valem para qualquer origem.
 */
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { limits } from "./config";
import { UpstreamError } from "./ftcscout-client";
import { hit, visitorKey } from "./rate-limit";
import { contextFor, QuickScoutError, type SyncContext } from "./sync";

type RouteParams = Record<string, string | string[] | undefined>;
type RouteContext = { params: Promise<RouteParams> };
type Handler = (req: Request, ctx: SyncContext, params: RouteParams) => Promise<unknown>;

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};

export function json(body: unknown, init: { status?: number; cacheSec?: number; headers?: Record<string, string> } = {}) {
  const cache = init.cacheSec ? `public, s-maxage=${init.cacheSec}, stale-while-revalidate=${init.cacheSec * 2}` : "no-store";
  return NextResponse.json(body, {
    status: init.status ?? 200,
    headers: { "Cache-Control": cache, ...SECURITY_HEADERS, ...init.headers },
  });
}

export function errorResponse(err: unknown) {
  if (err instanceof ZodError || err instanceof SyntaxError) {
    return json({ error: "Parâmetros inválidos.", state: "invalido" }, { status: 400 });
  }
  if (err instanceof QuickScoutError) {
    const headers: Record<string, string> = err.retryAfterSec ? { "Retry-After": String(err.retryAfterSec) } : {};
    return json({ error: err.message, state: err.state }, { status: err.status, headers });
  }
  if (err instanceof UpstreamError) {
    const headers: Record<string, string> = err.retryAfterSec ? { "Retry-After": String(err.retryAfterSec) } : {};
    return json({ error: err.message, state: err.state }, { status: err.status >= 500 || err.status === 429 ? err.status : 502, headers });
  }
  // Nada do erro original vai para o visitante (pode conter detalhes internos).
  console.error("[quickscout] erro inesperado", err instanceof Error ? err.name : typeof err);
  return json({ error: "Não foi possível carregar os dados agora.", state: "indisponivel" }, { status: 500 });
}

/** Envolve um handler GET/POST com limite por visitante e tratamento de erro. */
export function quickscoutRoute(handler: Handler, opts: { kind?: "read" | "refresh"; cacheSec?: (body: unknown) => number } = {}) {
  return async (req: Request, route: RouteContext): Promise<Response> => {
    const cfg = limits();
    const kind = opts.kind ?? "read";
    const who = visitorKey(req);
    const rate = await hit(`visitor:${kind}:${who}`, kind === "refresh" ? cfg.refreshPerMinute : cfg.visitorPerMinute, 60);
    if (!rate.ok) {
      return json({ error: "Muitas consultas seguidas. Aguarde alguns segundos.", state: "limite_atingido" }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } });
    }
    const url = new URL(req.url);
    const demo = url.searchParams.get("demo") === "1";
    try {
      const ctx = contextFor({ demo });
      // No modo simulado a atualização manual limpa a memória; no modo real
      // ela só marca os recursos como vencidos (requestRefresh, com cooldown).
      if (kind === "refresh" && ctx.mode === "fixtures") ctx.force = true;
      const params = (await route?.params) ?? {};
      const body = await handler(req, ctx, params);
      const cacheSec = kind === "read" && ctx.mode === "live" ? (opts.cacheSec?.(body) ?? 30) : 0;
      return json(body, { cacheSec });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

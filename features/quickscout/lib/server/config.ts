import "server-only";

/**
 * Configuração privada do QuickScout. Só o servidor lê estas variáveis (sem
 * prefixo NEXT_PUBLIC_). Nada aqui pode ir para respostas, logs ou HTML.
 *
 *   FTC_API_USERNAME=        usuário da FTC Events API
 *   FTC_API_TOKEN=           AuthorizationKey
 *   FTC_API_PUBLIC_ENABLED=  "true" só depois da confirmação da FIRST
 *
 * Modos:
 *   live      → flag ligada e credenciais presentes: consulta a FIRST.
 *   fixtures  → fora de produção (dev/preview), ou ?demo=1: dados simulados
 *               e claramente identificados, sem rede.
 *   disabled  → produção sem autorização: nenhuma chamada à FIRST.
 */
import type { DataMode } from "../types";

export const FIRST_BASE_URL = "https://ftc-api.firstinspires.org/v2.0/";
export const FIRST_ORIGIN = "https://ftc-api.firstinspires.org";

export type QuickScoutLimits = {
  /** Requisições à FIRST por minuto, somando todas as instâncias. */
  upstreamPerMinute: number;
  /** Requisições por minuto de um mesmo visitante aos endpoints internos. */
  visitorPerMinute: number;
  /** Pedidos de atualização manual por minuto por visitante. */
  refreshPerMinute: number;
  /** Intervalo mínimo entre revalidações forçadas do mesmo recurso. */
  refreshCooldownSec: number;
  timeoutMs: number;
  maxResponseBytes: number;
  maxConcurrent: number;
};

const int = (v: string | undefined, fallback: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

export function limits(): QuickScoutLimits {
  return {
    upstreamPerMinute: int(process.env.QUICKSCOUT_UPSTREAM_PER_MINUTE, 60, 1, 600),
    visitorPerMinute: int(process.env.QUICKSCOUT_VISITOR_PER_MINUTE, 90, 10, 1000),
    refreshPerMinute: int(process.env.QUICKSCOUT_REFRESH_PER_MINUTE, 6, 1, 60),
    refreshCooldownSec: int(process.env.QUICKSCOUT_REFRESH_COOLDOWN_SEC, 60, 10, 3600),
    timeoutMs: int(process.env.QUICKSCOUT_TIMEOUT_MS, 8000, 1000, 30000),
    maxResponseBytes: int(process.env.QUICKSCOUT_MAX_RESPONSE_BYTES, 8 * 1024 * 1024, 64 * 1024, 32 * 1024 * 1024),
    maxConcurrent: int(process.env.QUICKSCOUT_MAX_CONCURRENT, 4, 1, 16),
  };
}

export function publicEnabled(): boolean {
  return process.env.FTC_API_PUBLIC_ENABLED === "true";
}

function hasCredentials(): boolean {
  return !!process.env.FTC_API_USERNAME?.trim() && !!process.env.FTC_API_TOKEN?.trim();
}

/** Produção = Vercel production (ou NODE_ENV=production fora da Vercel). */
export function isProduction(): boolean {
  if (process.env.VERCEL_ENV) return process.env.VERCEL_ENV === "production";
  return process.env.NODE_ENV === "production";
}

export function dataMode(opts: { demo?: boolean } = {}): DataMode {
  if (publicEnabled() && hasCredentials()) return opts.demo ? "fixtures" : "live";
  if (opts.demo || !isProduction()) return "fixtures";
  return "disabled";
}

/**
 * Cabeçalho Authorization. Só existe dentro do cliente da FIRST; o valor em
 * Base64 recebe a mesma proteção da credencial original (é só codificação).
 */
export function authorizationHeader(): string {
  const username = process.env.FTC_API_USERNAME?.trim();
  const token = process.env.FTC_API_TOKEN?.trim();
  if (!username || !token) throw new Error("FTC API configuration unavailable");
  return `Basic ${Buffer.from(`${username}:${token}`, "utf8").toString("base64")}`;
}

/** Geocodificação opcional (desligada por padrão). */
export function geocoderConfig(): { provider: "none" | "nominatim"; url: string; userAgent: string } {
  const provider = process.env.QUICKSCOUT_GEOCODER === "nominatim" ? "nominatim" : "none";
  return {
    provider,
    url: "https://nominatim.openstreetmap.org/search",
    userAgent: process.env.QUICKSCOUT_GEOCODER_USER_AGENT || "RoboStage QuickScout (robostage.com.br)",
  };
}

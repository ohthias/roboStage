import "server-only";

/**
 * Configuração privada do QuickScout. Só o servidor lê estas variáveis (sem
 * prefixo NEXT_PUBLIC_).
 *
 * Fonte dos dados: FTCScout (ftcscout.org), que espelha a FTC Events API da
 * FIRST para todos os eventos do mundo e é aberto, sem chave. Por isso não há
 * credenciais aqui.
 *
 *   QUICKSCOUT_ENABLED=false   desliga a integração (nenhuma chamada sai)
 *   QUICKSCOUT_FIXTURES=true   força os dados simulados (sem rede)
 *
 * Modos:
 *   live      → padrão: consulta o FTCScout (com cache e limites).
 *   fixtures  → ?demo=1 ou QUICKSCOUT_FIXTURES=true: dados simulados e
 *               claramente identificados, sem rede.
 *   disabled  → QUICKSCOUT_ENABLED=false: nenhuma chamada externa.
 */
import type { DataMode } from "../types";

export const FTCSCOUT_ORIGIN = "https://api.ftcscout.org";
export const FTCSCOUT_REST_BASE = `${FTCSCOUT_ORIGIN}/rest/v1/`;
export const FTCSCOUT_GRAPHQL_URL = `${FTCSCOUT_ORIGIN}/graphql`;

export type QuickScoutLimits = {
  /** Requisições ao FTCScout por minuto, somando todas as instâncias. */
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
  return v !== undefined && v !== "" && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

export function limits(): QuickScoutLimits {
  return {
    upstreamPerMinute: int(process.env.QUICKSCOUT_UPSTREAM_PER_MINUTE, 60, 1, 600),
    visitorPerMinute: int(process.env.QUICKSCOUT_VISITOR_PER_MINUTE, 90, 10, 1000),
    refreshPerMinute: int(process.env.QUICKSCOUT_REFRESH_PER_MINUTE, 6, 1, 60),
    refreshCooldownSec: int(process.env.QUICKSCOUT_REFRESH_COOLDOWN_SEC, 60, 10, 3600),
    timeoutMs: int(process.env.QUICKSCOUT_TIMEOUT_MS, 10000, 1000, 30000),
    maxResponseBytes: int(process.env.QUICKSCOUT_MAX_RESPONSE_BYTES, 12 * 1024 * 1024, 64 * 1024, 32 * 1024 * 1024),
    maxConcurrent: int(process.env.QUICKSCOUT_MAX_CONCURRENT, 4, 1, 16),
  };
}

export function integrationEnabled(): boolean {
  return process.env.QUICKSCOUT_ENABLED !== "false";
}

export function forceFixtures(): boolean {
  return process.env.QUICKSCOUT_FIXTURES === "true";
}

/** Produção = Vercel production (ou NODE_ENV=production fora da Vercel). */
export function isProduction(): boolean {
  if (process.env.VERCEL_ENV) return process.env.VERCEL_ENV === "production";
  return process.env.NODE_ENV === "production";
}

export function dataMode(opts: { demo?: boolean } = {}): DataMode {
  if (opts.demo || forceFixtures()) return "fixtures";
  return integrationEnabled() ? "live" : "disabled";
}

/** Identificação nas chamadas ao FTCScout (boa prática com APIs abertas). */
export function userAgent(): string {
  return process.env.QUICKSCOUT_USER_AGENT || "RoboStage QuickScout (+https://robostage.com.br)";
}

/**
 * Geocodificação das cidades dos eventos (o FTCScout não traz coordenadas).
 * Ligada por padrão com o Nominatim (OpenStreetMap), com cache permanente;
 * QUICKSCOUT_GEOCODER=none desliga.
 */
export function geocoderConfig(): { provider: "none" | "nominatim"; url: string; userAgent: string; batch: number } {
  const provider = process.env.QUICKSCOUT_GEOCODER === "none" ? "none" : "nominatim";
  return {
    provider,
    url: "https://nominatim.openstreetmap.org/search",
    userAgent: process.env.QUICKSCOUT_GEOCODER_USER_AGENT || "RoboStage QuickScout (robostage.com.br)",
    batch: int(process.env.QUICKSCOUT_GEOCODE_BATCH, 8, 1, 25),
  };
}

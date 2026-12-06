import { index, integer, jsonb, pgTable, real, text, timestamp } from "drizzle-orm/pg-core";

/**
 * QuickScout — cache compartilhado dos dados da FIRST FTC Events API.
 * Uma linha por recurso (temporada + evento + recurso). Todas as instâncias
 * serverless leem daqui, então cada recurso é buscado na FIRST no máximo uma
 * vez por intervalo, não uma vez por visitante.
 *
 * Nada de dado pessoal de visitante: o QuickScout não tem conta.
 */
export const quickscoutCache = pgTable(
  "quickscout_cache",
  {
    key: text("key").primaryKey(),
    season: integer("season").notNull(),
    eventCode: text("event_code"),
    resource: text("resource").notNull(),
    payload: jsonb("payload"),
    /** Last-Modified devolvido pela FIRST (para If-Modified-Since). */
    lastModified: text("last_modified"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    /** Consultas seguidas sem mudança: amplia o intervalo de atualização. */
    unchangedCount: integer("unchanged_count").notNull().default(0),
    /** Estado da última tentativa (ok, indisponivel, limite_atingido…). */
    status: text("status").notNull().default("ok"),
    /** Só uma instância busca na FIRST por vez (lease curto). */
    leaseUntil: timestamp("lease_until", { withTimezone: true }),
    /** Último pedido de atualização manual (cooldown global). */
    refreshRequestedAt: timestamp("refresh_requested_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    eventIdx: index("quickscout_cache_event_idx").on(t.season, t.eventCode),
  }),
);

/** Janelas de limite de requisições (visitante e orçamento global da FIRST). */
export const quickscoutRateLimits = pgTable("quickscout_rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull().default(0),
});

/** Coordenadas geocodificadas no servidor (cache persistente, nível cidade). */
export const quickscoutGeocodes = pgTable("quickscout_geocodes", {
  queryKey: text("query_key").primaryKey(),
  lat: real("lat"),
  lng: real("lng"),
  /** "nominatim" ou "not_found" (não repetir a busca). */
  source: text("source").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type QuickscoutCacheRow = typeof quickscoutCache.$inferSelect;

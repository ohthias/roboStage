import "server-only";

/**
 * Coordenadas dos eventos. Preferência: coordenadas oficiais da FIRST. Sem
 * elas, uma geocodificação no servidor (nível cidade, aproximada) guardada
 * para sempre em `quickscout_geocodes`. Desligada por padrão; com
 * QUICKSCOUT_GEOCODER=nominatim usa o Nominatim (OpenStreetMap), respeitando
 * a política de uso (1 req/s, User-Agent próprio, atribuição ao OSM).
 *
 * Nunca inventamos coordenadas: sem resultado, o evento fica só na lista.
 */
import { inArray } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db/client";
import { quickscoutGeocodes } from "@/db/schema";
import type { QsEvent } from "../types";
import { geocoderConfig } from "./config";
import type { SyncContext } from "./sync";

export const geoKey = (e: Pick<QsEvent, "city" | "stateProv" | "country">) =>
  [e.city, e.stateProv, e.country]
    .map((s) => (s ?? "").trim().toLowerCase())
    .join("|");

const hasPlace = (e: QsEvent) => !!e.city && !!e.country;

export async function applyGeocodes(events: QsEvent[], ctx: SyncContext): Promise<QsEvent[]> {
  if (ctx.mode !== "live") return events;
  const missing = events.filter((e) => !e.coordinates && hasPlace(e) && !e.remote);
  if (!missing.length) return events;
  const keys = [...new Set(missing.map(geoKey))];
  let rows: { queryKey: string; lat: number | null; lng: number | null; source: string }[] = [];
  try {
    rows = await db.select().from(quickscoutGeocodes).where(inArray(quickscoutGeocodes.queryKey, keys.slice(0, 1000)));
  } catch {
    return events;
  }
  const known = new Map(rows.map((r) => [r.queryKey, r]));
  const todo = keys.filter((k) => !known.has(k));
  if (todo.length && geocoderConfig().provider !== "none") {
    // Depois da resposta: o visitante não espera a geocodificação.
    try {
      after(() => geocodeBatch(todo.slice(0, 8)));
    } catch {
      // fora de uma requisição (ex.: testes): ignora
    }
  }
  return events.map((e) => {
    if (e.coordinates) return e;
    const g = known.get(geoKey(e));
    if (!g || g.lat === null || g.lng === null || g.source === "not_found") return e;
    return { ...e, coordinates: { lat: g.lat, lng: g.lng, source: "geocoded" as const } };
  });
}

async function geocodeBatch(keys: string[]) {
  const cfg = geocoderConfig();
  if (cfg.provider !== "nominatim") return;
  for (const key of keys) {
    const [city, state, country] = key.split("|");
    const url = new URL(cfg.url);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "1");
    url.searchParams.set("city", city);
    if (state) url.searchParams.set("state", state);
    url.searchParams.set("country", country);
    let lat: number | null = null;
    let lng: number | null = null;
    try {
      const res = await fetch(url, { headers: { "User-Agent": cfg.userAgent, Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const list = (await res.json()) as { lat?: string; lon?: string }[];
        const first = list[0];
        const la = Number(first?.lat);
        const lo = Number(first?.lon);
        if (Number.isFinite(la) && Number.isFinite(lo)) {
          lat = la;
          lng = lo;
        }
      } else if (res.status === 429) return;
    } catch {
      continue;
    }
    try {
      await db
        .insert(quickscoutGeocodes)
        .values({ queryKey: key, lat, lng, source: lat === null ? "not_found" : "nominatim" })
        .onConflictDoNothing();
    } catch {
      return;
    }
    await new Promise((r) => setTimeout(r, 1100));
  }
}

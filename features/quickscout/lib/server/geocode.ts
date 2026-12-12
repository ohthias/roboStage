import "server-only";

/**
 * Coordenadas dos eventos. O FTCScout não publica coordenadas, então:
 *   1. a cidade é procurada na base offline (gazetteer.ts): instantâneo,
 *      sem rede, e cobre quase todos os eventos;
 *   2. quando a base só acha o estado ou o país, o Nominatim (OpenStreetMap)
 *      refina em segundo plano, com cache permanente em `quickscout_geocodes`
 *      (1 req/s, User-Agent próprio; QUICKSCOUT_GEOCODER=none desliga).
 * Toda posição vinda daqui é marcada como aproximada ("geocoded").
 */
import { inArray } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db/client";
import { quickscoutGeocodes } from "@/db/schema";
import type { QsEvent } from "../types";
import { geocoderConfig } from "./config";
import { FIXTURE_COORDINATES } from "./fixtures";
import { locateCity, type GazetteerHit } from "./gazetteer";
import type { SyncContext } from "./sync";

export const geoKey = (e: Pick<QsEvent, "city" | "stateProv" | "country">) =>
  [e.city, e.stateProv, e.country]
    .map((s) => (s ?? "").trim().toLowerCase())
    .join("|");

export async function applyGeocodes(events: QsEvent[], ctx: SyncContext): Promise<QsEvent[]> {
  if (ctx.mode === "disabled") return events;
  if (ctx.mode === "fixtures") {
    return events.map((e) => {
      if (e.coordinates || e.remote) return e;
      const c = FIXTURE_COORDINATES.get(geoKey(e)) ?? locateCity(e);
      return c ? { ...e, coordinates: { lat: c.lat, lng: c.lng, source: "geocoded" as const } } : e;
    });
  }

  // 1) Base offline de cidades: instantânea, cobre quase todos os eventos.
  const offline = new Map<string, GazetteerHit | undefined>();
  for (const e of events) {
    if (e.coordinates || e.remote || !e.country) continue;
    const key = geoKey(e);
    if (!offline.has(key)) offline.set(key, locateCity(e));
  }

  // 2) Cidades que a base não achou (posição só do estado ou do país): o
  //    Nominatim refina em segundo plano, com cache permanente no banco.
  const vague = [...offline.entries()].filter(([, hit]) => !hit || hit.level !== "city").map(([key]) => key).filter((key) => key.split("|")[0]);
  let known = new Map<string, { lat: number | null; lng: number | null; source: string }>();
  if (vague.length) {
    try {
      const rows = await db.select().from(quickscoutGeocodes).where(inArray(quickscoutGeocodes.queryKey, vague.slice(0, 1000)));
      known = new Map(rows.map((r) => [r.queryKey, r]));
    } catch {
      // sem banco (ou sem a tabela): fica a posição da base offline
    }
    const todo = vague.filter((k) => !known.has(k));
    if (todo.length && geocoderConfig().provider !== "none") {
      // Depois da resposta: o visitante não espera a geocodificação.
      try {
        after(() => geocodeBatch(todo.slice(0, geocoderConfig().batch)));
      } catch {
        // fora de uma requisição (ex.: testes): ignora
      }
    }
  }

  return events.map((e) => {
    if (e.coordinates || e.remote) return e;
    const key = geoKey(e);
    const g = known.get(key);
    if (g && g.lat !== null && g.lng !== null && g.source !== "not_found") {
      return { ...e, coordinates: { lat: g.lat, lng: g.lng, source: "geocoded" as const } };
    }
    const hit = offline.get(key);
    return hit ? { ...e, coordinates: { lat: hit.lat, lng: hit.lng, source: "geocoded" as const } } : e;
  });
}

/** Uma geocodificação por vez nesta instância (a política do Nominatim pede 1 req/s). */
let running = false;

async function geocodeBatch(keys: string[]) {
  const cfg = geocoderConfig();
  if (cfg.provider !== "nominatim" || running) return;
  running = true;
  try {
    await geocodeKeys(keys, cfg);
  } finally {
    running = false;
  }
}

async function geocodeKeys(keys: string[], cfg: ReturnType<typeof geocoderConfig>) {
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

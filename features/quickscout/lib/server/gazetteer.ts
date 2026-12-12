import "server-only";

/**
 * Localização offline das cidades dos eventos.
 *
 * O FTCScout não publica coordenadas. Em vez de depender só de um serviço
 * externo (lento e com limite de 1 consulta por segundo), as cidades são
 * procuradas numa base local: `features/quickscout/data/cities.tsv.gz`,
 * ~135 mil cidades com 1.000+ habitantes (GeoNames, CC-BY 4.0, via o pacote
 * all-the-cities, MIT). Gerada por scripts/generate-quickscout-cities.mjs.
 *
 * Formato: uma cidade por linha, `PAÍS\tnome\tadmin1\tlat\tlng`, agrupadas
 * por país e da mais populosa para a menos populosa.
 *
 * Ordem de busca (sempre posição aproximada, nível cidade ou menos):
 *   1. cidade com o mesmo nome no país (mesmo estado, se o código bater);
 *   2. maior cidade do estado (quando o código do estado bate, ex.: EUA);
 *   3. maior cidade do país.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

export type GazetteerHit = { lat: number; lng: number; level: "city" | "state" | "country" };

type Row = { name: string; admin: string; lat: number; lng: number };
type CountryIndex = { rows: Row[]; byName: Map<string, Row[]> };

export const CITIES_FILE = path.join(process.cwd(), "features/quickscout/data/cities.tsv.gz");

/** Texto bruto por país (o índice de cada país só é montado quando é usado). */
let chunks: Map<string, string> | null | undefined;
const indexes = new Map<string, CountryIndex>();

function loadChunks(): Map<string, string> | null {
  if (chunks !== undefined) return chunks;
  try {
    const text = gunzipSync(readFileSync(CITIES_FILE)).toString("utf8");
    const map = new Map<string, string>();
    let start = 0;
    let current = text.slice(0, 2);
    for (let i = 0; i <= text.length; i++) {
      if (i === text.length || text.charCodeAt(i) === 10) {
        const cc = text.slice(i + 1, i + 3);
        if (i === text.length || cc !== current) {
          map.set(current, text.slice(start, i));
          start = i + 1;
          current = cc;
        }
      }
    }
    chunks = map;
  } catch (err) {
    console.error("[quickscout] base de cidades indisponível", err instanceof Error ? err.message : err);
    chunks = null;
  }
  return chunks;
}

function countryIndex(cc: string): CountryIndex | undefined {
  const cached = indexes.get(cc);
  if (cached) return cached;
  const chunk = loadChunks()?.get(cc);
  if (!chunk) return undefined;
  const rows: Row[] = [];
  const byName = new Map<string, Row[]>();
  for (const line of chunk.split("\n")) {
    const [, name, admin, lat, lng] = line.split("\t");
    const row = { name, admin, lat: Number(lat), lng: Number(lng) };
    if (!Number.isFinite(row.lat) || !Number.isFinite(row.lng)) continue;
    rows.push(row);
    const key = foldPlace(name);
    const list = byName.get(key);
    if (list) list.push(row);
    else byName.set(key, [row]);
  }
  const idx = { rows, byName };
  indexes.set(cc, idx);
  return idx;
}

/** Nome comparável: sem acento, minúsculo, abreviações comuns por extenso, sem pontuação. */
export function foldPlace(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\bst\.?\s/g, "saint ")
    .replace(/\bste\.?\s/g, "sainte ")
    .replace(/\bft\.?\s/g, "fort ")
    .replace(/\bmt\.?\s/g, "mount ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/* ---------------------------------------------------------- países */

/** Nomes que a FIRST/FTCScout usa e que diferem do nome padrão em inglês. */
const COUNTRY_ALIASES: Record<string, string> = {
  usa: "US",
  "united states of america": "US",
  us: "US",
  korea: "KR",
  "republic of korea": "KR",
  "chinese taipei": "TW",
  turkey: "TR",
  uk: "GB",
  "great britain": "GB",
  england: "GB",
  "czech republic": "CZ",
  "hong kong": "HK",
  macau: "MO",
  macao: "MO",
  "viet nam": "VN",
  "russian federation": "RU",
  uae: "AE",
  "ivory coast": "CI",
  "cote d ivoire": "CI",
  "the netherlands": "NL",
  holland: "NL",
};

let countryCodes: Map<string, string> | undefined;

function buildCountryCodes() {
  const map = new Map<string, string>();
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const A = 65;
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 26; j++) {
      const code = String.fromCharCode(A + i, A + j);
      let name: string | undefined;
      try {
        name = names.of(code);
      } catch {
        continue;
      }
      if (!name || name === code) continue;
      // O primeiro código vence: "UK" (reservado) não toma o lugar de "GB".
      const add = (label: string) => {
        const key = foldPlace(label);
        if (!map.has(key)) map.set(key, code);
      };
      add(name);
      // "Hong Kong SAR China" → também "Hong Kong"
      const short = name.replace(/\s+SAR China$/, "");
      if (short !== name) add(short);
    }
  }
  for (const [alias, code] of Object.entries(COUNTRY_ALIASES)) map.set(foldPlace(alias), code);
  return map;
}

/** Código ISO 3166-1 alfa-2 a partir do nome do país (em inglês, como vem da FIRST). */
export function countryCode(country: string | undefined): string | undefined {
  if (!country) return undefined;
  const raw = country.trim();
  countryCodes ??= buildCountryCodes();
  return countryCodes.get(foldPlace(raw)) ?? (/^[A-Z]{2}$/.test(raw) ? raw : undefined);
}

/* ----------------------------------------------------------- busca */

export function locateCity(place: { city?: string; stateProv?: string; country?: string }): GazetteerHit | undefined {
  const cc = countryCode(place.country);
  if (!cc) return undefined;
  const idx = countryIndex(cc);
  if (!idx || !idx.rows.length) return undefined;
  const state = place.stateProv?.trim().toUpperCase();

  if (place.city) {
    const candidates = cityKeys(place.city).flatMap((k) => idx.byName.get(k) ?? []);
    if (candidates.length) {
      // Linhas já vêm da maior para a menor; prefere o mesmo estado.
      const row = (state && candidates.find((r) => r.admin === state)) || candidates[0];
      return { lat: row.lat, lng: row.lng, level: "city" };
    }
  }
  if (state) {
    const row = idx.rows.find((r) => r.admin === state);
    if (row) return { lat: row.lat, lng: row.lng, level: "state" };
  }
  const top = idx.rows[0];
  return { lat: top.lat, lng: top.lng, level: "country" };
}

/** Variações do nome da cidade ("Washington, D.C." → "washington d c", "washington"). */
function cityKeys(city: string): string[] {
  const full = foldPlace(city);
  const keys = new Set([full]);
  const beforeComma = city.split(/[,/]/)[0];
  if (beforeComma) keys.add(foldPlace(beforeComma));
  const noSuffix = full.replace(/\s+(city|township|twp|village|borough)$/, "");
  keys.add(noSuffix);
  keys.delete("");
  return [...keys];
}

/** Só para testes. */
export function resetGazetteer() {
  chunks = undefined;
  indexes.clear();
}

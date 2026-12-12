import "server-only";

/**
 * Sincronização inteligente: cada recurso do FTCScout tem um intervalo
 * próprio, que depende da situação do evento (ao vivo → minutos; encerrado →
 * horas) e cresce quando os dados não mudam. Requisições condicionais (ETag)
 * evitam baixar de novo o que não mudou.
 *
 * Fluxo: FTCScout → cliente privado → validação (Zod) → normalização →
 * cache compartilhado → motor analítico → endpoints internos.
 */
import { adapterFor } from "../adapters";
import { computeEventAnalytics } from "../calculations/analytics";
import { ftcscoutEventUrl } from "../constants";
import { calendarStatus, dataStatus, firstMatchStart, isLive } from "../event-status";
import {
  alliancesFromMatches,
  normalizeAwards,
  normalizeEvent,
  normalizeMatches,
  normalizeTeam,
  rankingsFromTeps,
  resultsHash,
  sortRankings,
} from "../normalize";
import {
  fsAwardListSchema,
  fsEventListSchema,
  fsEventSchema,
  fsMatchListSchema,
  fsRosterSchema,
  fsTeamListSchema,
  fsTeamSchema,
  fsTepListSchema,
} from "../schemas";
import type {
  CalendarStatus,
  DataMode,
  EventAnalytics,
  EventBundle,
  EventListItem,
  EventListResponse,
  QsEvent,
  QsTeam,
  ResourceKey,
  TeamEventSummary,
  TeamProfile,
  ResourceMeta,
  SyncMeta,
  UpstreamState,
} from "../types";
import { claimRefresh, getEntry, putEntry, tryLease, type CacheEntry } from "./cache";
import { dataMode, limits } from "./config";
import { fetchUpstream, upstreamState, UpstreamError, type FetchResult, type Operation, type OperationParams } from "./ftcscout-client";
import { fixtureFetch } from "./fixtures";
import { applyGeocodes } from "./geocode";

export class QuickScoutError extends Error {
  constructor(
    public status: number,
    public state: UpstreamState | "nao_encontrado" | "invalido",
    message: string,
    public retryAfterSec?: number,
  ) {
    super(message);
  }
}

export type SyncContext = { mode: DataMode; now: number; force?: boolean; fetchImpl?: typeof fetch };

export function contextFor(opts: { demo?: boolean; now?: number; force?: boolean } = {}): SyncContext {
  return { mode: dataMode({ demo: opts.demo }), now: opts.now ?? Date.now(), force: opts.force };
}

/* ----------------------------------------------------- intervalos */

type Phase = "live" | "soon" | "future" | "ended_recent" | "ended" | "unknown";

function phaseOf(cal: CalendarStatus | undefined, event?: QsEvent, now = Date.now()): Phase {
  if (!cal) return "unknown";
  if (isLive(cal)) return "live";
  if (cal === "em_breve") return "soon";
  if (cal === "programado") return "future";
  if (cal === "encerrado") {
    const end = event?.endUtc ? Date.parse(event.endUtc) : 0;
    return now - end < 48 * 3600_000 ? "ended_recent" : "ended";
  }
  return "future";
}

/** Intervalos iniciais (segundos). Configurações propostas, não limites oficiais do FTCScout. */
const TTL: Record<string, Record<Phase, number>> = {
  events: { live: 6 * 3600, soon: 6 * 3600, future: 6 * 3600, ended_recent: 6 * 3600, ended: 6 * 3600, unknown: 6 * 3600 },
  eventDetail: { live: 3600, soon: 3 * 3600, future: 6 * 3600, ended_recent: 6 * 3600, ended: 24 * 3600, unknown: 3600 },
  teams: { live: 3600, soon: 3600, future: 6 * 3600, ended_recent: 12 * 3600, ended: 24 * 3600, unknown: 3600 },
  results: { live: 150, soon: 30 * 60, future: 60 * 60, ended_recent: 12 * 3600, ended: 24 * 3600, unknown: 600 },
  selection: { live: 300, soon: 60 * 60, future: 60 * 60, ended_recent: 12 * 3600, ended: 24 * 3600, unknown: 600 },
  team: { live: 6 * 3600, soon: 6 * 3600, future: 6 * 3600, ended_recent: 6 * 3600, ended: 24 * 3600, unknown: 6 * 3600 },
};

/** Sem mudanças, amplia: ×1, ×1.5, ×2… até ×3 (ao vivo, no máximo ~7,5 min). */
function adaptiveTtl(base: number, unchanged: number) {
  return Math.round(base * Math.min(3, 1 + 0.5 * unchanged));
}

/* ------------------------------------------------------- recursos */

type ResourceSpec<T> = {
  key: string;
  resource: string;
  season: number;
  eventCode?: string;
  op: Operation;
  params: OperationParams;
  ttlSec: number;
  parse: (raw: unknown) => T;
};

type ResourceResult<T> = { data: T | null; meta: ResourceMeta; notFound?: boolean };

const inflight = new Map<string, Promise<ResourceResult<unknown>>>();
const fixtureMemory = new Map<string, { at: number; data: unknown; lastModified?: string }>();

function metaFrom(entry: CacheEntry | undefined, state: UpstreamState, stale: boolean, message?: string): ResourceMeta {
  return {
    fetchedAt: entry?.fetchedAt?.toISOString(),
    checkedAt: entry?.checkedAt?.toISOString(),
    lastModified: entry?.lastModified,
    stale,
    state,
    message,
  };
}

const MESSAGES: Partial<Record<UpstreamState, string>> = {
  indisponivel: "O FTCScout está indisponível no momento.",
  credenciais_invalidas: "A integração com o FTCScout está temporariamente indisponível.",
  acesso_bloqueado: "A integração com o FTCScout está temporariamente indisponível.",
  limite_atingido: "Muitas consultas agora. Os dados serão atualizados em instantes.",
  desativado: "Integração com o FTCScout desativada.",
};

async function getResource<T>(spec: ResourceSpec<T>, ctx: SyncContext): Promise<ResourceResult<T>> {
  if (ctx.mode === "disabled") {
    return { data: null, meta: { stale: false, state: "desativado", message: MESSAGES.desativado } };
  }
  if (ctx.mode === "fixtures") return fixtureResource(spec, ctx);

  const running = inflight.get(spec.key);
  if (running) return running as Promise<ResourceResult<T>>;
  const p = liveResource(spec, ctx).finally(() => inflight.delete(spec.key));
  inflight.set(spec.key, p as Promise<ResourceResult<unknown>>);
  return p;
}

/** Modo simulado: sem rede e sem banco; memória por 30 s. */
function fixtureResource<T>(spec: ResourceSpec<T>, ctx: SyncContext): ResourceResult<T> {
  const mem = fixtureMemory.get(spec.key);
  const fresh = mem && ctx.now - mem.at < 30_000 && !ctx.force;
  const iso = new Date(mem && fresh ? mem.at : ctx.now).toISOString();
  if (fresh) return { data: spec.parse(mem.data), meta: { fetchedAt: iso, checkedAt: iso, stale: false, state: "ok", lastModified: mem.lastModified } };
  try {
    const res = fixtureFetch(spec.op, spec.params, { now: ctx.now });
    const raw = res.notModified ? mem?.data : res.data;
    fixtureMemory.set(spec.key, { at: ctx.now, data: raw, lastModified: res.lastModified });
    if (fixtureMemory.size > 400) fixtureMemory.delete(fixtureMemory.keys().next().value!);
    return { data: spec.parse(raw), meta: { fetchedAt: iso, checkedAt: iso, stale: false, state: "ok", lastModified: res.lastModified } };
  } catch (err) {
    if ((err as { fixtureNotFound?: boolean }).fixtureNotFound) return { data: null, notFound: true, meta: { stale: false, state: "ok" } };
    throw err;
  }
}

async function liveResource<T>(spec: ResourceSpec<T>, ctx: SyncContext): Promise<ResourceResult<T>> {
  const now = ctx.now;
  const entry = await getEntry<unknown>(spec.key, now);
  const fresh = entry?.expiresAt && entry.expiresAt.getTime() > now && entry.payload !== null;
  if (entry && fresh && !ctx.force) {
    return { data: safeParse(spec, entry.payload), meta: metaFrom(entry, "ok", false) };
  }

  const meta = { season: spec.season, eventCode: spec.eventCode, resource: spec.resource };
  const leased = await tryLease(spec.key, meta, 20, now);
  if (!leased) {
    // Outra instância está buscando: serve o último dado válido.
    return { data: entry?.payload != null ? safeParse(spec, entry.payload) : null, meta: metaFrom(entry, "ok", !!entry) };
  }

  let res: FetchResult;
  try {
    res = await fetchUpstream(spec.op, spec.params, { ifModifiedSince: entry?.payload != null ? entry.lastModified : undefined, fetchImpl: ctx.fetchImpl, now: () => now });
  } catch (err) {
    const e = err instanceof UpstreamError ? err : new UpstreamError("indisponivel", 503, "Falha");
    if (e.status === 404) {
      await putEntry({ ...meta, key: spec.key, payload: null, unchangedCount: 0, status: "not_found", checkedAt: new Date(now), expiresAt: new Date(now + 3600_000) }, now);
      return { data: null, notFound: true, meta: metaFrom(entry, "ok", false) };
    }
    // Falha temporária: preserva o último dado válido e espera antes de tentar de novo.
    const wait = Math.max(60, e.retryAfterSec ?? 0);
    if (entry) await putEntry({ ...entry, ...meta, status: e.state, expiresAt: new Date(now + wait * 1000) }, now);
    else await putEntry({ ...meta, key: spec.key, payload: null, unchangedCount: 0, status: e.state, expiresAt: new Date(now + wait * 1000) }, now);
    return { data: entry?.payload != null ? safeParse(spec, entry.payload) : null, meta: metaFrom(entry, e.state, !!entry?.payload, MESSAGES[e.state]) };
  }

  if (res.notModified && entry?.payload != null) {
    const unchanged = entry.unchangedCount + 1;
    const next: CacheEntry = { ...entry, checkedAt: new Date(now), unchangedCount: unchanged, status: "ok", lastModified: res.lastModified ?? entry.lastModified, expiresAt: new Date(now + adaptiveTtl(spec.ttlSec, unchanged) * 1000) };
    await putEntry({ ...next, ...meta }, now);
    return { data: safeParse(spec, entry.payload), meta: metaFrom(next, "ok", false) };
  }

  const raw = res.notModified ? [] : res.data;
  let parsed: T;
  try {
    parsed = spec.parse(raw);
  } catch {
    return { data: entry?.payload != null ? safeParse(spec, entry.payload) : null, meta: metaFrom(entry, "indisponivel", true, "Dados recebidos em formato inesperado.") };
  }
  const same = entry?.payload != null && JSON.stringify(entry.payload) === JSON.stringify(parsed);
  const unchanged = same ? (entry?.unchangedCount ?? 0) + 1 : 0;
  const next: CacheEntry = {
    key: spec.key,
    payload: parsed,
    lastModified: res.lastModified,
    fetchedAt: same && entry?.fetchedAt ? entry.fetchedAt : new Date(now),
    checkedAt: new Date(now),
    expiresAt: new Date(now + adaptiveTtl(spec.ttlSec, unchanged) * 1000),
    unchangedCount: unchanged,
    status: "ok",
  };
  await putEntry({ ...next, ...meta }, now);
  return { data: parsed, meta: metaFrom(next, "ok", false) };
}

/** Payload guardado é o dado já validado; se a forma mudou entre versões, revalida. */
function safeParse<T>(spec: ResourceSpec<T>, payload: unknown): T | null {
  try {
    return spec.parse(payload);
  } catch {
    return null;
  }
}

/* ---------------------------------------------------- composições */

/** Prefixo de versão das chaves: dados guardados no formato antigo (FIRST) não são reaproveitados. */
const k = (...parts: (string | number | undefined)[]) => ["fs", ...parts.filter((p) => p !== undefined)].join(":");

/** A forma guardada é a já validada pelo schema; `parse` aceita as duas. */
const asEvents = (raw: unknown) => fsEventListSchema.parse(raw);
const asEvent = (raw: unknown) => fsEventSchema.parse(Array.isArray(raw) ? raw[0] : raw);
const asTeps = (raw: unknown) => fsTepListSchema.parse(raw);
const asMatches = (raw: unknown) => fsMatchListSchema.parse(raw);
const asAwards = (raw: unknown) => fsAwardListSchema.parse(raw);
const asRoster = (raw: unknown) => fsRosterSchema.parse(raw);
const asTeam = (raw: unknown) => fsTeamSchema.parse(raw);
const asTeams = (raw: unknown) => fsTeamListSchema.parse(raw);

function toListItem(e: QsEvent, now: Date): EventListItem {
  return {
    season: e.season,
    code: e.code,
    name: e.name,
    typeCode: e.typeCode,
    typeName: e.typeName,
    typeLabel: e.typeLabel,
    city: e.city,
    stateProv: e.stateProv,
    country: e.country,
    regionCode: e.regionCode,
    dateStart: e.dateStart,
    dateEnd: e.dateEnd,
    startUtc: e.startUtc,
    endUtc: e.endUtc,
    timezone: e.timezone,
    timezoneUnknown: e.timezoneUnknown,
    coordinates: e.coordinates,
    cancelled: e.cancelled,
    remote: e.remote,
    venue: e.venue,
    calendar: calendarStatus(e, now),
  };
}

async function seasonEvents(season: number, ctx: SyncContext) {
  const res = await getResource({ key: k("events", season), resource: "events", season, op: "events", params: { season }, ttlSec: TTL.events.unknown, parse: asEvents }, ctx);
  let events = (res.data ?? []).map((e) => normalizeEvent(e, season));
  events = await applyGeocodes(events, ctx);
  return { events, meta: res.meta, notFound: res.notFound };
}

export async function getSeasonEvents(season: number, ctx: SyncContext): Promise<EventListResponse> {
  const res = await seasonEvents(season, ctx);
  if (!res.events.length && res.meta.state !== "ok") throw new QuickScoutError(503, res.meta.state, res.meta.message ?? "Dados indisponíveis.");
  const now = new Date(ctx.now);
  return { season, events: res.events.map((e) => toListItem(e, now)), sync: syncMeta(ctx, { event: res.meta }, 15 * 60) };
}

function syncMeta(ctx: SyncContext, resources: Partial<Record<ResourceKey, ResourceMeta>>, nextRefreshSec: number): SyncMeta {
  const metas = Object.values(resources).filter(Boolean) as ResourceMeta[];
  const worst = metas.find((m) => m.state !== "ok")?.state;
  const fetched = metas.map((m) => m.fetchedAt).filter((x): x is string => !!x).sort();
  return {
    mode: ctx.mode,
    generatedAt: new Date(ctx.now).toISOString(),
    nextRefreshSec,
    resources,
    upstream: ctx.mode === "disabled" ? "desativado" : (worst ?? (ctx.mode === "live" ? upstreamState(ctx.now) : "ok")),
    oldestFetchedAt: fetched[0],
  };
}

async function eventInfo(season: number, code: string, ctx: SyncContext) {
  const res = await getResource(
    { key: k("event", season, code), resource: "event", season, eventCode: code, op: "eventDetail", params: { season, eventCode: code }, ttlSec: TTL.eventDetail.unknown, parse: asEvent },
    ctx,
  );
  if (!res.data) return { event: undefined, meta: res.meta };
  const [event] = await applyGeocodes([normalizeEvent(res.data, season)], ctx);
  return { event, meta: res.meta };
}

/** Pacote completo de um evento (dados oficiais, sem indicadores derivados). */
export async function getEventBundle(season: number, code: string, ctx: SyncContext): Promise<EventBundle> {
  if (ctx.mode === "disabled") throw new QuickScoutError(503, "desativado", MESSAGES.desativado!);
  const info = await eventInfo(season, code, ctx);
  if (!info.event) {
    if (info.meta.state !== "ok") throw new QuickScoutError(503, info.meta.state, info.meta.message ?? "Dados indisponíveis.");
    throw new QuickScoutError(404, "nao_encontrado", "Evento não encontrado nesta temporada.");
  }
  const event = info.event;
  const now = new Date(ctx.now);
  const prelim = calendarStatus(event, now);
  const phase = phaseOf(prelim, event, ctx.now);
  const adapter = adapterFor(season);
  const r = <T>(resource: ResourceKey, op: Operation, ttl: number, parse: (raw: unknown) => T) =>
    getResource<T>({ key: k(resource, season, code), resource, season, eventCode: code, op, params: { season, eventCode: code }, ttlSec: ttl, parse }, ctx);

  // Antes do evento não há partidas nem premiações: só as equipes (economiza chamadas).
  const wantsResults = phase !== "future";
  const [teps, roster, matchRes, awardRes] = await Promise.all([
    r("teams", "eventTeams", wantsResults ? TTL.results[phase] : TTL.teams[phase], asTeps),
    r("roster", "eventRoster", TTL.teams[phase], asRoster),
    wantsResults ? r("matches", "eventMatches", TTL.results[phase], asMatches) : null,
    wantsResults ? r("awards", "eventAwards", TTL.selection[phase], asAwards) : null,
  ]);

  const teamList = roster.data ?? [];
  const names = new Map(teamList.map((t) => [t.number, t.name ?? `Equipe ${t.number}`]));
  // Equipe inscrita sem cadastro completo no FTCScout ainda aparece, só com o número.
  const known = new Set(teamList.map((t) => t.number));
  const teams: QsTeam[] = [
    ...teamList.map(normalizeTeam),
    ...(teps.data ?? []).filter((t) => !known.has(t.teamNumber)).map((t) => ({ number: t.teamNumber, name: `Equipe ${t.teamNumber}` })),
  ];

  const rawMatches = matchRes?.data ?? [];
  const matches = normalizeMatches(rawMatches, adapter);
  const rankingList = sortRankings(rankingsFromTeps(teps.data ?? [], names));

  const resources: Partial<Record<ResourceKey, ResourceMeta>> = { event: info.meta, teams: teps.meta, roster: roster.meta };
  if (matchRes) resources.matches = matchRes.meta;
  if (awardRes) resources.awards = awardRes.meta;

  const calendar = calendarStatus(event, now, firstMatchStart(matches));
  const metas = Object.values(resources) as ResourceMeta[];
  const data = dataStatus({
    calendar,
    matches,
    hasRankings: rankingList.length > 0,
    stale: metas.some((m) => m.stale),
    anyFailed: metas.some((m) => m.state !== "ok"),
  });
  const next = isLive(calendar) ? 120 : calendar === "em_breve" ? 900 : calendar === "encerrado" ? 3600 : 1800;
  return {
    event,
    calendar,
    data,
    teams: teams.sort((a, b) => a.number - b.number),
    rankings: rankingList,
    matches,
    alliances: alliancesFromMatches(matches, rawMatches, rankingList),
    awards: normalizeAwards(awardRes?.data ?? [], names),
    advancement: undefined,
    resultsHash: resultsHash(matches),
    sync: syncMeta(ctx, resources, next),
    officialUrl: ftcscoutEventUrl(season, code),
  };
}

const analyticsMemory = new Map<string, EventAnalytics>();

/** Indicadores derivados: recalculados só quando o hash dos resultados muda. */
export async function getEventAnalytics(season: number, code: string, ctx: SyncContext): Promise<{ analytics: EventAnalytics; sync: SyncMeta }> {
  const bundle = await getEventBundle(season, code, ctx);
  const key = k("analytics", ctx.mode, season, code);
  const mem = analyticsMemory.get(key);
  if (mem && mem.resultsHash === bundle.resultsHash) return { analytics: mem, sync: bundle.sync };
  if (ctx.mode === "live") {
    const stored = await getEntry<EventAnalytics>(key, ctx.now);
    if (stored?.payload && stored.payload.resultsHash === bundle.resultsHash) {
      analyticsMemory.set(key, stored.payload);
      return { analytics: stored.payload, sync: bundle.sync };
    }
  }
  const analytics = computeEventAnalytics(bundle.matches, { season, eventCode: code, adapter: adapterFor(season), now: new Date(ctx.now) });
  analyticsMemory.set(key, analytics);
  if (analyticsMemory.size > 200) analyticsMemory.delete(analyticsMemory.keys().next().value!);
  if (ctx.mode === "live") {
    await putEntry({ key, season, eventCode: code, resource: "analytics", payload: analytics, unchangedCount: 0, status: "ok", fetchedAt: new Date(ctx.now), checkedAt: new Date(ctx.now) }, ctx.now);
  }
  return { analytics, sync: bundle.sync };
}

/**
 * Atualização manual: marca os recursos do evento como vencidos, no máximo
 * uma vez por intervalo para todos os visitantes juntos.
 */
export async function requestRefresh(season: number, code: string, ctx: SyncContext): Promise<{ accepted: boolean; cooldownSec: number }> {
  const cooldown = limits().refreshCooldownSec;
  if (ctx.mode !== "live") return { accepted: true, cooldownSec: cooldown };
  const keys = (["teams", "matches", "awards"] as const).map((r) => k(r, season, code));
  const results = await Promise.all(keys.map((key) => claimRefresh(key, cooldown, ctx.now)));
  return { accepted: results.some(Boolean), cooldownSec: cooldown };
}

/* -------------------------------------------------------- equipes */

export type { TeamEventSummary, TeamProfile } from "../types";

const teamResource = (season: number, team: number) =>
  ({ key: k("team", team), resource: "team", season, op: "team", params: { season, teamNumber: team }, ttlSec: TTL.team.unknown, parse: asTeam }) as const;

export async function getTeamProfile(season: number, team: number, ctx: SyncContext): Promise<TeamProfile> {
  if (ctx.mode === "disabled") throw new QuickScoutError(503, "desativado", MESSAGES.desativado!);
  const [info, teps, awards, list] = await Promise.all([
    getResource(teamResource(season, team), ctx),
    getResource({ key: k("team_events", season, team), resource: "team_events", season, op: "teamEvents", params: { season, teamNumber: team }, ttlSec: 3 * 3600, parse: asTeps }, ctx),
    getResource({ key: k("team_awards", season, team), resource: "team_awards", season, op: "teamAwards", params: { season, teamNumber: team }, ttlSec: 6 * 3600, parse: asAwards }, ctx),
    seasonEvents(season, ctx),
  ]);
  if (!info.data) {
    if (info.meta.state !== "ok") throw new QuickScoutError(503, info.meta.state, info.meta.message ?? "Dados indisponíveis.");
    throw new QuickScoutError(404, "nao_encontrado", "Equipe não encontrada.");
  }
  const now = new Date(ctx.now);
  const byCode = new Map(list.events.map((e) => [e.code, e]));
  const awardList = normalizeAwards(awards.data ?? []);
  const events = (teps.data ?? [])
    .map((t) => byCode.get(t.eventCode.toUpperCase()))
    .filter((e): e is QsEvent => !!e)
    .sort((a, b) => (a.startUtc ?? "").localeCompare(b.startUtc ?? ""))
    .slice(0, 10);

  // Histórico por evento: reaproveita o cache dos eventos (mesmas chaves).
  const summaries: TeamEventSummary[] = [];
  for (const e of events) {
    const cal = calendarStatus(e, now);
    const summary: TeamEventSummary = { event: toListItem(e, now), awards: awardList.filter((a) => a.eventCode?.toUpperCase() === e.code).map((a) => a.name) };
    if (cal !== "programado" && cal !== "em_breve" && cal !== "cancelado") {
      try {
        const b = await getEventBundle(season, e.code, ctx);
        const rank = b.rankings.find((r) => r.team === team);
        const a = computeEventAnalytics(b.matches, { season, eventCode: e.code, adapter: adapterFor(season), now });
        const ta = a.teams.find((x) => x.team === team);
        Object.assign(summary, {
          rank: rank?.rank,
          wins: rank?.wins,
          losses: rank?.losses,
          ties: rank?.ties,
          matches: ta?.matches,
          opr: ta?.opr?.value,
          autoOpr: ta?.autoOpr?.value,
          teleopOpr: ta?.teleopOpr?.value,
          avgAlliance: ta?.avgAlliance,
        });
      } catch {
        // evento sem dados: fica só a linha do calendário
      }
    }
    summaries.push(summary);
  }
  return {
    season,
    team: normalizeTeam(info.data),
    events: summaries,
    awards: awardList.map((a) => ({ name: a.name, eventCode: a.eventCode })),
    sync: syncMeta(ctx, { team: info.meta, team_events: teps.meta, team_awards: awards.meta }, 3600),
  };
}

/** Busca uma equipe pelo número. */
export async function findTeam(season: number, team: number, ctx: SyncContext): Promise<QsTeam | null> {
  if (ctx.mode === "disabled") return null;
  const res = await getResource(teamResource(season, team), ctx);
  return res.data ? normalizeTeam(res.data) : null;
}

/** Pesquisa de equipes por nome no FTCScout (busca aproximada do próprio FTCScout; cache de 24 h). */
export async function searchTeamsUpstream(season: number, query: string, ctx: SyncContext): Promise<{ teams: QsTeam[]; partial: boolean }> {
  if (ctx.mode === "disabled") return { teams: [], partial: true };
  const q = query.trim().toLowerCase();
  const res = await getResource({ key: k("team_search", q), resource: "team_search", season, op: "teamSearch", params: { season, query: q }, ttlSec: 24 * 3600, parse: asTeams }, ctx);
  return { teams: (res.data ?? []).map(normalizeTeam), partial: res.meta.state !== "ok" };
}

/** Só para testes. */
export function resetSyncMemory() {
  inflight.clear();
  fixtureMemory.clear();
  analyticsMemory.clear();
}

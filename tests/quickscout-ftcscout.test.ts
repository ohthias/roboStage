import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { applySchema } from "./helpers/db";
import { adapterFor } from "@/features/quickscout/lib/adapters";
import {
  alliancesFromMatches,
  awardName,
  normalizeAwards,
  normalizeEvent,
  normalizeMatches,
  normalizeTeam,
  rankingsFromTeps,
  sortRankings,
} from "@/features/quickscout/lib/normalize";
import {
  fsAwardListSchema,
  fsEventListSchema,
  fsEventSchema,
  fsMatchListSchema,
  fsRosterSchema,
  fsTeamSchema,
  fsTepListSchema,
} from "@/features/quickscout/lib/schemas";
import { dataMode } from "@/features/quickscout/lib/server/config";
import { buildRequest, fetchUpstream, resetBreaker, ROSTER_QUERY, UpstreamError, upstreamState } from "@/features/quickscout/lib/server/ftcscout-client";
import { FIXTURE_LIVE_EVENT } from "@/features/quickscout/lib/server/fixtures";
import { countryCode, foldPlace, locateCity } from "@/features/quickscout/lib/server/gazetteer";
import {
  getEventAnalytics,
  getEventBundle,
  getSeasonEvents,
  getTeamProfile,
  resetSyncMemory,
  searchTeamsUpstream,
  type SyncContext,
} from "@/features/quickscout/lib/server/sync";

/* ---------------------------------------------------------------- amostras
 * Formato real das entidades serializadas pela API REST do FTCScout
 * (github.com/ftc-scout/ftc-scout, packages/server/src/rest/setupRest.ts).
 */

const EVENT = {
  season: 2026,
  code: "BRSPQ1",
  divisionCode: null,
  name: "São Paulo Qualifier",
  remote: false,
  hybrid: false,
  fieldCount: 2,
  published: true,
  type: "Qualifier",
  regionCode: "BR",
  leagueCode: null,
  districtCode: null,
  venue: "Ginásio",
  address: "Rua X, 1",
  country: "Brazil",
  state: "SP",
  city: "São Paulo",
  website: "robostage.com.br",
  liveStreamURL: null,
  livestreamsByDay: null,
  webcasts: [],
  timezone: "America/Sao_Paulo",
  start: "2026-12-12",
  end: "2026-12-12",
  modifiedRules: false,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-12-12T10:00:00.000Z",
};

const side = (auto: number, dc: number, byOpp: number) => ({
  autoPoints: auto,
  dcPoints: dc,
  autoHiveTips: 2,
  dcHivePoints: 30,
  penaltyPointsCommitted: 0,
  penaltyPointsByOpp: byOpp,
  totalPointsNp: auto + dc,
  totalPoints: auto + dc + byOpp,
});
const tmp = (teamNumber: number, alliance: string, station: string, allianceRole: string) => ({
  season: 2026,
  eventCode: "BRSPQ1",
  matchId: 1,
  alliance,
  station,
  teamNumber,
  allianceRole,
  surrogate: false,
  noShow: false,
  dq: false,
  onField: station !== "NotOnField",
});

const MATCHES = [
  {
    eventSeason: 2026,
    eventCode: "BRSPQ1",
    id: 1,
    hasBeenPlayed: true,
    scheduledStartTime: "2026-12-12T12:00:00.000Z",
    actualStartTime: "2026-12-12T12:03:00.000Z",
    postResultTime: "2026-12-12T12:06:00.000Z",
    tournamentLevel: "Quals",
    series: 0,
    scores: { season: 2026, eventCode: "BRSPQ1", matchId: 1, red: side(20, 60, 5), blue: side(10, 40, 0) },
    teams: [tmp(111, "Red", "Two", "FirstPick"), tmp(222, "Red", "One", "Captain"), tmp(333, "Blue", "One", "Captain"), tmp(444, "Blue", "Two", "FirstPick")],
  },
  {
    eventSeason: 2026,
    eventCode: "BRSPQ1",
    id: 2,
    hasBeenPlayed: false,
    scheduledStartTime: "2026-12-12T12:07:00.000Z",
    actualStartTime: null,
    postResultTime: null,
    tournamentLevel: "Quals",
    series: 0,
    scores: null,
    teams: [tmp(111, "Red", "One", "Captain"), tmp(333, "Red", "Two", "FirstPick"), tmp(222, "Blue", "One", "Captain"), tmp(444, "Blue", "Two", "FirstPick")],
  },
  {
    eventSeason: 2026,
    eventCode: "BRSPQ1",
    id: 21001,
    hasBeenPlayed: true,
    scheduledStartTime: "2026-12-12T18:00:00.000Z",
    actualStartTime: null,
    postResultTime: null,
    tournamentLevel: "DoubleElim",
    series: 1,
    scores: { season: 2026, eventCode: "BRSPQ1", matchId: 21001, red: side(25, 70, 0), blue: side(25, 70, 0) },
    teams: [tmp(222, "Red", "One", "Captain"), tmp(444, "Red", "Two", "FirstPick"), tmp(111, "Blue", "One", "Captain"), tmp(333, "Blue", "Two", "FirstPick")],
  },
];

const TEPS = [
  { season: 2026, eventCode: "BRSPQ1", teamNumber: 111, isRemote: false, stats: { rank: 2, rp: 1.5, tb1: 40, tb2: 10, wins: 1, losses: 1, ties: 0, dqs: 0, qualMatchesPlayed: 2, avg: { totalPoints: 70 }, opr: { totalPoints: 33 } } },
  { season: 2026, eventCode: "BRSPQ1", teamNumber: 222, isRemote: false, stats: { rank: 1, rp: 3, tb1: 50, tb2: 12, wins: 2, losses: 0, ties: 0, dqs: 0, qualMatchesPlayed: 2, avg: { totalPoints: 85 } } },
  { season: 2026, eventCode: "BRSPQ1", teamNumber: 555, isRemote: false, stats: null },
];

const ROSTER = {
  data: {
    eventByCode: {
      teams: [
        { teamNumber: 111, team: { number: 111, name: "Alpha", schoolName: "Escola A", rookieYear: 2019, location: { city: "Campinas", state: "SP", country: "Brazil" } } },
        { teamNumber: 222, team: { number: 222, name: "Beta", schoolName: "Unknown", rookieYear: 2020, location: { city: "São Paulo", state: "SP", country: "Brazil" } } },
      ],
    },
  },
};

const AWARDS = [
  { season: 2026, eventCode: "BRSPQ1", teamNumber: 222, type: "Think", placement: 1, divisionName: null, personName: null },
  { season: 2026, eventCode: "BRSPQ1", teamNumber: 111, type: "Inspire", placement: 1, divisionName: null, personName: null },
  { season: 2026, eventCode: "BRSPQ1", teamNumber: 333, type: "DeansListFinalist", placement: 1, divisionName: null, personName: "Ana" },
];

/* ------------------------------------------------------------ cliente */

describe("cliente do FTCScout", () => {
  beforeEach(() => resetBreaker());

  it("monta só URLs da allowlist no host do FTCScout", () => {
    expect(buildRequest("eventMatches", { season: 2026, eventCode: "BRSPQ1" }).url.toString()).toBe("https://api.ftcscout.org/rest/v1/events/2026/BRSPQ1/matches");
    expect(buildRequest("events", { season: 2025 }).url.toString()).toBe("https://api.ftcscout.org/rest/v1/events/search/2025");
    expect(buildRequest("teamAwards", { season: 2026, teamNumber: 16236 }).url.toString()).toBe("https://api.ftcscout.org/rest/v1/teams/16236/awards?season=2026");
    expect(buildRequest("teamSearch", { season: 2026, query: "robo bots" }).url.search).toBe("?searchText=robo+bots&limit=10");
    expect(() => buildRequest("eventDetail", { season: 2026, eventCode: "../x" })).toThrow(UpstreamError);
    expect(() => buildRequest("eventDetail", { season: 2026, eventCode: "AB?C" })).toThrow(UpstreamError);
    expect(() => buildRequest("team", { season: 2026, teamNumber: 0 })).toThrow(UpstreamError);
    expect(() => buildRequest("teamSearch", { season: 2026, query: "<script>" })).toThrow(UpstreamError);
  });

  it("a consulta GraphQL é fixa; só as variáveis mudam", () => {
    const r = buildRequest("eventRoster", { season: 2026, eventCode: "BRSPQ1" });
    expect(r.method).toBe("POST");
    expect(r.url.toString()).toBe("https://api.ftcscout.org/graphql");
    expect(JSON.parse(r.body!)).toEqual({ query: ROSTER_QUERY, variables: { season: 2026, code: "BRSPQ1" } });
  });

  it("não envia credenciais, identifica-se e usa ETag", async () => {
    let seen: Headers | undefined;
    const fetchImpl = (async (_url: URL, init: RequestInit) => {
      seen = new Headers(init.headers);
      return new Response(JSON.stringify([EVENT]), { status: 200, headers: { etag: 'W/"abc"' } });
    }) as unknown as typeof fetch;
    const res = await fetchUpstream("events", { season: 2026 }, { fetchImpl, ifModifiedSince: 'W/"old"' });
    expect(res.notModified).toBe(false);
    expect(res.lastModified).toBe('W/"abc"');
    expect(seen?.get("authorization")).toBeNull();
    expect(seen?.get("if-none-match")).toBe('W/"old"');
    expect(seen?.get("user-agent")).toMatch(/QuickScout/);
  });

  it("304 vira notModified; 404 e 400 viram 'não encontrado'; 429 pausa", async () => {
    const respond = (status: number, headers: Record<string, string> = {}) => (async () => new Response(null, { status, headers })) as unknown as typeof fetch;
    expect((await fetchUpstream("events", { season: 2026 }, { fetchImpl: respond(304) })).notModified).toBe(true);
    await expect(fetchUpstream("eventDetail", { season: 2026, eventCode: "NOPE1" }, { fetchImpl: respond(404) })).rejects.toMatchObject({ status: 404 });
    await expect(fetchUpstream("events", { season: 2030 }, { fetchImpl: respond(400) })).rejects.toMatchObject({ status: 404 });
    await expect(fetchUpstream("events", { season: 2026 }, { fetchImpl: respond(429, { "retry-after": "30" }) })).rejects.toMatchObject({ state: "limite_atingido" });
    expect(upstreamState()).toBe("limite_atingido");
  });

  it("evento inexistente no GraphQL vira 404", async () => {
    const fetchImpl = (async () => new Response(JSON.stringify({ data: { eventByCode: null } }), { status: 200 })) as unknown as typeof fetch;
    await expect(fetchUpstream("eventRoster", { season: 2026, eventCode: "NOPE1" }, { fetchImpl })).rejects.toMatchObject({ status: 404 });
  });

  it("modo: real por padrão, simulado com ?demo=1, desligado por variável", () => {
    expect(dataMode()).toBe("live");
    expect(dataMode({ demo: true })).toBe("fixtures");
    process.env.QUICKSCOUT_ENABLED = "false";
    expect(dataMode()).toBe("disabled");
    delete process.env.QUICKSCOUT_ENABLED;
  });
});

/* ----------------------------------------------------- normalização */

describe("normalização dos dados do FTCScout", () => {
  it("evento: datas locais, fuso IANA, tipo e links", () => {
    const e = normalizeEvent(fsEventSchema.parse(EVENT), 2026);
    expect(e).toMatchObject({ code: "BRSPQ1", typeCode: "Qualifier", typeName: "Qualifier", typeLabel: "Qualificatória", stateProv: "SP", timezone: "America/Sao_Paulo", dateStart: "2026-12-12", website: "https://robostage.com.br/" });
    expect(e.startUtc).toBe("2026-12-12T03:00:00.000Z");
    expect(e.coordinates).toBeUndefined();
    expect(normalizeEvent(fsEventSchema.parse({ ...EVENT, type: "LeagueMeet" }), 2026).typeLabel).toBe("Reunião de liga");
    expect(fsEventListSchema.parse([EVENT, { bad: true }])).toHaveLength(1);
  });

  it("partidas: estações, chaves, placares e vencedor", () => {
    const ms = normalizeMatches(fsMatchListSchema.parse(MATCHES), adapterFor(2026));
    expect(ms.map((m) => m.key)).toEqual(["Q1", "Q2", "P1"]);
    const [q1, q2, p1] = ms;
    expect(q1.red.teams.map((t) => [t.team, t.station])).toEqual([[222, "Red1"], [111, "Red2"]]);
    expect(q1.red.score).toMatchObject({ total: 85, auto: 20, teleop: 60, foul: 5, noFoul: 80 });
    expect(q1.red.score.details?.find((d) => d.key === "autoTips")?.value).toBe(2);
    expect(q1).toMatchObject({ played: true, winner: "red", level: "qual", scheduledUtc: "2026-12-12T12:00:00.000Z" });
    expect(q2.played).toBe(false);
    expect(q2.red.score.total).toBeUndefined();
    expect(p1).toMatchObject({ level: "playoff", series: 1, number: 1, winner: "tie" });
  });

  it("ranking a partir das participações; sem estatística fica de fora", () => {
    const names = new Map([[111, "Alpha"]]);
    const rk = sortRankings(rankingsFromTeps(fsTepListSchema.parse(TEPS), names));
    expect(rk.map((r) => r.team)).toEqual([222, 111]);
    expect(rk[1]).toMatchObject({ rank: 2, teamName: "Alpha", rankingScore: 1.5, sortOrders: [1.5, 40, 10], wins: 1, losses: 1, qualAverage: 70, matchesPlayed: 2 });
  });

  it("alianças reconstruídas pelos papéis no playoff, numeradas pelo ranking do capitão", () => {
    const raw = fsMatchListSchema.parse(MATCHES);
    const ms = normalizeMatches(raw, adapterFor(2026));
    const rk = sortRankings(rankingsFromTeps(fsTepListSchema.parse(TEPS)));
    expect(alliancesFromMatches(ms, raw, rk)).toEqual([
      { number: 1, name: "Aliança 1", captain: 222, picks: [444] },
      { number: 2, name: "Aliança 2", captain: 111, picks: [333] },
    ]);
  });

  it("elenco GraphQL e premiações", () => {
    const roster = fsRosterSchema.parse(ROSTER);
    expect(roster.map(normalizeTeam)).toEqual([
      expect.objectContaining({ number: 111, name: "Alpha", city: "Campinas", school: "Escola A", rookieYear: 2019 }),
      expect.objectContaining({ number: 222, name: "Beta", school: undefined }),
    ]);
    // o formato guardado no cache (já achatado) passa de novo pelo schema
    expect(fsRosterSchema.parse(roster)).toEqual(roster);
    const aw = normalizeAwards(fsAwardListSchema.parse(AWARDS), new Map([[111, "Alpha"]]));
    expect(aw.map((a) => a.name)).toEqual(["Inspire Award", "Think Award", "Dean's List Finalist"]);
    expect(aw[0]).toMatchObject({ team: 111, teamName: "Alpha", series: 1, eventCode: "BRSPQ1" });
    expect(aw[2].person).toBe("Ana");
    expect(awardName("SomethingNew")).toBe("Something New");
    expect(normalizeTeam(fsTeamSchema.parse({ number: 7, name: "X", schoolName: "Y", sponsors: ["A", "B"], country: "Brazil", state: "SP", city: "Z", rookieYear: 2020, website: null })).fullName).toBe("A / B & Y");
  });
});

/* ------------------------------------------------- localização */

describe("base offline de cidades", () => {
  const near = (hit: { lat: number; lng: number } | undefined, lat: number, lng: number, tol = 0.5) =>
    !!hit && Math.abs(hit.lat - lat) < tol && Math.abs(hit.lng - lng) < tol;

  it("converte os nomes de país usados pela FIRST", () => {
    expect(countryCode("USA")).toBe("US");
    expect(countryCode("Brazil")).toBe("BR");
    expect(countryCode("Korea")).toBe("KR");
    expect(countryCode("Chinese Taipei")).toBe("TW");
    expect(countryCode("Türkiye")).toBe("TR");
    expect(countryCode("United Kingdom")).toBe("GB");
    expect(countryCode("Romania")).toBe("RO");
    expect(countryCode("Nowhere")).toBeUndefined();
    expect(foldPlace("St. Louis")).toBe("saint louis");
  });

  it("acha a cidade e desempata pelo estado", () => {
    expect(locateCity({ city: "São Paulo", stateProv: "SP", country: "Brazil" })).toMatchObject({ level: "city" });
    expect(near(locateCity({ city: "São Paulo", country: "Brazil" }), -23.55, -46.64)).toBe(true);
    expect(near(locateCity({ city: "Sao Paulo", country: "Brazil" }), -23.55, -46.64)).toBe(true);
    expect(near(locateCity({ city: "Houston", stateProv: "TX", country: "USA" }), 29.76, -95.36)).toBe(true);
    // Portland existe no Oregon e no Maine: o estado decide
    expect(near(locateCity({ city: "Portland", stateProv: "ME", country: "USA" }), 43.66, -70.26)).toBe(true);
    expect(near(locateCity({ city: "St. Louis", stateProv: "MO", country: "USA" }), 38.63, -90.2)).toBe(true);
    expect(near(locateCity({ city: "Bucharest", country: "Romania" }), 44.43, 26.1)).toBe(true);
  });

  it("sem a cidade, usa o estado ou o país (posição aproximada)", () => {
    expect(locateCity({ city: "Cidade Que Não Existe", stateProv: "TX", country: "USA" })).toMatchObject({ level: "state" });
    expect(locateCity({ city: "Cidade Que Não Existe", country: "Brazil" })).toMatchObject({ level: "country" });
    expect(locateCity({ city: "X", country: "Nowhere" })).toBeUndefined();
  });
});

/* -------------------------------------------------------- pipeline */

describe("pipeline completo", () => {
  beforeAll(async () => {
    process.env.QUICKSCOUT_GEOCODER = "none";
    await applySchema();
  });
  beforeEach(() => {
    resetSyncMemory();
    resetBreaker();
  });

  it("modo real (FTCScout simulado por fetch): pacote do evento e análises", async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: URL, init: RequestInit) => {
      const u = url.toString();
      calls.push(`${init.method} ${u}`);
      const body = u.endsWith("/graphql")
        ? ROSTER
        : u.endsWith("/BRSPQ1/matches")
          ? MATCHES
          : u.endsWith("/BRSPQ1/teams")
            ? TEPS
            : u.endsWith("/BRSPQ1/awards")
              ? AWARDS
              : u.endsWith("/events/2026/BRSPQ1")
                ? EVENT
                : null;
      return body ? new Response(JSON.stringify(body), { status: 200 }) : new Response("no", { status: 404 });
    }) as unknown as typeof fetch;
    const ctx: SyncContext = { mode: "live", now: Date.parse("2026-12-12T20:00:00Z"), fetchImpl };
    const b = await getEventBundle(2026, "BRSPQ1", ctx);
    expect(b.event.name).toBe("São Paulo Qualifier");
    expect(b.event.coordinates).toMatchObject({ source: "geocoded" });
    expect(b.teams.map((t) => t.number)).toEqual([111, 222, 555]);
    expect(b.rankings[0].teamName).toBe("Beta");
    expect(b.matches).toHaveLength(3);
    expect(b.alliances).toHaveLength(2);
    expect(b.awards[0].teamName).toBe("Alpha");
    expect(b.officialUrl).toBe("https://ftcscout.org/events/2026/BRSPQ1");
    expect(b.sync.mode).toBe("live");
    expect(
      calls.every((c) => {
        const [, rawUrl] = c.split(" ", 2);
        if (!rawUrl) return false;
        try {
          const parsed = new URL(rawUrl);
          return parsed.protocol === "https:" && parsed.host === "api.ftcscout.org";
        } catch {
          return false;
        }
      }),
    ).toBe(true);

    // segunda leitura: vem do cache, sem novas chamadas
    const before = calls.length;
    await getEventBundle(2026, "BRSPQ1", ctx);
    expect(calls.length).toBe(before);

    const { analytics } = await getEventAnalytics(2026, "BRSPQ1", ctx);
    expect(analytics.sampleMatches).toBeGreaterThan(0);
  });

  it("modo real: evento inexistente vira 404", async () => {
    const fetchImpl = (async () => new Response("no", { status: 404 })) as unknown as typeof fetch;
    await expect(getEventBundle(2026, "NOPE1", { mode: "live", now: Date.now(), fetchImpl })).rejects.toMatchObject({ status: 404 });
  });

  it("modo simulado: radar, evento ao vivo, perfil e pesquisa", async () => {
    const ctx: SyncContext = { mode: "fixtures", now: Date.now() };
    const list = await getSeasonEvents(2026, ctx);
    expect(list.events.length).toBeGreaterThan(10);
    expect(list.events.filter((e) => e.coordinates).length).toBeGreaterThan(10);
    // Recife não tem coordenada no simulado: vem da base offline de cidades.
    expect(list.events.find((e) => e.code === "BRPEQ")?.coordinates).toMatchObject({ source: "geocoded" });

    const b = await getEventBundle(2026, FIXTURE_LIVE_EVENT, ctx);
    expect(b.teams.length).toBe(24);
    expect(b.matches.some((m) => m.played)).toBe(true);
    expect(b.rankings.length).toBe(24);
    expect(b.teams[0].name).toMatch(/\[Simulado\]/);

    const ended = await getEventBundle(2026, "BRRJQ", ctx);
    expect(ended.alliances).toHaveLength(4);
    expect(ended.awards.some((a) => a.name === "Inspire Award")).toBe(true);

    const team = b.teams[0].number;
    const profile = await getTeamProfile(2026, team, ctx);
    expect(profile.team.number).toBe(team);
    expect(profile.events.some((e) => e.event.code === FIXTURE_LIVE_EVENT)).toBe(true);

    const found = await searchTeamsUpstream(2026, b.teams[0].name.split(" ")[0], ctx);
    expect(found.teams.length).toBeGreaterThan(0);
  });
});

import "server-only";

/**
 * DADOS SIMULADOS — nenhum destes eventos, equipes ou placares existe.
 *
 * Usados no modo demonstração (?demo=1), com QUICKSCOUT_FIXTURES=true e nos
 * testes. Geram respostas no MESMO formato da API do FTCScout (REST v1 e a
 * consulta GraphQL de elenco), então passam pela mesma validação e
 * normalização dos dados reais. Os nomes levam "[Simulado]"
 * e a interface mostra uma faixa de dados simulados.
 *
 * Determinísticos: mesma data → mesmos dados. As datas acompanham o dia de
 * hoje para sempre haver um evento em andamento, um encerrado e futuros.
 */
import { localDateIn, zonedLocalToUtc } from "../timezones";
import type { FetchResult, Operation, OperationParams } from "./ftcscout-client";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

type FxEvent = {
  code: string;
  name: string;
  /** Enum de tipo do FTCScout. */
  type: string;
  city: string;
  state: string;
  country: string;
  iana: string;
  lat?: number;
  lng?: number;
  /** dias em relação a hoje (local do evento) */
  startOffset: number;
  days: number;
  teams: number;
  live?: boolean;
};

const EVENTS: FxEvent[] = [
  { code: "BRSPLIVE", name: "[Simulado] Qualificatória São Paulo", type: "Qualifier", city: "São Paulo", state: "SP", country: "Brazil", iana: "America/Sao_Paulo", lat: -23.5614, lng: -46.6559, startOffset: 0, days: 1, teams: 24, live: true },
  { code: "BRRJQ", name: "[Simulado] Qualificatória Rio de Janeiro", type: "Qualifier", city: "Rio de Janeiro", state: "RJ", country: "Brazil", iana: "America/Sao_Paulo", lat: -22.9122, lng: -43.2302, startOffset: -10, days: 2, teams: 20 },
  { code: "BRDFQ", name: "[Simulado] Qualificatória Brasília", type: "Qualifier", city: "Brasília", state: "DF", country: "Brazil", iana: "America/Sao_Paulo", lat: -15.7939, lng: -47.8828, startOffset: 1, days: 1, teams: 16 },
  { code: "BRPRLT", name: "[Simulado] Torneio de Liga Paraná", type: "LeagueTournament", city: "Curitiba", state: "PR", country: "Brazil", iana: "America/Sao_Paulo", lat: -25.4284, lng: -49.2733, startOffset: 20, days: 1, teams: 14 },
  { code: "BRPEQ", name: "[Simulado] Qualificatória Recife (sem localização)", type: "Qualifier", city: "Recife", state: "PE", country: "Brazil", iana: "America/Recife", startOffset: 45, days: 1, teams: 12 },
  { code: "BRCMP", name: "[Simulado] Campeonato Brasil", type: "Championship", city: "São Paulo", state: "SP", country: "Brazil", iana: "America/Sao_Paulo", lat: -23.5505, lng: -46.6333, startOffset: 70, days: 3, teams: 32 },
  { code: "USCALAS", name: "[Simulado] Los Angeles Qualifier", type: "Qualifier", city: "Los Angeles", state: "CA", country: "USA", iana: "America/Los_Angeles", lat: 34.0522, lng: -118.2437, startOffset: -5, days: 1, teams: 18 },
  { code: "USTXHOU", name: "[Simulado] Houston League Tournament", type: "LeagueTournament", city: "Houston", state: "TX", country: "USA", iana: "America/Chicago", lat: 29.7604, lng: -95.3698, startOffset: 3, days: 1, teams: 16 },
  { code: "MXMTYQ", name: "[Simulado] Monterrey Qualifier", type: "Qualifier", city: "Monterrey", state: "NL", country: "Mexico", iana: "America/Mexico_City", lat: 25.6866, lng: -100.3161, startOffset: -20, days: 1, teams: 16 },
  { code: "ROCMP", name: "[Simulado] Romania National Championship", type: "Championship", city: "Bucharest", state: "B", country: "Romania", iana: "Europe/Bucharest", lat: 44.4268, lng: 26.1025, startOffset: 15, days: 2, teams: 28 },
  { code: "GBLONQ", name: "[Simulado] London Qualifier", type: "Qualifier", city: "London", state: "ENG", country: "United Kingdom", iana: "Europe/London", lat: 51.5072, lng: -0.1276, startOffset: 9, days: 1, teams: 14 },
  { code: "AUSYDQ", name: "[Simulado] Sydney Qualifier", type: "Qualifier", city: "Sydney", state: "NSW", country: "Australia", iana: "Australia/Sydney", lat: -33.8688, lng: 151.2093, startOffset: -2, days: 1, teams: 12 },
  { code: "CATORQ", name: "[Simulado] Toronto Qualifier - CANCELED", type: "Qualifier", city: "Toronto", state: "ON", country: "Canada", iana: "America/Toronto", lat: 43.6532, lng: -79.3832, startOffset: 12, days: 1, teams: 0 },
  { code: "CNSHAQ", name: "[Simulado] Shanghai Qualifier", type: "Qualifier", city: "Shanghai", state: "SH", country: "China", iana: "Asia/Shanghai", lat: 31.2304, lng: 121.4737, startOffset: 25, days: 2, teams: 20 },
  { code: "BRMGSCR", name: "[Simulado] Scrimmage Belo Horizonte", type: "Scrimmage", city: "Belo Horizonte", state: "MG", country: "Brazil", iana: "America/Sao_Paulo", lat: -19.9167, lng: -43.9345, startOffset: 6, days: 1, teams: 10 },
];

const PREFIX = ["Robo", "Mecha", "Byte", "Gear", "Volt", "Nexus", "Titan", "Pixel", "Quantum", "Orbit", "Iron", "Spark"];
const SUFFIX = ["Bots", "Lions", "Makers", "Squad", "Force", "Crew", "Labs", "Hive", "Rangers", "Wolves"];
const CITIES: [string, string, string][] = [
  ["São Paulo", "SP", "Brazil"], ["Campinas", "SP", "Brazil"], ["Rio de Janeiro", "RJ", "Brazil"], ["Niterói", "RJ", "Brazil"],
  ["Brasília", "DF", "Brazil"], ["Curitiba", "PR", "Brazil"], ["Recife", "PE", "Brazil"], ["Belo Horizonte", "MG", "Brazil"],
  ["Los Angeles", "CA", "USA"], ["Houston", "TX", "USA"], ["Monterrey", "NL", "Mexico"], ["Bucharest", "B", "Romania"],
];

type FxTeam = { number: number; name: string; city: string; state: string; country: string; rookie: number; auto: number; teleop: number; endgame: number; noise: number };

const TEAM_POOL: FxTeam[] = (() => {
  const r = rng(2026);
  return Array.from({ length: 140 }, (_, i) => {
    const [city, state, country] = CITIES[Math.floor(r() * CITIES.length)];
    return {
      number: 10000 + Math.floor(r() * 900) * 30 + i,
      name: `${PREFIX[Math.floor(r() * PREFIX.length)]} ${SUFFIX[Math.floor(r() * SUFFIX.length)]} [Simulado]`,
      city,
      state,
      country,
      rookie: 2015 + Math.floor(r() * 11),
      auto: Math.max(0, 14 + gauss(r) * 7),
      teleop: Math.max(2, 34 + gauss(r) * 14),
      endgame: Math.max(0, 10 + gauss(r) * 5),
      noise: 4 + r() * 10,
    };
  });
})();

function eventTeams(e: FxEvent): FxTeam[] {
  const r = rng(hash(e.code));
  const pool = [...TEAM_POOL];
  const out: FxTeam[] = [];
  while (out.length < e.teams && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out.sort((a, b) => a.number - b.number);
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function eventDates(e: FxEvent, now: number, season: number) {
  const shiftYears = season < 2026 ? 2026 - season : 0;
  const base = now - shiftYears * 365 * 86400_000;
  const start = localDateIn(new Date(base + e.startOffset * 86400_000), e.iana);
  const end = localDateIn(new Date(base + (e.startOffset + e.days - 1) * 86400_000), e.iana);
  return { start, end, past: shiftYears > 0 };
}

function rawEvent(e: FxEvent, now: number, season: number) {
  const d = eventDates(e, now, season);
  return {
    season,
    code: e.code,
    divisionCode: null,
    name: e.name,
    remote: false,
    hybrid: false,
    fieldCount: 2,
    published: true,
    type: e.type,
    regionCode: e.country === "Brazil" ? "BR" : e.country.slice(0, 2).toUpperCase(),
    leagueCode: null,
    districtCode: null,
    venue: `Arena simulada de ${e.city}`,
    address: "Endereço simulado",
    country: e.country,
    state: e.state,
    city: e.city,
    website: null,
    liveStreamURL: null,
    webcasts: [],
    timezone: e.iana,
    start: d.start,
    end: d.end,
    modifiedRules: false,
  };
}

type Sim = {
  matches: unknown[];
  teps: unknown[];
  awards: unknown[];
};

type Side = { auto: number; teleop: number; endgame: number; committed: number };

/** Placar de uma aliança no formato do FTCScout. */
function scoreSide(own: Side, opp: Side) {
  const np = own.auto + own.teleop + own.endgame;
  return {
    autoPoints: own.auto,
    dcPoints: own.teleop + own.endgame,
    dcParkPoints: own.endgame,
    penaltyPointsCommitted: own.committed,
    penaltyPointsByOpp: opp.committed,
    totalPointsNp: np,
    totalPoints: np + opp.committed,
  };
}

const ROLES = ["Captain", "FirstPick", "SecondPick"] as const;
const STATIONS = ["One", "Two"] as const;
const tmp = (t: FxTeam, alliance: "Red" | "Blue", i: number) => ({
  teamNumber: t.number,
  alliance,
  station: STATIONS[i] ?? "NotOnField",
  allianceRole: ROLES[i] ?? "SecondPick",
  surrogate: false,
  noShow: false,
  dq: false,
  onField: true,
});

/** Partidas, participações (com ranking) e premiações simuladas de um evento. */
function simulate(e: FxEvent, now: number, season: number): Sim {
  const teams = eventTeams(e);
  const d = eventDates(e, now, season);
  const startUtc = zonedLocalToUtc(`${d.start}T09:00:00`, e.iana)!.getTime();
  const r = rng(hash(`${e.code}:${season}`));
  const roster = teams.map((t) => ({ season, eventCode: e.code, teamNumber: t.number, isRemote: false, stats: null }));
  const empty: Sim = { matches: [], teps: roster, awards: [] };
  const ended = d.past || e.startOffset + e.days - 1 < 0;
  if (!teams.length || (!e.live && !ended)) return empty;

  // Evento ao vivo: a agenda começou há ~2 h, uma partida a cada 7 minutos.
  const firstMatch = e.live ? Math.floor((now - 2 * 3600_000) / 300_000) * 300_000 : startUtc;
  const perTeam = 5;
  const count = Math.ceil((teams.length * perTeam) / 4);
  const order: FxTeam[] = [];
  while (order.length < count * 4) {
    const round = [...teams].sort(() => r() - 0.5);
    order.push(...round);
  }
  const strength = (t: FxTeam, k: "auto" | "teleop" | "endgame") => Math.max(0, t[k] + gauss(r) * t.noise * (k === "teleop" ? 0.6 : 0.25));
  const sideScore = (ts: FxTeam[]): Side => {
    const auto = Math.round(ts.reduce((s, t) => s + strength(t, "auto"), 0));
    const teleop = Math.round(ts.reduce((s, t) => s + strength(t, "teleop"), 0));
    const endgame = Math.round(ts.reduce((s, t) => s + strength(t, "endgame"), 0));
    const committed = r() < 0.3 ? (r() < 0.8 ? 5 : 20) : 0;
    return { auto, teleop, endgame, committed };
  };
  const iso = (t: number) => new Date(t).toISOString();

  const rp = new Map<number, { rp: number; w: number; l: number; t: number; played: number; pts: number }>();
  for (const t of teams) rp.set(t.number, { rp: 0, w: 0, l: 0, t: 0, played: 0, pts: 0 });
  const matches: unknown[] = [];
  for (let i = 0; i < count; i++) {
    const four = order.slice(i * 4, i * 4 + 4);
    const startTime = firstMatch + i * 7 * 60_000;
    const played = startTime + 3 * 60_000 < now;
    const red = four.slice(0, 2);
    const blue = four.slice(2, 4);
    const base = {
      eventSeason: season,
      eventCode: e.code,
      id: i + 1,
      tournamentLevel: "Quals",
      series: 0,
      scheduledStartTime: iso(startTime),
      teams: [...red.map((t, k) => tmp(t, "Red", k)), ...blue.map((t, k) => tmp(t, "Blue", k))],
    };
    if (!played) {
      matches.push({ ...base, hasBeenPlayed: false, actualStartTime: null, postResultTime: null, scores: null });
      continue;
    }
    const rs = sideScore(red);
    const bs = sideScore(blue);
    const redScore = scoreSide(rs, bs);
    const blueScore = scoreSide(bs, rs);
    matches.push({
      ...base,
      hasBeenPlayed: true,
      actualStartTime: iso(startTime + 60_000),
      postResultTime: iso(startTime + 3 * 60_000),
      scores: { season, eventCode: e.code, matchId: i + 1, red: redScore, blue: blueScore },
    });
    for (const [side, final, other] of [[red, redScore.totalPoints, blueScore.totalPoints], [blue, blueScore.totalPoints, redScore.totalPoints]] as const) {
      for (const t of side) {
        const st = rp.get(t.number)!;
        st.played++;
        st.pts += final;
        if (final > other) {
          st.w++;
          st.rp += 3;
        } else if (final === other) {
          st.t++;
          st.rp += 1;
        } else st.l++;
      }
    }
  }

  const ranked = [...rp.entries()]
    .map(([team, st]) => ({ team, ...st, rs: st.played ? st.rp / st.played : 0, avg: st.played ? st.pts / st.played : 0 }))
    .sort((a, b) => b.rs - a.rs || b.avg - a.avg || a.team - b.team);
  const anyPlayed = ranked.some((x) => x.played > 0);
  const teps = anyPlayed
    ? ranked.map((x, i) => ({
        season,
        eventCode: e.code,
        teamNumber: x.team,
        isRemote: false,
        stats: { rank: i + 1, rp: round2(x.rs), tb1: round2(x.avg), tb2: 0, wins: x.w, losses: x.l, ties: x.t, dqs: 0, qualMatchesPlayed: x.played, avg: { totalPoints: round2(x.avg) } },
      }))
    : roster;

  const sim: Sim = { matches, teps, awards: [] };
  if (!ended) return sim;

  // Encerrado: alianças, playoffs simples e premiações (simulados).
  const free = ranked.map((x) => teams.find((t) => t.number === x.team)!);
  const total = (t: FxTeam) => t.auto + t.teleop + t.endgame;
  const alliances: { number: number; captain: FxTeam; pick: FxTeam }[] = [];
  for (let n = 1; n <= 4 && free.length >= 2; n++) {
    const captain = free.shift()!;
    const pick = [...free].sort((a, b) => total(b) - total(a))[0];
    free.splice(free.indexOf(pick), 1);
    alliances.push({ number: n, captain, pick });
  }
  let seq = 0;
  const playSeries = (series: number, a: (typeof alliances)[number], b: (typeof alliances)[number]) => {
    seq++;
    const rs = sideScore([a.captain, a.pick]);
    const bs = sideScore([b.captain, b.pick]);
    const redScore = scoreSide(rs, bs);
    const blueScore = scoreSide(bs, rs);
    const t = startUtc + (6 + seq * 0.25) * 3600_000;
    const id = 20000 + series * 1000 + 1;
    matches.push({
      eventSeason: season,
      eventCode: e.code,
      id,
      tournamentLevel: "DoubleElim",
      series,
      hasBeenPlayed: true,
      scheduledStartTime: iso(t),
      actualStartTime: iso(t + 60_000),
      postResultTime: iso(t + 180_000),
      scores: { season, eventCode: e.code, matchId: id, red: redScore, blue: blueScore },
      teams: [tmp(a.captain, "Red", 0), tmp(a.pick, "Red", 1), tmp(b.captain, "Blue", 0), tmp(b.pick, "Blue", 1)],
    });
    return redScore.totalPoints >= blueScore.totalPoints ? a : b;
  };
  let champion: (typeof alliances)[number] | undefined;
  let finalist: (typeof alliances)[number] | undefined;
  if (alliances.length === 4) {
    const w1 = playSeries(1, alliances[0], alliances[3]);
    const w2 = playSeries(2, alliances[1], alliances[2]);
    champion = playSeries(3, w1, w2);
    finalist = champion === w1 ? w2 : w1;
  }
  const pickTeam = (k: number) => teams[Math.floor(rng(hash(e.code) + k)() * teams.length)];
  const award = (type: string, placement: number, t?: FxTeam) => ({ season, eventCode: e.code, teamNumber: t?.number ?? 0, type, placement, divisionName: null, personName: null });
  sim.awards = [
    award("Inspire", 1, pickTeam(1)),
    award("Inspire", 2, pickTeam(2)),
    award("Think", 1, pickTeam(3)),
    award("Connect", 1, pickTeam(4)),
    award("Innovate", 1, pickTeam(5)),
    ...(champion ? [award("Winner", 1, champion.captain), award("Winner", 2, champion.pick)] : []),
    ...(finalist ? [award("Finalist", 1, finalist.captain), award("Finalist", 2, finalist.pick)] : []),
  ];
  return sim;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function teamRaw(t: FxTeam) {
  return { number: t.number, name: t.name, schoolName: "Escola simulada", sponsors: ["Patrocinador simulado"], country: t.country, state: t.state, city: t.city, rookieYear: t.rookie, website: null };
}

/** Coordenadas das cidades simuladas (no modo real, vêm da geocodificação). */
export const FIXTURE_COORDINATES: Map<string, { lat: number; lng: number }> = new Map(
  EVENTS.filter((e) => e.lat !== undefined && e.lng !== undefined).map((e) => [[e.city, e.state, e.country].map((x) => x.trim().toLowerCase()).join("|"), { lat: e.lat!, lng: e.lng! }]),
);

function lastModified(now: number) {
  // muda a cada 5 minutos (simula publicação de novos resultados)
  return new Date(Math.floor(now / 300_000) * 300_000).toUTCString();
}

/** Responde uma operação da allowlist com dados simulados. */
export function fixtureFetch(op: Operation, p: OperationParams, opts: { now?: number; ifModifiedSince?: string } = {}): FetchResult {
  const now = opts.now ?? Date.now();
  const lm = lastModified(now);
  if (opts.ifModifiedSince && opts.ifModifiedSince === lm) return { notModified: true, lastModified: lm };
  const season = p.season;
  const ev = p.eventCode ? EVENTS.find((e) => e.code === p.eventCode) : undefined;
  const ok = (data: unknown): FetchResult => ({ notModified: false, data, lastModified: lm });
  const notFound = () => {
    throw Object.assign(new Error("Não encontrado"), { fixtureNotFound: true });
  };
  const teamEvents = (n: number | undefined) => EVENTS.filter((e) => eventTeams(e).some((t) => t.number === n));

  switch (op) {
    case "events":
      return ok(EVENTS.map((e) => rawEvent(e, now, season)));
    case "eventDetail":
      if (!ev) return notFound();
      return ok(rawEvent(ev, now, season));
    case "eventTeams":
      if (!ev) return ok([]);
      return ok(simulate(ev, now, season).teps);
    case "eventRoster":
      if (!ev) return ok({ data: { eventByCode: null } });
      return ok({ data: { eventByCode: { teams: eventTeams(ev).map((t) => ({ teamNumber: t.number, team: { number: t.number, name: t.name, schoolName: "Escola simulada", rookieYear: t.rookie, location: { city: t.city, state: t.state, country: t.country } } })) } } });
    case "eventMatches":
      if (!ev) return notFound();
      return ok(simulate(ev, now, season).matches);
    case "eventAwards":
      if (!ev) return ok([]);
      return ok(simulate(ev, now, season).awards);
    case "team": {
      const t = TEAM_POOL.find((x) => x.number === p.teamNumber);
      return t ? ok(teamRaw(t)) : notFound();
    }
    case "teamEvents":
      return ok(teamEvents(p.teamNumber).flatMap((e) => (simulate(e, now, season).teps as { teamNumber: number }[]).filter((x) => x.teamNumber === p.teamNumber)));
    case "teamAwards":
      return ok(EVENTS.flatMap((e) => (simulate(e, now, season).awards as { teamNumber?: number }[]).filter((a) => a.teamNumber === p.teamNumber)));
    case "teamSearch": {
      const q = (p.query ?? "").toLowerCase();
      return ok(TEAM_POOL.filter((t) => t.name.toLowerCase().includes(q)).slice(0, 10).map(teamRaw));
    }
  }
}

export const FIXTURE_EVENT_CODES = EVENTS.map((e) => e.code);
export const FIXTURE_LIVE_EVENT = EVENTS.find((e) => e.live)!.code;

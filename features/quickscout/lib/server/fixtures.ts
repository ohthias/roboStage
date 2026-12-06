import "server-only";

/**
 * DADOS SIMULADOS — nenhum destes eventos, equipes ou placares existe.
 *
 * Usados no desenvolvimento, nos previews, no modo demonstração (?demo=1) e
 * nos testes, enquanto a integração pública com a FIRST não é autorizada.
 * Geram respostas no MESMO formato da FTC Events API v2.0, então passam pela
 * mesma validação e normalização dos dados reais. Os nomes levam "[Simulado]"
 * e a interface mostra uma faixa de dados simulados.
 *
 * Determinísticos: mesma data → mesmos dados. As datas acompanham o dia de
 * hoje para sempre haver um evento em andamento, um encerrado e futuros.
 */
import { localDateIn, zonedLocalToUtc } from "../timezones";
import type { FetchResult, Operation, OperationParams } from "./first-client";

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
  type: string;
  typeName: string;
  city: string;
  state: string;
  country: string;
  tz: string;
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
  { code: "BRSPLIVE", name: "[Simulado] Qualificatória São Paulo", type: "2", typeName: "Qualifier", city: "São Paulo", state: "SP", country: "Brazil", tz: "E. South America Standard Time", iana: "America/Sao_Paulo", lat: -23.5614, lng: -46.6559, startOffset: 0, days: 1, teams: 24, live: true },
  { code: "BRRJQ", name: "[Simulado] Qualificatória Rio de Janeiro", type: "2", typeName: "Qualifier", city: "Rio de Janeiro", state: "RJ", country: "Brazil", tz: "E. South America Standard Time", iana: "America/Sao_Paulo", lat: -22.9122, lng: -43.2302, startOffset: -10, days: 2, teams: 20 },
  { code: "BRDFQ", name: "[Simulado] Qualificatória Brasília", type: "2", typeName: "Qualifier", city: "Brasília", state: "DF", country: "Brazil", tz: "E. South America Standard Time", iana: "America/Sao_Paulo", lat: -15.7939, lng: -47.8828, startOffset: 1, days: 1, teams: 16 },
  { code: "BRPRLT", name: "[Simulado] Torneio de Liga Paraná", type: "3", typeName: "League Tournament", city: "Curitiba", state: "PR", country: "Brazil", tz: "E. South America Standard Time", iana: "America/Sao_Paulo", lat: -25.4284, lng: -49.2733, startOffset: 20, days: 1, teams: 14 },
  { code: "BRPEQ", name: "[Simulado] Qualificatória Recife (sem localização)", type: "2", typeName: "Qualifier", city: "Recife", state: "PE", country: "Brazil", tz: "SA Eastern Standard Time", iana: "America/Recife", startOffset: 45, days: 1, teams: 12 },
  { code: "BRCMP", name: "[Simulado] Campeonato Brasil", type: "4", typeName: "Championship", city: "São Paulo", state: "SP", country: "Brazil", tz: "E. South America Standard Time", iana: "America/Sao_Paulo", lat: -23.5505, lng: -46.6333, startOffset: 70, days: 3, teams: 32 },
  { code: "USCALAS", name: "[Simulado] Los Angeles Qualifier", type: "2", typeName: "Qualifier", city: "Los Angeles", state: "CA", country: "USA", tz: "Pacific Standard Time", iana: "America/Los_Angeles", lat: 34.0522, lng: -118.2437, startOffset: -5, days: 1, teams: 18 },
  { code: "USTXHOU", name: "[Simulado] Houston League Tournament", type: "3", typeName: "League Tournament", city: "Houston", state: "TX", country: "USA", tz: "Central Standard Time", iana: "America/Chicago", lat: 29.7604, lng: -95.3698, startOffset: 3, days: 1, teams: 16 },
  { code: "MXMTYQ", name: "[Simulado] Monterrey Qualifier", type: "2", typeName: "Qualifier", city: "Monterrey", state: "NL", country: "Mexico", tz: "Central Standard Time (Mexico)", iana: "America/Mexico_City", lat: 25.6866, lng: -100.3161, startOffset: -20, days: 1, teams: 16 },
  { code: "ROCMP", name: "[Simulado] Romania National Championship", type: "4", typeName: "Championship", city: "Bucharest", state: "B", country: "Romania", tz: "GTB Standard Time", iana: "Europe/Bucharest", lat: 44.4268, lng: 26.1025, startOffset: 15, days: 2, teams: 28 },
  { code: "GBLONQ", name: "[Simulado] London Qualifier", type: "2", typeName: "Qualifier", city: "London", state: "ENG", country: "United Kingdom", tz: "GMT Standard Time", iana: "Europe/London", lat: 51.5072, lng: -0.1276, startOffset: 9, days: 1, teams: 14 },
  { code: "AUSYDQ", name: "[Simulado] Sydney Qualifier", type: "2", typeName: "Qualifier", city: "Sydney", state: "NSW", country: "Australia", tz: "AUS Eastern Standard Time", iana: "Australia/Sydney", lat: -33.8688, lng: 151.2093, startOffset: -2, days: 1, teams: 12 },
  { code: "CATORQ", name: "[Simulado] Toronto Qualifier - CANCELED", type: "2", typeName: "Qualifier", city: "Toronto", state: "ON", country: "Canada", tz: "Eastern Standard Time", iana: "America/Toronto", lat: 43.6532, lng: -79.3832, startOffset: 12, days: 1, teams: 0 },
  { code: "CNSHAQ", name: "[Simulado] Shanghai Qualifier", type: "2", typeName: "Qualifier", city: "Shanghai", state: "SH", country: "China", tz: "China Standard Time", iana: "Asia/Shanghai", lat: 31.2304, lng: 121.4737, startOffset: 25, days: 2, teams: 20 },
  { code: "BRMGSCR", name: "[Simulado] Scrimmage Belo Horizonte", type: "0", typeName: "Scrimmage", city: "Belo Horizonte", state: "MG", country: "Brazil", tz: "E. South America Standard Time", iana: "America/Sao_Paulo", lat: -19.9167, lng: -43.9345, startOffset: 6, days: 1, teams: 10 },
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

const pad = (n: number) => String(n).padStart(2, "0");
function localIso(date: Date, tz: string) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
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
    eventId: `fx-${e.code}`,
    code: e.code,
    divisionCode: null,
    name: e.name,
    remote: false,
    hybrid: false,
    fieldCount: 2,
    published: true,
    type: e.type,
    typeName: e.typeName,
    regionCode: e.country === "Brazil" ? "BR" : e.country.slice(0, 2).toUpperCase(),
    leagueCode: null,
    districtCode: null,
    venue: `Arena simulada de ${e.city}`,
    address: "Endereço simulado",
    city: e.city,
    stateprov: e.state,
    country: e.country,
    website: "",
    liveStreamUrl: "",
    coordinates: e.lat !== undefined && e.lng !== undefined ? { x: e.lng, y: e.lat } : null,
    webcasts: [],
    timezone: e.tz,
    dateStart: `${d.start}T00:00:00`,
    dateEnd: `${d.end}T00:00:00`,
  };
}

type Sim = {
  schedule: Record<"qual" | "playoff", unknown[]>;
  scores: Record<"qual" | "playoff", unknown[]>;
  rankings: unknown[];
  alliances: unknown[];
  awards: unknown[];
  advancement: unknown;
};

/** Agenda e resultados simulados de um evento. */
function simulate(e: FxEvent, now: number, season: number): Sim {
  const teams = eventTeams(e);
  const d = eventDates(e, now, season);
  const startUtc = zonedLocalToUtc(`${d.start}T09:00:00`, e.iana)!.getTime();
  const r = rng(hash(`${e.code}:${season}`));
  const empty: Sim = { schedule: { qual: [], playoff: [] }, scores: { qual: [], playoff: [] }, rankings: [], alliances: [], awards: [], advancement: {} };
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
  const sideScore = (ts: FxTeam[]) => {
    const auto = Math.round(ts.reduce((s, t) => s + strength(t, "auto"), 0));
    const teleop = Math.round(ts.reduce((s, t) => s + strength(t, "teleop"), 0));
    const endgame = Math.round(ts.reduce((s, t) => s + strength(t, "endgame"), 0));
    const committed = r() < 0.3 ? (r() < 0.8 ? 5 : 20) : 0;
    return { auto, teleop, endgame, committed };
  };

  const rp = new Map<number, { rp: number; w: number; l: number; t: number; played: number; pts: number }>();
  for (const t of teams) rp.set(t.number, { rp: 0, w: 0, l: 0, t: 0, played: 0, pts: 0 });
  const quals: unknown[] = [];
  const qualScores: unknown[] = [];
  for (let i = 0; i < count; i++) {
    const four = order.slice(i * 4, i * 4 + 4);
    const startTime = firstMatch + i * 7 * 60_000;
    const played = startTime + 3 * 60_000 < now;
    const red = four.slice(0, 2);
    const blue = four.slice(2, 4);
    const base = {
      description: `Qualification ${i + 1}`,
      field: String((i % 2) + 1),
      tournamentLevel: "QUALIFICATION",
      series: 0,
      matchNumber: i + 1,
      startTime: localIso(new Date(startTime), e.iana),
      teams: [...red.map((t, k) => ({ teamNumber: t.number, station: `Red${k + 1}`, surrogate: false, noShow: false, dq: false, onField: true })), ...blue.map((t, k) => ({ teamNumber: t.number, station: `Blue${k + 1}`, surrogate: false, noShow: false, dq: false, onField: true }))],
    };
    if (!played) {
      quals.push({ ...base, actualStartTime: null, postResultTime: null, scoreRedFinal: null, scoreRedFoul: null, scoreRedAuto: null, scoreBlueFinal: null, scoreBlueFoul: null, scoreBlueAuto: null, redWins: false, blueWins: false });
      continue;
    }
    const rs = sideScore(red);
    const bs = sideScore(blue);
    const redFinal = rs.auto + rs.teleop + rs.endgame + bs.committed;
    const blueFinal = bs.auto + bs.teleop + bs.endgame + rs.committed;
    quals.push({
      ...base,
      actualStartTime: localIso(new Date(startTime + 60_000), e.iana),
      postResultTime: localIso(new Date(startTime + 3 * 60_000), e.iana),
      scoreRedFinal: redFinal,
      scoreRedFoul: bs.committed,
      scoreRedAuto: rs.auto,
      scoreBlueFinal: blueFinal,
      scoreBlueFoul: rs.committed,
      scoreBlueAuto: bs.auto,
      redWins: redFinal > blueFinal,
      blueWins: blueFinal > redFinal,
    });
    qualScores.push({
      matchLevel: "QUALIFICATION",
      matchSeries: 0,
      matchNumber: i + 1,
      alliances: [
        { alliance: "Red", team: 0, autoPoints: rs.auto, dcPoints: rs.teleop, endgamePoints: rs.endgame, penaltyPointsCommitted: rs.committed, prePenaltyTotal: rs.auto + rs.teleop + rs.endgame, totalPoints: redFinal },
        { alliance: "Blue", team: 0, autoPoints: bs.auto, dcPoints: bs.teleop, endgamePoints: bs.endgame, penaltyPointsCommitted: bs.committed, prePenaltyTotal: bs.auto + bs.teleop + bs.endgame, totalPoints: blueFinal },
      ],
    });
    for (const [side, final, other] of [[red, redFinal, blueFinal], [blue, blueFinal, redFinal]] as const) {
      for (const t of side) {
        const s = rp.get(t.number)!;
        s.played++;
        s.pts += final;
        if (final > other) {
          s.w++;
          s.rp += 3;
        } else if (final === other) {
          s.t++;
          s.rp += 1;
        } else s.l++;
      }
    }
  }

  const ranked = [...rp.entries()]
    .map(([team, s]) => ({ team, ...s, rs: s.played ? s.rp / s.played : 0, avg: s.played ? s.pts / s.played : 0 }))
    .sort((a, b) => b.rs - a.rs || b.avg - a.avg || a.team - b.team);
  const anyPlayed = ranked.some((x) => x.played > 0);
  const rankings = anyPlayed
    ? ranked.map((x, i) => {
        const t = teams.find((tt) => tt.number === x.team)!;
        return { rank: i + 1, teamNumber: x.team, displayTeamNumber: String(x.team), teamName: t.name, sortOrder1: round2(x.rs), sortOrder2: round2(x.avg), sortOrder3: 0, sortOrder4: 0, sortOrder5: 0, sortOrder6: 0, wins: x.w, losses: x.l, ties: x.t, qualAverage: round2(x.avg), dq: 0, matchesPlayed: x.played, matchesCounted: x.played };
      })
    : [];

  const sim: Sim = { ...empty, schedule: { qual: quals, playoff: [] }, scores: { qual: qualScores, playoff: [] }, rankings };
  if (!ended) return sim;

  // Encerrado: seleção de alianças, playoffs simples e premiações (simulados).
  const free = ranked.map((x) => teams.find((t) => t.number === x.team)!);
  const total = (t: FxTeam) => t.auto + t.teleop + t.endgame;
  const alliances: { number: number; captain: FxTeam; pick: FxTeam }[] = [];
  for (let n = 1; n <= 4 && free.length >= 2; n++) {
    const captain = free.shift()!;
    const pick = [...free].sort((a, b) => total(b) - total(a))[0];
    free.splice(free.indexOf(pick), 1);
    alliances.push({ number: n, captain, pick });
  }
  sim.alliances = alliances.map((a) => ({ number: a.number, name: `Alliance ${a.number}`, captain: a.captain.number, captainDisplay: String(a.captain.number), round1: a.pick.number, round1Display: String(a.pick.number), round2: null, round3: null, backup: null, backupReplaced: null }));
  const playoffs: unknown[] = [];
  const playoffScores: unknown[] = [];
  let seq = 0;
  const playSeries = (series: number, a: (typeof alliances)[number], b: (typeof alliances)[number]) => {
    seq++;
    const rs = sideScore([a.captain, a.pick]);
    const bs = sideScore([b.captain, b.pick]);
    const redFinal = rs.auto + rs.teleop + rs.endgame + bs.committed;
    const blueFinal = bs.auto + bs.teleop + bs.endgame + rs.committed;
    const t = startUtc + (6 + seq * 0.25) * 3600_000;
    playoffs.push({
      description: `Playoff ${series}-1`,
      field: "1",
      tournamentLevel: "PLAYOFF",
      series,
      matchNumber: 1,
      startTime: localIso(new Date(t), e.iana),
      actualStartTime: localIso(new Date(t + 60_000), e.iana),
      postResultTime: localIso(new Date(t + 180_000), e.iana),
      scoreRedFinal: redFinal,
      scoreRedFoul: bs.committed,
      scoreRedAuto: rs.auto,
      scoreBlueFinal: blueFinal,
      scoreBlueFoul: rs.committed,
      scoreBlueAuto: bs.auto,
      redWins: redFinal >= blueFinal,
      blueWins: blueFinal > redFinal,
      teams: [
        { teamNumber: a.captain.number, station: "Red1", surrogate: false, noShow: false, dq: false, onField: true },
        { teamNumber: a.pick.number, station: "Red2", surrogate: false, noShow: false, dq: false, onField: true },
        { teamNumber: b.captain.number, station: "Blue1", surrogate: false, noShow: false, dq: false, onField: true },
        { teamNumber: b.pick.number, station: "Blue2", surrogate: false, noShow: false, dq: false, onField: true },
      ],
    });
    playoffScores.push({
      matchLevel: "PLAYOFF",
      matchSeries: series,
      matchNumber: 1,
      alliances: [
        { alliance: "Red", autoPoints: rs.auto, dcPoints: rs.teleop, endgamePoints: rs.endgame, penaltyPointsCommitted: rs.committed, prePenaltyTotal: rs.auto + rs.teleop + rs.endgame, totalPoints: redFinal },
        { alliance: "Blue", autoPoints: bs.auto, dcPoints: bs.teleop, endgamePoints: bs.endgame, penaltyPointsCommitted: bs.committed, prePenaltyTotal: bs.auto + bs.teleop + bs.endgame, totalPoints: blueFinal },
      ],
    });
    return redFinal >= blueFinal ? a : b;
  };
  let champion: (typeof alliances)[number] | undefined;
  let finalist: (typeof alliances)[number] | undefined;
  if (alliances.length === 4) {
    const w1 = playSeries(1, alliances[0], alliances[3]);
    const w2 = playSeries(2, alliances[1], alliances[2]);
    champion = playSeries(3, w1, w2);
    finalist = champion === w1 ? w2 : w1;
  }
  sim.schedule.playoff = playoffs;
  sim.scores.playoff = playoffScores;
  const pickTeam = (k: number) => teams[Math.floor(rng(hash(e.code) + k)() * teams.length)];
  const award = (awardId: number, name: string, series: number, t?: FxTeam) => ({ awardId, name, series, teamNumber: t?.number ?? null, fullTeamName: t?.name ?? null, schoolName: null, person: null, eventCode: e.code });
  sim.awards = [
    award(1, "Inspire Award", 1, pickTeam(1)),
    award(1, "Inspire Award", 2, pickTeam(2)),
    award(2, "Think Award", 1, pickTeam(3)),
    award(3, "Connect Award", 1, pickTeam(4)),
    award(4, "Innovate Award", 1, pickTeam(5)),
    ...(champion ? [award(20, "Winning Alliance Captain", 1, champion.captain), award(21, "Winning Alliance 1st Team Selected", 1, champion.pick)] : []),
    ...(finalist ? [award(22, "Finalist Alliance Captain", 1, finalist.captain), award(23, "Finalist Alliance 1st Team Selected", 1, finalist.pick)] : []),
  ];
  sim.advancement = {
    advancesTo: "BRCMP",
    slots: [
      { team: pickTeam(1).number, displayTeam: String(pickTeam(1).number), slot: 1, criteria: "Inspire Award Winner", status: "Advanced" },
      ...(champion ? [{ team: champion.captain.number, displayTeam: String(champion.captain.number), slot: 2, criteria: "Winning Alliance Captain", status: "Advanced" }] : []),
    ],
  };
  return sim;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function teamRaw(t: FxTeam) {
  return { teamNumber: t.number, displayTeamNumber: String(t.number), nameFull: `${t.name} Robotics`, nameShort: t.name, schoolName: "Escola simulada", city: t.city, stateProv: t.state, country: t.country, website: "", rookieYear: t.rookie, robotName: null, districtCode: null, homeCMP: null, homeRegion: t.country === "Brazil" ? "BR" : null, displayLocation: `${t.city}, ${t.state}` };
}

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

  switch (op) {
    case "season":
      return ok({ eventCount: EVENTS.length, gameName: "Simulado", kickoff: `${season}-09-06T00:00:00`, teamCount: TEAM_POOL.length });
    case "events":
      return ok({ events: EVENTS.map((e) => rawEvent(e, now, season)), eventCount: EVENTS.length });
    case "eventDetail":
      if (!ev) return ok({ events: [], eventCount: 0 });
      return ok({ events: [rawEvent(ev, now, season)], eventCount: 1 });
    case "teamEvents": {
      const list = EVENTS.filter((e) => eventTeams(e).some((t) => t.number === p.teamNumber));
      return ok({ events: list.map((e) => rawEvent(e, now, season)), eventCount: list.length });
    }
    case "eventTeams": {
      if (!ev) return notFound();
      const list = eventTeams(ev).map(teamRaw);
      return ok({ teams: list, teamCountTotal: list.length, teamCountPage: list.length, pageCurrent: 1, pageTotal: 1 });
    }
    case "team": {
      const t = TEAM_POOL.find((x) => x.number === p.teamNumber);
      return ok({ teams: t ? [teamRaw(t)] : [], teamCountTotal: t ? 1 : 0, teamCountPage: t ? 1 : 0, pageCurrent: 1, pageTotal: 1 });
    }
    case "seasonTeams":
      return ok({ teams: p.page === 1 ? TEAM_POOL.map(teamRaw) : [], teamCountTotal: TEAM_POOL.length, teamCountPage: TEAM_POOL.length, pageCurrent: p.page ?? 1, pageTotal: 1 });
    case "rankings":
      if (!ev) return notFound();
      return ok({ Rankings: simulate(ev, now, season).rankings });
    case "scheduleHybrid":
      if (!ev) return notFound();
      return ok({ schedule: simulate(ev, now, season).schedule[p.level ?? "qual"] });
    case "scores":
      if (!ev) return notFound();
      return ok({ MatchScores: simulate(ev, now, season).scores[p.level ?? "qual"] });
    case "alliances": {
      if (!ev) return notFound();
      const a = simulate(ev, now, season).alliances;
      return ok({ alliances: a, count: a.length });
    }
    case "awards":
      if (!ev) return notFound();
      return ok({ awards: simulate(ev, now, season).awards });
    case "teamAwards": {
      const all = EVENTS.flatMap((e) => (simulate(e, now, season).awards as { teamNumber?: number }[]).filter((a) => a.teamNumber === p.teamNumber));
      return ok({ awards: all });
    }
    case "advancement":
      if (!ev) return notFound();
      return ok(simulate(ev, now, season).advancement);
  }
}

export const FIXTURE_EVENT_CODES = EVENTS.map((e) => e.code);
export const FIXTURE_LIVE_EVENT = EVENTS.find((e) => e.live)!.code;

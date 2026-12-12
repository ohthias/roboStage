/**
 * Respostas do FTCScout (já validadas pelos schemas) → formatos do QuickScout.
 * Funções puras, testadas em tests/quickscout-ftcscout.test.ts.
 */
import type { SeasonAdapter } from "./adapters";
import { eventTypeLabel, eventTypeName } from "./event-types";
import type { FsAward, FsEvent, FsMatch, FsTeam, FsTep, FsTmp } from "./schemas";
import { datePart, eventWindowUtc, resolveTimeZone } from "./timezones";
import type { AllianceScore, QsAlliance, QsAward, QsEvent, QsMatch, QsMatchTeam, QsRanking, QsTeam, Station } from "./types";

const CANCELLED_RE = /\b(cancel+ed|canceled|cancelad[oa])\b/i;

export function normalizeEvent(raw: FsEvent, season: number): QsEvent {
  const timezone = resolveTimeZone(raw.timezone, raw.country);
  const dateStart = datePart(raw.start);
  const dateEnd = datePart(raw.end) ?? dateStart;
  const window = eventWindowUtc(dateStart, dateEnd, timezone);
  const name = raw.name ?? raw.code;
  const typeName = eventTypeName(raw.type);
  return {
    season,
    code: raw.code.toUpperCase(),
    name,
    typeCode: raw.type,
    typeName,
    typeLabel: eventTypeLabel(raw.type, typeName),
    divisionCode: raw.divisionCode,
    regionCode: raw.regionCode,
    leagueCode: raw.leagueCode,
    districtCode: raw.districtCode,
    venue: raw.venue,
    address: raw.address,
    city: raw.city,
    stateProv: raw.state,
    country: raw.country,
    website: safeUrl(raw.website),
    liveStreamUrl: safeUrl(raw.liveStreamURL),
    webcasts: raw.webcasts.map(safeUrl).filter((u): u is string => !!u),
    remote: raw.remote ?? false,
    hybrid: raw.hybrid ?? false,
    published: raw.published ?? true,
    fieldCount: raw.fieldCount,
    timezone,
    timezoneRaw: raw.timezone,
    dateStart,
    dateEnd,
    startUtc: window.startUtc,
    endUtc: window.endUtc,
    timezoneUnknown: window.unknownZone || undefined,
    // O FTCScout não traz coordenadas: vêm da geocodificação (geocode.ts).
    coordinates: undefined,
    cancelled: CANCELLED_RE.test(name),
  };
}

/** Só http(s): links externos vão para `href` na interface. */
export function safeUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const withProto = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    const u = new URL(withProto);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function normalizeTeam(raw: FsTeam): QsTeam {
  const school = raw.schoolName && raw.schoolName !== "Unknown" ? raw.schoolName : undefined;
  return {
    number: raw.number,
    name: raw.name ?? `Equipe ${raw.number}`,
    fullName: raw.sponsors.length || school ? [raw.sponsors.join(" / "), school].filter(Boolean).join(" & ") : undefined,
    city: raw.city,
    stateProv: raw.state,
    country: raw.country,
    rookieYear: raw.rookieYear,
    school,
    website: safeUrl(raw.website),
  };
}

/**
 * Ranking oficial a partir das participações (TEP) com estatísticas.
 * sortOrders = [RP médio (Ranking Score), TB1, TB2], como na FIRST.
 */
export function rankingsFromTeps(teps: FsTep[], names: Map<number, string> = new Map()): QsRanking[] {
  return teps.flatMap((t) => {
    const s = t.stats;
    if (!s || s.rank === undefined) return [];
    const played = s.qualMatchesPlayed ?? 0;
    return [
      {
        rank: s.rank,
        team: t.teamNumber,
        teamName: names.get(t.teamNumber),
        sortOrders: [s.rp, s.tb1, s.tb2],
        rankingScore: s.rp,
        wins: s.wins ?? 0,
        losses: s.losses ?? 0,
        ties: s.ties ?? 0,
        qualAverage: s.avg?.totalPoints,
        dq: s.dqs ?? 0,
        matchesPlayed: played,
        matchesCounted: played,
      },
    ];
  });
}

/** Ranking oficial em ordem; posições 0/negativas (sem partidas) vão para o fim. */
export function sortRankings(list: QsRanking[]): QsRanking[] {
  return [...list].sort((a, b) => (a.rank > 0 ? a.rank : 1e9) - (b.rank > 0 ? b.rank : 1e9) || a.team - b.team);
}

/* ------------------------------------------------------- partidas */

type Level = "Quals" | "Semis" | "Finals" | "DoubleElim";
const asLevel = (v: string | undefined): Level => (v === "Semis" || v === "Finals" || v === "DoubleElim" ? v : "Quals");

/** Chave estável da partida (usada em ?match= e na integração TeleOp). */
export function matchKey(level: Level, series: number, number: number) {
  switch (level) {
    case "Quals":
      return `Q${number}`;
    case "Semis":
      return `SF${series}-${number}`;
    case "Finals":
      return `F${number}`;
    case "DoubleElim":
      return number > 1 ? `P${series}-${number}` : `P${series}`;
  }
}

function matchDescription(level: Level, series: number, number: number) {
  switch (level) {
    case "Quals":
      return `Qualificação ${number}`;
    case "Semis":
      return `Semifinal ${series}-${number}`;
    case "Finals":
      return `Final ${number}`;
    case "DoubleElim":
      return number > 1 ? `Playoff ${series} (jogo ${number})` : `Playoff ${series}`;
  }
}

const STATION_ORDER: Record<string, number> = { One: 0, Two: 1, NotOnField: 2 };

/** Equipes de um lado, na ordem Red1/Red2/Red3 (estação 1, 2, fora do campo). */
function sideTeams(list: FsTmp[], side: "Red" | "Blue"): QsMatchTeam[] {
  return list
    .filter((t) => t.alliance === side)
    .sort((a, b) => (STATION_ORDER[a.station ?? ""] ?? 3) - (STATION_ORDER[b.station ?? ""] ?? 3))
    .slice(0, 3)
    .map((t, i) => ({
      team: t.teamNumber,
      station: `${side}${i + 1}` as Station,
      surrogate: t.surrogate ?? false,
      noShow: t.noShow ?? false,
      dq: t.dq ?? false,
      onField: t.onField ?? (t.station !== "NotOnField" && !(t.noShow ?? false)),
    }));
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Placar de uma aliança a partir do detalhamento do FTCScout (mesmos nomes de campo em todas as temporadas). */
export function allianceScore(detail: Record<string, unknown> | null | undefined, adapter: SeasonAdapter): AllianceScore {
  if (!detail) return {};
  const d = adapter.extract(detail);
  const total = num(detail.totalPoints) ?? d.total;
  const foul = num(detail.penaltyPointsByOpp);
  const noFoul = num(detail.totalPointsNp) ?? d.noFoul ?? (total !== undefined && foul !== undefined ? total - foul : undefined);
  return {
    total,
    auto: num(detail.autoPoints) ?? d.auto,
    foul,
    teleop: d.teleop,
    endgame: d.endgame,
    noFoul,
    details: d.details,
  };
}

/** Partidas do evento (REST `events/:season/:code/matches`). Partidas remotas (Solo) ficam de fora. */
export function normalizeMatches(list: FsMatch[], adapter: SeasonAdapter): QsMatch[] {
  const byKey = new Map<string, QsMatch>();
  for (const raw of list) {
    if (raw.teams.some((t) => t.alliance === "Solo")) continue;
    const level = asLevel(raw.tournamentLevel);
    const series = raw.series ?? 0;
    const number = ((raw.id % 1000) + 1000) % 1000;
    const key = matchKey(level, series, number);
    const red = allianceScore(raw.scores?.red, adapter);
    const blue = allianceScore(raw.scores?.blue, adapter);
    const played = (raw.hasBeenPlayed ?? !!raw.scores) && red.total !== undefined && blue.total !== undefined;
    let winner: QsMatch["winner"];
    if (played) winner = red.total! > blue.total! ? "red" : red.total! < blue.total! ? "blue" : "tie";
    byKey.set(key, {
      key,
      level: level === "Quals" ? "qual" : "playoff",
      series,
      number,
      description: matchDescription(level, series, number),
      scheduledUtc: isoOrUndefined(raw.scheduledStartTime),
      actualUtc: isoOrUndefined(raw.actualStartTime),
      postedUtc: isoOrUndefined(raw.postResultTime),
      red: { teams: sideTeams(raw.teams, "Red"), score: red },
      blue: { teams: sideTeams(raw.teams, "Blue"), score: blue },
      played,
      winner,
    });
  }
  return [...byKey.values()].sort(compareMatches);
}

function isoOrUndefined(v: string | undefined) {
  if (!v) return undefined;
  const t = Date.parse(v);
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
}

export function compareMatches(a: QsMatch, b: QsMatch) {
  if (a.level !== b.level) return a.level === "qual" ? -1 : 1;
  if (a.level === "playoff") {
    const ta = a.scheduledUtc ?? "";
    const tb = b.scheduledUtc ?? "";
    if (ta && tb && ta !== tb) return ta < tb ? -1 : 1;
    return a.series - b.series || a.number - b.number;
  }
  return a.number - b.number;
}

/**
 * Alianças de playoff. O FTCScout não publica a seleção de alianças, então
 * elas são reconstruídas a partir dos papéis (Captain/FirstPick/SecondPick)
 * nas partidas de playoff. A numeração segue a posição do capitão no ranking
 * (a ordem da seleção na FTC).
 */
export function alliancesFromMatches(matches: QsMatch[], raw: FsMatch[], rankings: QsRanking[]): QsAlliance[] {
  const playoffIds = new Set(matches.filter((m) => m.level === "playoff").map((m) => m.key));
  if (!playoffIds.size) return [];
  const byCaptain = new Map<number, { captain: number; first?: number; second?: number }>();
  for (const m of raw) {
    if (asLevel(m.tournamentLevel) === "Quals") continue;
    for (const side of ["Red", "Blue"] as const) {
      const ts = m.teams.filter((t) => t.alliance === side);
      const captain = ts.find((t) => t.allianceRole === "Captain")?.teamNumber;
      if (!captain) continue;
      const a = byCaptain.get(captain) ?? { captain };
      a.first ??= ts.find((t) => t.allianceRole === "FirstPick")?.teamNumber;
      a.second ??= ts.find((t) => t.allianceRole === "SecondPick")?.teamNumber;
      byCaptain.set(captain, a);
    }
  }
  const rank = new Map(rankings.map((r) => [r.team, r.rank > 0 ? r.rank : 1e9]));
  return [...byCaptain.values()]
    .sort((a, b) => (rank.get(a.captain) ?? 1e9) - (rank.get(b.captain) ?? 1e9) || a.captain - b.captain)
    .map((a, i) => ({
      number: i + 1,
      name: `Aliança ${i + 1}`,
      captain: a.captain,
      picks: [a.first, a.second].filter((n): n is number => !!n),
    }));
}

/* ------------------------------------------------------ premiações */

const AWARD_NAMES: Record<string, string> = {
  Inspire: "Inspire Award",
  Think: "Think Award",
  Connect: "Connect Award",
  Innovate: "Innovate Award",
  Control: "Control Award",
  Motivate: "Motivate Award",
  Design: "Design Award",
  Promote: "Promote Award",
  Compass: "Compass Award",
  Reach: "Reach Award",
  Sustain: "Sustain Award",
  JudgesChoice: "Judges' Choice Award",
  TopRanked: "Top Ranked Team",
  Winner: "Winning Alliance",
  Finalist: "Finalist Alliance",
  DeansListWinner: "Dean's List Winner",
  DeansListFinalist: "Dean's List Finalist",
  DeansListSemiFinalist: "Dean's List Semi-Finalist",
  DivisionWinner: "Division Winner",
  DivisionFinalist: "Division Finalist",
  ConferenceFinalist: "Conference Finalist",
};

/** Nome oficial (em inglês, como a FIRST publica) a partir do tipo do FTCScout. */
export function awardName(type: string): string {
  return AWARD_NAMES[type] ?? type.replace(/([a-z])([A-Z])/g, "$1 $2");
}

/** Ordem de exibição: prêmio principal primeiro, como na cerimônia. */
const AWARD_ORDER = Object.keys(AWARD_NAMES);

export function normalizeAwards(list: FsAward[], names: Map<number, string> = new Map()): QsAward[] {
  return [...list]
    .sort((a, b) => {
      const ia = AWARD_ORDER.indexOf(a.type);
      const ib = AWARD_ORDER.indexOf(b.type);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (a.placement ?? 0) - (b.placement ?? 0);
    })
    .map((a) => ({
      name: awardName(a.type),
      series: a.placement,
      team: a.teamNumber || undefined,
      teamName: a.teamNumber ? names.get(a.teamNumber) : undefined,
      person: a.personName,
      eventCode: a.eventCode,
    }));
}

/** Hash curto e estável dos placares (FNV-1a), para recalcular só quando mudam. */
export function resultsHash(matches: QsMatch[]): string {
  let h = 0x811c9dc5;
  const feed = (s: string) => {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
  };
  for (const m of matches) {
    if (!m.played) continue;
    feed(`${m.key}|${m.red.score.total}|${m.blue.score.total}|${m.red.score.auto}|${m.blue.score.auto}|${m.red.score.noFoul}|${m.blue.score.noFoul}|`);
    for (const t of [...m.red.teams, ...m.blue.teams]) feed(`${t.team}${t.onField ? "" : "x"}${t.dq ? "d" : ""},`);
  }
  return (h >>> 0).toString(36);
}

/**
 * Respostas da FIRST (já validadas pelos schemas) → formatos do QuickScout.
 * Funções puras, testadas em tests/quickscout-*.test.ts.
 */
import type { SeasonAdapter } from "./adapters";
import { eventTypeLabel } from "./event-types";
import type { RawEvent, RawHybridMatch, RawMatchScore, RawRanking, RawTeam } from "./schemas";
import {
  rawAdvancementSchema,
  rawAllianceListSchema,
  rawAwardListSchema,
} from "./schemas";
import { datePart, eventWindowUtc, localToUtcIso, resolveTimeZone } from "./timezones";
import type {
  AllianceScore,
  Coordinates,
  QsAdvancement,
  QsAlliance,
  QsAward,
  QsEvent,
  QsMatch,
  QsMatchTeam,
  QsRanking,
  QsTeam,
  Station,
} from "./types";
import type { z } from "zod";

const CANCELLED_RE = /\b(cancel+ed|canceled|cancelad[oa])\b/i;

/** Ponto da FIRST (NetTopologySuite): x = longitude, y = latitude. */
export function pointToCoordinates(point: RawEvent["coordinates"]): Coordinates | undefined {
  if (!point) return undefined;
  const c = point.coordinate ?? point.coordinates?.[0] ?? point;
  const lng = c?.x;
  const lat = c?.y;
  if (lat === undefined || lng === undefined) return undefined;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  // (0, 0) é o valor padrão de ponto vazio, não um local real.
  if (lat === 0 && lng === 0) return undefined;
  return { lat, lng, source: "official" };
}

export function normalizeEvent(raw: RawEvent, season: number): QsEvent {
  const timezone = resolveTimeZone(raw.timezone, raw.country);
  const dateStart = datePart(raw.dateStart);
  const dateEnd = datePart(raw.dateEnd) ?? dateStart;
  const window = eventWindowUtc(dateStart, dateEnd, timezone);
  const name = raw.name ?? raw.code;
  return {
    season,
    code: raw.code.toUpperCase(),
    name,
    typeCode: raw.type,
    typeName: raw.typeName,
    typeLabel: eventTypeLabel(raw.type, raw.typeName),
    divisionCode: raw.divisionCode,
    regionCode: raw.regionCode,
    leagueCode: raw.leagueCode,
    districtCode: raw.districtCode,
    venue: raw.venue,
    address: raw.address,
    city: raw.city,
    stateProv: raw.stateprov,
    country: raw.country,
    website: safeUrl(raw.website),
    liveStreamUrl: safeUrl(raw.liveStreamUrl),
    webcasts: (raw.webcasts ?? []).map(safeUrl).filter((u): u is string => !!u),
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
    coordinates: pointToCoordinates(raw.coordinates),
    cancelled: CANCELLED_RE.test(name),
  };
}

/** Só http(s): links da FIRST vão para `href` na interface. */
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

export function normalizeTeam(raw: RawTeam): QsTeam {
  return {
    number: raw.teamNumber,
    name: raw.nameShort ?? raw.nameFull ?? `Equipe ${raw.teamNumber}`,
    fullName: raw.nameFull,
    city: raw.city,
    stateProv: raw.stateProv,
    country: raw.country,
    rookieYear: raw.rookieYear,
    school: raw.schoolName,
    website: safeUrl(raw.website),
    robotName: raw.robotName,
    homeRegion: raw.homeRegion,
  };
}

export function normalizeRanking(raw: RawRanking): QsRanking {
  const sortOrders = [raw.sortOrder1, raw.sortOrder2, raw.sortOrder3, raw.sortOrder4, raw.sortOrder5, raw.sortOrder6];
  return {
    rank: raw.rank,
    team: raw.teamNumber,
    teamName: raw.teamName,
    sortOrders,
    rankingScore: raw.sortOrder1,
    wins: raw.wins ?? 0,
    losses: raw.losses ?? 0,
    ties: raw.ties ?? 0,
    qualAverage: raw.qualAverage,
    dq: raw.dq ?? 0,
    matchesPlayed: raw.matchesPlayed ?? 0,
    matchesCounted: raw.matchesCounted ?? 0,
  };
}

/** Ranking oficial em ordem; posições 0/negativas (sem partidas) vão para o fim. */
export function sortRankings(list: QsRanking[]): QsRanking[] {
  return [...list].sort((a, b) => (a.rank > 0 ? a.rank : 1e9) - (b.rank > 0 ? b.rank : 1e9) || a.team - b.team);
}

const STATIONS: Station[] = ["Red1", "Red2", "Red3", "Blue1", "Blue2", "Blue3"];
const asStation = (s: string | undefined): Station | undefined => STATIONS.find((x) => x.toLowerCase() === s?.toLowerCase());

export function matchKey(level: "qual" | "playoff", series: number, number: number) {
  return level === "qual" ? `Q${number}` : series > 0 ? `P${series}-${number}` : `P${number}`;
}

export function levelOf(raw: string | undefined, fallback: "qual" | "playoff"): "qual" | "playoff" {
  if (!raw) return fallback;
  if (/qual/i.test(raw)) return "qual";
  if (/play|elim|semi|final/i.test(raw)) return "playoff";
  return fallback;
}

type ScoreIndex = Map<string, { red?: Record<string, unknown>; blue?: Record<string, unknown> }>;

/** Indexa o /scores por partida (chave = matchKey). */
export function indexScores(scores: RawMatchScore[], level: "qual" | "playoff"): ScoreIndex {
  const out: ScoreIndex = new Map();
  for (const s of scores) {
    const lv = levelOf(s.matchLevel, level);
    const key = matchKey(lv, s.matchSeries ?? 0, s.matchNumber);
    const entry: { red?: Record<string, unknown>; blue?: Record<string, unknown> } = {};
    for (const a of s.alliances ?? []) {
      const side = String(a.alliance ?? "").toLowerCase();
      if (side.startsWith("red")) entry.red = a;
      else if (side.startsWith("blue")) entry.blue = a;
    }
    out.set(key, entry);
  }
  return out;
}

function allianceScore(
  final: number | undefined,
  auto: number | undefined,
  foul: number | undefined,
  detail: Record<string, unknown> | undefined,
  adapter: SeasonAdapter,
): AllianceScore {
  const d = detail ? adapter.extract(detail) : {};
  const total = final ?? d.total;
  const foulReceived = foul;
  const noFoul = d.noFoul ?? (total !== undefined && foulReceived !== undefined ? total - foulReceived : undefined);
  return {
    total,
    auto: auto ?? d.auto,
    foul: foulReceived,
    teleop: d.teleop,
    endgame: d.endgame,
    noFoul,
    details: d.details,
  };
}

/**
 * Agenda híbrida (agenda + placares) de um nível → partidas.
 * Partidas repetidas (replay) com a mesma chave: fica a última publicada.
 */
export function normalizeHybrid(
  list: RawHybridMatch[],
  level: "qual" | "playoff",
  timeZone: string | undefined,
  scores: ScoreIndex,
  adapter: SeasonAdapter,
): QsMatch[] {
  const byKey = new Map<string, { m: QsMatch; stamp: string }>();
  for (const raw of list) {
    const lv = levelOf(raw.tournamentLevel, level);
    const series = raw.series ?? 0;
    const key = matchKey(lv, series, raw.matchNumber);
    const teams: QsMatchTeam[] = raw.teams.flatMap((t) => {
      const station = asStation(t.station);
      if (!t.teamNumber || !station) return [];
      return [
        {
          team: t.teamNumber,
          station,
          surrogate: t.surrogate ?? false,
          noShow: t.noShow ?? false,
          dq: t.dq ?? false,
          onField: t.onField ?? !(t.noShow ?? false),
        },
      ];
    });
    const detail = scores.get(key);
    const red = allianceScore(raw.scoreRedFinal, raw.scoreRedAuto, raw.scoreRedFoul, detail?.red, adapter);
    const blue = allianceScore(raw.scoreBlueFinal, raw.scoreBlueAuto, raw.scoreBlueFoul, detail?.blue, adapter);
    const played = red.total !== undefined && blue.total !== undefined && (!!raw.postResultTime || !!raw.actualStartTime || red.total + blue.total > 0 || raw.redWins !== undefined);
    let winner: QsMatch["winner"];
    if (played) {
      if (raw.redWins) winner = "red";
      else if (raw.blueWins) winner = "blue";
      else winner = red.total! > blue.total! ? "red" : red.total! < blue.total! ? "blue" : "tie";
    }
    const m: QsMatch = {
      key,
      level: lv,
      series,
      number: raw.matchNumber,
      description: raw.description ?? key,
      field: raw.field,
      scheduledUtc: localToUtcIso(raw.startTime, timeZone),
      actualUtc: localToUtcIso(raw.actualStartTime, timeZone),
      postedUtc: localToUtcIso(raw.postResultTime, timeZone),
      red: { teams: teams.filter((t) => t.station.startsWith("Red")), score: red },
      blue: { teams: teams.filter((t) => t.station.startsWith("Blue")), score: blue },
      played,
      winner,
    };
    const stamp = raw.postResultTime ?? raw.modifiedOn ?? "";
    const prev = byKey.get(key);
    if (!prev || stamp >= prev.stamp) byKey.set(key, { m, stamp });
  }
  return [...byKey.values()].map((x) => x.m).sort(compareMatches);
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

export function normalizeAlliances(raw: unknown): QsAlliance[] {
  const parsed = rawAllianceListSchema.safeParse(raw ?? {});
  if (!parsed.success) return [];
  return parsed.data.alliances
    .map((a) => ({
      number: a.number,
      name: a.name,
      captain: a.captain,
      picks: [a.round1, a.round2, a.round3].filter((n): n is number => !!n),
      backup: a.backup || undefined,
      backupReplaced: a.backupReplaced || undefined,
    }))
    .sort((a, b) => a.number - b.number);
}

export function normalizeAwards(raw: unknown): QsAward[] {
  const parsed = rawAwardListSchema.safeParse(raw ?? {});
  if (!parsed.success) return [];
  return parsed.data.awards.flatMap((a) =>
    a.name
      ? [{ awardId: a.awardId, name: a.name, series: a.series, team: a.teamNumber || undefined, teamName: a.fullTeamName ?? a.schoolName, person: a.person }]
      : [],
  );
}

export function normalizeAdvancement(raw: unknown): QsAdvancement | undefined {
  const parsed = rawAdvancementSchema.safeParse(raw ?? {});
  if (!parsed.success) return undefined;
  const slots = parsed.data.slots.map((s) => ({ team: s.team || undefined, slot: s.slot, criteria: s.criteria, status: s.status }));
  if (!slots.length && !parsed.data.advancesTo) return undefined;
  return { advancesTo: parsed.data.advancesTo, slots };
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

export type AllianceListOutput = z.output<typeof rawAllianceListSchema>;

/**
 * Validação com Zod: parâmetros que chegam do visitante (estritos) e
 * respostas da FIRST (tolerantes: campos ausentes ou nulos viram `undefined`,
 * campos extras são ignorados, tipos errados descartam só o item).
 *
 * Modelos conferidos contra o cliente OpenAPI gerado da FTC Events API v2.0
 * (SeasonEventModelVersion2, TeamRankingModel, ScheduleHybridModelVersion2,
 * AllianceModelVersion2, AwardAssignmentModel, SeasonTeamModelVersion2,
 * AdvancementModel). Nomes de campos em camelCase, exceto `Rankings`.
 */
import { z } from "zod";
import { MAX_SEASON, MIN_SEASON } from "./constants";

/* ------------------------------------------------------ parâmetros */

export const seasonSchema = z.coerce
  .number()
  .int()
  .min(MIN_SEASON)
  .max(MAX_SEASON);

/** Código oficial: alfanumérico, 3+ caracteres (limitamos a 20). */
export const eventCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{3,20}$/, "Código de evento inválido")
  .transform((s) => s.toUpperCase());

/** Número da equipe: 1 a 5 dígitos, conforme a documentação oficial. */
export const teamNumberSchema = z.coerce.number().int().min(1).max(99999);

export const tournamentLevelSchema = z.enum(["qual", "playoff"]);

export const searchQuerySchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  // só letras, números, espaço e pontuação simples
  .regex(/^[\p{L}\p{N} .,'’()&\-/#]+$/u, "Pesquisa inválida");

export const eventParamsSchema = z.object({ season: seasonSchema, eventCode: eventCodeSchema });
export const teamParamsSchema = z.object({ season: seasonSchema, teamNumber: teamNumberSchema });

export const refreshBodySchema = z.object({
  season: seasonSchema,
  eventCode: eventCodeSchema,
});

/* ---------------------------------------------- respostas da FIRST */

const optStr = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => (v === null || v === undefined || String(v).trim() === "" ? undefined : String(v).trim()));
const optNum = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => {
    if (v === null || v === undefined || v === "") return undefined;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : undefined;
  });
const optBool = z
  .union([z.boolean(), z.string(), z.number()])
  .nullish()
  .transform((v) => (v === null || v === undefined ? undefined : v === true || v === "true" || v === 1));

/** Lista que descarta itens inválidos em vez de reprovar tudo. */
const lenientArray = <T extends z.ZodType>(item: T) =>
  z
    .array(z.unknown())
    .nullish()
    .transform((list) =>
      (list ?? []).flatMap((x) => {
        const r = item.safeParse(x);
        return r.success ? [r.data as z.output<T>] : [];
      }),
    );

export const rawPointSchema = z
  .looseObject({
    x: optNum,
    y: optNum,
    coordinate: z.looseObject({ x: optNum, y: optNum }).nullish(),
    coordinates: z.array(z.looseObject({ x: optNum, y: optNum })).nullish(),
  })
  .nullish();

export const rawEventSchema = z.looseObject({
  eventId: optStr,
  code: z.string().min(1),
  divisionCode: optStr,
  name: optStr,
  remote: optBool,
  hybrid: optBool,
  fieldCount: optNum,
  published: optBool,
  type: optStr,
  typeName: optStr,
  regionCode: optStr,
  leagueCode: optStr,
  districtCode: optStr,
  venue: optStr,
  address: optStr,
  city: optStr,
  stateprov: optStr,
  country: optStr,
  website: optStr,
  liveStreamUrl: optStr,
  coordinates: rawPointSchema,
  webcasts: z.array(z.string()).nullish(),
  timezone: optStr,
  dateStart: optStr,
  dateEnd: optStr,
});
export type RawEvent = z.output<typeof rawEventSchema>;

export const rawEventListSchema = z.looseObject({
  events: lenientArray(rawEventSchema),
  eventCount: optNum,
});

export const rawTeamSchema = z.looseObject({
  teamNumber: z.coerce.number().int().positive(),
  displayTeamNumber: optStr,
  nameFull: optStr,
  nameShort: optStr,
  schoolName: optStr,
  city: optStr,
  stateProv: optStr,
  country: optStr,
  website: optStr,
  rookieYear: optNum,
  robotName: optStr,
  homeRegion: optStr,
  displayLocation: optStr,
});
export type RawTeam = z.output<typeof rawTeamSchema>;

export const rawTeamListSchema = z.looseObject({
  teams: lenientArray(rawTeamSchema),
  teamCountTotal: optNum,
  teamCountPage: optNum,
  pageCurrent: optNum,
  pageTotal: optNum,
});

export const rawRankingSchema = z.looseObject({
  rank: z.coerce.number().int(),
  teamNumber: z.coerce.number().int().positive(),
  teamName: optStr,
  sortOrder1: optNum,
  sortOrder2: optNum,
  sortOrder3: optNum,
  sortOrder4: optNum,
  sortOrder5: optNum,
  sortOrder6: optNum,
  wins: optNum,
  losses: optNum,
  ties: optNum,
  qualAverage: optNum,
  dq: optNum,
  matchesPlayed: optNum,
  matchesCounted: optNum,
});
export type RawRanking = z.output<typeof rawRankingSchema>;

/** A FIRST devolve `Rankings` com R maiúsculo; aceitamos as duas grafias. */
export const rawRankingListSchema = z
  .looseObject({ Rankings: z.unknown().optional(), rankings: z.unknown().optional() })
  .transform((o) => lenientArray(rawRankingSchema).parse(o.Rankings ?? o.rankings ?? []));

export const rawHybridTeamSchema = z.looseObject({
  teamNumber: optNum,
  station: optStr,
  surrogate: optBool,
  noShow: optBool,
  dq: optBool,
  onField: optBool,
  teamName: optStr,
});

export const rawHybridMatchSchema = z.looseObject({
  description: optStr,
  field: optStr,
  tournamentLevel: optStr,
  series: optNum,
  matchNumber: z.coerce.number().int(),
  startTime: optStr,
  actualStartTime: optStr,
  postResultTime: optStr,
  scoreRedFinal: optNum,
  scoreRedFoul: optNum,
  scoreRedAuto: optNum,
  scoreBlueFinal: optNum,
  scoreBlueFoul: optNum,
  scoreBlueAuto: optNum,
  redWins: optBool,
  blueWins: optBool,
  teams: lenientArray(rawHybridTeamSchema),
  modifiedOn: optStr,
});
export type RawHybridMatch = z.output<typeof rawHybridMatchSchema>;

export const rawScheduleSchema = z.looseObject({ schedule: lenientArray(rawHybridMatchSchema) });

/** Detalhamento por partida: o formato varia por temporada (vai para o adaptador). */
export const rawScoreAllianceSchema = z.looseObject({ alliance: optStr, team: optNum });
export const rawMatchScoreSchema = z.looseObject({
  matchLevel: optStr,
  matchSeries: optNum,
  matchNumber: z.coerce.number().int(),
  alliances: z.array(z.record(z.string(), z.unknown())).nullish(),
});
export type RawMatchScore = z.output<typeof rawMatchScoreSchema>;

export const rawScoresSchema = z
  .looseObject({ MatchScores: z.unknown().optional(), matchScores: z.unknown().optional() })
  .transform((o) => lenientArray(rawMatchScoreSchema).parse(o.MatchScores ?? o.matchScores ?? []));

export const rawAllianceSchema = z.looseObject({
  number: z.coerce.number().int(),
  name: optStr,
  captain: optNum,
  round1: optNum,
  round2: optNum,
  round3: optNum,
  backup: optNum,
  backupReplaced: optNum,
});
export const rawAllianceListSchema = z.looseObject({ alliances: lenientArray(rawAllianceSchema), count: optNum });

export const rawAwardSchema = z.looseObject({
  awardId: optNum,
  name: optStr,
  series: optNum,
  teamNumber: optNum,
  fullTeamName: optStr,
  schoolName: optStr,
  person: optStr,
  eventCode: optStr,
});
export const rawAwardListSchema = z.looseObject({ awards: lenientArray(rawAwardSchema) });

export const rawAdvancementSchema = z.looseObject({
  advancesTo: optStr,
  slots: lenientArray(
    z.looseObject({ team: optNum, displayTeam: optStr, slot: optNum, criteria: optStr, status: optStr }),
  ),
});

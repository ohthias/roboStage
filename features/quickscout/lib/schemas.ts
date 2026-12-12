/**
 * Validação com Zod: parâmetros que chegam do visitante (estritos) e
 * respostas do FTCScout (tolerantes: campos ausentes ou nulos viram
 * `undefined`, campos extras são ignorados, tipos errados descartam só o item).
 *
 * Modelos conferidos contra o código-fonte do FTCScout
 * (github.com/ftc-scout/ftc-scout: packages/server/src/rest/setupRest.ts e as
 * entidades Event, Team, Match, TeamMatchParticipation, Award e
 * TeamEventParticipation). A API REST serializa as entidades como estão, em
 * camelCase; datas de evento vêm como AAAA-MM-DD e horários em ISO (UTC).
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

/* -------------------------------------------- respostas do FTCScout */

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
const strList = z
  .array(z.unknown())
  .nullish()
  .transform((l) => (l ?? []).filter((x): x is string => typeof x === "string" && x.trim() !== ""));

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

/** Aceita a lista pura (formato do FTCScout) ou `{ items: [...] }` (formato guardado). */
const listOf = <T extends z.ZodType>(item: T) =>
  z.preprocess((v) => (Array.isArray(v) ? v : v && typeof v === "object" && Array.isArray((v as { items?: unknown }).items) ? (v as { items: unknown[] }).items : []), lenientArray(item));

/** Entidade Event (REST `events/:season/:code` e `events/search/:season`). */
export const fsEventSchema = z.looseObject({
  season: optNum,
  code: z.string().min(1),
  divisionCode: optStr,
  name: optStr,
  remote: optBool,
  hybrid: optBool,
  fieldCount: optNum,
  published: optBool,
  /** Enum do FTCScout: "Qualifier", "LeagueMeet", "Championship"… */
  type: optStr,
  regionCode: optStr,
  leagueCode: optStr,
  districtCode: optStr,
  venue: optStr,
  address: optStr,
  country: optStr,
  state: optStr,
  city: optStr,
  website: optStr,
  liveStreamURL: optStr,
  webcasts: strList,
  /** Fuso IANA (o FTCScout já converte o nome do Windows). */
  timezone: optStr,
  start: optStr,
  end: optStr,
  modifiedRules: optBool,
  hasMatches: optBool,
});
export type FsEvent = z.output<typeof fsEventSchema>;
export const fsEventListSchema = listOf(fsEventSchema);

/** Entidade Team (REST `teams/:number` e `teams/search`). */
export const fsTeamSchema = z.looseObject({
  number: z.coerce.number().int().positive(),
  name: optStr,
  schoolName: optStr,
  sponsors: strList,
  country: optStr,
  state: optStr,
  city: optStr,
  rookieYear: optNum,
  website: optStr,
});
export type FsTeam = z.output<typeof fsTeamSchema>;
export const fsTeamListSchema = listOf(fsTeamSchema);

/** Grupo de estatísticas (tot/avg/opr…): só os campos comuns a todas as temporadas. */
const fsStatGroupSchema = z
  .looseObject({
    totalPoints: optNum,
    totalPointsNp: optNum,
    autoPoints: optNum,
    dcPoints: optNum,
    egPoints: optNum,
  })
  .nullish();

export const fsTepStatsSchema = z
  .looseObject({
    rank: optNum,
    rp: optNum,
    tb1: optNum,
    tb2: optNum,
    wins: optNum,
    losses: optNum,
    ties: optNum,
    dqs: optNum,
    qualMatchesPlayed: optNum,
    avg: fsStatGroupSchema,
    opr: fsStatGroupSchema,
  })
  .nullish();

/** TeamEventParticipation (REST `events/:season/:code/teams` e `teams/:n/events/:season`). */
export const fsTepSchema = z.looseObject({
  season: optNum,
  eventCode: z.string().min(1),
  teamNumber: z.coerce.number().int().positive(),
  isRemote: optBool,
  stats: fsTepStatsSchema,
});
export type FsTep = z.output<typeof fsTepSchema>;
export const fsTepListSchema = listOf(fsTepSchema);

/** TeamMatchParticipation (dentro de cada partida). */
export const fsTmpSchema = z.looseObject({
  teamNumber: z.coerce.number().int().positive(),
  /** "Red" | "Blue" | "Solo" */
  alliance: optStr,
  /** "One" | "Two" | "NotOnField" | "Solo" */
  station: optStr,
  /** "Captain" | "FirstPick" | "SecondPick" | "Solo" */
  allianceRole: optStr,
  surrogate: optBool,
  noShow: optBool,
  dq: optBool,
  onField: optBool,
});
export type FsTmp = z.output<typeof fsTmpSchema>;

const scoreSide = z.record(z.string(), z.unknown()).nullish();

/** Entidade Match com `scores` e `teams` (REST `events/:season/:code/matches`). */
export const fsMatchSchema = z.looseObject({
  id: z.coerce.number().int(),
  hasBeenPlayed: optBool,
  scheduledStartTime: optStr,
  actualStartTime: optStr,
  postResultTime: optStr,
  /** "Quals" | "Semis" | "Finals" | "DoubleElim" */
  tournamentLevel: optStr,
  series: optNum,
  scores: z.looseObject({ red: scoreSide, blue: scoreSide }).nullish(),
  teams: lenientArray(fsTmpSchema),
});
export type FsMatch = z.output<typeof fsMatchSchema>;
export const fsMatchListSchema = listOf(fsMatchSchema);

/** Entidade Award (REST `events/:season/:code/awards` e `teams/:n/awards`). */
export const fsAwardSchema = z.looseObject({
  season: optNum,
  eventCode: optStr,
  teamNumber: optNum,
  /** Enum do FTCScout: "Inspire", "Think", "Winner", "DeansListFinalist"… */
  type: z.string().min(1),
  placement: optNum,
  divisionName: optStr,
  personName: optStr,
});
export type FsAward = z.output<typeof fsAwardSchema>;
export const fsAwardListSchema = listOf(fsAwardSchema);

/** Resposta da consulta GraphQL fixa de elenco (nomes das equipes de um evento). */
export const fsRosterSchema = z.preprocess(
  (v) => {
    if (Array.isArray(v)) return v;
    const teams = (v as { data?: { eventByCode?: { teams?: unknown } | null } } | null)?.data?.eventByCode?.teams;
    if (Array.isArray(teams)) return teams;
    const items = (v as { items?: unknown } | null)?.items;
    return Array.isArray(items) ? items : [];
  },
  lenientArray(
    z.preprocess(
      (x) => {
        // achata `{ teamNumber, team: { name, location: {...} } }` no formato de Team
        const o = (x ?? {}) as { teamNumber?: unknown; team?: Record<string, unknown> | null; number?: unknown };
        if (!o.team) return x;
        const loc = (o.team.location ?? {}) as Record<string, unknown>;
        return { ...o.team, number: o.team.number ?? o.teamNumber, city: loc.city, state: loc.state, country: loc.country };
      },
      fsTeamSchema,
    ),
  ),
);

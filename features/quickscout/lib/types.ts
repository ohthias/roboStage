/**
 * Tipos do QuickScout. Tudo o que sai do servidor para a interface passa por
 * estes formatos (já normalizados a partir do FTCScout, que espelha a FTC
 * Events API da FIRST).
 *
 * Regra da casa: `undefined` = dado indisponível; `0` = resultado zero de
 * verdade. A interface nunca mostra um campo ausente como zero.
 */

export type DataMode = "live" | "fixtures" | "disabled";

export type CalendarStatus = "em_andamento" | "hoje" | "em_breve" | "programado" | "encerrado" | "cancelado";

/** Estado da sincronização, separado do calendário. */
export type DataStatus =
  | "sem_dados" // ainda não consultado ou indisponível
  | "aguardando_resultados" // evento começou/terminou, mas a FIRST ainda não publicou placares
  | "agenda_nao_publicada"
  | "parcial"
  | "sincronizado"
  | "desatualizado";

export type UpstreamState =
  | "ok"
  | "indisponivel" // 5xx / rede
  | "credenciais_invalidas" // 401
  | "acesso_bloqueado" // 403
  | "limite_atingido" // 429 ou orçamento global
  | "desativado"; // integração pública desligada

export type Coordinates = { lat: number; lng: number; source: "official" | "geocoded" };

export type QsEvent = {
  season: number;
  code: string;
  name: string;
  /** Código oficial do tipo (ex.: "2") e nome oficial em inglês, como veio da FIRST. */
  typeCode?: string;
  typeName?: string;
  /** Rótulo em português (mantém o oficial em `typeName`). */
  typeLabel: string;
  divisionCode?: string;
  regionCode?: string;
  leagueCode?: string;
  districtCode?: string;
  venue?: string;
  address?: string;
  city?: string;
  stateProv?: string;
  country?: string;
  website?: string;
  liveStreamUrl?: string;
  webcasts: string[];
  remote: boolean;
  hybrid: boolean;
  published: boolean;
  fieldCount?: number;
  /** Fuso IANA, quando reconhecido; `timezoneRaw` é o texto oficial. */
  timezone?: string;
  timezoneRaw?: string;
  /** Datas locais do evento (AAAA-MM-DD). */
  dateStart?: string;
  dateEnd?: string;
  /** Início e fim do período programado em UTC (calculados com o fuso). */
  startUtc?: string;
  endUtc?: string;
  /** Sem fuso conhecido, o período é calculado com margem de ±14 h. */
  timezoneUnknown?: boolean;
  coordinates?: Coordinates;
  /** Cancelamento só quando a fonte oficial informa. */
  cancelled: boolean;
};

export type QsTeam = {
  number: number;
  name: string;
  fullName?: string;
  city?: string;
  stateProv?: string;
  country?: string;
  rookieYear?: number;
  school?: string;
  website?: string;
  robotName?: string;
  homeRegion?: string;
};

export type QsRanking = {
  rank: number;
  team: number;
  teamName?: string;
  /** Ordenadores oficiais: sortOrder1 = Ranking Score (média de RP) no formato atual. */
  sortOrders: (number | undefined)[];
  rankingScore?: number;
  wins: number;
  losses: number;
  ties: number;
  qualAverage?: number;
  dq: number;
  matchesPlayed: number;
  matchesCounted: number;
};

export type Station = "Red1" | "Red2" | "Red3" | "Blue1" | "Blue2" | "Blue3";

export type QsMatchTeam = {
  team: number;
  station: Station;
  surrogate: boolean;
  noShow: boolean;
  dq: boolean;
  onField: boolean;
};

export type PeriodKey = "auto" | "teleop" | "endgame" | "foul";

export type AllianceScore = {
  total?: number;
  auto?: number;
  /** Pontos de faltas recebidos (somados ao total pela falta do adversário). */
  foul?: number;
  teleop?: number;
  endgame?: number;
  /** Total sem faltas, quando calculável. */
  noFoul?: number;
  /** Detalhamento específico da temporada (rótulo → valor). */
  details?: { key: string; label: string; value: number }[];
};

export type QsMatch = {
  key: string;
  level: "qual" | "playoff";
  series: number;
  number: number;
  description: string;
  field?: string;
  scheduledUtc?: string;
  actualUtc?: string;
  postedUtc?: string;
  red: { teams: QsMatchTeam[]; score: AllianceScore };
  blue: { teams: QsMatchTeam[]; score: AllianceScore };
  played: boolean;
  winner?: "red" | "blue" | "tie";
};

export type QsAlliance = {
  number: number;
  name?: string;
  captain?: number;
  picks: number[];
  backup?: number;
  backupReplaced?: number;
};

export type QsAward = {
  awardId?: number;
  name: string;
  series?: number;
  team?: number;
  teamName?: string;
  person?: string;
  eventCode?: string;
};

export type QsAdvancement = {
  advancesTo?: string;
  slots: { team?: number; slot?: number; criteria?: string; status?: string }[];
};

export type ResourceKey =
  | "event"
  | "teams"
  | "roster"
  | "matches"
  | "awards"
  | "team"
  | "team_events"
  | "team_awards";

export type ResourceMeta = {
  /** Quando os dados vieram do FTCScout (ISO). */
  fetchedAt?: string;
  /** Última vez que o servidor conferiu se mudaram (ISO). */
  checkedAt?: string;
  /** Validador (ETag/Last-Modified) informado pelo FTCScout. */
  lastModified?: string;
  stale: boolean;
  state: UpstreamState;
  /** Mensagem já sanitizada para o visitante. */
  message?: string;
};

export type SyncMeta = {
  mode: DataMode;
  generatedAt: string;
  /** Sugestão do servidor para a próxima atualização (segundos). */
  nextRefreshSec: number;
  resources: Partial<Record<ResourceKey, ResourceMeta>>;
  upstream: UpstreamState;
  /** Data mais antiga entre os recursos usados. */
  oldestFetchedAt?: string;
};

export type EventBundle = {
  event: QsEvent;
  calendar: CalendarStatus;
  data: DataStatus;
  teams: QsTeam[];
  rankings: QsRanking[];
  matches: QsMatch[];
  alliances: QsAlliance[];
  awards: QsAward[];
  advancement?: QsAdvancement;
  /** Hash dos resultados usados nos cálculos: muda só quando um placar muda. */
  resultsHash: string;
  sync: SyncMeta;
  officialUrl: string;
};

export type EventListItem = Pick<
  QsEvent,
  | "season"
  | "code"
  | "name"
  | "typeCode"
  | "typeName"
  | "typeLabel"
  | "city"
  | "stateProv"
  | "country"
  | "regionCode"
  | "dateStart"
  | "dateEnd"
  | "startUtc"
  | "endUtc"
  | "timezone"
  | "timezoneUnknown"
  | "coordinates"
  | "cancelled"
  | "remote"
  | "venue"
> & { calendar: CalendarStatus };

export type EventListResponse = { season: number; events: EventListItem[]; sync: SyncMeta };

/* --------------------------------------------------------- analytics */

export type Reliability = "insuficiente" | "baixa" | "media" | "alta";

export type MetricEstimate = { value: number; se?: number };

export type TeamAnalytics = {
  team: number;
  matches: number;
  opr?: MetricEstimate;
  dpr?: MetricEstimate;
  ccwm?: MetricEstimate;
  autoOpr?: MetricEstimate;
  teleopOpr?: MetricEstimate;
  endgameOpr?: MetricEstimate;
  /** OPR sem pontos de falta, quando o detalhamento permite. */
  npOpr?: MetricEstimate;
  winRate?: number;
  avgAlliance?: number;
  highAlliance?: number;
  stdevAlliance?: number;
  /** 0–1: 1 = placares muito parecidos entre partidas. */
  consistency?: number;
  /** Variação da pontuação da aliança por partida (inclinação). */
  trend?: number;
  /** Média das últimas 3 partidas menos a média geral. */
  recentDelta?: number;
  reliability: Reliability;
  /** Partidas da equipe em ordem (para gráficos de evolução). */
  series: { key: string; alliance: number; opponent: number; won?: boolean }[];
};

export type EventAnalytics = {
  season: number;
  eventCode: string;
  resultsHash: string;
  computedAt: string;
  /** Partidas com resultado usadas nos cálculos. */
  sampleMatches: number;
  teamsPerAlliance: number;
  /** Erro padrão residual do modelo de OPR (pontos por aliança). */
  residualSe?: number;
  /** Pontos médios por aliança. */
  avgScore?: number;
  highScore?: { value: number; match: string; alliance: "red" | "blue" };
  includesPlayoffs: boolean;
  /** Componentes que o detalhamento da temporada permitiu calcular. */
  components: ("auto" | "teleop" | "endgame" | "noFoul")[];
  teams: TeamAnalytics[];
  notes: string[];
  adapter: string;
};

export type MatchProjection = {
  red: number;
  blue: number;
  redWinProb: number;
  /** Desvio estimado de cada placar projetado. */
  spread: number;
  basis: "opr";
};

/* ------------------------------------------------------ equipes */

export type TeamEventSummary = {
  event: EventListItem;
  rank?: number;
  wins?: number;
  losses?: number;
  ties?: number;
  matches?: number;
  opr?: number;
  autoOpr?: number;
  teleopOpr?: number;
  avgAlliance?: number;
  awards: string[];
};

export type TeamProfile = {
  season: number;
  team: QsTeam;
  events: TeamEventSummary[];
  awards: { name: string; eventCode?: string }[];
  sync: SyncMeta;
};


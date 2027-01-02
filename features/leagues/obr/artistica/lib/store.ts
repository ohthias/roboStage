/**
 * Dados da Central da Artística. Ficam só neste navegador; para passar da
 * equipe ao técnico (e de volta), usa-se arquivo. Tudo o que entra de fora
 * passa por `sanitize*`.
 */
import { FEATURES, type FeatureId } from "@/features/rubric/lib/obr-artistica";
import { FEATURE_COUNT, INTERVIEW_MINUTES, type Etapa, type Nivel } from "./rules";
import { DEFAULT_SCHEDULE, type ScheduleConfig, type Slot } from "./event";
import { SHEETS, biggestGains, cleanPoints, evaluateSheet, finalScore, fmtPts, type Draft, type SheetId, type SheetSet } from "./sheets";

export const STORAGE_KEY = "robostage:obr-artistica:v1";
const MAX_REHEARSALS = 60;
const MAX_TEAMS = 80;

/** O que o cronômetro de palco mede em uma passagem. */
export interface StageRun {
  at: number;
  showSec: number;
  stageSec: number;
  restarts: number;
  interventions: number;
  /** Blocos completos de 10 s além do tempo. */
  overtime: number;
}

export interface Project {
  id: string;
  name: string;
  nivel: Nivel;
  etapa: Etapa;
  features: FeatureId[];
  prep: Record<string, boolean>;
  /** Autoavaliação da equipe. */
  self: SheetSet;
  /** Avaliação do técnico. */
  coach: SheetSet;
  coachNote: string;
  rehearsals: (StageRun & { id: string })[];
}

export interface EventTeam {
  id: string;
  name: string;
  nivel: Nivel;
  sheets: SheetSet;
  runs: Partial<Record<"palco1" | "palco2", StageRun>>;
}

export interface ArtEvent {
  name: string;
  date: string;
  etapa: Etapa;
  teams: EventTeam[];
  schedule: ScheduleConfig;
  slots: Slot[];
  area: Record<string, boolean>;
}

export interface ArtState {
  version: 1;
  currentId: string | null;
  projects: Project[];
  event: ArtEvent | null;
}

export const emptyState = (): ArtState => ({ version: 1, currentId: null, projects: [], event: null });

export const newId = () => Math.random().toString(36).slice(2, 10);

export const newProject = (name: string, nivel: Nivel, etapa: Etapa): Project => ({
  id: newId(), name, nivel, etapa, features: [], prep: {}, self: {}, coach: {}, coachNote: "", rehearsals: [],
});

export const newEvent = (name: string, date: string, etapa: Etapa): ArtEvent => ({
  name, date, etapa, teams: [], schedule: { ...DEFAULT_SCHEDULE, interviewMin: INTERVIEW_MINUTES[etapa] + 5 }, slots: [], area: {},
});

/* ------------------------------------------------------------- limpeza */

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const int = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
const time = (v: unknown, fallback: string) => (typeof v === "string" && /^([01]?\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback);
const id = (v: unknown) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : newId());
const nivel = (v: unknown): Nivel => (v === "1" ? "1" : "2");
const etapa = (v: unknown): Etapa => (v === "estadual" ? "estadual" : "nacional");
const flags = (v: unknown) =>
  Object.fromEntries(Object.entries(obj(v)).filter(([k, on]) => /^[a-z-]{1,40}$/.test(k) && on === true)) as Record<string, boolean>;

function sanitizeSheets(v: unknown): SheetSet {
  const out: SheetSet = {};
  for (const key of Object.keys(SHEETS) as SheetId[]) {
    const raw = obj(v)[key];
    if (!raw) continue;
    const d: Draft = { points: {}, notes: {} };
    for (const c of SHEETS[key].criteria) {
      const p = cleanPoints(c, obj(obj(raw).points)[c.id]);
      if (p !== null) d.points[c.id] = p;
      const n = str(obj(obj(raw).notes)[c.id], 500);
      if (n) d.notes[c.id] = n;
    }
    if (SHEETS[key].stage && obj(raw).belowMinimum === true) d.belowMinimum = true;
    out[key] = d;
  }
  return out;
}

function sanitizeRun(v: unknown): StageRun {
  const o = obj(v);
  const n = (k: string, max: number) => int(o[k], 0, max, 0);
  return { at: n("at", 8.64e15), showSec: n("showSec", 7200), stageSec: n("stageSec", 7200), restarts: n("restarts", 99), interventions: n("interventions", 99), overtime: n("overtime", 99) };
}

export function sanitizeProject(v: unknown): Project {
  const o = obj(v);
  const known = new Set<string>(FEATURES.map((f) => f.id));
  const feats = Array.isArray(o.features) ? [...new Set(o.features.filter((f): f is FeatureId => known.has(f as string)))] : [];
  return {
    id: id(o.id),
    name: str(o.name, 80),
    nivel: nivel(o.nivel),
    etapa: etapa(o.etapa),
    features: feats.slice(0, FEATURE_COUNT),
    prep: flags(o.prep),
    self: sanitizeSheets(o.self),
    coach: sanitizeSheets(o.coach),
    coachNote: str(o.coachNote, 2000),
    rehearsals: (Array.isArray(o.rehearsals) ? o.rehearsals : []).slice(-MAX_REHEARSALS).map((r) => ({ ...sanitizeRun(r), id: id(obj(r).id) })),
  };
}

export function sanitizeEvent(v: unknown): ArtEvent | null {
  if (!v || typeof v !== "object") return null;
  const o = obj(v);
  const s = obj(o.schedule);
  const seen = new Set<string>();
  const teams = (Array.isArray(o.teams) ? o.teams : []).slice(0, MAX_TEAMS).map((raw): EventTeam => {
    const t = obj(raw);
    const runs = obj(t.runs);
    let tid = id(t.id);
    if (seen.has(tid)) tid = newId();
    seen.add(tid);
    return {
      id: tid,
      name: str(t.name, 80),
      nivel: nivel(t.nivel),
      sheets: sanitizeSheets(t.sheets),
      runs: { ...(runs.palco1 ? { palco1: sanitizeRun(runs.palco1) } : {}), ...(runs.palco2 ? { palco2: sanitizeRun(runs.palco2) } : {}) },
    };
  });
  const d = DEFAULT_SCHEDULE;
  return {
    name: str(o.name, 120),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(o.date)) ? String(o.date) : "",
    etapa: etapa(o.etapa),
    teams,
    schedule: {
      start: time(s.start, d.start),
      stageMin: int(s.stageMin, 7, 60, d.stageMin),
      interviewMin: int(s.interviewMin, 5, 60, d.interviewMin),
      rooms: int(s.rooms, 1, 6, d.rooms),
      gapMin: int(s.gapMin, 0, 120, d.gapMin),
      breakStart: time(s.breakStart, d.breakStart),
      breakMin: int(s.breakMin, 0, 240, d.breakMin),
    },
    slots: (Array.isArray(o.slots) ? o.slots : []).flatMap((raw): Slot[] => {
      const x = obj(raw);
      const kind = x.kind;
      if ((kind !== "palco1" && kind !== "palco2" && kind !== "entrevista") || !seen.has(String(x.teamId))) return [];
      const start = int(x.start, 0, 10_000, 0);
      return [{ teamId: String(x.teamId), kind, start, end: int(x.end, start, 10_000, start), ...(kind === "entrevista" ? { room: int(x.room, 1, 6, 1) } : {}) }];
    }),
    area: flags(o.area),
  };
}

export function sanitizeState(v: unknown): ArtState {
  const o = obj(v);
  const projects = (Array.isArray(o.projects) ? o.projects : []).slice(0, MAX_TEAMS).map(sanitizeProject);
  const currentId = projects.some((p) => p.id === o.currentId) ? (o.currentId as string) : (projects[0]?.id ?? null);
  return { version: 1, currentId, projects, event: sanitizeEvent(o.event) };
}

/* ------------------------------------------------------------- arquivos */

export const teamFile = (p: Project) => JSON.stringify({ format: "robostage.obr-artistica.equipe", version: 1, project: p }, null, 2);
export const eventFile = (e: ArtEvent) => JSON.stringify({ format: "robostage.obr-artistica.etapa", version: 1, event: e }, null, 2);

function parse(text: string, format: string): Obj {
  let o: Obj;
  try {
    o = obj(JSON.parse(text));
  } catch {
    throw new Error("Este arquivo não pôde ser lido.");
  }
  if (o.format !== format) throw new Error("Este arquivo não é o esperado aqui.");
  if (o.version !== 1) throw new Error("Este arquivo é de uma versão mais nova da ferramenta.");
  return o;
}

export const readTeamFile = (text: string) => sanitizeProject(parse(text, "robostage.obr-artistica.equipe").project);
export function readEventFile(text: string): ArtEvent {
  const e = sanitizeEvent(parse(text, "robostage.obr-artistica.etapa").event);
  if (!e) throw new Error("Este arquivo não tem uma etapa.");
  return e;
}

/**
 * Arquivo de uma equipe que já está aqui: cada lado só atualiza o que é do
 * outro. O técnico recebe o trabalho da equipe sem perder a própria avaliação,
 * e a equipe recebe a avaliação sem perder o próprio trabalho.
 */
export function mergeTeam(local: Project | undefined, incoming: Project, as: "tecnico" | "competidor"): Project {
  if (!local) return incoming;
  if (as === "tecnico") {
    const mine = Object.keys(local.coach).length > 0 || !!local.coachNote;
    return mine ? { ...incoming, coach: local.coach, coachNote: local.coachNote } : incoming;
  }
  return { ...local, coach: incoming.coach, coachNote: incoming.coachNote };
}

export const fileSlug = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "sem-nome";

/* ------------------------------------------------------ próximo passo */

export interface NextStep {
  title: string;
  detail: string;
  action: "recursos" | "ensaio" | "ficha" | "entrega" | null;
}

export const runProblems = (r: StageRun) => r.restarts + r.interventions + r.overtime;

/** Uma coisa só para fazer agora, na ordem em que uma depende da outra. */
export function nextStep(p: Project, prepLeft: number): NextStep {
  if (p.features.length < FEATURE_COUNT)
    return { title: "Escolham os quatro recursos", detail: `${p.features.length} de ${FEATURE_COUNT} escolhidos. Eles aparecem em todas as avaliações.`, action: "recursos" };
  const last = p.rehearsals.at(-1);
  if (!last) return { title: "Façam o primeiro ensaio com o relógio", detail: "O cronômetro guarda tempo, reinícios e intervenções aqui.", action: "ensaio" };
  if (last.showSec < 90) return { title: "Alonguem a apresentação", detail: "O último ensaio ficou abaixo de 1:30, e isso vale nota zero.", action: "ensaio" };
  if (runProblems(last) > 0)
    return { title: "Ensaiem de novo para limpar os descontos", detail: `O último ensaio perderia ${runProblems(last) * 3} pontos de palco.`, action: "ensaio" };
  if (!evaluateSheet("palco1", p.self.palco1).complete)
    return { title: "Avaliem o ensaio pela ficha do palco", detail: "É a ficha de maior peso na nota final.", action: "ficha" };
  if (prepLeft > 0) return { title: "Fechem as entregas", detail: `Faltam ${prepLeft} ${prepLeft === 1 ? "item" : "itens"} da lista.`, action: "entrega" };
  const missing = finalScore(p.etapa, p.self).missing.filter((s) => s !== "palco2" && s !== "stand");
  if (missing.length) return { title: `Avaliem a ficha: ${SHEETS[missing[0]].label}`, detail: "Com ela a estimativa fica mais completa.", action: "ficha" };
  const gain = biggestGains(p.etapa, p.self, 1)[0];
  return gain
    ? { title: `Melhorem: ${gain.criterion.label}`, detail: `Até +${fmtPts(gain.gain)} na nota final (${SHEETS[gain.sheet].label}).`, action: "ficha" }
    : { title: "Tudo em dia", detail: "Continuem ensaiando nas condições da competição.", action: null };
}

/** O cronograma cobre exatamente as equipes de agora? */
export const scheduleIsStale = (e: ArtEvent) =>
  e.slots.length > 0 && (e.slots.length !== e.teams.length * 3 || e.teams.some((t) => !e.slots.some((s) => s.teamId === t.id)));


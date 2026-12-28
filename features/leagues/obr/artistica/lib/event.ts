/** Etapa vista pela organização: classificação e cronograma. Funções puras. */
import type { Etapa, Nivel } from "./rules";
import { finalScore, type FinalScore, type SheetSet } from "./sheets";

/* -------------------------------------------------------- classificação */

export interface RankInput {
  id: string;
  name: string;
  nivel: Nivel;
  sheets: SheetSet;
}

export interface RankRow<T extends RankInput = RankInput> {
  team: T;
  score: FinalScore;
  position: number;
  /** Empate que nenhum critério resolveu: exige nova apresentação. */
  tied: boolean;
}

/** Nota → maior soma dos palcos → menos pontos descontados → empate mantido. */
export function rankTeams<T extends RankInput>(etapa: Etapa, nivel: Nivel, teams: T[]): RankRow<T>[] {
  const cmp = (a: FinalScore, b: FinalScore) => b.total - a.total || b.stageSum - a.stageSum || a.deduction - b.deduction;
  const rows = teams
    .filter((t) => t.nivel === nivel)
    .map((team) => ({ team, score: finalScore(etapa, team.sheets) }))
    .sort((a, b) => cmp(a.score, b.score) || a.team.name.localeCompare(b.team.name, "pt-BR"));
  const out: RankRow<T>[] = [];
  rows.forEach((r, i) => {
    const same = (o?: { score: FinalScore }) => !!o && cmp(o.score, r.score) === 0;
    const position = same(rows[i - 1]) ? out[i - 1].position : i + 1;
    // Quem ainda não tem nota nenhuma não está "empatado", só não foi avaliado.
    const scored = r.score.parts.some((p) => p.started);
    out.push({ ...r, position, tied: scored && (same(rows[i - 1]) || same(rows[i + 1])) });
  });
  return out;
}

/** CSV para o Excel em português; texto que começa como fórmula é neutralizado. */
export function rankingCsv(etapa: Etapa, rows: RankRow[]): string {
  const cell = (v: string | number) => {
    if (typeof v === "number") return String(v).replace(".", ",");
    const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const labels = finalScore(etapa, {}).parts.map((p) => p.label);
  const lines: (string | number)[][] = [["Posição", "Equipe", "Nível", ...labels, "Nota final", "Soma dos palcos", "Descontos", "Situação"]];
  for (const r of rows)
    lines.push([
      r.position, r.team.name, r.team.nivel, ...r.score.parts.map((p) => p.raw), r.score.total, r.score.stageSum, r.score.deduction,
      r.tied ? "Empate" : r.score.missing.length ? "Parcial" : "Completa",
    ]);
  return "\uFEFF" + lines.map((l) => l.map(cell).join(";")).join("\r\n");
}

/* ----------------------------------------------------------- cronograma */

export interface ScheduleConfig {
  /** "HH:MM" */
  start: string;
  /** Minutos de palco por equipe, com a folga entre uma e outra. */
  stageMin: number;
  /** Minutos de entrevista, com a folga. */
  interviewMin: number;
  rooms: number;
  /** Descanso mínimo entre duas atividades da mesma equipe. */
  gapMin: number;
  /** Pausa geral; duração 0 = sem pausa. */
  breakStart: string;
  breakMin: number;
}

export const DEFAULT_SCHEDULE: ScheduleConfig = {
  start: "09:00", stageMin: 10, interviewMin: 15, rooms: 1, gapMin: 20, breakStart: "12:00", breakMin: 60,
};

export type SlotKind = "palco1" | "palco2" | "entrevista";

export interface Slot {
  teamId: string;
  kind: SlotKind;
  /** Minutos desde 0h. */
  start: number;
  end: number;
  room?: number;
}

export const toMinutes = (hhmm: string): number => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  return m ? Math.min(23, +m[1]) * 60 + Math.min(59, +m[2]) : 0;
};
export const fromMinutes = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/**
 * Palco 1 para todas, depois Palco 2, na ordem dada. As entrevistas entram nos
 * buracos, sem cruzar com o palco da equipe nem encostar no descanso mínimo.
 */
export function buildSchedule(teamIds: string[], cfg: ScheduleConfig): Slot[] {
  const t0 = toMinutes(cfg.start);
  const b0 = toMinutes(cfg.breakStart);
  const b1 = b0 + Math.max(0, cfg.breakMin);
  const stageMin = Math.max(7, cfg.stageMin);
  const interviewMin = Math.max(5, cfg.interviewMin);
  const skipBreak = (t: number, len: number) => (cfg.breakMin > 0 && t < b1 && t + len > b0 ? b1 : t);

  const slots: Slot[] = [];
  const lastEnd = new Map<string, number>();
  let t = t0;
  for (const kind of ["palco1", "palco2"] as const)
    for (const teamId of teamIds) {
      // Com poucas equipes, a segunda apresentação espera o descanso.
      const ready = lastEnd.has(teamId) ? lastEnd.get(teamId)! + cfg.gapMin : t;
      t = skipBreak(Math.max(t, ready), stageMin);
      slots.push({ teamId, kind, start: t, end: t + stageMin });
      t += stageMin;
      lastEnd.set(teamId, t);
    }

  const stage = new Map(teamIds.map((id) => [id, slots.filter((s) => s.teamId === id)]));
  const free = (id: string, a: number, b: number) => stage.get(id)!.every((s) => b + cfg.gapMin <= s.start || a >= s.end + cfg.gapMin);
  const rooms = Array.from({ length: Math.max(1, Math.min(6, Math.round(cfg.rooms))) }, () => t0);
  // Quem se apresenta por último é entrevistado primeiro: sobra mais folga.
  const waiting = [...teamIds].reverse();
  while (waiting.length) {
    const room = rooms.indexOf(Math.min(...rooms));
    const start = skipBreak(rooms[room], interviewMin);
    const i = waiting.findIndex((id) => free(id, start, start + interviewMin));
    if (i < 0) {
      rooms[room] = start + 5;
      continue;
    }
    slots.push({ teamId: waiting[i], kind: "entrevista", start, end: start + interviewMin, room: room + 1 });
    waiting.splice(i, 1);
    rooms[room] = start + interviewMin;
  }
  return slots.sort((a, b) => a.start - b.start || a.kind.localeCompare(b.kind));
}

/** Sorteio da ordem (Fisher-Yates). */
export function shuffle<T>(list: T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** "Nome; 2" ou "Nome" por linha. Sem nível, usa o padrão. */
export function parseTeams(text: string, fallback: Nivel): { name: string; nivel: Nivel }[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const m = /^(.*?)\s*[;,\t]\s*(?:n(?:í|i)vel\s*|n)?([12])$/i.exec(line);
      return { name: (m ? m[1] : line).trim().slice(0, 80), nivel: m ? (m[2] as Nivel) : fallback };
    })
    .filter((t) => t.name);
}

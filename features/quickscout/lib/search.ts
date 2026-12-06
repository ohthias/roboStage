/**
 * Pesquisa universal (pura): nome, código, cidade, estado e país do evento;
 * número e nome da equipe. Sem acento e sem diferença de maiúsculas.
 */
import { countryLabel } from "./event-types";
import type { EventListItem, QsTeam } from "./types";

export const fold = (s: string | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

export type SearchHit =
  | { kind: "event"; score: number; event: EventListItem }
  | { kind: "team"; score: number; team: Pick<QsTeam, "number" | "name" | "city" | "country"> };

function scoreField(q: string, value: string | undefined, weight: number) {
  const v = fold(value);
  if (!v) return 0;
  if (v === q) return 100 * weight;
  if (v.startsWith(q)) return 70 * weight;
  if (v.split(/[\s,\-/()]+/).some((w) => w.startsWith(q))) return 50 * weight;
  if (v.includes(q)) return 30 * weight;
  return 0;
}

export function searchEvents(query: string, events: EventListItem[], limit = 20): SearchHit[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const words = q.split(/\s+/).filter(Boolean);
  const hits: SearchHit[] = [];
  for (const e of events) {
    let score = 0;
    for (const w of words) {
      const s = Math.max(
        scoreField(w, e.code, 1.4),
        scoreField(w, e.name, 1),
        scoreField(w, e.city, 0.9),
        scoreField(w, e.stateProv, 0.7),
        scoreField(w, e.country, 0.6),
        scoreField(w, countryLabel(e.country), 0.6),
        scoreField(w, e.venue, 0.4),
      );
      if (s === 0) {
        score = 0;
        break;
      }
      score += s;
    }
    if (score > 0) hits.push({ kind: "event", score, event: e });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function searchTeams(query: string, teams: Pick<QsTeam, "number" | "name" | "city" | "country">[], limit = 10): SearchHit[] {
  const q = fold(query);
  if (!q) return [];
  const numeric = /^\d{1,5}$/.test(q);
  const hits: Extract<SearchHit, { kind: "team" }>[] = [];
  for (const t of teams) {
    const score = numeric
      ? String(t.number) === q
        ? 200
        : String(t.number).startsWith(q)
          ? 80
          : 0
      : scoreField(q, t.name, 1) || scoreField(q, t.city, 0.4);
    if (score > 0) hits.push({ kind: "team", score, team: t });
  }
  return hits.sort((a, b) => b.score - a.score || a.team.number - b.team.number).slice(0, limit);
}

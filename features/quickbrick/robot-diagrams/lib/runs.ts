/** Plano de Saídas (FLL): o que cabe nos 2:30 e em que ordem vale mais. */
import { clock, fmt, num, obj, plural, rows, text, type Issue } from "./shared";

export const MATCH_SECONDS = 150;
export type Run = { id: string; name: string; missions: string; points: number; /** s fora da base */ seconds: number; /** s para trocar o anexo antes de sair */ swap: number; /** % das vezes que dá certo */ rate: number; operator: string };
export type RunPlan = { runs: Run[]; notes: string };
export const MAX_RUNS = 12;

export function sanitizeRuns(raw: unknown): RunPlan {
  const d = obj(raw);
  return {
    runs: rows(d.runs, MAX_RUNS, (r, id) => ({ id, name: text(r.name, 60), missions: text(r.missions, 200), points: num(r.points, 0, 1000), seconds: num(r.seconds, 0, MATCH_SECONDS, 20), swap: num(r.swap, 0, 60, 5), rate: num(r.rate, 0, 100, 100), operator: text(r.operator, 60) })),
    notes: text(d.notes, 1000),
  };
}
export const expected = (r: Run) => (r.points * r.rate) / 100;
export const cost = (r: Run) => r.seconds + r.swap;

/** Cada saída com o relógio em que começa e termina. A primeira já sai montada: a troca dela não conta. */
export function timeline(runs: Run[]) {
  let at = 0;
  return runs.map((run, i) => {
    const start = at + (i ? run.swap : 0);
    const end = start + run.seconds;
    const from = at;
    at = end;
    return { run, from, start, end, fits: end <= MATCH_SECONDS };
  });
}
export function runTotals(runs: Run[]) {
  const line = timeline(runs);
  return { seconds: line.at(-1)?.end ?? 0, points: runs.reduce((s, r) => s + r.points, 0), expected: line.reduce((s, l) => s + (l.fits ? expected(l.run) : 0), 0) };
}

/** Ordem que garante mais pontos cedo: pontos esperados por segundo, do maior para o menor. */
export const bestOrder = (runs: Run[]) => [...runs].sort((a, b) => expected(b) / Math.max(1, cost(b)) - expected(a) / Math.max(1, cost(a)));
/** As saídas que somam mais sem passar do tempo (testa todas as combinações: no máximo 4096). */
export function bestSet(runs: Run[]): Run[] {
  let best: Run[] = [];
  let top = -1;
  for (let mask = 0; mask < 1 << runs.length; mask++) {
    const set = runs.filter((_, i) => mask & (1 << i));
    // Sai montada a que tem a troca mais demorada.
    const time = set.reduce((s, r) => s + cost(r), 0) - Math.max(0, ...set.map((r) => r.swap));
    const pts = set.reduce((s, r) => s + expected(r), 0);
    if (time <= MATCH_SECONDS && pts > top) {
      top = pts;
      best = set;
    }
  }
  const order = bestOrder(best);
  const first = order.reduce((a, b) => (b.swap > a.swap ? b : a), order[0]);
  return first ? [first, ...order.filter((r) => r !== first)] : [];
}

export function runIssues(p: RunPlan): Issue[] {
  const out: Issue[] = [];
  const { seconds } = runTotals(p.runs);
  const cut = timeline(p.runs).filter((l) => !l.fits);
  if (cut.length) out.push({ id: "tempo", level: "error", text: `Passa ${clock(seconds - MATCH_SECONDS)} dos 2:30. ${cut.map((c) => c.run.name || "Uma saída").join(", ")} não ${cut.length === 1 ? "termina" : "terminam"}.` });
  else if (p.runs.length && MATCH_SECONDS - seconds < 5) out.push({ id: "folga", level: "warning", text: "Sobram menos de 5 segundos. Qualquer atraso derruba a última saída." });
  const weak = p.runs.filter((r) => r.rate < 60 && r.points > 0);
  if (weak.length) out.push({ id: "acerto", level: "warning", text: `${weak.map((r) => r.name || "Uma saída").join(", ")} acerta menos de 60% das vezes. Treine antes ou deixe por último.` });
  const best = bestSet(p.runs).reduce((s, r) => s + expected(r), 0);
  const now = runTotals(p.runs).expected;
  if (best > now + 0.5) out.push({ id: "melhor", level: "warning", text: `Outra combinação rende ${fmt(best, 0)} pontos esperados, contra ${fmt(now, 0)} desta.` });
  return out;
}
export function summarizeRuns(raw: unknown): string {
  const { runs } = sanitizeRuns(raw);
  const t = runTotals(runs);
  return runs.length ? `${plural(runs.length, "saída", "saídas")}, ${clock(t.seconds)} de 2:30, ${fmt(t.expected, 0)} pontos esperados` : "Sem saídas";
}

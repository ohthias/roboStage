import type { ScoreLine, WroGame } from "./games";

/** Quantos objetos estão em cada estado: `counts["caixas.total"] = 3`. */
export type Sheet = { counts: Record<string, number>; surprise: number; repair: boolean };

export const emptySheet = (): Sheet => ({ counts: {}, surprise: 0, repair: false });

export const stateKey = (line: string, state: string) => `${line}.${state}`;

const clamp = (n: unknown, max: number) => {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0;
};

/** Objetos por estado, sem nunca passar do total da linha. */
export function lineCounts(line: ScoreLine, sheet: Sheet): number[] {
  let left = line.count;
  return line.states.map((s) => {
    const n = clamp(sheet.counts[stateKey(line.id, s.id)], left);
    left -= n;
    return n;
  });
}

/** Muda um estado e devolve a ficha nova, respeitando quantos objetos sobram. */
export function setCount(sheet: Sheet, line: ScoreLine, state: string, value: number): Sheet {
  const counts = lineCounts(line, sheet);
  const others = line.states.reduce((sum, s, i) => (s.id === state ? sum : sum + counts[i]), 0);
  return { ...sheet, counts: { ...sheet.counts, [stateKey(line.id, state)]: clamp(value, line.count - others) } };
}

/** Resposta crua de um estado: `undefined` = ainda não respondida. */
export const answer = (sheet: Sheet, line: ScoreLine, state: string): number | undefined => sheet.counts[stateKey(line.id, state)];

/** Quantos objetos de uma linha têm resposta em algum dos estados. */
const countIn = (line: ScoreLine, sheet: Sheet, states?: string[]) =>
  lineCounts(line, sheet).reduce((sum, n, i) => (!states || states.includes(line.states[i].id) ? sum + n : sum), 0);

export type Result = {
  /** Pontos de cada linha, já com as condições. */
  lines: Record<string, number>;
  /** Linhas marcadas que não valem porque falta a condição. */
  blocked: string[];
  sections: Record<string, number>;
  surprise: number;
  subtotal: number;
  total: number;
};

export function scoreGame(game: WroGame, sheet: Sheet): Result {
  const all = game.sections.flatMap((s) => s.lines);
  const lines: Record<string, number> = {};
  const blocked: string[] = [];

  const find = (id: string) => all.find((l) => l.id === id)!;
  /** Pontos da linha; estados com condição não atendida valem zero e marcam a linha. */
  const points = (line: ScoreLine) =>
    lineCounts(line, sheet).reduce((sum, n, i) => {
      const { needs, points: each } = line.states[i];
      if (n > 0 && needs) {
        const have = countIn(find(needs.line), sheet);
        if (have < (needs.min ?? 0) || have > (needs.max ?? Infinity)) {
          blocked.push(line.id);
          return sum;
        }
      }
      return sum + n * each;
    }, 0);
  const block = (line: ScoreLine) => {
    if (countIn(line, sheet) > 0) blocked.push(line.id);
    lines[line.id] = 0;
  };

  for (const line of all) {
    if (line.requires === "any") continue;
    if (line.requires) {
      const { line: id, states, min = 1 } = line.requires;
      if (countIn(find(id), sheet, states) < min) {
        block(line);
        continue;
      }
    }
    lines[line.id] = points(line);
  }

  const tasks = Object.values(lines).reduce((a, b) => a + b, 0);
  for (const line of all.filter((l) => l.requires === "any")) {
    if (tasks > 0) lines[line.id] = points(line);
    else block(line);
  }

  const surprise = game.surpriseMax ? clamp(sheet.surprise, game.surpriseMax) : 0;
  const subtotal = Object.values(lines).reduce((a, b) => a + b, 0) + surprise;
  return {
    lines,
    blocked,
    sections: Object.fromEntries(game.sections.map((s) => [s.id, s.lines.reduce((a, l) => a + lines[l.id], 0)])),
    surprise,
    subtotal,
    total: game.repairHalves && sheet.repair ? subtotal / 2 : subtotal,
  };
}

/* ------------------------------------------------------------ rodadas */

export type Run = { id: string; game: string; total: number; seconds: number | null; at: string };

/** Mais pontos primeiro; no empate, menor tempo. Rodada sem tempo perde o desempate. */
export const compareRuns = (a: Run, b: Run) => b.total - a.total || (a.seconds ?? Infinity) - (b.seconds ?? Infinity);

export const bestRun = (runs: readonly Run[], game: string) => runs.filter((r) => r.game === game).sort(compareRuns)[0];

/** Máximo da documentação do carro autônomo. */
export const JOURNAL_MAX = 30;

/** Nota do evento com o carro autônomo, 2024 a 2026: as duas melhores rodadas e até 30 da documentação. */
export const carTotal = (parts: { open: number; obstacle: number; journal: number }) => parts.open + parts.obstacle + clamp(parts.journal, JOURNAL_MAX);

/** Nota final da Future Engineers 2027 (até 500): missões, missão secreta e documentação. */
export function engineersTotal(parts: { mission1: number; mission2: number; secret: number; docs: readonly number[] }) {
  return parts.mission1 + parts.mission2 + clamp(parts.secret, 100) + parts.docs.reduce((a, b) => a + b, 0);
}

export const formatPoints = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
export const formatClock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

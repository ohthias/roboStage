import "server-only";
import { dayKey, dayNumber, dayOf, previousDay } from "./days";
import { isWord } from "./dictionary.server";
import { openWord } from "./class-word.server";
import { CLASS_ROWS, HINT, MODES, MODE_KEYS, canHint, emptyBoards, hintFor, isMode, markGuess, plain, type Answer, type Mode, type Reply, type Today } from "./game";
import { lengthOf, schedule, type DayWords } from "./schedule";
import { seed } from "./seed.server";
import { BATCHES, type Entry, type League } from "./words";

const days: DayWords[] = [];
let source: ReturnType<typeof schedule> | null = null;
function wordsOf(day: string): DayWords {
  source ??= schedule(BATCHES, seed());
  const n = Math.max(1, dayNumber(day));
  while (days.length < n) days.push(source.next().value);
  return days[n - 1];
}

export function today(now = Date.now()): Today {
  const day = dayKey(now);
  const words = wordsOf(day);
  return { day, number: dayNumber(day), lengths: Object.fromEntries(MODE_KEYS.map((m) => [m, lengthOf(words[m][0])])) as Record<Mode, number> };
}

/* --------------------------------- jogo --------------------------------- */

export type PlayError = "invalid" | "day" | "unknown" | "link";
type Result = { ok: true; reply: Reply } | { ok: false; error: PlayError };
type Puzzle = { answers: Answer[]; rows: number };

const fail = (error: PlayError): Result => ({ ok: false, error });

function puzzleOf({ mode, day, turma }: Record<string, unknown>, now: number): Puzzle | PlayError {
  if (turma !== undefined) {
    const answer = openWord(turma);
    return answer ? { answers: [answer], rows: CLASS_ROWS } : "link";
  }
  if (!isMode(mode)) return "invalid";
  const current = dayKey(now);
  // Quem começou antes da meia-noite pode terminar.
  if ((day !== current && day !== previousDay(current)) || dayNumber(day) < 1) return "day";
  return { answers: wordsOf(day)[mode].map(([word, definition]) => ({ word, definition })), rows: MODES[mode].rows };
}

/**
 * Refaz o jogo inteiro a cada jogada: o servidor não guarda nada de quem joga.
 * A resposta só sai no fim; uma dica, só depois de gastar a linha.
 */
export function play(body: unknown, now = Date.now()): Result {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const puzzle = puzzleOf(input, now);
  if (typeof puzzle === "string") return fail(puzzle);

  const words = puzzle.answers.map((a) => plain(a.word));
  const length = words[0].length;
  const { moves } = input;
  if (!Array.isArray(moves) || moves.length < 1 || moves.length > puzzle.rows) return fail("invalid");

  const boards = emptyBoards(words.length);
  for (const [used, move] of (moves as unknown[]).entries()) {
    if (boards.every((b) => b.solved)) return fail("invalid");
    if (move === HINT) {
      if (!canHint(boards, used, puzzle.rows, length)) return fail("invalid");
      boards.forEach((b, i) => !b.solved && b.rows.push(hintFor(b, words[i])));
      continue;
    }
    if (typeof move !== "string" || move.length !== length || !/^[a-z]+$/.test(move)) return fail("invalid");
    if (!words.includes(move) && !isWord(move)) return fail("unknown");
    boards.forEach((b, i) => {
      if (b.solved) return;
      b.rows.push(markGuess(move, words[i]));
      b.solved = move === words[i];
    });
  }

  const won = boards.every((b) => b.solved);
  const done = won || moves.length === puzzle.rows;
  return { ok: true, reply: { boards, won, done, ...(done && { answers: puzzle.answers }) } };
}

/* ------------------------------- glossário ------------------------------- */

export type PastWord = Answer & { league?: League; day: string };

/** Palavras dos dias encerrados, em ordem alfabética, com a última vez que saíram. */
export function pastWords(now = Date.now()): PastWord[] {
  const last = new Map<Entry, string>();
  for (let n = 1; n < dayNumber(dayKey(now)); n++) {
    const day = dayOf(n);
    for (const entry of Object.values(wordsOf(day)).flat()) last.set(entry, day);
  }
  return [...last].map(([[word, definition, league], day]) => ({ word, definition, league, day })).sort((a, b) => a.word.localeCompare(b.word, "pt-BR"));
}

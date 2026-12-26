/** Regras do Torque: funções puras, usadas no servidor, na tela e nos testes. */

export const ATTEMPTS = 6;
export const MIN_LETTERS = 5;
export const MAX_LETTERS = 10;

/** letra certa no lugar certo, certa em outro lugar, fora da palavra */
export type Mark = "hit" | "near" | "miss";

/** o que `POST /api/torque` devolve */
export type TorqueReply = {
  day: string;
  marks: Mark[][];
  done: boolean;
  won: boolean;
  /** só no fim do jogo */
  answer?: { word: string; definition: string };
};
export type TorqueToday = { day: string; number: number; length: number };

/** minúsculas, sem acento e com ç = c: "Ação" → "acao" */
export const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Marca a tentativa. Primeiro os acertos; depois cada letra que sobrou na
 * resposta serve uma vez só, da esquerda para a direita. Assim, um segundo "r"
 * não aparece como certo se a palavra só tem um.
 */
export function markGuess(guess: string, answer: string): Mark[] {
  const g = [...plain(guess)];
  const a = [...plain(answer)];
  const left = new Map<string, number>();
  a.forEach((c, i) => g[i] !== c && left.set(c, (left.get(c) ?? 0) + 1));
  return g.map((c, i) => {
    if (c === a[i]) return "hit";
    const n = left.get(c) ?? 0;
    if (!n) return "miss";
    left.set(c, n - 1);
    return "near";
  });
}

const RANK: Record<Mark, number> = { miss: 0, near: 1, hit: 2 };
/** melhor marca de cada letra, para pintar o teclado */
export function keyMarks(guesses: readonly string[], marks: readonly Mark[][]): Record<string, Mark> {
  const out: Record<string, Mark> = {};
  guesses.forEach((g, r) =>
    [...g].forEach((c, i) => {
      const m = marks[r]?.[i];
      if (m && (!out[c] || RANK[m] > RANK[out[c]])) out[c] = m;
    }),
  );
  return out;
}

/* -------------------------------- o dia -------------------------------- */

const DAY_MS = 86_400_000;
/** o Brasil não tem horário de verão desde 2019: Brasília é sempre UTC−3 */
const BRASILIA_MS = -3 * 3_600_000;
/** dia do Torque nº 1 */
export const FIRST_DAY = "2026-12-26";

/** "2026-12-26" no horário de Brasília */
export const dayKey = (now: number) => new Date(now + BRASILIA_MS).toISOString().slice(0, 10);
/** número do jogo naquele dia; o primeiro é 1 */
export const dayNumber = (day: string) => Math.round((Date.parse(day) - Date.parse(FIRST_DAY)) / DAY_MS) + 1;
export const previousDay = (day: string) => new Date(Date.parse(day) - DAY_MS).toISOString().slice(0, 10);
export const msToMidnight = (now: number) => DAY_MS - ((((now + BRASILIA_MS) % DAY_MS) + DAY_MS) % DAY_MS);

/* ------------------------------ estatísticas ------------------------------ */

export type Stats = {
  played: number;
  won: number;
  streak: number;
  best: number;
  /** vitórias por número de tentativas */
  dist: number[];
  /** último dia contado */
  last: string | null;
};
export const EMPTY_STATS: Stats = { played: 0, won: 0, streak: 0, best: 0, dist: [0, 0, 0, 0, 0, 0], last: null };

/** soma um jogo terminado; o mesmo dia nunca conta duas vezes */
export function addResult(s: Stats, day: string, won: boolean, tries: number): Stats {
  if (s.last && s.last >= day) return s;
  const streak = won ? (s.last === previousDay(day) ? s.streak : 0) + 1 : 0;
  return {
    played: s.played + 1,
    won: s.won + +won,
    streak,
    best: Math.max(s.best, streak),
    dist: s.dist.map((n, i) => n + +(won && i === tries - 1)),
    last: day,
  };
}
/** a sequência só vale se o último jogo foi hoje ou ontem */
export const currentStreak = (s: Stats, today: string) => (s.last === today || s.last === previousDay(today) ? s.streak : 0);

/* --------------------------------- salvo --------------------------------- */

export type SavedGame = { day: string; length: number; guesses: string[]; marks: Mark[][]; won: boolean; done: boolean; answer: { word: string; definition: string } | null };
export type Saved = { game: SavedGame | null; stats: Stats };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v);

/** o que veio do navegador pode estar velho ou estragado */
export function sanitizeSaved(raw: unknown): Saved {
  const r = isObj(raw) ? raw : {};
  const s = isObj(r.stats) ? r.stats : {};
  const dist = Array.isArray(s.dist) ? s.dist : [];
  const stats: Stats = {
    played: count(s.played),
    won: count(s.won),
    streak: count(s.streak),
    best: count(s.best),
    dist: EMPTY_STATS.dist.map((_, i) => count(dist[i])),
    last: isDay(s.last) ? s.last : null,
  };
  const g = isObj(r.game) ? r.game : null;
  let game: SavedGame | null = null;
  if (g && isDay(g.day) && Array.isArray(g.guesses) && Array.isArray(g.marks) && g.guesses.length === g.marks.length && g.guesses.length <= ATTEMPTS) {
    const length = count(g.length);
    const ok = g.guesses.every((w, i) => {
      const m = (g.marks as unknown[])[i];
      return typeof w === "string" && w.length === length && Array.isArray(m) && m.length === length && m.every((x) => typeof x === "string" && x in RANK);
    });
    const a = isObj(g.answer) && typeof g.answer.word === "string" && typeof g.answer.definition === "string" ? { word: g.answer.word, definition: g.answer.definition } : null;
    if (ok && length >= MIN_LETTERS && length <= MAX_LETTERS)
      game = { day: g.day, length, guesses: g.guesses as string[], marks: g.marks as Mark[][], won: g.won === true, done: g.done === true && !!a, answer: a };
  }
  return { game, stats };
}

/* ------------------------------- compartilhar ------------------------------- */

/** formas diferentes, para não depender só da cor */
const SHARE: Record<Mark, string> = { hit: "🟩", near: "🔶", miss: "⬛" };
export function shareText(number: number, marks: readonly Mark[][], won: boolean, url: string): string {
  return [`Torque nº ${number}: ${won ? marks.length : "X"}/${ATTEMPTS}`, "", ...marks.map((row) => row.map((m) => SHARE[m]).join("")), "", url].join("\n");
}

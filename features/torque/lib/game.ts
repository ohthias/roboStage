/** Regras do Torque, sem React nem servidor. */

/** Binário, na física, é o par de forças que faz um corpo girar: é ele que produz torque. */
export const MODES = {
  facil: { label: "Fácil", min: 5, max: 6, words: 1, rows: 6 },
  medio: { label: "Médio", min: 7, max: 8, words: 1, rows: 6 },
  dificil: { label: "Difícil", min: 9, max: 10, words: 1, rows: 6 },
  binario: { label: "Binário", min: 5, max: 7, words: 2, rows: 7 },
} as const;
export type Mode = keyof typeof MODES;
export const MODE_KEYS = Object.keys(MODES) as Mode[];
export const isMode = (v: unknown): v is Mode => typeof v === "string" && Object.hasOwn(MODES, v);

/** Palavra criada para uma turma. */
export const CLASS_ROWS = 6;
export const MIN_LETTERS = 5;
export const MAX_LETTERS = 10;
export const MAX_ROWS = 7;

/** lugar certo, outro lugar, fora da palavra */
export type Mark = "hit" | "near" | "miss";
export type Hint = { at: number; letter: string };
/** `null`: pediram dica, mas esta palavra já não tinha o que revelar. */
export type Row = Mark[] | Hint | null;
/** As linhas de uma palavra. Param na que acertou. */
export type Board = { rows: Row[]; solved: boolean };

/** Uma jogada é uma palavra ou um pedido de dica. As duas gastam uma linha. */
export const HINT = "?";

export type Answer = { word: string; definition: string };
export type Today = { day: string; number: number; lengths: Record<Mode, number> };
export type Reply = {
  boards: Board[];
  done: boolean;
  won: boolean;
  /** só no fim do jogo */
  answers?: Answer[];
};

/** "Ação" → "acao" */
export const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export const isMarks = (row: Row): row is Mark[] => Array.isArray(row);

/**
 * Primeiro os acertos; depois, cada letra que sobrou na resposta serve uma vez
 * só, da esquerda para a direita.
 */
export function markGuess(guess: string, answer: string): Mark[] {
  const left = new Map<string, number>();
  [...answer].forEach((c, i) => {
    if (guess[i] !== c) left.set(c, (left.get(c) ?? 0) + 1);
  });
  return [...guess].map((c, i) => {
    if (c === answer[i]) return "hit";
    const n = left.get(c) ?? 0;
    if (n === 0) return "miss";
    left.set(c, n - 1);
    return "near";
  });
}

/** Posições que ainda não apareceram, nem por acerto nem por dica. */
export function hiddenSpots(rows: readonly Row[], length: number): number[] {
  const known = new Set<number>();
  for (const row of rows) {
    if (isMarks(row)) row.forEach((m, i) => m === "hit" && known.add(i));
    else if (row) known.add(row.at);
  }
  return Array.from({ length }, (_, i) => i).filter((i) => !known.has(i));
}

/** A dica nunca entrega a última letra que falta. */
const canReveal = (board: Board, length: number) => !board.solved && hiddenSpots(board.rows, length).length > 1;

/** Precisa sobrar uma linha para o palpite. */
export const canHint = (boards: readonly Board[], used: number, rows: number, length: number) => used < rows - 1 && boards.some((b) => canReveal(b, length));

export function hintFor(board: Board, answer: string): Hint | null {
  if (!canReveal(board, answer.length)) return null;
  const spots = hiddenSpots(board.rows, answer.length);
  // Sempre a mesma para o mesmo jogo: recarregar a página não rende outra letra.
  const at = spots[(answer.charCodeAt(0) + board.rows.length) % spots.length];
  return { at, letter: answer[at] };
}

export const emptyBoards = (words: number): Board[] => Array.from({ length: words }, () => ({ rows: [], solved: false }));

const RANK: Record<Mark, number> = { miss: 0, near: 1, hit: 2 };
/** Melhor marca de cada letra em uma das palavras, para o teclado. */
export function keyMarks(moves: readonly string[], board: Board): Record<string, Mark> {
  const out: Record<string, Mark> = {};
  board.rows.forEach((row, r) => {
    if (isMarks(row))
      row.forEach((m, i) => {
        const c = moves[r][i];
        if (!out[c] || RANK[m] > RANK[out[c]]) out[c] = m;
      });
    else if (row) out[row.letter] = "hit";
  });
  return out;
}

/* ------------------------------ compartilhar ------------------------------ */

/** Formas iguais às da tela, para não depender só da cor. */
const SHARE: Record<Mark, string> = { hit: "🟩", near: "🟡", miss: "⬛" };

export function shareText(title: string, reply: Pick<Reply, "boards" | "won">, used: number, rows: number, length: number, url: string): string {
  const hints = Array.from({ length: used }, (_, r) => reply.boards.some((b) => b.rows[r] !== undefined && !isMarks(b.rows[r]))).filter(Boolean).length;
  const score = `${reply.won ? used : "X"}/${rows}${hints ? `, com ${hints} ${hints === 1 ? "dica" : "dicas"}` : ""}`;
  const line = (row: Row | undefined) => (row === undefined ? "⬜".repeat(length) : isMarks(row) ? row.map((m) => SHARE[m]).join("") : "💡".padEnd(length + 1, "⬜"));
  const grid = Array.from({ length: used }, (_, r) => reply.boards.map((b) => line(b.rows[r])).join("  "));
  return [`${title}: ${score}`, "", ...grid, "", url].join("\n");
}

/* -------------------------------- turma -------------------------------- */

export const CLASS_DEFINITION_MAX = 120;

/** O que há de errado com a palavra da turma, ou `null`. */
export function classWordError(word: string, definition: string): string | null {
  if (!/^[a-z]+$/.test(plain(word))) return "Use uma palavra só, sem espaço, hífen ou número.";
  const n = plain(word).length;
  if (n < MIN_LETTERS || n > MAX_LETTERS) return `A palavra precisa ter de ${MIN_LETTERS} a ${MAX_LETTERS} letras. Esta tem ${n}.`;
  if (definition.length > CLASS_DEFINITION_MAX) return `A definição pode ter até ${CLASS_DEFINITION_MAX} caracteres.`;
  if (/https?:|www\./i.test(definition)) return "A definição não pode ter links.";
  return null;
}

/**
 * Regras das provas, sem banco e sem navegador. O servidor usa isto para
 * corrigir, contar o tempo e decidir o que o aluno pode ver.
 */
import type { Difficulty, ExamItem, ExamReveal, ExamStatus } from "@/db/schema";

/* ------------------------------------------------------------ código de acesso */

/** Sem 0/O, 1/I/L: ninguém erra ao copiar da lousa. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export function makeCode(randomInt: (max: number) => number): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}
/** Aceita minúsculas, espaço e hífen. `null` quando não pode ser um código. */
export function parseCode(raw: unknown): string | null {
  const s = typeof raw === "string" ? raw.toUpperCase().replace(/[\s-]/g, "") : "";
  return s.length === CODE_LENGTH && [...s].every((c) => CODE_ALPHABET.includes(c)) ? s : null;
}
export const showCode = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`;

/* ------------------------------------------------------------------- situação */

type Timing = { status: ExamStatus; opensAt: Date | null; closesAt: Date | null };
export type ExamPhase = "rascunho" | "agendada" | "aberta" | "encerrada";

export function examPhase(e: Timing, now: Date): ExamPhase {
  if (e.status === "draft") return "rascunho";
  if (e.status === "closed" || (e.closesAt && e.closesAt <= now)) return "encerrada";
  return e.opensAt && e.opensAt > now ? "agendada" : "aberta";
}
export const PHASE_LABEL: Record<ExamPhase, string> = { rascunho: "Rascunho", agendada: "Agendada", aberta: "Aberta", encerrada: "Encerrada" };

/** Fim da tentativa: a duração ou o fechamento da prova, o que vier primeiro. */
export function attemptDeadline(e: { durationMinutes: number | null; closesAt: Date | null }, startedAt: Date): Date | null {
  const byTime = e.durationMinutes ? startedAt.getTime() + e.durationMinutes * 60_000 : Infinity;
  const end = Math.min(byTime, e.closesAt?.getTime() ?? Infinity);
  return Number.isFinite(end) ? new Date(end) : null;
}

/** Folga para a última resposta chegar pela rede. */
export const GRACE_MS = 5_000;
export const isOver = (deadline: Date | null, now: Date, grace = GRACE_MS) => !!deadline && now.getTime() > deadline.getTime() + grace;

/* ---------------------------------------------------------------- embaralhar */

function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
function shuffled(n: number, seed: string): number[] {
  let a = seedOf(seed);
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const list = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

type Shuffle = { shuffleQuestions: boolean; shuffleOptions: boolean };
/** Ordem de uma tentativa. Sai do id dela, então é a mesma ao retomar e não precisa ser guardada. */
export function orderFor(items: readonly ExamItem[], e: Shuffle, attemptId: string): { item: ExamItem; options: number[] }[] {
  const natural = (n: number) => Array.from({ length: n }, (_, i) => i);
  const order = e.shuffleQuestions ? shuffled(items.length, attemptId) : natural(items.length);
  return order.map((i) => ({
    item: items[i],
    options: e.shuffleOptions ? shuffled(items[i].options.length, `${attemptId}:${items[i].id}`) : natural(items[i].options.length),
  }));
}

/* --------------------------------------------------------- o que o aluno recebe */

/** Questão sem gabarito, explicação, tema ou origem. É tudo o que sai do servidor durante a prova. */
export type StudentItem = { id: string; statement: string; code?: string; options: string[] };

export function toStudentItems(items: readonly ExamItem[], e: Shuffle, attemptId: string): StudentItem[] {
  return orderFor(items, e, attemptId).map(({ item, options }) => ({
    id: item.id,
    statement: item.statement,
    ...(item.code ? { code: item.code } : {}),
    options: options.map((o) => item.options[o]),
  }));
}
/** Posições vistas na tela → índices originais. Ignora questão ou posição que não existe; `null` apaga. */
export function toStored(items: readonly ExamItem[], e: Shuffle, attemptId: string, seen: unknown): Record<string, number | null> {
  const raw = seen && typeof seen === "object" ? (seen as Record<string, unknown>) : {};
  const out: Record<string, number | null> = {};
  for (const { item, options } of orderFor(items, e, attemptId)) {
    if (!Object.hasOwn(raw, item.id)) continue;
    const v = raw[item.id];
    if (v === null) out[item.id] = null;
    else if (Number.isInteger(v) && options[v as number] !== undefined) out[item.id] = options[v as number];
  }
  return out;
}
export function toSeen(items: readonly ExamItem[], e: Shuffle, attemptId: string, stored: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { item, options } of orderFor(items, e, attemptId)) {
    const pos = options.indexOf(stored[item.id]);
    if (pos >= 0) out[item.id] = pos;
  }
  return out;
}

export const REVEALS: { id: ExamReveal; label: string; hint: string }[] = [
  { id: "encerramento", label: "Depois que a prova encerrar", hint: "Nota, gabarito e explicações para todos ao mesmo tempo. O mais seguro." },
  { id: "envio", label: "Logo após o envio", hint: "A nota sai na hora; o gabarito, quando acabarem as tentativas. Quem termina antes pode contar as respostas." },
  { id: "nota", label: "Só a nota", hint: "Mostra a nota no envio e nunca o gabarito." },
  { id: "nunca", label: "Não mostrar nada", hint: "O aluno só vê que a prova foi entregue." },
];

/** O que esta tentativa entregue pode mostrar ao aluno agora. */
export function feedbackFor(e: Timing & { reveal: ExamReveal; maxAttempts: number }, attemptsSubmitted: number, now: Date): { score: boolean; key: boolean } {
  const closed = examPhase(e, now) === "encerrada";
  switch (e.reveal) {
    case "encerramento":
      return { score: closed, key: closed };
    case "envio":
      return { score: true, key: closed || attemptsSubmitted >= e.maxAttempts };
    case "nota":
      return { score: true, key: false };
    default:
      return { score: false, key: false };
  }
}

/* -------------------------------------------------------------------- correção */

export type ThemeScore = { theme: string; correct: number; total: number };
export type Grade = { correct: number; total: number; byTheme: ThemeScore[] };

export function grade(items: readonly ExamItem[], answers: Record<string, number>): Grade {
  const themes = new Map<string, ThemeScore>();
  let correct = 0;
  for (const item of items) {
    const t = themes.get(item.theme) ?? { theme: item.theme, correct: 0, total: 0 };
    t.total++;
    if (answers[item.id] === item.correct) {
      t.correct++;
      correct++;
    }
    themes.set(item.theme, t);
  }
  return { correct, total: items.length, byTheme: [...themes.values()] };
}
export const pct = (correct: number, total: number) => (total ? Math.round((correct / total) * 100) : 0);

/** Abaixo disto o tema entra em "o que revisar". */
export const REVIEW_BELOW = 60;
export const weakThemes = (themes: readonly ThemeScore[]) =>
  themes.filter((t) => t.total > 0 && pct(t.correct, t.total) < REVIEW_BELOW).sort((a, b) => a.correct / a.total - b.correct / b.total);

export function sumThemes(lists: readonly (readonly ThemeScore[])[]): ThemeScore[] {
  const all = new Map<string, ThemeScore>();
  for (const t of lists.flat()) {
    const cur = all.get(t.theme) ?? { theme: t.theme, correct: 0, total: 0 };
    cur.correct += t.correct;
    cur.total += t.total;
    all.set(t.theme, cur);
  }
  return [...all.values()];
}

/** Acerto e escolhas por questão, contando a melhor tentativa de cada aluno. */
export function questionStats(items: readonly ExamItem[], answers: readonly Record<string, number>[]) {
  return items.map((item) => {
    const picks = item.options.map((_, i) => answers.filter((a) => a[item.id] === i).length);
    return { id: item.id, picks, blank: answers.length - picks.reduce((s, n) => s + n, 0), correct: picks[item.correct] ?? 0, answered: answers.length };
  });
}

/* --------------------------------------------------------- questões e validação */

export const MAX_ITEMS = 60;
export const MAX_IMPORT = 200;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 5;
const DIFFICULTIES: Difficulty[] = ["facil", "medio", "dificil"];

export type QuestionInput = Omit<ExamItem, "id" | "bank" | "question">;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");

/** Limpa uma questão vinda do navegador. Não exige que esteja completa: rascunho pode ter lacunas. */
export function cleanQuestion(raw: unknown): QuestionInput {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const options = (Array.isArray(r.options) ? r.options : []).slice(0, MAX_OPTIONS).map((o) => text(o, 500));
  while (options.length < MIN_OPTIONS) options.push("");
  const code = text(r.code, 3000);
  return {
    theme: text(r.theme, 40) || "Geral",
    difficulty: DIFFICULTIES.includes(r.difficulty as Difficulty) ? (r.difficulty as Difficulty) : "medio",
    statement: text(r.statement, 3000),
    ...(code ? { code } : {}),
    options,
    correct: Number.isInteger(r.correct) && (r.correct as number) >= 0 && (r.correct as number) < options.length ? (r.correct as number) : 0,
    explanation: text(r.explanation, 2000),
  };
}
/** O que falta para a questão valer numa prova. */
export function questionProblem(q: QuestionInput): string | null {
  if (!q.statement) return "falta o enunciado";
  if (q.options.some((o) => !o)) return "há alternativa em branco";
  if (new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length) return "há alternativas repetidas";
  if (!q.options[q.correct]) return "falta marcar a alternativa certa";
  return null;
}

export function publishProblems(e: { title: string; items: ExamItem[]; opensAt: Date | null; closesAt: Date | null }, now: Date): string[] {
  const out: string[] = [];
  if (!e.title.trim()) out.push("Dê um título.");
  if (!e.items.length) out.push("Coloque ao menos uma questão.");
  e.items.forEach((q, i) => {
    const p = questionProblem(q);
    if (p) out.push(`Questão ${i + 1}: ${p}.`);
  });
  if (e.closesAt && e.closesAt <= now) out.push("O encerramento precisa ser depois de agora.");
  if (e.opensAt && e.closesAt && e.closesAt <= e.opensAt) out.push("O encerramento precisa ser depois da abertura.");
  return out;
}

/* ------------------------------------------------------------------------- CSV */

/** `;` e BOM para abrir certo no Excel em português. O apóstrofo impede que um nome vire fórmula. */
export function toCsv(rows: readonly (readonly (string | number | null)[])[]): string {
  const cell = (v: string | number | null) => {
    let s = v === null ? "" : String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `\uFEFF${rows.map((r) => r.map(cell).join(";")).join("\r\n")}\r\n`;
}

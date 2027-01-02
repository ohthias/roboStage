/**
 * Texto de um arquivo → questões. Vale para Markdown e para o texto tirado de
 * um PDF. Não adivinha o gabarito: sem marcação, `correct` fica nulo e a tela
 * pede para a pessoa marcar.
 */
import { MAX_OPTIONS, MIN_OPTIONS, type QuestionInput } from "../lib/exam-core";

export type ParsedQuestion = Omit<QuestionInput, "correct"> & { correct: number | null; notes: string[] };
export type ParseResult = { questions: ParsedQuestion[]; warnings: string[] };

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export const LETTER = "abcde";

export function difficultyOf(v: string): QuestionInput["difficulty"] | null {
  const s = plain(v);
  return /^(facil|baixa|1)/.test(s) ? "facil" : /^(medi|normal|2)/.test(s) ? "medio" : /^(dificil|alta|avancad|3)/.test(s) ? "dificil" : null;
}
/** "C", "(c)", "3", "alternativa C" ou o próprio texto da alternativa. */
export function answerOf(v: string, options: readonly string[]): number | null {
  const s = plain(v).replace(/^(alternativa|letra|opcao)\s+/, "").replace(/[().:*\s]+$/g, "").replace(/^[(*\s]+/, "");
  if (/^[a-e]$/.test(s)) return LETTER.indexOf(s) < options.length ? LETTER.indexOf(s) : null;
  const byText = options.findIndex((o) => plain(o) === plain(v));
  if (byText >= 0) return byText;
  return /^[1-5]$/.test(s) && Number(s) <= options.length ? Number(s) - 1 : null;
}

/** Tira a marcação do Markdown que não aparece na prova. */
const unmark = (s: string) =>
  s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, "$1 ($2)")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(?<![\w*])\*(?!\s)([^*\n]+?)\*(?![\w*])/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\\([*_`#.()[\]-])/g, "$1")
    .trim();

const EXPLICIT = /^(?:#{1,6}\s*)?\**\s*(?:quest[ãa]o|pergunta)\s*(?:n[ºo°.]*\s*)?(\d{1,3})\s*\**\s*[.):–—-]?\s*\**\s*(.*)$/i;
const NUMBERED = /^(?:#{1,6}\s*)?\**\s*(\d{1,3})\s*[.)]\s*\**\s+(.+)$/;
const OPTION = /^(?:[-+*]\s+)?(\[[ xX]\]\s*)?(\*{0,2}|✓\s*|✔\s*)\(?([a-eA-E])\s*[).]\s*(\*{0,2})\s*(.*)$/;
const CHECK = /^[-+*]\s+\[([ xX])\]\s+(.+)$/;
const META = /^\**\s*(resposta(?: correta)?|gabarito|alternativa correta|correta|tema|assunto|dificuldade|explica[çc][ãa]o|justificativa|resolu[çc][ãa]o|coment[áa]rio)\s*\**\s*[:：]\s*\**\s*(.*)$/i;
const KEY_TITLE = /^(?:#{1,6}\s*)?\**\s*(?:gabarito(?: oficial)?|respostas)\s*\**\s*:?\s*\**$/i;

/** "a) um b) dois c) três" numa linha só → uma por linha. */
function splitInline(line: string): string[] {
  if (!/^\s*\(?a\s*\)/i.test(line)) return [line];
  const marks = [...line.matchAll(/(?:^|\s)\(?([a-e])\)\s*/gi)];
  if (marks.length < 2 || marks.some((m, i) => m[1].toLowerCase() !== LETTER[i])) return [line];
  return marks.map((m, i) => line.slice(m.index, marks[i + 1]?.index).trim());
}

type Draft = { number: number; statement: string[]; code: string[]; options: string[]; marked: number[]; answer: string | null; theme: string; difficulty: QuestionInput["difficulty"] | null; explanation: string[]; notes: Set<string> };

export function parseQuestions(text: string, wrapped = false): ParseResult {
  const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").split("\n").flatMap((l) => (l.length > 2000 ? [l] : splitInline(l)));
  const warnings: string[] = [];
  const drafts: Draft[] = [];
  const key = new Map<number, string>();
  let theme = "";
  let q = null as Draft | null;
  let into = null as "statement" | "option" | "explanation" | null;
  let fence = null as string[] | null;
  /** próxima linha de uma lista numerada dentro do enunciado */
  let inner = 0;
  let blank = false;
  let atKey = false;
  let ignored = 0;

  const start = (number: number, rest: string) => {
    q = { number, statement: rest ? [rest] : [], code: [], options: [], marked: [], answer: null, theme, difficulty: null, explanation: [], notes: new Set() };
    drafts.push(q);
    into = "statement";
    inner = 0;
  };
  const addOption = (value: string, marked: boolean) => {
    let v = value.trim();
    // "*texto*", "texto *", "texto (correta)", "texto ✓"
    const tail = /\s*(?:\*{1,2}|✓|✔|\((?:correta|certa)\)|\[x\])\s*$/i;
    if (tail.test(v) && !/^\*{1,2}[^*]+\*{1,2}$/.test(v)) {
      marked = true;
      v = v.replace(tail, "");
    } else if (/^\*{2}[^*]+\*{2}$/.test(v)) marked = true;
    if (marked) q!.marked.push(q!.options.length);
    q!.options.push(v);
    into = "option";
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^(```|~~~)/.test(line)) {
      if (fence) {
        q?.code.push(fence.join("\n"));
        fence = null;
      } else fence = [];
      continue;
    }
    if (fence) {
      fence.push(rawLine.replace(/\s+$/, ""));
      continue;
    }
    if (!line) {
      blank = true;
      continue;
    }
    const gap = blank;
    blank = false;
    if (/^([-*_]\s*){3,}$/.test(line)) continue;

    if (KEY_TITLE.test(line) && drafts.length) {
      atKey = true;
      continue;
    }
    if (atKey) {
      const explicit = EXPLICIT.exec(line);
      const pairs = [...line.matchAll(/(?<!\d)(\d{1,3})\s*[|.)\-–—:=\s]\s*\|?\s*\(?([a-eA-E])\)?(?![\p{L}\d])/gu)];
      if (pairs.length) {
        for (const [, n, l] of pairs) key.set(Number(n), l.toLowerCase());
        continue;
      }
      if (!explicit) continue;
      atKey = false;
    }

    const explicit = EXPLICIT.exec(line);
    if (explicit) {
      start(Number(explicit[1]), explicit[2]);
      continue;
    }
    const option = OPTION.exec(line);
    // Letra na ordem esperada: "a. m." no meio do enunciado não vira alternativa.
    if (q && option && LETTER.indexOf(option[3].toLowerCase()) === q.options.length && (option[5] || !wrapped)) {
      addOption(option[4] && !option[5].endsWith(option[4]) ? option[5] : `${option[4]}${option[5]}`, /x/i.test(option[1] ?? "") || !!option[2]);
      continue;
    }
    const check = CHECK.exec(line);
    if (q && check) {
      addOption(check[2], check[1] !== " ");
      continue;
    }
    const meta = META.exec(line);
    if (meta) {
      const name = plain(meta[1]);
      const value = meta[2].trim();
      if (/^(tema|assunto)/.test(name)) {
        // Antes da primeira questão ou depois de uma já completa: vale para as próximas.
        if (!q || (gap && q.options.length > 0 && q.answer === null && !q.marked.length && q.theme !== theme)) theme = unmark(value);
        else q.theme = unmark(value);
        continue;
      }
      if (q) {
        const d = q;
        if (name === "dificuldade") d.difficulty = difficultyOf(value);
        else if (/^(explica|justif|resolu|coment)/.test(name)) {
          if (value) d.explanation.push(value);
          into = "explanation";
        } else d.answer = value;
        continue;
      }
    }
    const numbered = NUMBERED.exec(line);
    if (numbered) {
      const n = Number(numbered[1]);
      const current = q;
      const isInner = current && !current.options.length && current.statement.length > 0 && (inner ? n === inner : n === 1);
      if (isInner) inner = n + 1;
      else if (!current || n === current.number + 1 || (n > current.number && current.options.length >= MIN_OPTIONS)) {
        start(n, numbered[2]);
        continue;
      }
    }

    const h = /^(#{1,6})\s+(.+)$/.exec(line);
    if (h) {
      // "# " é o título do arquivo; "## " em diante é seção e vira tema das próximas.
      if (h[1].length > 1) theme = unmark(h[2]).slice(0, 40);
      into = null;
      continue;
    }
    if (!q) {
      ignored++;
      continue;
    }
    const d = q;
    if (into === "option" && !gap) d.options[d.options.length - 1] += ` ${line}`;
    else if (into === "explanation") d.explanation.push(line);
    else if (into === "statement") {
      if (/!\[[^\]]*\]\(/.test(line)) d.notes.add("tinha uma imagem, que não é importada");
      if (wrapped && d.statement.length && !gap) {
        const last = d.statement[d.statement.length - 1];
        // Palavra quebrada no fim da linha do PDF.
        d.statement[d.statement.length - 1] = /[\p{Ll}]-$/u.test(last) && /^[\p{Ll}]/u.test(line) ? last.slice(0, -1) + line : `${last} ${line}`;
      } else d.statement.push(line);
    } else ignored++;
  }
  if (fence && q) q.code.push(fence.join("\n"));

  const questions = drafts.map((d): ParsedQuestion => {
    const options = d.options.map(unmark);
    const raw = d.answer ?? key.get(d.number) ?? null;
    const notes = [...d.notes];
    let correct = raw === null ? null : answerOf(raw, options);
    if (raw !== null && correct === null) notes.push(`o gabarito “${raw.slice(0, 30)}” não é nenhuma das alternativas`);
    if (correct === null && d.marked.length === 1) correct = d.marked[0];
    if (d.marked.length > 1) notes.push("há mais de uma alternativa marcada como certa");
    const statement = unmark(d.statement.join("\n"));
    if (/\b(figura|imagem|gr[áa]fico|tirinha|charge)\b/i.test(statement) && !notes.length) notes.push("cita uma figura, que não é importada");
    return {
      theme: d.theme.slice(0, 40) || "Geral",
      difficulty: d.difficulty ?? "medio",
      statement,
      ...(d.code.length ? { code: d.code.join("\n\n") } : {}),
      options: options.slice(0, MAX_OPTIONS),
      correct: d.marked.length > 1 && raw === null ? null : correct,
      explanation: unmark(d.explanation.join(wrapped ? " " : "\n")),
      notes,
    };
  });
  if (ignored && questions.length) warnings.push(`${ignored === 1 ? "1 linha não foi reconhecida e ficou" : `${ignored} linhas não foram reconhecidas e ficaram`} de fora (cabeçalho, instruções ou texto solto).`);
  return { questions, warnings };
}

/** O que falta para importar. */
export function missing(q: ParsedQuestion): string | null {
  if (!q.statement) return "sem enunciado";
  if (q.options.length < MIN_OPTIONS) return "faltam alternativas";
  if (q.options.some((o) => !o)) return "há alternativa em branco";
  if (new Set(q.options.map(plain)).size !== q.options.length) return "há alternativas repetidas";
  if (q.correct === null) return "marque a certa";
  return null;
}

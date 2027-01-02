import { MAX_OPTIONS } from "../lib/exam-core";
import { LETTER, answerOf, difficultyOf, plain, type ParseResult, type ParsedQuestion } from "./parse-questions";
import type { ActivityDraft } from "./parse-activities";
import type { Sheet } from "./xlsx";

/** Nome de coluna → campo. Aceita os jeitos comuns de escrever. */
function columnOf(head: string): string | null {
  const h = plain(head).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const letter = /^(?:alternativa|opcao|resposta|item|letra)?\s*([a-e])$/.exec(h) ?? /^(?:alternativa|opcao)\s*([1-5])$/.exec(h);
  if (letter) return `opt${/\d/.test(letter[1]) ? Number(letter[1]) - 1 : LETTER.indexOf(letter[1])}`;
  if (/^(enunciado|pergunta|questao|texto da questao)$/.test(h)) return "statement";
  if (/^(correta|certa|gabarito|resposta|resposta correta|resposta certa|alternativa correta)$/.test(h)) return "answer";
  if (/^(tema|assunto|area|materia|disciplina|conteudo)$/.test(h)) return "theme";
  if (/^(dificuldade|nivel de dificuldade)$/.test(h)) return "difficulty";
  if (/^(explicacao|justificativa|comentario|resolucao)$/.test(h)) return "explanation";
  if (/^(codigo|programa|dados)$/.test(h)) return "code";
  if (/^(titulo|atividade|nome|nome da atividade)$/.test(h)) return "title";
  if (/^(desafio|arena|pista|desafio do simulador)$/.test(h)) return "challenge";
  if (/^(objetivo|meta)$/.test(h)) return "goal";
  if (/^(instrucoes|instrucao|passos|etapas|como fazer|descricao)$/.test(h)) return "steps";
  if (/^(duracao|tempo)$/.test(h)) return "duration";
  if (/^(para pensar|reflexao|perguntas)$/.test(h)) return "think";
  return null;
}

/** Linhas com nome de campo. O cabeçalho pode estar até na 10ª linha (planilha com título em cima). */
function records(sheet: Sheet, needs: string): Record<string, string>[] {
  const at = sheet.rows.slice(0, 10).findIndex((r) => r.map(columnOf).includes(needs) && r.map(columnOf).filter(Boolean).length > 1);
  if (at < 0) return [];
  const cols = sheet.rows[at].map(columnOf);
  return sheet.rows
    .slice(at + 1)
    .filter((r) => r.some((c) => c.trim()))
    .map((r) => {
      const o: Record<string, string> = {};
      cols.forEach((c, i) => {
        if (c && !o[c]) o[c] = (r[i] ?? "").trim();
      });
      return o;
    });
}

export function questionsFromSheets(sheets: Sheet[]): ParseResult {
  const questions: ParsedQuestion[] = sheets.flatMap((s) =>
    records(s, "statement").map((r) => {
      const all = Array.from({ length: MAX_OPTIONS }, (_, i) => r[`opt${i}`] ?? "");
      while (all.length && !all[all.length - 1]) all.pop();
      const correct = r.answer ? answerOf(r.answer, all) : null;
      return {
        theme: (r.theme || "Geral").slice(0, 40),
        difficulty: difficultyOf(r.difficulty ?? "") ?? "medio",
        statement: r.statement,
        ...(r.code ? { code: r.code } : {}),
        options: all,
        correct,
        explanation: r.explanation ?? "",
        notes: r.answer && correct === null ? [`o gabarito “${r.answer.slice(0, 30)}” não é nenhuma das alternativas`] : [],
      };
    }),
  );
  return { questions, warnings: [] };
}

const lines = (s: string | undefined) => (s ?? "").split(/\n|;\s+/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean);
export function activitiesFromSheets(sheets: Sheet[]): ActivityDraft[] {
  return sheets.flatMap((s) =>
    records(s, "title")
      .filter((r) => r.title)
      .map((r) => ({
        title: r.title.slice(0, 200),
        challenges: r.challenge ? r.challenge.split(/[,;\n]/).map((c) => c.trim()).filter(Boolean) : [],
        markdown: [
          r.goal && `## Objetivo\n\n${r.goal}`,
          r.duration && `**Duração:** ${r.duration}`,
          lines(r.steps).length && `## O que fazer\n\n${lines(r.steps).map((l, i) => `${i + 1}. ${l}`).join("\n")}`,
          lines(r.think).length && `## Para pensar\n\n${lines(r.think).map((l) => `- ${l}`).join("\n")}`,
        ]
          .filter(Boolean)
          .join("\n\n"),
      })),
  );
}

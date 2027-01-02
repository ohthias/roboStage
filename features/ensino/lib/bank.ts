import "server-only";

import { randomUUID } from "node:crypto";
import type { ExamItem } from "@/db/schema";
import { QUESTOES, type Questao } from "@/features/leagues/obr/teorica/lib/teorica-questoes";
import { shuffle } from "@/features/leagues/obr/teorica/lib/teorica-quiz";
import { simuladoById } from "@/features/leagues/obr/teorica/lib/teorica-simulados";
import type { QuestionInput } from "./exam-core";

/** Banco da OBR Teórica (Fase 5) visto pelas provas. Fica no servidor: a lista tem os gabaritos. */

export const itemId = () => randomUUID().replace(/-/g, "").slice(0, 10);

export const fromBank = (q: Questao): ExamItem => ({
  id: itemId(),
  bank: q.id,
  theme: q.tema,
  difficulty: q.dificuldade,
  statement: q.enunciado,
  ...(q.codigo ? { code: q.codigo } : {}),
  options: [...q.opcoes],
  correct: q.correta,
  explanation: q.explicacao,
});
export const fromQuestion = (q: QuestionInput, question?: string): ExamItem => ({ id: itemId(), ...(question ? { question } : {}), ...q });

export type BankFilter = { level?: number | null; theme?: string | null; difficulty?: string | null; q?: string | null };
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function filterBank({ level, theme, difficulty, q }: BankFilter): Questao[] {
  const words = plain(q ?? "").split(/\s+/).filter(Boolean);
  return QUESTOES.filter(
    (x) =>
      (level === null || level === undefined || x.nivel === level) &&
      (!theme || x.tema === theme) &&
      (!difficulty || x.dificuldade === difficulty) &&
      (!words.length || words.every((w) => plain(`${x.enunciado} ${x.tema}`).includes(w))),
  );
}
export const bankById = (id: string) => QUESTOES.find((q) => q.id === id) ?? null;

/** Sorteia `n` questões, alternando os temas para a prova sair equilibrada. */
export function drawBank(filter: BankFilter, n: number, skip: ReadonlySet<string>, seed: number): ExamItem[] {
  const groups = new Map<string, Questao[]>();
  for (const q of shuffle(filterBank(filter).filter((x) => !skip.has(x.id)), seed)) groups.set(q.tema, [...(groups.get(q.tema) ?? []), q]);
  const out: Questao[] = [];
  const lists = [...groups.values()];
  while (out.length < n && lists.some((l) => l.length)) for (const l of lists) if (l.length && out.length < n) out.push(l.shift()!);
  return out.map(fromBank);
}

export const fromMock = (id: string): ExamItem[] => (simuladoById(id)?.questoes ?? []).flatMap((q) => (bankById(q) ? [fromBank(bankById(q)!)] : []));

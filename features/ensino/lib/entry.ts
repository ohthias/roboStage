/**
 * O que a pessoa colou em "Entrar em uma aula": o link da aula, a mensagem
 * inteira do professor com o link no meio, só o código da aula, ou o código de
 * uma prova. Sem banco e sem navegador.
 *
 * Só devolve caminhos do próprio site: o endereço colado nunca é aberto direto.
 */
import { parseCode, showCode } from "./exam-core";

export type ClassEntry = { kind: "aula" | "prova"; href: string };

/** Mesmo formato aceito por `getPublicLesson` (o código sorteado tem 16 caracteres). */
const LESSON_CODE = /^[\w-]{12,40}$/;

export function parseClassEntry(raw: string): ClassEntry | null {
  const text = raw.trim();
  const trail = /\/aula\/trilha\/([\w-]+)/.exec(text)?.[1];
  if (trail) return LESSON_CODE.test(trail) ? { kind: "aula", href: `/aula/trilha/${trail}` } : null;
  const lesson = /\/aula\/([\w-]+)/.exec(text)?.[1];
  if (lesson && (lesson === "exemplo" || LESSON_CODE.test(lesson))) return { kind: "aula", href: `/aula/${lesson}` };
  const exam = parseCode(/\/prova\/([\w-]+)/.exec(text)?.[1] ?? text);
  if (exam) return { kind: "prova", href: `/prova/${showCode(exam)}` };
  if (LESSON_CODE.test(text)) return { kind: "aula", href: `/aula/${text}` };
  return null;
}

/**
 * O andamento do aluno, só neste navegador: nada vai para o servidor nem para o
 * professor. O armazenamento pode faltar (janela anônima), e a aula segue.
 */
export type Progress = { done: string[]; checks: string[]; finished: boolean };
export const NO_PROGRESS: Progress = { done: [], checks: [], finished: false };
const key = (slug: string) => `robostage:aula:${slug}`;
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 400) : []);

export function parseProgress(raw: string | null): Progress {
  try {
    const d = JSON.parse(raw ?? "null") as Record<string, unknown> | null;
    return d ? { done: strings(d.done), checks: strings(d.checks), finished: d.finished === true } : NO_PROGRESS;
  } catch {
    return NO_PROGRESS;
  }
}
export function loadProgress(slug: string): Progress {
  try {
    return parseProgress(window.localStorage.getItem(key(slug)));
  } catch {
    return NO_PROGRESS;
  }
}
export function saveProgress(slug: string, p: Progress) {
  try {
    window.localStorage.setItem(key(slug), JSON.stringify(p));
  } catch {
    /* sem armazenamento: vale até fechar a aba */
  }
}
/** Pelo título, e não pela posição: republicar com uma parte a mais não embaralha. */
export const partKey = (title: string, i: number, all: string[]) => (all.indexOf(title) === i ? title : `${title}#${i}`);
export const toggle = (list: string[], item: string, on: boolean) => (on ? [...new Set([...list, item])] : list.filter((x) => x !== item));

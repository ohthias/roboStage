/** A palavra que está sendo digitada. Cada casa guarda uma letra ou "". */
export type Draft = {
  cells: string[];
  /** Casa que recebe a próxima letra. Igual ao tamanho quando está tudo preenchido. */
  at: number;
};

export const emptyDraft = (length: number): Draft => ({ cells: Array<string>(length).fill(""), at: 0 });

/** Posições em branco, a partir de zero. */
export const blanks = (d: Draft) => d.cells.flatMap((c, i) => (c ? [] : [i]));

export const moveTo = (d: Draft, at: number): Draft => ({ ...d, at: Math.min(Math.max(at, 0), d.cells.length - 1) });

/** Escreve e vai para a próxima casa vazia; no fim da palavra, volta para a que foi pulada. */
export function type(d: Draft, letter: string): Draft {
  if (d.at >= d.cells.length) return d;
  const cells = d.cells.with(d.at, letter);
  const empty = blanks({ cells, at: 0 });
  return { cells, at: empty.find((i) => i > d.at) ?? empty[0] ?? cells.length };
}

/** Apaga a casa atual ou, se ela já está vazia, a anterior. */
export function erase(d: Draft): Draft {
  const at = d.cells[d.at] ? d.at : Math.max(d.at - 1, 0);
  return { cells: d.cells.with(at, ""), at };
}

/** "Falta a 2ª letra." */
export function missingText(d: Draft): string {
  const places = blanks(d).map((i) => `a ${i + 1}ª`);
  if (places.length === d.cells.length) return "Digite uma palavra.";
  if (places.length === 1) return `Falta ${places[0]} letra.`;
  return `Faltam ${places.slice(0, -1).join(", ")} e ${places.at(-1)} letras.`;
}

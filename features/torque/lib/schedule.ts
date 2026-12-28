/**
 * Quais palavras saem em cada dia. Sem banco de dados: é um sorteio com
 * semente, igual em qualquer servidor.
 *
 * Cada modo tira palavras do próprio saco e só o enche de novo quando ele
 * acaba. O sorteio anda dia a dia e um lote entra no saco no dia `from`, então os dias
 * anteriores a ele nunca mudam, seja qual for a volta.
 */
import { dayNumber } from "./days";
import { MODES, MODE_KEYS, plain, type Mode } from "./game";
import type { Batch, Entry } from "./words";

/** Dias de descanso de uma palavra, contando todos os modos. */
const REST = 14;

/** Número de 0 a 1 que depende só do texto. */
function chance(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const lengthOf = ([word]: Entry) => plain(word).length;
const fits = (e: Entry, mode: Mode) => lengthOf(e) >= MODES[mode].min && lengthOf(e) <= MODES[mode].max;

export type DayWords = Record<Mode, Entry[]>;

/** Um item por dia, a partir do nº 1. */
export function* schedule(batches: readonly Batch[], seed: string): Generator<DayWords, never> {
  const active: Entry[] = [];
  const bags: Record<Mode, Entry[]> = { facil: [], medio: [], dificil: [], binario: [] };
  const lastDay = new Map<Entry, number>();

  function draw(mode: Mode, day: number, key: string, length?: number): Entry {
    const bag = bags[mode];
    const last = (e: Entry) => lastDay.get(e) ?? -Infinity;
    const free = (e: Entry) => last(e) !== day && (!length || lengthOf(e) === length);
    const rested = (e: Entry) => free(e) && day - last(e) > REST;

    let options = bag.filter(rested);
    if (!options.length) {
      bag.push(...active.filter((e) => fits(e, mode) && free(e) && !bag.includes(e)));
      options = bag.filter(rested);
    }
    // Só com listas bem pequenas falta palavra descansada: vai a que saiu há mais tempo.
    const pick = options.length ? options[Math.floor(chance(key) * options.length)] : bag.filter(free).reduce((a, b) => (last(b) < last(a) ? b : a));
    bag.splice(bag.indexOf(pick), 1);
    lastDay.set(pick, day);
    return pick;
  }

  for (let day = 1; ; day++) {
    for (const { from, words } of batches) {
      if (dayNumber(from) !== day) continue;
      active.push(...words);
      for (const mode of MODE_KEYS) bags[mode].push(...words.filter((e) => fits(e, mode)));
    }
    const key = (mode: Mode, n = 0) => `${seed}:${mode}:${day}:${n}`;
    const facil = [draw("facil", day, key("facil"))];
    const medio = [draw("medio", day, key("medio"))];
    const dificil = [draw("dificil", day, key("dificil"))];
    const first = draw("binario", day, key("binario"));
    yield { facil, medio, dificil, binario: [first, draw("binario", day, key("binario", 1), lengthOf(first))] };
  }
}

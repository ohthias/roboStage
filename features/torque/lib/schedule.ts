/**
 * Qual palavra sai em cada dia. Sem banco de dados: a ordem é um sorteio com
 * semente, igual em qualquer servidor.
 *
 * - no primeiro ciclo, cada lote é embaralhado e tocado em sequência; por isso
 *   um lote novo no fim não muda os dias já publicados;
 * - ao acabar a lista, o ciclo seguinte embaralha tudo de novo, sem começar
 *   pelas palavras que acabaram de sair.
 */
import type { Entry } from "./words";

const GAP = 30;

function seeded(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled<T>(list: readonly T[], seed: string): T[] {
  const rnd = seeded(seed);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function cycleOrder(batches: readonly (readonly Entry[])[], cycle: number, seed: string): Entry[] {
  let order = batches.flatMap((b, i) => shuffled(b, `${seed}:0:${i}`));
  const gap = Math.min(GAP, Math.floor(order.length / 3));
  for (let c = 1; c <= cycle; c++) {
    const recent = new Set(order.slice(-gap).map(([w]) => w));
    const next = shuffled(batches.flat(), `${seed}:${c}`);
    // as recentes vão para depois das primeiras `gap` posições
    const late = next.slice(0, gap).filter(([w]) => recent.has(w));
    const rest = next.filter((e) => !late.includes(e));
    const fresh = rest.filter(([w]) => !recent.has(w)).slice(0, gap);
    order = [...fresh, ...late, ...rest.filter((e) => !fresh.includes(e))];
  }
  return order;
}

/** `number` começa em 1 */
export function wordFor(batches: readonly (readonly Entry[])[], number: number, seed: string): Entry {
  const size = batches.reduce((n, b) => n + b.length, 0);
  const i = Math.max(0, number - 1);
  return cycleOrder(batches, Math.floor(i / size), seed)[i % size];
}

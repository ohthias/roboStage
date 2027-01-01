/** Lista de Peças: quantidade, massa e custo. Lê o modelo do Studio 2.0 (LDraw). */
import { PARTS } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { fmt, num, obj, plural, rows, text, uid } from "./shared";

export type Part = { id: string; name: string; code: string; qty: number; have: number; /** g, cada */ mass: number; /** R$, cada */ price: number };
export type PartList = { parts: Part[]; /** limite de massa do robô, g; 0 = sem limite */ maxMass: number };
export const MAX_PARTS = 400;

export function sanitizeParts(raw: unknown): PartList {
  const d = obj(raw);
  return {
    parts: rows(d.parts, MAX_PARTS, (r, id) => ({ id, name: text(r.name, 100), code: text(r.code, 40), qty: Math.round(num(r.qty, 0, 9999, 1)), have: Math.round(num(r.have, 0, 9999)), mass: num(r.mass, 0, 100_000), price: num(r.price, 0, 1_000_000) })),
    maxMass: num(d.maxMass, 0, 1_000_000),
  };
}
export function partTotals(p: PartList) {
  const sum = (f: (x: Part) => number) => p.parts.reduce((s, x) => s + f(x), 0);
  return { pieces: sum((x) => x.qty), mass: sum((x) => x.qty * x.mass), price: sum((x) => x.qty * x.price), missing: sum((x) => Math.max(0, x.qty - x.have)), toBuy: sum((x) => Math.max(0, x.qty - x.have) * x.price), /** tipos sem massa: o total está incompleto */ noMass: p.parts.filter((x) => x.qty > 0 && !x.mass).length };
}

const KNOWN = new Map(PARTS.flatMap((p) => (p.design ? [[p.design.toLowerCase(), p] as const] : [])));

/**
 * Conta as peças de um modelo LDraw. Um arquivo do Studio traz submodelos
 * ("0 FILE garra.ldr"): cada vez que um aparece, as peças dele contam de novo.
 */
export function countLdraw(source: string): { code: string; qty: number }[] {
  const files = new Map<string, Map<string, number>>();
  const names = new Set<string>();
  for (const m of source.matchAll(/^0 FILE (.+)$/gim)) names.add(m[1].trim().toLowerCase());
  let current = "";
  files.set(current, new Map());
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    const file = /^0 FILE (.+)$/i.exec(line);
    if (file) {
      // O primeiro FILE é o modelo principal.
      current = current === "" && files.size === 1 && files.get("")!.size === 0 ? "" : file[1].trim().toLowerCase();
      if (current === "") names.delete(file[1].trim().toLowerCase());
      if (!files.has(current)) files.set(current, new Map());
      continue;
    }
    if (!line.startsWith("1 ")) continue;
    // "1 cor x y z a b c d e f g h i arquivo.dat": o nome pode ter espaço.
    const ref = line.split(/\s+/).slice(14).join(" ").toLowerCase();
    if (ref) files.get(current)!.set(ref, (files.get(current)!.get(ref) ?? 0) + 1);
  }
  const memo = new Map<string, Map<string, number>>();
  const open = new Set<string>();
  const expand = (name: string): Map<string, number> => {
    const done = memo.get(name);
    if (done) return done;
    const total = new Map<string, number>();
    // Submodelo que chama a si mesmo não existe no Studio, mas o arquivo vem de fora.
    if (open.has(name)) return total;
    open.add(name);
    for (const [ref, n] of files.get(name) ?? []) {
      if (names.has(ref)) for (const [part, k] of expand(ref)) total.set(part, (total.get(part) ?? 0) + n * k);
      else total.set(ref, (total.get(ref) ?? 0) + n);
    }
    open.delete(name);
    memo.set(name, total);
    return total;
  };
  return [...expand("")].map(([ref, qty]) => ({ code: ref.replace(/\.(dat|ldr)$/, "").replace(/^.*[\\/]/, ""), qty })).sort((a, b) => b.qty - a.qty || a.code.localeCompare(b.code));
}

/** Junta a contagem à lista: atualiza a quantidade e mantém nome, massa, preço e estoque já escritos. */
export function mergeCount(p: PartList, count: { code: string; qty: number }[]): { list: PartList; skipped: number } {
  const next = p.parts.map((x) => ({ ...x }));
  let skipped = 0;
  for (const c of count) {
    const old = next.find((x) => x.code.toLowerCase() === c.code);
    if (old) old.qty = c.qty;
    else if (next.length < MAX_PARTS) {
      const known = KNOWN.get(c.code);
      next.push({ id: uid(), name: known?.name ?? `Peça ${c.code}`, code: c.code, qty: c.qty, have: 0, mass: known?.mass ?? 0, price: 0 });
    } else skipped++;
  }
  return { list: { ...p, parts: next }, skipped };
}

export function partsCsv(p: PartList): string {
  // Célula que começa com = + - @ vira fórmula no Excel.
  const cell = (v: string | number) => (typeof v === "number" ? String(v).replace(".", ",") : `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`);
  return ["Peça;Código;Quantidade;Tem;Falta;Massa (g);Preço (R$)", ...p.parts.map((x) => [x.name, x.code, x.qty, x.have, Math.max(0, x.qty - x.have), x.mass, x.price].map(cell).join(";"))].join("\r\n");
}
export function summarizeParts(raw: unknown): string {
  const p = sanitizeParts(raw);
  const t = partTotals(p);
  return p.parts.length ? [plural(t.pieces, "peça", "peças"), t.mass > 0 && `${fmt(t.mass, 0)} g`, t.missing > 0 && plural(t.missing, "falta", "faltam")].filter(Boolean).join(", ") : "Lista vazia";
}

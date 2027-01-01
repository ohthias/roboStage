/** Regras da estante de aulas: filtro, agenda, trilhas e grupos. Sem banco e sem tela. */
import { addDays, daysBetween, weekStart } from "@/lib/day";

export type Shelf = { id: string; kind: "aula" | "plano"; title: string; className: string | null; subject: string | null; scheduledOn: string | null; taughtAt: string | null; trailId: string | null; trailOrder: number; slug: string | null; changed: boolean };
export type ShelfFilter = { query: string; className: string; subject: string; show: "todos" | "aula" | "plano" | "publicadas" | "por-dar" };
export const NO_FILTER: ShelfFilter = { query: "", className: "", subject: "", show: "todos" };

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function applyFilter<T extends Shelf>(docs: T[], f: ShelfFilter): T[] {
  const words = plain(f.query).split(/\s+/).filter(Boolean);
  return docs.filter((d) => {
    const hay = plain([d.title, d.className, d.subject].filter(Boolean).join(" "));
    return (
      words.every((w) => hay.includes(w)) &&
      (!f.className || d.className === f.className) &&
      (!f.subject || d.subject === f.subject) &&
      (f.show === "todos" || (f.show === "publicadas" ? !!d.slug : f.show === "por-dar" ? !d.taughtAt : d.kind === f.show))
    );
  });
}
export const valuesOf = <K extends "className" | "subject">(docs: Shelf[], key: K): string[] => [...new Set(docs.flatMap((d) => (d[key] ? [d[key] as string] : [])))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));

export type AgendaGroup<T> = { id: string; title: string; docs: T[] };
/** Atrasadas, hoje, esta semana, próximas, sem data e já dadas. Grupo vazio não aparece. */
export function agenda<T extends Shelf>(docs: T[], today: string): AgendaGroup<T>[] {
  const nextWeek = addDays(weekStart(today), 7);
  const group = (d: T) => (d.taughtAt ? "dadas" : !d.scheduledOn ? "sem-data" : d.scheduledOn < today ? "atrasadas" : d.scheduledOn === today ? "hoje" : d.scheduledOn < nextWeek ? "semana" : "depois");
  const by = new Map<string, T[]>();
  for (const d of docs) by.set(group(d), [...(by.get(group(d)) ?? []), d]);
  const byDate = (a: T, b: T) => (a.scheduledOn ?? "").localeCompare(b.scheduledOn ?? "") || a.title.localeCompare(b.title);
  return ([["hoje", "Hoje"], ["semana", "Esta semana"], ["atrasadas", "Passou da data e não foi marcada como dada"], ["depois", "Mais para a frente"], ["sem-data", "Sem data"], ["dadas", "Já dadas"]] as const).flatMap(([id, title]) => {
    const list = by.get(id);
    return list ? [{ id, title, docs: id === "sem-data" ? list : list.sort(id === "dadas" ? (a, b) => b.taughtAt!.localeCompare(a.taughtAt!) : byDate) }] : [];
  });
}
export const dayText = (day: string, today: string) => {
  const n = daysBetween(today, day);
  return n === 0 ? "hoje" : n === 1 ? "amanhã" : n === -1 ? "ontem" : null;
};

/* ---------------------------------------------------------------- turma */

/** Um nome por linha ou separados por vírgula. Fica só no navegador do professor. */
export const parseRoster = (raw: string) => [...new Set(raw.split(/[\n,;]+/).map((s) => s.trim().slice(0, 40)).filter(Boolean))].slice(0, 60);
export function shuffle<T>(list: T[], random: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** Grupos do tamanho pedido; quem sobra entra um em cada grupo, para ninguém ficar sozinho. */
export function makeGroups(names: string[], size: number, random?: () => number): string[][] {
  if (!names.length) return [];
  // O tamanho pedido é o máximo; só passa dele quando sobraria alguém sozinho.
  let n = Math.ceil(names.length / Math.max(1, size));
  while (n > 1 && Math.floor(names.length / n) < 2) n--;
  const groups: string[][] = Array.from({ length: n }, () => []);
  shuffle(names, random).forEach((name, i) => groups[i % n].push(name));
  return groups;
}

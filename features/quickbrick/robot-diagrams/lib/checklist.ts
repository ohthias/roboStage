/** Checklist de mesa: o que conferir antes de cada rodada, com o histórico das últimas. */
import type { QuickbrickProfile } from "@/features/stagebook/lib/league-features";
import { obj, plural, rows, text, uid } from "./shared";

export type CheckItem = { id: string; text: string; done: boolean };
export type CheckGroup = { id: string; title: string; items: CheckItem[] };
export type Pass = { id: string; at: string; /** o que ficou sem marcar */ missed: string[] };
export type Checklist = { groups: CheckGroup[]; history: Pass[] };
export const MAX_GROUPS = 8;
export const MAX_ITEMS = 25;
export const MAX_HISTORY = 20;

export function sanitizeChecklist(raw: unknown): Checklist {
  const d = obj(raw);
  return {
    groups: rows(d.groups, MAX_GROUPS, (g, id) => ({ id, title: text(g.title, 60), items: rows(g.items, MAX_ITEMS, (i, item) => ({ id: item, text: text(i.text, 160), done: i.done === true })) })),
    history: rows(d.history, MAX_HISTORY, (h, id) => (Number.isNaN(Date.parse(text(h.at, 40))) ? null : { id, at: new Date(text(h.at, 40)).toISOString(), missed: Array.isArray(h.missed) ? h.missed.filter((m): m is string => typeof m === "string").slice(0, 200).map((m) => m.slice(0, 160)) : [] })),
  };
}
export const progress = (c: Checklist) => {
  const all = c.groups.flatMap((g) => g.items);
  return { done: all.filter((i) => i.done).length, total: all.length };
};
/** Fecha a rodada: guarda o que faltou e desmarca tudo. */
export function finish(c: Checklist, now = new Date()): Checklist {
  const missed = c.groups.flatMap((g) => g.items.filter((i) => !i.done && i.text.trim()).map((i) => i.text));
  return { groups: c.groups.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i, done: false })) })), history: [{ id: uid(), at: now.toISOString(), missed }, ...c.history].slice(0, MAX_HISTORY) };
}
/** O que mais fica para trás. */
export function forgotten(c: Checklist): { text: string; times: number }[] {
  const count = new Map<string, number>();
  for (const h of c.history) for (const m of h.missed) count.set(m, (count.get(m) ?? 0) + 1);
  return [...count].map(([t, times]) => ({ text: t, times })).filter((x) => x.times > 1).sort((a, b) => b.times - a.times);
}

const group = (title: string, items: string[]): CheckGroup => ({ id: uid(), title, items: items.map((t) => ({ id: uid(), text: t, done: false })) });
export function starterChecklist(profile: QuickbrickProfile): Checklist {
  const common = [group("Robô", ["Bateria carregada", "Cabos presos e longe das rodas", "Rodas limpas", "Parafusos e pinos firmes"]), group("Programa", ["Versão certa no robô", "Sensores calibrados neste lugar", "Bluetooth e Wi-Fi como o regulamento pede"])];
  const last: Record<QuickbrickProfile, CheckGroup> = {
    fll: group("Mesa", ["Anexos na ordem das saídas", "Modelos na posição inicial", "Quem opera e quem troca já combinado"]),
    "obr-resgate": group("Arena", ["Luz da arena conferida", "Procedimento de falha combinado", "Bateria reserva na mão"]),
    ftc: group("Fila da partida", ["Bateria trocada e presa", "Configuração certa no Driver Station", "OpMode do AUTO escolhido com a aliança certa", "Controles ligados e com o piloto certo", "Combinado com a aliança sobre o AUTO"]),
    "obr-artistica": group("Palco", ["Mídia no pen drive com o nome da equipe", "Cenário e figurino completos", "Tudo a bateria, sem usar a tomada do local", "Quem conta aos juízes os quatro recursos", "Ponto de retomada combinado se precisar reiniciar"]),
    geral: group("Área de competição", ["Peças de reposição separadas", "Ferramentas na caixa", "Quem opera já combinado"]),
  };
  return { groups: [...common, last[profile]], history: [] };
}
export function summarizeChecklist(raw: unknown): string {
  const c = sanitizeChecklist(raw);
  const p = progress(c);
  return `${p.done} de ${p.total} conferidos${c.history.length ? `, ${plural(c.history.length, "rodada", "rodadas")} no histórico` : ""}`;
}

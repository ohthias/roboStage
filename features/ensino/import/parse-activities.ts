import { SIMULATOR_CHALLENGES, type SimulatorChallenge } from "@/features/leagues/obr/simulador/lib/challenges";
import { plain } from "./parse-questions";

/** Atividade lida do arquivo. Vira uma aula em rascunho, com o desafio do simulador ligado. */
export type ActivityDraft = { title: string; markdown: string; challenges: string[] };
export type Activity = { title: string; markdown: string; challenges: SimulatorChallenge[]; unknown: string[] };
export const MAX_ACTIVITIES = 20;

/** "Primeira pista", "iniciante", "Ponte e resgate (avançada)" ou o endereço `/obr/simulador?arena=ex:…`. */
export function findChallenge(text: string): SimulatorChallenge | null {
  const s = plain(text);
  if (!s) return null;
  return (
    SIMULATOR_CHALLENGES.find((c) => s === c.id || s === plain(c.label) || s === plain(c.level) || s.includes(`arena=ex:${c.id}`)) ??
    SIMULATOR_CHALLENGES.find((c) => s.includes(plain(c.label))) ??
    // "nível intermediário", "pista avançada"
    SIMULATOR_CHALLENGES.find((c) => new RegExp(`\\b${plain(c.level).slice(0, -1)}`).test(s)) ??
    null
  );
}

export function resolveActivities(drafts: ActivityDraft[]): Activity[] {
  return drafts.slice(0, MAX_ACTIVITIES).map(({ challenges, ...d }) => {
    const found = challenges.map((c) => [c, findChallenge(c)] as const);
    return { ...d, challenges: [...new Set(found.flatMap(([, c]) => c ?? []))], unknown: found.filter(([, c]) => !c).map(([t]) => t) };
  });
}

const CHALLENGE = /^\s*(?:[-*]\s+)?\**\s*(?:desafio|arena|pista)(?: do simulador)?\s*\**\s*[:：]\s*\**\s*(.+?)\**\s*$/i;
const TITLED = /^(?:#\s+|\**\s*atividade\s*(?:\d+\s*)?[:.–—-]\s*)(.+?)\**\s*$/i;

/** Cada título `# ` (ou linha "Atividade: …") começa uma atividade. Sem título, o arquivo inteiro é uma. */
export function activitiesFromText(text: string, fileName: string): ActivityDraft[] {
  const out: ActivityDraft[] = [];
  let cur: { title: string; body: string[]; challenges: string[] } | null = null;
  let fence = false;
  const push = () => {
    if (cur && (cur.body.some((l) => l.trim()) || cur.challenges.length)) out.push({ title: cur.title.slice(0, 200), markdown: cur.body.join("\n").trim(), challenges: cur.challenges });
  };
  for (const line of text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const title = fence ? null : TITLED.exec(line.trim());
    if (title) {
      push();
      cur = { title: title[1].replace(/\*+/g, "").trim(), body: [], challenges: [] };
      continue;
    }
    cur ??= { title: fileName.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim() || "Atividade", body: [], challenges: [] };
    const challenge = fence ? null : CHALLENGE.exec(line);
    if (challenge) cur.challenges.push(challenge[1]);
    else cur.body.push(line);
  }
  push();
  return out;
}

/**
 * A aula em partes. Cada título grande (H1 ou H2) da página começa uma, então
 * qualquer aula já escrita pode ser apresentada, sem marcar nada.
 */
import type { JsonNode } from "@/features/stagebook/editor/export-document";

export type RawSection = { title: string; /** min, escrito no título: "Prática (20 min)" */ minutes: number | null; nodes: JsonNode[] };

const text = (n: JsonNode): string => n.text ?? (n.type === "linebreak" ? " " : (n.children ?? []).map(text).join(""));
const TIME = /\s*[([]?\s*(\d{1,3})\s*(?:min(?:uto)?s?)\.?\s*[)\]]?\s*$/i;

export function splitTitle(raw: string): { title: string; minutes: number | null } {
  const m = TIME.exec(raw);
  const minutes = m ? Number(m[1]) : 0;
  const title = m ? raw.slice(0, m.index).replace(/[\s,:;–—-]+$/, "").trim() : raw.trim();
  return minutes && title ? { title, minutes } : { title: raw.trim(), minutes: null };
}

const isBlank = (n: JsonNode) => n.type === "paragraph" && !text(n).trim() && !(n.children ?? []).some((c) => c.type === "equation");
const isHeading = (n: JsonNode) => n.type === "heading" && (n.tag === "h1" || n.tag === "h2");

export function splitSections(state: unknown): RawSection[] {
  const nodes = ((state as { root?: JsonNode } | null)?.root?.children ?? []) as JsonNode[];
  const out: RawSection[] = [];
  let open: RawSection | null = null;
  for (const n of nodes) {
    if (isHeading(n) && text(n).trim()) out.push((open = { ...splitTitle(text(n)), nodes: [] }));
    else if (open) open.nodes.push(n);
    // O que vem antes do primeiro título é a abertura.
    else if (!isBlank(n)) out.push((open = { title: "Abertura", minutes: null, nodes: [n] }));
  }
  for (const s of out) while (s.nodes.length && isBlank(s.nodes.at(-1)!)) s.nodes.pop();
  return out;
}

/** Aula ao vivo: sem notícia do telão por este tempo, a turma volta a ler no próprio ritmo. */
export const LIVE_TIMEOUT_MS = 3 * 60_000;
export const liveNow = (step: number | null, at: Date | null, now = Date.now()) => (step !== null && at && now - at.getTime() < LIVE_TIMEOUT_MS ? step : null);

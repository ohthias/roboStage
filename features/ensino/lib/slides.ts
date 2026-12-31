/**
 * A aula em slides. Cada parte (título grande) tem um ou mais, separados pelo
 * divisor da página. O desenho sai do próprio conteúdo: quem só escreve já
 * ganha slides prontos, e quem quiser troca. Regras puras.
 */
import { documentToFragment, type HtmlOptions, type JsonNode } from "@/features/stagebook/editor/export-document";

export const LAYOUTS = {
  titulo: "Só o título",
  texto: "Texto",
  frase: "Frase grande",
  pergunta: "Pergunta",
  numero: "Número em destaque",
  lista: "Lista",
  passos: "Passo a passo",
  colunas: "Lado a lado",
  tabela: "Tabela",
  codigo: "Código",
  foto: "Foto com texto",
  quiz: "Quiz",
} as const;
export type Layout = keyof typeof LAYOUTS;

export const THEMES = {
  claro: { label: "Claro", hint: "Fundo branco, para sala iluminada", dark: false },
  papel: { label: "Caderno", hint: "Papel quadriculado", dark: false },
  noite: { label: "Escuro", hint: "Para sala com a luz apagada", dark: true },
  quadro: { label: "Quadro", hint: "Verde, como a lousa", dark: true },
  projeto: { label: "Projeto", hint: "Azul de desenho técnico", dark: true },
  contraste: { label: "Alto contraste", hint: "Preto, branco e amarelo, para quem enxerga pouco ou projetor fraco", dark: true },
} as const;
export type Theme = keyof typeof THEMES;

/** Como a aula aparece no telão. Fica em `teaching_docs.look`; não muda o texto. */
export type Look = { theme: Theme; big: boolean; cover: boolean; reveal: boolean; layouts: Record<string, Layout> };
export const DEFAULT_LOOK: Look = { theme: "claro", big: false, cover: true, reveal: false, layouts: {} };
export const MAX_LAYOUTS = 120;

export function readLook(raw: unknown): Look {
  const d = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const layouts = d.layouts && typeof d.layouts === "object" && !Array.isArray(d.layouts) ? Object.entries(d.layouts) : [];
  return {
    theme: typeof d.theme === "string" && Object.hasOwn(THEMES, d.theme) ? (d.theme as Theme) : DEFAULT_LOOK.theme,
    big: d.big === true,
    cover: d.cover !== false,
    reveal: d.reveal === true,
    layouts: Object.fromEntries(layouts.filter(([k, v]) => k.length <= 260 && typeof v === "string" && Object.hasOwn(LAYOUTS, v)).slice(0, MAX_LAYOUTS)) as Record<string, Layout>,
  };
}
/** A escolha acompanha o título da parte, então sobrevive a mudar a ordem da aula. */
export const slideKey = (part: string, page: number) => `${part.slice(0, 240)}/${page}`;

export type Slide = { html: string; auto: Layout; /** os desenhos que combinam com o conteúdo */ options: Layout[]; /** itens que podem aparecer um a um */ items: number };

const plain = (n: JsonNode): string => n.text ?? (n.type === "linebreak" ? " " : (n.children ?? []).map(plain).join(""));
const isBreak = (n: JsonNode) => n.type === "divider" || n.type === "horizontalrule";
const isBlank = (n: JsonNode) => n.type === "paragraph" && !plain(n).trim() && !(n.children ?? []).some((c) => c.type === "equation");
const isWord = (n: JsonNode) => n.type === "paragraph" || n.type === "quote";
const isPicture = (n: JsonNode) => n.type === "stagebook-image";
const itemsOf = (n: JsonNode) => (n.type === "list" ? (n.children ?? []).filter((c) => c.type === "listitem").length : n.type === "timeline" ? (n.children ?? []).filter((c) => c.type === "timeline-item").length : 0);

export function detectLayout(title: string, all: JsonNode[]): { auto: Layout; options: Layout[] } {
  const nodes = all.filter((n) => !isBlank(n));
  if (!nodes.length) return title.trim().endsWith("?") ? { auto: "pergunta", options: ["pergunta", "titulo"] } : { auto: "titulo", options: ["titulo"] };
  const has = (test: (n: JsonNode) => boolean) => nodes.some(test);
  const words = nodes.every(isWord);
  const said = nodes.map(plain).join(" ").trim();
  const first = plain(nodes[0]).trim();
  const list = (kind: string) => has((n) => n.type === "list" && n.listType === kind);
  const options: Layout[] = [];
  const fits = (l: Layout, ok: boolean) => ok && options.push(l);
  // A ordem é a preferência: o primeiro que serve é o automático.
  fits("foto", has(isPicture) && nodes.filter(isPicture).length === 1 && said.length <= 400);
  fits("codigo", has((n) => n.type === "code"));
  fits("quiz", list("number") && has((n) => n.type === "collapsible-container"));
  fits("colunas", has((n) => n.type === "layout-container"));
  fits("tabela", has((n) => n.type === "table"));
  // Alternativa tem letra, e a resposta cita a letra: não vira passo numerado.
  fits("passos", (list("number") && !options.includes("quiz")) || has((n) => n.type === "timeline"));
  fits("lista", list("check") || list("bullet"));
  fits("numero", words && nodes.length > 1 && first.length <= 14 && /\d/.test(first));
  fits("pergunta", words && said.length <= 180 && (title.trim().endsWith("?") || (nodes.length === 1 && said.endsWith("?"))));
  fits("frase", words && nodes.length === 1 && said.length <= 130);
  const auto = options[0] ?? "texto";
  // À mão, texto curto também pode virar frase ou pergunta, e lista pode ir em duas colunas.
  if (words && said.length <= 260) for (const l of ["frase", "pergunta"] as const) if (!options.includes(l)) options.push(l);
  if (nodes.length > 2 && !options.includes("colunas")) options.push("colunas");
  options.push("texto");
  return { auto, options };
}

export function slidesOf(title: string, nodes: JsonNode[], html: HtmlOptions = {}): Slide[] {
  const pages: JsonNode[][] = [[]];
  for (const n of nodes) {
    if (isBreak(n)) pages.push([]);
    else pages.at(-1)!.push(n);
  }
  const full = pages.filter((p) => p.some((n) => !isBlank(n)));
  return (full.length ? full : [[]]).map((p) => ({ html: documentToFragment({ root: { type: "root", children: p } }, html), ...detectLayout(title, p), items: p.reduce((s, n) => s + itemsOf(n), 0) }));
}
export const layoutOf = (look: Look, part: string, page: number, s: Slide): Layout => {
  const picked = look.layouts[slideKey(part, page)];
  return picked && s.options.includes(picked) ? picked : s.auto;
};

/* ------------------------------------------------------------- andar na aula */

export type Pos = { step: number; page: number; /** itens já mostrados */ beat: number };
/** Itens de cada slide, por parte: é só o que se precisa para andar. */
export type Deck = number[][];
export const deckOf = (parts: { slides: { items: number }[] }[]): Deck => parts.map((p) => p.slides.map((s) => s.items));

/** Encaixa uma posição na aula: a capa pode ter saído ou a aula, mudado. */
export function clampPos(p: Pos, deck: Deck, reveal: boolean): Pos {
  const step = Math.min(Math.max(0, p.step), Math.max(0, deck.length - 1));
  const page = Math.min(Math.max(0, p.page), Math.max(0, (deck[step]?.length ?? 1) - 1));
  return { step, page, beat: reveal ? Math.min(Math.max(0, p.beat), deck[step]?.[page] ?? 0) : 0 };
}
export function forward(at: Pos, deck: Deck, reveal: boolean): Pos | null {
  const p = clampPos(at, deck, reveal);
  if (reveal && p.beat < deck[p.step][p.page]) return { ...p, beat: p.beat + 1 };
  if (p.page + 1 < deck[p.step].length) return { step: p.step, page: p.page + 1, beat: 0 };
  return p.step + 1 < deck.length ? { step: p.step + 1, page: 0, beat: 0 } : null;
}
export function back(at: Pos, deck: Deck, reveal: boolean): Pos | null {
  const p = clampPos(at, deck, reveal);
  if (reveal && p.beat > 0) return { ...p, beat: p.beat - 1 };
  // Voltando, o slide aparece como ficou: com todos os itens.
  const whole = (step: number, page: number): Pos => ({ step, page, beat: reveal ? deck[step][page] : 0 });
  if (p.page > 0) return whole(p.step, p.page - 1);
  return p.step > 0 ? whole(p.step - 1, deck[p.step - 1].length - 1) : null;
}

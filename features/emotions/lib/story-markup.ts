/**
 * Marcação mínima dos relatos. O texto é guardado como veio (texto puro) e
 * vira blocos só na hora de mostrar, sempre como elementos React: nenhum HTML
 * da pessoa chega ao navegador.
 *
 * - linha em branco separa parágrafos;
 * - `## ` no começo da linha vira intertítulo;
 * - `> ` no começo da linha vira citação;
 * - `**negrito**` e `*itálico*` dentro do texto.
 */

export type Inline = { text: string; bold?: boolean; italic?: boolean };
export type StoryBlock =
  | { kind: "p"; lines: Inline[][] }
  | { kind: "h"; content: Inline[] }
  | { kind: "quote"; lines: Inline[][] };

/** `**a** e *b*` → segmentos. Marcadores sem par ficam como texto. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\*(?!\s)(.+?)(?<!\s)\*/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ text: text.slice(last, i) });
    if (m[1] !== undefined) out.push({ text: m[1], bold: true });
    else out.push({ text: m[2], italic: true });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.filter((s) => s.text.length > 0);
}

export function parseStory(body: string): StoryBlock[] {
  const blocks: StoryBlock[] = [];
  const chunks = body.replace(/\r\n?/g, "\n").split(/\n\s*\n/);
  for (const chunk of chunks) {
    const lines = chunk.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim());
    if (!lines.length) continue;
    let para: string[] = [];
    let quote: string[] = [];
    const flushPara = () => {
      if (para.length) blocks.push({ kind: "p", lines: para.map(parseInline) });
      para = [];
    };
    const flushQuote = () => {
      if (quote.length) blocks.push({ kind: "quote", lines: quote.map(parseInline) });
      quote = [];
    };
    for (const l of lines) {
      const t = l.trim();
      if (t.startsWith("## ")) {
        flushPara();
        flushQuote();
        blocks.push({ kind: "h", content: parseInline(t.slice(3).trim()) });
      } else if (t.startsWith(">")) {
        flushPara();
        quote.push(t.replace(/^>\s?/, ""));
      } else {
        flushQuote();
        para.push(t);
      }
    }
    flushPara();
    flushQuote();
  }
  return blocks;
}

/** Texto sem marcação, para resumo e metadados. */
export function plainText(body: string) {
  return body
    .replace(/^##\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function excerpt(body: string, max = 220) {
  const t = plainText(body);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 120 ? cut.lastIndexOf(" ") : max).trimEnd()}…`;
}

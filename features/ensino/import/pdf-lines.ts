/** Pedaços de texto de um PDF → linhas na ordem de leitura. Sem dependência, para testar. */
export type Piece = { text: string; x: number; y: number; width: number; height: number };
export type PdfPage = { width: number; height: number; pieces: Piece[] };

function toLines(pieces: Piece[]): { text: string; y: number; size: number }[] {
  const rows: Piece[][] = [];
  for (const p of [...pieces].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows[rows.length - 1];
    // Mesma linha: a altura difere menos que meia letra (índices e expoentes entram).
    if (row && Math.abs(row[0].y - p.y) < Math.max(2, Math.min(row[0].height, p.height || row[0].height) * 0.5)) row.push(p);
    else rows.push([p]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    let text = "";
    let end = -Infinity;
    for (const p of row) {
      // Espaço que o PDF não gravou: aparece como distância entre os pedaços.
      if (text && p.x - end > Math.max(1, p.height * 0.2) && !/\s$/.test(text) && !/^\s/.test(p.text)) text += " ";
      text += p.text;
      end = p.x + p.width;
    }
    return { text: text.replace(/\s+/g, " ").trim(), y: row[0].y, size: Math.max(...row.map((p) => p.height)) || 10 };
  });
}

/** Duas colunas: quase nada atravessa o meio e os dois lados têm texto. */
function columns(page: PdfPage): Piece[][] {
  const mid = page.width / 2;
  const gap = page.width * 0.01;
  const across = page.pieces.filter((p) => p.x < mid - gap && p.x + p.width > mid + gap);
  const left = page.pieces.filter((p) => p.x + p.width <= mid + gap);
  const right = page.pieces.filter((p) => p.x >= mid - gap);
  const n = page.pieces.length;
  const starts = new Set(right.map((p) => Math.round(p.x / 4)));
  const aligned = right.filter((p) => Math.abs(p.x - Math.min(...right.map((r) => r.x))) < 25).length;
  if (n < 20 || across.length > n * 0.06 || left.length < n * 0.25 || right.length < n * 0.25 || aligned < 5 || starts.size < 1) return [page.pieces];
  // Título que atravessa a página é lido antes das colunas.
  const top = across.length ? Math.min(...across.map((p) => p.y)) : Infinity;
  return [page.pieces.filter((p) => p.y >= top), left.filter((p) => p.y < top), right.filter((p) => p.y < top)].filter((c) => c.length);
}

export function pagesToText(pages: PdfPage[]): string {
  const read = pages.map((p) => ({ p, blocks: columns(p).map(toLines) }));
  // Cabeçalho e rodapé: mesma linha (fora os números) no alto ou no pé de quase toda página.
  const edge = (y: number, h: number) => y > h * 0.92 || y < h * 0.08;
  const norm = (t: string) => t.replace(/\d+/g, "#");
  const seen = new Map<string, number>();
  for (const { p, blocks } of read) for (const t of new Set(blocks.flat().filter((l) => edge(l.y, p.height)).map((l) => norm(l.text)))) seen.set(t, (seen.get(t) ?? 0) + 1);
  const repeated = (t: string) => pages.length >= 2 && (seen.get(norm(t)) ?? 0) >= Math.max(2, Math.ceil(pages.length * 0.6));
  const out: string[] = [];
  for (const { p, blocks } of read)
    for (const lines of blocks) {
      let last: { y: number; size: number } | null = null;
      for (const l of lines) {
        if (!l.text || (edge(l.y, p.height) && (repeated(l.text) || /^(p[áa]g(ina)?\.?\s*)?\d+(\s*(de|\/)\s*\d+)?$/i.test(l.text)))) continue;
        if (last && last.y - l.y > Math.max(last.size, l.size) * 1.9) out.push("");
        out.push(l.text);
        last = l;
      }
    }
  return out.join("\n");
}

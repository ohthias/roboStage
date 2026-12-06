/**
 * PDF do QuickDoc com jsPDF: texto de verdade (selecionável e pesquisável),
 * dimensões reais de A4/A5 em milímetros, margens fixas e paginação feita
 * aqui — nenhum campo, item de checklist ou linha de tabela é cortado ao
 * meio; títulos não ficam sozinhos no pé da página e o cabeçalho das tabelas
 * se repete em cada página.
 *
 * `renderPdf` é puro (recebe o construtor do jsPDF e o autoTable) para rodar
 * também nos testes; `exportPdf` carrega as bibliotecas sob demanda.
 */
import type { jsPDF as JsPDF, jsPDFOptions } from "jspdf";
import type autoTableFn from "jspdf-autotable";
import type { CellHookData } from "jspdf-autotable";
import type { DocBlock, DocModel, InlineCell } from "./model";
import { teamLine } from "./model";

type RGB = [number, number, number];
type JsPDFCtor = new (opts?: jsPDFOptions) => JsPDF;
type AutoTable = typeof autoTableFn;

const INK: RGB = [31, 28, 24];
const MUTED: RGB = [112, 105, 96];
const RULE: RGB = [196, 190, 181];
const HEAD_FILL: RGB = [244, 242, 238];

export const PAGE_MM = { A4: { w: 210, h: 297 }, A5: { w: 148, h: 210 } } as const;

/** Tamanho real da página em mm, já com a orientação. */
export function pageSize(model: Pick<DocModel, "page">) {
  const { w, h } = PAGE_MM[model.page.size];
  return model.page.orientation === "landscape" ? { w: h, h: w } : { w, h };
}

/** Margens em mm (A5 tem folha menor e margem menor). */
export const pageMargin = (model: Pick<DocModel, "page">) => (model.page.size === "A5" ? 10 : 14);

/**
 * As fontes padrão do PDF (Helvetica) cobrem o Latin-1, que tem todo o
 * português. Aspas curvas, travessões e setas viram equivalentes simples;
 * emoji e outros símbolos fora do Latin-1 saem.
 */
export function pdfSafe(text: string) {
  return text
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—−]/g, "-")
    .replace(/…/g, "...")
    .replace(/[→➡]/g, "->")
    .replace(/←/g, "<-")
    .replace(/[•●]/g, "·")
    .replace(/[   ]/g, " ")
    .replace(/[^\n\t -~¡-ÿ]/g, "");
}

function hexToRgb(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return [207, 42, 42];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function renderPdf(model: DocModel, JsPDF: JsPDFCtor, autoTable: AutoTable): JsPDF {
  const { w: W, h: H } = pageSize(model);
  const doc = new JsPDF({ unit: "mm", format: model.page.size.toLowerCase(), orientation: model.page.orientation, compress: true });
  const A5 = model.page.size === "A5";
  const k = A5 ? 0.9 : 1; // escala das fontes
  const M = pageMargin(model);
  const CW = W - M * 2;
  const FOOTER = 8; // faixa do rodapé
  const RUNNING = 9; // faixa do cabeçalho corrido (página 2 em diante)
  const bottom = H - M - FOOTER;
  const accent = hexToRgb(model.accent);
  const writeGap = A5 ? 6.5 : 7.5; // altura de linha para escrever à mão

  const fs = { title: 17 * k, sub: 8 * k, section: 10.5 * k, label: 7.5 * k, value: 10 * k, table: 8.5 * k, small: 7 * k };
  const lh = (size: number) => size * 0.3528 * 1.32;

  let y = M;
  const top = () => M + RUNNING;

  const font = (style: "normal" | "bold", size: number, color: RGB = INK) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const wrap = (text: string, width: number) => doc.splitTextToSize(pdfSafe(text), width) as string[];
  const rule = (x1: number, yy: number, x2: number, color: RGB = RULE, width = 0.25) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(width);
    doc.line(x1, yy, x2, yy);
  };
  const newPage = () => {
    doc.addPage();
    y = top();
  };
  /** Garante `h` mm livres; senão, página nova. Bloco maior que a página começa no topo. */
  const ensure = (h: number) => {
    if (y + h > bottom && y > top() + 0.1) newPage();
  };
  const checkbox = (x: number, yy: number, size: number, checked: boolean | null) => {
    doc.setDrawColor(...INK);
    doc.setLineWidth(0.3);
    doc.rect(x, yy, size, size);
    if (checked) {
      doc.setDrawColor(...accent);
      doc.setLineWidth(0.55);
      doc.line(x + size * 0.2, yy + size * 0.55, x + size * 0.42, yy + size * 0.78);
      doc.line(x + size * 0.42, yy + size * 0.78, x + size * 0.82, yy + size * 0.22);
    }
  };

  /* ---------------------------------------------------- cabeçalho */
  doc.setProperties({ title: pdfSafe(model.title), subject: pdfSafe(model.subtitle), creator: "QuickDoc · RoboStage", author: pdfSafe(teamLine(model)) });
  doc.setLanguage("pt-BR");

  doc.setFillColor(...accent);
  doc.rect(M, M, CW, 1.4, "F");
  y = M + 5;

  let textX = M;
  const logoH = A5 ? 13 : 16;
  if (model.team.logo) {
    const { dataUrl, width, height } = model.team.logo;
    const ratio = width / height;
    let lw = logoH * ratio;
    let lhh = logoH;
    if (lw > 34) {
      lw = 34;
      lhh = lw / ratio;
    }
    try {
      doc.addImage(dataUrl, dataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG", M, y, lw, lhh);
      textX = M + lw + 5;
    } catch {
      /* imagem inválida: segue sem logo */
    }
  }
  const team = teamLine(model);
  const headerTextW = M + CW - textX;
  const kickerY = y + 2.6;
  font("bold", fs.sub, MUTED);
  doc.text(pdfSafe(model.subtitle.toUpperCase()), textX, kickerY, { charSpace: 0.3 });
  font("bold", fs.title);
  const titleLines = wrap(model.title, headerTextW);
  const titleY = kickerY + lh(fs.title) * 0.95;
  doc.text(titleLines, textX, titleY, { lineHeightFactor: 1.15 });
  let baseline = titleY + fs.title * 0.3528 * 1.15 * (titleLines.length - 1);
  if (team) {
    baseline += lh(fs.value) * 1.25;
    font("normal", fs.value * 0.95, MUTED);
    doc.text(pdfSafe(team), textX, baseline);
  }
  const headerBottom = baseline + 1.5;
  if (model.blank) {
    font("bold", fs.small, MUTED);
    doc.text("PARA PREENCHER", M + CW, kickerY, { align: "right", charSpace: 0.3 });
  }
  y = Math.max(headerBottom, model.team.logo ? y + logoH : 0) + 4;

  /* --------------------------------------------- data e responsáveis */
  const metaCells: InlineCell[] = [];
  if (model.date !== null) metaCells.push({ label: "Data", value: model.date || null, span: model.responsibles !== null ? 0.3 : 1 });
  if (model.responsibles !== null) metaCells.push({ label: "Responsáveis", value: model.responsibles || null, span: model.date !== null ? 0.7 : 1 });
  if (metaCells.length) {
    drawRow(metaCells);
  }
  rule(M, y, M + CW, INK, 0.35);
  y += 4;

  /* ---------------------------------------------------- blocos */

  function labelText(text: string, x: number, yy: number, width: number) {
    if (!text) return 0;
    font("bold", fs.label, MUTED);
    const lines = wrap(text, width);
    doc.text(lines, x, yy + lh(fs.label) * 0.8);
    return lh(fs.label) * lines.length;
  }

  function labelHeight(text: string, width: number) {
    if (!text) return 0;
    font("bold", fs.label);
    return lh(fs.label) * wrap(text, width).length;
  }

  function measureCell(c: InlineCell, width: number) {
    font("bold", fs.label);
    const labelH = lh(fs.label) * wrap(c.label, width).length;
    if (c.value !== null) {
      font("normal", fs.value);
      return labelH + 1 + lh(fs.value) * wrap(c.value, width).length + 1.6;
    }
    if (c.options) {
      font("normal", fs.value * 0.9);
      const rows = optionRows(c.options, width);
      return labelH + 1.2 + rows.length * lh(fs.value) * 1.1 + 1.2;
    }
    return labelH + writeGap;
  }

  function optionRows(options: string[], width: number) {
    const rows: string[][] = [[]];
    let used = 0;
    for (const o of options) {
      const ow = 4 + doc.getTextWidth(pdfSafe(o)) + 4;
      if (used + ow > width && rows[rows.length - 1].length) {
        rows.push([]);
        used = 0;
      }
      rows[rows.length - 1].push(o);
      used += ow;
    }
    return rows;
  }

  function drawRow(cells: InlineCell[]) {
    const gap = 4;
    const widths = cells.map((c) => c.span * (CW - gap * (cells.length - 1)));
    const h = Math.max(...cells.map((c, i) => measureCell(c, widths[i])));
    ensure(h + 1.5);
    let x = M;
    cells.forEach((c, i) => {
      const cw = widths[i];
      const labelH = labelText(c.label, x, y, cw);
      if (c.value !== null) {
        font("normal", fs.value);
        doc.text(wrap(c.value, cw), x, y + labelH + 1 + lh(fs.value) * 0.78);
      } else if (c.options) {
        font("normal", fs.value * 0.9);
        let oy = y + labelH + 1.2;
        for (const row of optionRows(c.options, cw)) {
          let ox = x;
          for (const o of row) {
            const box = 2.8 * k;
            doc.setDrawColor(...INK);
            doc.setLineWidth(0.3);
            doc.circle(ox + box / 2, oy + box / 2 + 0.4, box / 2);
            font("normal", fs.value * 0.9);
            doc.text(pdfSafe(o), ox + box + 1.4, oy + box * 0.95);
            ox += box + 1.4 + doc.getTextWidth(pdfSafe(o)) + 4;
          }
          oy += lh(fs.value) * 1.1;
        }
      }
      if (!c.options || c.value !== null) rule(x, y + h - 0.3, x + cw);
      x += cw + gap;
    });
    y += h + 2.2;
  }

  function drawText(b: Extract<DocBlock, { kind: "text" }>) {
    font("bold", fs.label);
    const labelH = lh(fs.label) * wrap(b.label, CW).length;
    if (b.text === null) {
      const block = labelH + b.lines * writeGap;
      // até ~70 mm fica inteiro; maior que isso, pode quebrar entre linhas
      ensure(block <= 70 ? block + 2 : labelH + writeGap * 2);
      y += labelText(b.label, M, y, CW);
      for (let i = 0; i < b.lines; i++) {
        ensure(writeGap);
        y += writeGap;
        rule(M, y, M + CW);
      }
      y += 3;
      return;
    }
    font("normal", fs.value);
    const lines = wrap(b.text, CW);
    const L = lh(fs.value);
    ensure(labelH + 1 + L * Math.min(lines.length, 3));
    y += labelText(b.label, M, y, CW) + 1;
    font("normal", fs.value);
    for (const line of lines) {
      ensure(L);
      doc.text(line, M, y + L * 0.78);
      y += L;
    }
    y += 3;
  }

  function drawChecklist(b: Extract<DocBlock, { kind: "checklist" }>) {
    const cols = CW < 120 ? 1 : b.columns;
    const gap = 6;
    const colW = (CW - gap * (cols - 1)) / cols;
    const box = 3.2 * k;
    const textW = colW - box - 2.2;
    const L = lh(fs.value);
    type Item = { label: string | null; checked: boolean | null };
    const items: Item[] = [...b.items, ...Array.from({ length: b.extraLines }, () => ({ label: null, checked: null }))];
    font("normal", fs.value);
    const rows: Item[][] = [];
    for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
    const rowH = (row: Item[]) => Math.max(...row.map((it) => (it.label === null ? writeGap : Math.max(box, L * wrap(it.label, textW).length)))) + 2;

    const labelH = labelHeight(b.label, CW);
    ensure(labelH + 1.5 + (rows[0] ? rowH(rows[0]) : 0));
    y += labelText(b.label, M, y, CW) + (b.label ? 1.5 : 0);
    for (const row of rows) {
      font("normal", fs.value);
      const h = rowH(row);
      ensure(h);
      row.forEach((it, i) => {
        const x = M + i * (colW + gap);
        if (it.label === null) {
          checkbox(x, y + writeGap - box - 1, box, null);
          rule(x + box + 2.2, y + writeGap - 1, x + colW);
        } else {
          checkbox(x, y + 0.3, box, it.checked);
          font("normal", fs.value);
          doc.text(wrap(it.label, textW), x + box + 2.2, y + L * 0.72);
        }
      });
      y += h;
    }
    y += 2;
  }

  function drawTable(b: Extract<DocBlock, { kind: "table" }>) {
    const total = b.columns.reduce((s, c) => s + c.weight, 0);
    const blankRowH = A5 ? 7 : 8;
    const blankTable = b.rows.every((r) => r.every((c) => c === null));
    const labelH = labelHeight(b.label, CW);
    // rótulo + cabeçalho + pelo menos duas linhas juntos
    ensure(labelH + 1.5 + 7 + Math.min(b.rows.length, 2) * blankRowH);
    y += labelText(b.label, M, y, CW) + (b.label ? 1.5 : 0);

    const checkCols = new Set(b.columns.map((c, i) => (c.type === "check" ? i : -1)).filter((i) => i >= 0));
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M, top: top(), bottom: H - bottom },
      head: [b.columns.map((c) => pdfSafe(c.label))],
      body: b.rows.map((r) => r.map((cell, i) => (checkCols.has(i) || cell === null || typeof cell === "boolean" ? "" : pdfSafe(cell)))),
      theme: "grid",
      showHead: "everyPage",
      rowPageBreak: "avoid",
      tableWidth: CW,
      styles: {
        font: "helvetica",
        fontSize: fs.table,
        textColor: INK,
        lineColor: RULE,
        lineWidth: 0.2,
        cellPadding: { top: 1.6, bottom: 1.6, left: 1.8, right: 1.8 },
        minCellHeight: blankTable ? blankRowH : 6.5,
        valign: "middle",
        overflow: "linebreak",
      },
      headStyles: { fillColor: HEAD_FILL, textColor: INK, fontStyle: "bold", fontSize: fs.table * 0.92, minCellHeight: 6 },
      columnStyles: Object.fromEntries(
        b.columns.map((c, i) => [i, { cellWidth: (CW * c.weight) / total, halign: c.type === "check" ? "center" : c.type === "number" ? "right" : "left" }]),
      ),
      didDrawCell: (data: CellHookData) => {
        if (data.section !== "body" || !checkCols.has(data.column.index)) return;
        const value = b.rows[data.row.index]?.[data.column.index];
        const size = 3 * k;
        checkbox(data.cell.x + (data.cell.width - size) / 2, data.cell.y + (data.cell.height - size) / 2, size, value === true);
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
  }

  for (const section of model.sections) {
    font("bold", fs.section);
    const titleH = lh(fs.section) + 3;
    // título junto com o começo do primeiro bloco
    ensure(titleH + 16);
    doc.setFillColor(...accent);
    doc.rect(M, y + 0.6, 1.6, lh(fs.section) * 0.8, "F");
    font("bold", fs.section);
    doc.text(pdfSafe(section.title.toUpperCase()), M + 3.6, y + lh(fs.section) * 0.78, { charSpace: 0.2 });
    y += titleH;
    if (section.description) {
      font("normal", fs.small, MUTED);
      const lines = wrap(section.description, CW);
      doc.text(lines, M, y);
      y += lh(fs.small) * lines.length + 1;
    }
    for (const block of section.blocks) {
      if (block.kind === "row") drawRow(block.cells);
      else if (block.kind === "text") drawText(block);
      else if (block.kind === "checklist") drawChecklist(block);
      else drawTable(block);
    }
    y += 2.5;
  }

  /* ---------------------------------------------------- assinaturas */
  if (model.signatures?.length) {
    const per = CW < 130 ? 2 : 3;
    const gap = 10;
    const sw = (CW - gap * (per - 1)) / per;
    for (let i = 0; i < model.signatures.length; i += per) {
      const row = model.signatures.slice(i, i + per);
      ensure(24);
      y += 15;
      row.forEach((role, j) => {
        const x = M + j * (sw + gap);
        rule(x, y, x + sw, INK, 0.3);
        font("normal", fs.small, MUTED);
        doc.text(pdfSafe(role), x + sw / 2, y + 4, { align: "center" });
      });
      y += 8;
    }
  }

  /* ------------------------------------- cabeçalho corrido e rodapé */
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    if (p > 1) {
      font("bold", fs.small, MUTED);
      doc.text(pdfSafe(model.title), M, M + 3);
      if (team) doc.text(pdfSafe(team), M + CW, M + 3, { align: "right" });
      rule(M, M + 5, M + CW);
    }
    rule(M, H - M - 4.5, M + CW);
    font("normal", fs.small, MUTED);
    doc.text("QuickDoc · RoboStage", M, H - M);
    doc.text(`Página ${p} de ${pages}`, M + CW, H - M, { align: "right" });
  }
  doc.setPage(pages);
  return doc;
}

/** Nome do arquivo: "ata-de-reuniao-equipe-bit-2026-12-03.pdf". */
export function pdfFileName(model: DocModel, today = new Date()) {
  const slug = (t: string) =>
    t
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  const p = (n: number) => String(n).padStart(2, "0");
  const date = `${today.getFullYear()}-${p(today.getMonth() + 1)}-${p(today.getDate())}`;
  const parts = [slug(model.title), slug(model.team.name || (model.team.number ? `equipe-${model.team.number}` : "")), model.blank ? "em-branco" : date];
  return `${parts.filter(Boolean).join("-")}.pdf`;
}

/** Gera e baixa o PDF no navegador (bibliotecas carregadas sob demanda). */
export async function exportPdf(model: DocModel) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = renderPdf(model, jsPDF, autoTable);
  doc.save(pdfFileName(model));
}

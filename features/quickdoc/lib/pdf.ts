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
import { QD_FONT_FILES, STAGE, accentInk, hexToRgb, onAccent, type QdFontKey, type QdFonts, type RGB } from "./theme";

type JsPDFCtor = new (opts?: jsPDFOptions) => JsPDF;
type AutoTable = typeof autoTableFn;

const rgb = (hex: string) => hexToRgb(hex);
const INK = rgb(STAGE.ink);
const INK2 = rgb(STAGE.ink2);
const MUTED = rgb(STAGE.muted);
const LINE = rgb(STAGE.line);
const RULE = rgb(STAGE.rule);
const PAPER = rgb(STAGE.paper);
const NIGHT = rgb(STAGE.night);
const STICKER = rgb(STAGE.accent);
const WHITE: RGB = [255, 255, 255];
/** Borda das caixas de seleção: tinta a 55% sobre o branco (igual ao CSS). */
const BOX: RGB = INK.map((c) => Math.round(c * 0.55 + 255 * 0.45)) as RGB;
/** Pontos da grade do cabeçalho: tinta a 16% sobre o papel. */
const DOTS: RGB = INK.map((c, i) => Math.round(c * 0.16 + PAPER[i] * 0.84)) as RGB;
/** Linhas alternadas da tabela. */
const ZEBRA: RGB = rgb(STAGE.paper2).map((c) => Math.round(c * 0.55 + 255 * 0.45)) as RGB;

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
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/≈/g, "~")
    .replace(/Ω/g, "ohm")
    .replace(/[•●]/g, "·")
    .replace(/[   ]/g, " ")
    .replace(/[^\n\t -~¡-ÿ]/g, "");
}

/** Família/estilo do jsPDF para cada fonte: Roboto embutida ou, sem ela, as fontes padrão do PDF. */
const FONT_FACE: Record<QdFontKey, { file: string; family: string; style: string; fallback: [string, string] }> = {
  regular: { file: "Roboto-Regular.ttf", family: "Roboto", style: "normal", fallback: ["helvetica", "normal"] },
  bold: { file: "Roboto-Bold.ttf", family: "Roboto", style: "bold", fallback: ["helvetica", "bold"] },
  black: { file: "Roboto-Black.ttf", family: "RobotoBlack", style: "normal", fallback: ["helvetica", "bold"] },
  blackItalic: { file: "Roboto-BlackItalic.ttf", family: "RobotoBlack", style: "italic", fallback: ["helvetica", "bolditalic"] },
  mono: { file: "RobotoMono-Bold.ttf", family: "RobotoMono", style: "bold", fallback: ["courier", "bold"] },
};

/**
 * Desenha o documento no visual Stage UI (mesmo da folha HTML em quickdoc.css):
 * cabeçalho em cartão de papel pontilhado com canto recortado e sombra dura
 * na cor da equipe, kicker mono, título Roboto Black, nome da equipe em
 * destaque inclinado, seções "01 / Título", etiquetas mono e tabela com
 * cabeçalho escuro. `fonts` (base64) embute Roboto/Roboto Mono; sem elas
 * (testes), cai para Helvetica/Courier com o mesmo layout.
 */
export function renderPdf(model: DocModel, JsPDF: JsPDFCtor, autoTable: AutoTable, fonts?: QdFonts): JsPDF {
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
  const onAcc = hexToRgb(onAccent(model.accent));
  const accText = hexToRgb(accentInk(model.accent));
  const writeGap = A5 ? 6.5 : 7.5; // altura de linha para escrever à mão

  const fs = { title: 22 * k, kicker: 6 * k, section: 12.5 * k, num: 7.5 * k, label: 6 * k, value: 10 * k, team: 10.5 * k, table: 8.5 * k, th: 6.4 * k, small: 6.5 * k };
  const lh = (size: number) => size * 0.3528 * 1.32;
  const pt = 0.3528; // mm por pt

  /* ---------------------------------------------------- fontes */
  const embedded = new Set<QdFontKey>();
  if (fonts) {
    for (const key of Object.keys(FONT_FACE) as QdFontKey[]) {
      const f = FONT_FACE[key];
      if (!fonts[key]) continue;
      try {
        doc.addFileToVFS(f.file, fonts[key]);
        doc.addFont(f.file, f.family, f.style);
        embedded.add(key);
      } catch {
        /* fonte inválida: usa a padrão */
      }
    }
  }
  const face = (key: QdFontKey): [string, string] => (embedded.has(key) ? [FONT_FACE[key].family, FONT_FACE[key].style] : FONT_FACE[key].fallback);
  const sans = face("regular")[0];
  const mono = face("mono");

  let y = M;
  const top = () => M + RUNNING;

  const font = (key: QdFontKey, size: number, color: RGB = INK) => {
    doc.setFont(...face(key));
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const wrap = (text: string, width: number) => doc.splitTextToSize(pdfSafe(text), width) as string[];
  /** Espaçamento de letras das etiquetas mono, em mm (≈ letter-spacing em em do CSS). */
  const tracking = (size: number, em: number) => size * pt * em;
  const trackedWidth = (text: string, cs: number) => doc.getTextWidth(text) + cs * Math.max(text.length - 1, 0);
  const rule = (x1: number, yy: number, x2: number, color: RGB = RULE, width = 0.25, dashed = false) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(width);
    if (dashed) doc.setLineDashPattern([0.8, 0.6], 0);
    doc.line(x1, yy, x2, yy);
    if (dashed) doc.setLineDashPattern([], 0);
  };
  const newPage = () => {
    doc.addPage();
    y = top();
  };
  /** Garante `h` mm livres; senão, página nova. Bloco maior que a página começa no topo. */
  const ensure = (h: number) => {
    if (y + h > bottom && y > top() + 0.1) newPage();
  };

  /** Retângulo com o canto recortado da marca (arredonda só sup. esquerdo e inf. direito). */
  const cutRect = (x: number, yy: number, w: number, h: number, r: number, style: "F" | "S" | "FD") => {
    const c = r * 0.5523;
    doc.lines(
      [
        [w - r, 0],
        [0, h - r],
        [0, c, -(r - c), r, -r, r],
        [-(w - r), 0],
        [0, -(h - r)],
        [0, -c, r - c, -r, r, -r],
      ],
      x + r,
      yy,
      [1, 1],
      style,
      true,
    );
  };
  /** Polígono girado `deg` graus (anti-horário, como rotate(-deg) no CSS) em torno do centro. */
  const rotatedRect = (x: number, yy: number, w: number, h: number, deg: number, style: "F" | "S" | "FD") => {
    const t = (deg * Math.PI) / 180;
    const cx = x + w / 2;
    const cy = yy + h / 2;
    const pts = [
      [x, yy],
      [x + w, yy],
      [x + w, yy + h],
      [x, yy + h],
    ].map(([px, py]) => {
      const dx = px - cx;
      const dy = py - cy;
      return [cx + dx * Math.cos(t) + dy * Math.sin(t), cy - dx * Math.sin(t) + dy * Math.cos(t)];
    });
    const segs = pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]);
    doc.lines(segs, pts[0][0], pts[0][1], [1, 1], style, true);
    return (px: number, py: number) => {
      const dx = px - cx;
      const dy = py - cy;
      return [cx + dx * Math.cos(t) + dy * Math.sin(t), cy - dx * Math.sin(t) + dy * Math.cos(t)] as const;
    };
  };

  const checkbox = (x: number, yy: number, size: number, checked: boolean | null) => {
    doc.setLineWidth(0.3);
    if (checked) {
      doc.setFillColor(...accent);
      doc.setDrawColor(...accent);
      doc.roundedRect(x, yy, size, size, 0.7, 0.7, "FD");
      doc.setDrawColor(...onAcc);
      doc.setLineWidth(0.5);
      doc.line(x + size * 0.24, yy + size * 0.53, x + size * 0.43, yy + size * 0.74);
      doc.line(x + size * 0.43, yy + size * 0.74, x + size * 0.78, yy + size * 0.27);
    } else {
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...BOX);
      doc.roundedRect(x, yy, size, size, 0.7, 0.7, "FD");
    }
  };

  /** Estilo limpo: rótulo em negrito, do jeito que foi escrito. */
  const CLEAN_LABEL = 8.4 * k;
  /** Etiqueta mono em caixa alta (stage-label). Devolve a altura usada. */
  function labelText(text: string, x: number, yy: number, width: number) {
    if (!text) return 0;
    if (model.clean) {
      font("bold", CLEAN_LABEL, INK2);
      const lines = wrap(text, width);
      doc.text(lines, x, yy + lh(CLEAN_LABEL) * 0.78);
      return lh(CLEAN_LABEL) * lines.length + 0.4;
    }
    font("mono", fs.label, MUTED);
    const cs = tracking(fs.label, 0.14);
    const lines = doc.splitTextToSize(pdfSafe(text.toUpperCase()), width * 0.82) as string[];
    lines.forEach((line, i) => doc.text(line, x, yy + lh(fs.label) * (0.85 + i), { charSpace: cs }));
    return lh(fs.label) * lines.length + 0.6;
  }
  function labelHeight(text: string, width: number) {
    if (!text) return 0;
    if (model.clean) {
      font("bold", CLEAN_LABEL);
      return lh(CLEAN_LABEL) * wrap(text, width).length + 0.4;
    }
    font("mono", fs.label);
    return lh(fs.label) * (doc.splitTextToSize(pdfSafe(text.toUpperCase()), width * 0.82) as string[]).length + 0.6;
  }

  /* ---------------------------------------------------- cabeçalho */
  const team = teamLine(model);
  doc.setProperties({ title: pdfSafe(model.title), subject: pdfSafe(model.subtitle), creator: "QuickDoc · RoboStage", author: pdfSafe(team) });
  doc.setLanguage("pt-BR");

  if (model.clean) drawCleanHeader();
  else drawStageHeader();

  /** Título, equipe e logotipo sobre um fio na cor da equipe. */
  function drawCleanHeader() {
    const logoH = A5 ? 14 : 18;
    let lw = 0;
    if (model.team.logo) {
      const { dataUrl, width, height } = model.team.logo;
      const fit = Math.min(logoH / height, 40 / width);
      lw = width * fit;
      try {
        doc.addImage(dataUrl, dataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG", M + CW - lw, y, lw, height * fit);
      } catch {
        lw = 0; // imagem inválida: segue sem logo
      }
    }
    const size = fs.title * 1.05;
    font("black", size);
    const lines = wrap(model.title, CW - (lw ? lw + 6 : 0));
    let cy = y;
    for (const line of lines) {
      cy += size * pt * 1.02;
      doc.text(line, M, cy - size * pt * 0.16);
    }
    if (team) {
      font("bold", fs.team * 1.1, accText);
      cy += fs.team * pt * 1.55;
      doc.text(pdfSafe(team), M, cy);
      cy += 1;
    }
    y = Math.max(cy, y + (lw ? logoH : 0)) + 3;
    doc.setDrawColor(...accent);
    doc.setLineWidth(0.9);
    doc.line(M, y, M + CW, y);
    y += 4;
  }

  function drawStageHeader() {
  const SH = A5 ? 1.8 : 2.2; // sombra dura
  const R = A5 ? 4.5 : 6; // canto recortado
  const padX = A5 ? 4 : 5;
  const padY = A5 ? 3.5 : 4.5;
  const cardX = M;
  const cardY = M;
  const cardW = CW - SH;

  // lateral: logotipo e/ou selo "para preencher"
  const logoH = A5 ? 13 : 16;
  let logo: { w: number; h: number } | null = null;
  if (model.team.logo) {
    const ratio = model.team.logo.width / model.team.logo.height;
    let lw = logoH * ratio;
    let lhh = logoH;
    if (lw > 34) {
      lw = 34;
      lhh = lw / ratio;
    }
    logo = { w: lw, h: lhh };
  }
  const stickerText = "PARA PREENCHER";
  font("mono", fs.small * 0.95);
  const stickerCs = tracking(fs.small * 0.95, 0.14);
  const sticker = model.blank ? { w: trackedWidth(stickerText, stickerCs) + 4.4, h: lh(fs.small * 0.95) + 1.6 } : null;
  const sideW = Math.max(logo?.w ?? 0, sticker ? sticker.w + 1.5 : 0);
  const sideH = (logo?.h ?? 0) + (logo && sticker ? 3 : 0) + (sticker ? sticker.h + 1 : 0);
  const textW = cardW - padX * 2 - (sideW ? sideW + 5 : 0);

  // kicker: "● ROBOSTAGE / QUICKDOC / categoria · modalidades" (corta se não couber)
  font("mono", fs.kicker);
  const kCs = tracking(fs.kicker, 0.18);
  const kDot = 1.4;
  const kPadX = 2.4;
  let kText = pdfSafe(`ROBOSTAGE / QUICKDOC / ${model.subtitle}`.toUpperCase());
  while (kText.length > 10 && trackedWidth(kText, kCs) + kDot + 1 + kPadX * 2 > textW) kText = `${kText.slice(0, -4).trimEnd()}...`;
  const kW = trackedWidth(kText, kCs) + kDot + 1 + kPadX * 2;
  const kH = lh(fs.kicker) + 1.6;

  font("black", fs.title);
  const titleLines = wrap(model.title, textW);
  const titleLH = fs.title * pt * 0.98;
  const titleH = titleLH * titleLines.length;

  font("blackItalic", fs.team);
  const teamText = pdfSafe(team);
  const teamPadX = 2.4;
  const teamW = team ? Math.min(doc.getTextWidth(teamText) + teamPadX * 2, textW) : 0;
  const teamH = team ? fs.team * pt + 1.6 : 0;

  const mainH = kH + 3 + titleH + (team ? 2.2 + teamH : 0);
  const cardH = padY * 2 + Math.max(mainH, sideH);

  // sombra dura na cor da equipe, depois o cartão de papel
  doc.setFillColor(...accent);
  cutRect(cardX + SH, cardY + SH, cardW, cardH, R, "F");
  doc.setFillColor(...PAPER);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  cutRect(cardX, cardY, cardW, cardH, R, "FD");
  // grade de pontos (stage-dots), longe dos cantos arredondados
  doc.setFillColor(...DOTS);
  for (let dy = cardY + 2; dy < cardY + cardH - 1; dy += 4) {
    for (let dx = cardX + 2; dx < cardX + cardW - 1; dx += 4) {
      const nearTL = dx - cardX < R && dy - cardY < R;
      const nearBR = cardX + cardW - dx < R && cardY + cardH - dy < R;
      if (!nearTL && !nearBR) doc.circle(dx, dy, 0.13, "F");
    }
  }

  // kicker em pílula branca
  let cy = cardY + padY;
  const tx = cardX + padX;
  doc.setFillColor(...WHITE);
  doc.setDrawColor(...INK.map((c) => Math.round(c * 0.15 + 255 * 0.85)) as RGB);
  doc.setLineWidth(0.25);
  cutRect(tx, cy, kW, kH, 1.8, "FD");
  doc.setFillColor(...accent);
  doc.circle(tx + kPadX + kDot / 2, cy + kH / 2, kDot / 2, "F");
  font("mono", fs.kicker, INK2);
  doc.text(kText, tx + kPadX + kDot + 1, cy + kH / 2 + fs.kicker * pt * 0.35, { charSpace: kCs });
  cy += kH + 3;

  // título
  font("black", fs.title);
  titleLines.forEach((line, i) => doc.text(line, tx, cy + titleLH * (i + 0.8)));
  cy += titleH;

  // nome da equipe em destaque inclinado
  if (team) {
    cy += 2.2;
    doc.setFillColor(...accent);
    const at = rotatedRect(tx, cy, teamW, teamH, 1, "F");
    font("blackItalic", fs.team, onAcc);
    const [ox, oy] = at(tx + teamPadX, cy + teamH / 2 + fs.team * pt * 0.35);
    doc.text(teamText, ox, oy, { angle: 1, maxWidth: textW - teamPadX * 2 });
  }

  // lateral: logotipo e selo
  if (sideW) {
    let sy = cardY + padY;
    const right = cardX + cardW - padX;
    if (model.team.logo && logo) {
      try {
        const { dataUrl } = model.team.logo;
        doc.addImage(dataUrl, dataUrl.startsWith("data:image/jpeg") ? "JPEG" : "PNG", right - logo.w, sy, logo.w, logo.h);
      } catch {
        /* imagem inválida: segue sem logo */
      }
      sy += logo.h + 3;
    }
    if (sticker) {
      const sx = right - sticker.w - 0.8;
      doc.setFillColor(...INK);
      rotatedRect(sx + 0.7, sy + 0.7, sticker.w, sticker.h, 3, "F");
      doc.setFillColor(...STICKER);
      doc.setDrawColor(...INK);
      doc.setLineWidth(0.35);
      const at = rotatedRect(sx, sy, sticker.w, sticker.h, 3, "FD");
      font("mono", fs.small * 0.95, INK);
      const [ox, oy] = at(sx + 2.2, sy + sticker.h / 2 + fs.small * 0.95 * pt * 0.35);
      doc.text(stickerText, ox, oy, { angle: 3, charSpace: stickerCs });
    }
  }
  y = cardY + cardH + SH + 3;
  }

  /* --------------------------------------------- data e responsáveis */
  const metaCells: InlineCell[] = [];
  if (model.date !== null) metaCells.push({ label: "Data", value: model.date || null, span: model.responsibles !== null ? 0.3 : 1 });
  if (model.responsibles !== null) metaCells.push({ label: "Responsáveis", value: model.responsibles || null, span: model.date !== null ? 0.7 : 1 });
  if (metaCells.length) {
    const padC = 3;
    const widths = metaCells.map((c) => c.span * CW);
    const heights = metaCells.map((c, i) => {
      const lw = widths[i] - padC * 2;
      const labH = labelHeight(c.label, lw);
      font("bold", fs.value);
      return labH + (c.value ? lh(fs.value) * wrap(c.value, lw).length : 6);
    });
    const boxH = Math.max(...heights) + 3.8;
    doc.setFillColor(...PAPER);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    cutRect(M, y, CW, boxH, 2.6, "FD");
    let x = M;
    metaCells.forEach((c, i) => {
      const lw = widths[i] - padC * 2;
      if (i > 0) {
        doc.setDrawColor(...LINE);
        doc.line(x, y, x, y + boxH);
      }
      const labH = labelText(c.label, x + padC, y + 1.8, lw);
      if (c.value) {
        font("bold", fs.value);
        doc.text(wrap(c.value, lw), x + padC, y + 1.8 + labH + lh(fs.value) * 0.78);
      } else {
        rule(x + padC, y + boxH - 2, x + widths[i] - padC, MUTED, 0.25, true);
      }
      x += widths[i];
    });
    y += boxH + 1;
  }

  /* ---------------------------------------------------- blocos */

  function measureCell(c: InlineCell, width: number) {
    const labelH = labelHeight(c.label, width);
    if (c.value !== null) {
      font("regular", fs.value);
      return labelH + 0.6 + lh(fs.value) * wrap(c.value, width).length + 1.6;
    }
    if (c.options) {
      font("regular", fs.value * 0.9);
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
        font("regular", fs.value);
        doc.text(wrap(c.value, cw), x, y + labelH + 0.6 + lh(fs.value) * 0.78);
      } else if (c.options) {
        font("regular", fs.value * 0.9);
        let oy = y + labelH + 1.2;
        for (const row of optionRows(c.options, cw)) {
          let ox = x;
          for (const o of row) {
            const box = 2.8 * k;
            doc.setDrawColor(...BOX);
            doc.setLineWidth(0.3);
            doc.circle(ox + box / 2, oy + box / 2 + 0.4, box / 2);
            font("regular", fs.value * 0.9);
            doc.text(pdfSafe(o), ox + box + 1.4, oy + box * 0.95);
            ox += box + 1.4 + doc.getTextWidth(pdfSafe(o)) + 4;
          }
          oy += lh(fs.value) * 1.1;
        }
      }
      if (!c.options || c.value !== null) rule(x, y + h - 0.3, x + cw);
      x += cw + gap;
    });
    y += h + 2.4;
  }

  function drawText(b: Extract<DocBlock, { kind: "text" }>) {
    const labelH = labelHeight(b.label, CW);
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
    font("regular", fs.value);
    const lines = wrap(b.text, CW);
    const L = lh(fs.value);
    ensure(labelH + 1 + L * Math.min(lines.length, 3));
    y += labelText(b.label, M, y, CW) + 0.6;
    font("regular", fs.value);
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
    const box = 3.4 * k;
    const textW = colW - box - 2.2;
    const L = lh(fs.value);
    type Item = { label: string | null; checked: boolean | null };
    const items: Item[] = [...b.items, ...Array.from({ length: b.extraLines }, () => ({ label: null, checked: null }))];
    font("regular", fs.value);
    const rows: Item[][] = [];
    for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
    const rowH = (row: Item[]) => Math.max(...row.map((it) => (it.label === null ? writeGap : Math.max(box, L * wrap(it.label, textW).length)))) + 2;

    const labelH = labelHeight(b.label, CW);
    ensure(labelH + 1.5 + (rows[0] ? rowH(rows[0]) : 0));
    y += labelText(b.label, M, y, CW) + (b.label ? 1.2 : 0);
    for (const row of rows) {
      font("regular", fs.value);
      const h = rowH(row);
      ensure(h);
      row.forEach((it, i) => {
        const x = M + i * (colW + gap);
        if (it.label === null) {
          checkbox(x, y + writeGap - box - 1, box, null);
          rule(x + box + 2.2, y + writeGap - 1, x + colW);
        } else {
          checkbox(x, y + 0.2, box, it.checked);
          font("regular", fs.value);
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
    const blankTable = b.blank;
    const labelH = labelHeight(b.label, CW);
    // rótulo + cabeçalho + pelo menos duas linhas juntos
    ensure(labelH + 1.5 + 7 + Math.min(b.rows.length, 2) * blankRowH);
    y += labelText(b.label, M, y, CW) + (b.label ? 1.2 : 0);

    const checkCols = new Set(b.columns.map((c, i) => (c.type === "check" ? i : -1)).filter((i) => i >= 0));
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M, top: top(), bottom: H - bottom },
      head: [b.columns.map((c) => pdfSafe(model.clean ? c.label : c.label.toUpperCase()))],
      body: b.rows.map((r) => r.map((cell, i) => (checkCols.has(i) || cell === null || typeof cell === "boolean" ? "" : pdfSafe(cell)))),
      theme: "grid",
      showHead: "everyPage",
      rowPageBreak: "avoid",
      tableWidth: CW,
      styles: {
        font: sans,
        fontStyle: "normal",
        fontSize: fs.table,
        textColor: INK,
        lineColor: RULE,
        lineWidth: 0.2,
        cellPadding: { top: 1.6, bottom: 1.6, left: 1.8, right: 1.8 },
        minCellHeight: blankTable ? blankRowH : 6.5,
        valign: "middle",
        overflow: "linebreak",
      },
      headStyles: model.clean ? { fillColor: rgb(STAGE.paper2), textColor: INK, lineColor: RULE, font: face("bold")[0], fontStyle: "bold", fontSize: fs.table * 0.95, minCellHeight: 6 } : { fillColor: NIGHT, textColor: WHITE, lineColor: NIGHT, font: mono[0], fontStyle: mono[1] as "bold", fontSize: fs.th, minCellHeight: 6 },
      alternateRowStyles: model.clean ? {} : { fillColor: ZEBRA },
      columnStyles: Object.fromEntries(
        b.columns.map((c, i) => [i, { cellWidth: (CW * c.weight) / total, halign: c.type === "check" ? "center" : c.type === "number" ? "right" : "left" }]),
      ),
      didDrawCell: (data: CellHookData) => {
        if (data.section !== "body" || !checkCols.has(data.column.index)) return;
        const value = b.rows[data.row.index]?.[data.column.index];
        const size = 3.2 * k;
        checkbox(data.cell.x + (data.cell.width - size) / 2, data.cell.y + (data.cell.height - size) / 2, size, value === true);
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
  }

  /** Programa em letra de largura fixa: quebra por coluna e mantém o recuo. */
  function drawCode(b: Extract<DocBlock, { kind: "code" }>) {
    if (b.text === null) return drawText({ ...b, kind: "text" });
    const size = 7.8 * k;
    const L = lh(size) * 0.98;
    const pad = 2.2;
    const setCode = () => {
      doc.setFont("courier", "normal");
      doc.setFontSize(size);
      doc.setTextColor(...INK);
    };
    setCode();
    const per = Math.max(20, Math.floor((CW - pad * 2) / doc.getTextWidth("0")));
    const lines = b.text.split("\n").flatMap((raw) => {
      const line = pdfSafe(raw);
      return line.length <= per ? [line] : (line.match(new RegExp(`.{1,${per}}`, "g")) ?? [""]);
    });
    ensure(labelHeight(b.label, CW) + pad * 2 + L * Math.min(lines.length, 4));
    y += labelText(b.label, M, y, CW) + (b.label ? 0.8 : 0);
    for (let i = 0; i < lines.length; ) {
      ensure(pad * 2 + L * Math.min(3, lines.length - i));
      const n = Math.max(1, Math.min(lines.length - i, Math.floor((bottom - y - pad * 2) / L)));
      const h = n * L + pad * 2;
      doc.setFillColor(...rgb(STAGE.paper2));
      doc.rect(M, y, CW, h, "F");
      setCode();
      lines.slice(i, i + n).forEach((line, j) => doc.text(line, M + pad, y + pad + L * (j + 0.78)));
      i += n;
      y += h;
      if (i < lines.length) newPage();
    }
    y += 3.5;
  }

  /** Altura do rótulo com a primeira linha de imagens, para o título da seção não ficar sozinho. */
  function imagesHead(b: Extract<DocBlock, { kind: "images" }>) {
    const per = b.items.length === 1 ? 1 : 2;
    const colW = (CW - 5 * (per - 1)) / per;
    const maxH = IMAGE_MM[per as 1 | 2] * (A5 ? 0.7 : 1);
    return labelHeight(b.label, CW) + 12 + Math.max(...b.items.slice(0, per).map((it) => Math.min(maxH, colW / it.ratio)));
  }

  /** Uma imagem sozinha ocupa a largura; duas ou mais ficam em pares. */
  function drawImages(b: Extract<DocBlock, { kind: "images" }>) {
    const per = b.items.length === 1 ? 1 : 2;
    const gap = 5;
    const colW = (CW - gap * (per - 1)) / per;
    const maxH = IMAGE_MM[per as 1 | 2] * (A5 ? 0.7 : 1);
    const capL = lh(fs.value * 0.82);
    const box = (ratio: number) => {
      const h = Math.min(maxH, colW / ratio);
      return { w: h * ratio, h };
    };
    const caption = (t: string) => {
      font("regular", fs.value * 0.82, INK2);
      return t ? wrap(t, colW) : [];
    };
    for (let i = 0; i < b.items.length; i += per) {
      const row = b.items.slice(i, i + per);
      const imgH = Math.max(...row.map((it) => box(it.ratio).h));
      const h = imgH + Math.max(...row.map((it) => caption(it.caption).length * capL + (it.caption ? 1.4 : 0)));
      ensure((i === 0 ? labelHeight(b.label, CW) + 1 : 0) + h + 2);
      if (i === 0) y += labelText(b.label, M, y, CW) + (b.label ? 1 : 0);
      row.forEach((it, j) => {
        const x = M + j * (colW + gap);
        const s = box(it.ratio);
        if (it.src) {
          try {
            doc.addImage(it.src, it.src.startsWith("data:image/png") ? "PNG" : "JPEG", x, y, s.w, s.h, undefined, "FAST");
          } catch {
            /* imagem inválida: fica só a legenda */
          }
        } else {
          doc.setDrawColor(...RULE);
          doc.setLineWidth(0.3);
          doc.setLineDashPattern([1.4, 1.2], 0);
          doc.rect(x, y, per === 1 ? Math.min(colW, s.w) : colW, s.h);
          doc.setLineDashPattern([], 0);
        }
        const lines = caption(it.caption);
        if (lines.length) doc.text(lines, x, y + imgH + 1.4 + capL * 0.72);
      });
      y += h + 3;
    }
    y += 1;
  }

  model.sections.forEach((section, si) => {
    const titleH = lh(fs.section) + 2.4;
    // título junto com o começo do primeiro bloco
    y += 2;
    const first = section.blocks[0];
    ensure(titleH + (first?.kind === "images" ? imagesHead(first) : 16));
    const base = y + fs.section * pt * 0.85;
    if (model.clean) {
      font("black", fs.section * 1.08);
      doc.text(wrap(`${si + 1}. ${section.title}`, CW)[0] ?? "", M, base);
    } else {
    const num = String(si + 1).padStart(2, "0");
    font("mono", fs.num, accText);
    const numCs = tracking(fs.num, 0.1);
    doc.text(num, M, base, { charSpace: numCs });
    let x = M + trackedWidth(num, numCs) + 1.6;
    font("regular", fs.section, LINE);
    doc.text("/", x, base);
    x += doc.getTextWidth("/") + 1.6;
    font("black", fs.section);
    doc.text(wrap(section.title, M + CW - x)[0] ?? "", x, base);
    }
    y += titleH;
    if (section.description) {
      font("regular", fs.value * 0.78, INK2);
      const lines = wrap(section.description, CW);
      doc.text(lines, M, y + lh(fs.value * 0.78) * 0.4);
      y += lh(fs.value * 0.78) * lines.length + 1.2;
    }
    for (const block of section.blocks) {
      if (block.kind === "row") drawRow(block.cells);
      else if (block.kind === "text") drawText(block);
      else if (block.kind === "checklist") drawChecklist(block);
      else if (block.kind === "code") drawCode(block);
      else if (block.kind === "images") drawImages(block);
      else drawTable(block);
    }
  });

  /* ---------------------------------------------------- assinaturas */
  if (model.signatures?.length) {
    const per = CW < 130 ? 2 : 3;
    const gap = 10;
    const sw = (CW - gap * (per - 1)) / per;
    y += 2;
    for (let i = 0; i < model.signatures.length; i += per) {
      const row = model.signatures.slice(i, i + per);
      ensure(21);
      y += 12;
      row.forEach((role, j) => {
        const x = M + j * (sw + gap);
        rule(x, y, x + sw, INK, 0.3);
        font("mono", fs.label * 0.98, MUTED);
        const cs = tracking(fs.label, 0.14);
        const t = pdfSafe(role.toUpperCase());
        doc.text(t, x + sw / 2 - trackedWidth(t, cs) / 2, y + 3.6, { charSpace: cs });
      });
      y += 8;
    }
  }

  /* ------------------------------------- cabeçalho corrido e rodapé */
  const pages = doc.getNumberOfPages();
  const runCs = tracking(fs.small, 0.15);
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    if (model.clean) {
      font("regular", 7.5 * k, INK2);
      if (p > 1) {
        const t = pdfSafe(team);
        if (t) doc.text(t, M + CW - doc.getTextWidth(t), M + 3);
        doc.text(wrap(model.title, CW * 0.6)[0] ?? "", M, M + 3);
        rule(M, M + 5, M + CW, LINE, 0.25);
      }
      const n = `${p} de ${pages}`;
      doc.text(n, M + CW - doc.getTextWidth(n), H - M);
      continue;
    }
    if (p > 1) {
      doc.setFillColor(...accent);
      doc.circle(M + 0.7, M + 2.2, 0.7, "F");
      font("mono", fs.small, MUTED);
      doc.text(pdfSafe(`ROBOSTAGE / QUICKDOC / ${model.title}`.toUpperCase()), M + 2.6, M + 3, { charSpace: runCs });
      if (team) {
        const t = pdfSafe(team.toUpperCase());
        doc.text(t, M + CW - trackedWidth(t, runCs), M + 3, { charSpace: runCs });
      }
      rule(M, M + 5, M + CW, LINE, 0.25, true);
    }
    rule(M, H - M - 4.5, M + CW, LINE, 0.25, true);
    font("mono", fs.small, MUTED);
    doc.text("ROBOSTAGE / QUICKDOC", M, H - M, { charSpace: runCs });
    const pg = `${p} / ${pages}`;
    doc.text(pg, M + CW - trackedWidth(pg, runCs), H - M, { charSpace: runCs });
  }
  doc.setPage(pages);
  return doc;
}

/** Altura máxima da imagem, em mm: sozinha na linha ou em par. */
export const IMAGE_MM = { 1: 95, 2: 62 } as const;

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

/** Baixa as fontes do PDF (Roboto/Roboto Mono, Latin-1) e devolve em base64. */
async function loadFonts(): Promise<QdFonts | undefined> {
  try {
    const entries = await Promise.all(
      (Object.entries(QD_FONT_FILES) as [QdFontKey, string][]).map(async ([key, url]) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(url);
        const bytes = new Uint8Array(await res.arrayBuffer());
        let bin = "";
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return [key, btoa(bin)] as const;
      }),
    );
    return Object.fromEntries(entries) as QdFonts;
  } catch {
    return undefined; // sem rede/arquivo: PDF sai com Helvetica, mesmo layout
  }
}

let fontsPromise: Promise<QdFonts | undefined> | null = null;

async function buildPdf(model: DocModel) {
  fontsPromise ??= loadFonts();
  const [{ jsPDF }, { default: autoTable }, fonts] = await Promise.all([import("jspdf"), import("jspdf-autotable"), fontsPromise]);
  if (!fonts) fontsPromise = null; // tenta de novo na próxima exportação
  return renderPdf(model, jsPDF, autoTable, fonts);
}

/** Gera e baixa o PDF no navegador (bibliotecas e fontes carregadas sob demanda). */
export async function exportPdf(model: DocModel) {
  (await buildPdf(model)).save(pdfFileName(model));
}

/** Quantas páginas o PDF tem: é o mesmo desenho do arquivo baixado. */
export async function countPages(model: DocModel) {
  return (await buildPdf(model)).getNumberOfPages();
}

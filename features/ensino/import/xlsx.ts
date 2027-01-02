/**
 * Leitor e gravador mínimos de .xlsx, sobre o JSZip que o projeto já usa.
 * Lê só valores de texto e número; fórmula entra pelo último valor calculado.
 */
import JSZip from "jszip";

export type Sheet = { name: string; rows: string[][] };
const MAX_XML = 20_000_000;
const MAX_ROWS = 2000;
const MAX_COLS = 40;

const entity = (s: string) =>
  s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|amp|quot|apos));/gi, (_, hex, dec, name) => {
    if (name) return { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[(name as string).toLowerCase()]!;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
/** Texto de um `<si>` ou `<is>`: junta os trechos com formatação e pula a leitura fonética. */
const richText = (xml: string) => entity([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map((m) => m[1] ?? "").join("")).replace(/_x000D_/g, "");
const attr = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? null;
const column = (ref: string) => [...(/^[A-Z]+/.exec(ref)?.[0] ?? "A")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export async function readXlsx(data: ArrayBuffer | Uint8Array): Promise<Sheet[]> {
  const zip = await JSZip.loadAsync(data).catch(() => null);
  if (!zip?.file("xl/workbook.xml")) throw new Error("Não conseguimos abrir esta planilha. Salve como .xlsx e tente de novo.");
  const read = async (path: string) => {
    const f = zip.file(path);
    if (!f) return null;
    // Planilha pequena que vira gigabytes ao abrir: para antes de descompactar.
    const size = (f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    if (size > MAX_XML) throw new Error("Esta planilha é grande demais. Deixe só as questões e tente de novo.");
    return f.async("string");
  };
  const shared = [...((await read("xl/sharedStrings.xml")) ?? "").matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => richText(m[1] ?? ""));
  const rels = new Map([...((await read("xl/_rels/workbook.xml.rels")) ?? "").matchAll(/<Relationship\b[^>]*>/g)].map(([t]) => [attr(t, "Id"), attr(t, "Target")]));
  const out: Sheet[] = [];
  for (const [tag] of ((await read("xl/workbook.xml")) ?? "").matchAll(/<sheet\b[^>]*>/g)) {
    if (attr(tag, "state") === "hidden" || attr(tag, "state") === "veryHidden") continue;
    const target = rels.get(attr(tag, "r:id")) ?? "";
    const xml = await read(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
    if (!xml) continue;
    const rows: string[][] = [];
    for (const [, body] of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      if (rows.length >= MAX_ROWS) break;
      const row: string[] = [];
      let next = 0;
      for (const [, open, inner] of (body ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(open, "r");
        const at = ref ? column(ref) : next;
        next = at + 1;
        if (at < 0 || at >= MAX_COLS) continue;
        const type = attr(open, "t");
        const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner ?? "")?.[1] ?? "";
        while (row.length < at) row.push("");
        row[at] = type === "s" ? (shared[Number(v)] ?? "") : type === "inlineStr" ? richText(inner ?? "") : type === "e" ? "" : type === "b" ? (v === "1" ? "verdadeiro" : "falso") : entity(v);
      }
      rows.push(row.map((c) => c ?? ""));
    }
    out.push({ name: entity(attr(tag, "name") ?? ""), rows });
  }
  return out;
}

/** CSV ou texto colado de planilha: `;`, `,` ou tabulação, o que a primeira linha usar mais. */
export function readCsv(text: string): Sheet {
  const src = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const first = src.slice(0, src.indexOf("\n") >>> 0);
  const sep = [";", "\t", ","].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < src.length && rows.length <= MAX_ROWS; i++) {
    const c = src[i];
    const row = rows[rows.length - 1];
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (src[i + 1] === '"') row[row.length - 1] += src[++i];
      else quoted = false;
    } else if (c === '"' && !row[row.length - 1]) quoted = true;
    else if (c === sep) row.push("");
    else if (c === "\n") rows.push([""]);
    else row[row.length - 1] += c;
  }
  return { name: "CSV", rows };
}

const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
/** Planilha simples (modelo para baixar): primeira linha em negrito e congelada. */
export async function writeXlsx(sheets: { name: string; widths: number[]; rows: string[][] }[]): Promise<Uint8Array> {
  const zip = new JSZip();
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const ns = "http://schemas.openxmlformats.org";
  const name = (i: number) => {
    let s = "";
    for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    return s;
  };
  zip.file("[Content_Types].xml", `${head}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  zip.file("_rels/.rels", `${head}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `${head}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `${head}<Relationships xmlns="${ns}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file("xl/styles.xml", `${head}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`);
  sheets.forEach((s, i) =>
    zip.file(
      `xl/worksheets/sheet${i + 1}.xml`,
      `${head}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"${i ? "" : ' tabSelected="1"'}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${s.rows
        .map((r, ri) => `<row r="${ri + 1}">${r.map((v, c) => (v ? `<c r="${name(c)}${ri + 1}" s="${ri ? 0 : 1}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>` : "")).join("")}</row>`)
        .join("")}</sheetData></worksheet>`,
    ),
  );
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

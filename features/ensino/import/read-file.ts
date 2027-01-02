/**
 * Abre o arquivo no navegador da pessoa. Ele não é enviado ao servidor: só vão
 * as questões que ela conferir e confirmar.
 */
import { activitiesFromText, resolveActivities, type Activity } from "./parse-activities";
import { parseQuestions, type ParseResult } from "./parse-questions";

export const ACCEPT = ".md,.markdown,.txt,.pdf,.xlsx,.csv";
export const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PAGES = 60;

export type Content = { kind: "text"; text: string; wrapped: boolean } | { kind: "sheet"; sheets: import("./xlsx").Sheet[] };

async function pdfText(data: ArrayBuffer): Promise<string> {
  const [pdfjs, { pagesToText }] = await Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"), import("./pdf-lines")]);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(data), disableFontFace: true, useSystemFonts: false, stopAtErrors: false });
  try {
    const doc = await task.promise;
    if (doc.numPages > MAX_PAGES) throw new Error(`Este PDF tem ${doc.numPages} páginas. Envie até ${MAX_PAGES} por vez.`);
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const { width, height } = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      pages.push({
        width,
        height,
        pieces: items.flatMap((i) => ("str" in i && i.str.trim() ? [{ text: i.str, x: i.transform[4] as number, y: i.transform[5] as number, width: i.width, height: i.height || Math.abs(i.transform[3] as number) }] : [])),
      });
    }
    const text = pagesToText(pages);
    if (text.replace(/\s/g, "").length < 20) throw new Error("Este PDF é uma imagem (foto ou digitalização), sem texto para ler. Use o arquivo original ou copie as questões para o modelo.");
    return text;
  } catch (e) {
    const name = (e as { name?: string })?.name;
    if (name === "PasswordException") throw new Error("Este PDF tem senha. Salve uma cópia sem senha e tente de novo.");
    if (name === "InvalidPDFException") throw new Error("Este PDF está danificado e não abriu.");
    throw e;
  } finally {
    await task.destroy();
  }
}

export async function readFile(file: File): Promise<Content> {
  const ext = /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase() ?? "";
  if (file.size > MAX_BYTES) throw new Error("O arquivo pode ter até 10 MB.");
  if (!file.size) throw new Error("O arquivo está vazio.");
  if (ext === "xls") throw new Error("O formato .xls é antigo. No Excel, use Salvar como e escolha .xlsx.");
  if (ext === "doc" || ext === "docx") throw new Error("Ainda não lemos Word. Salve como PDF e envie.");
  if (ext === "xlsx") return { kind: "sheet", sheets: await (await import("./xlsx")).readXlsx(await file.arrayBuffer()) };
  if (ext === "csv") return { kind: "sheet", sheets: [(await import("./xlsx")).readCsv(await decode(file))] };
  if (ext === "pdf") return { kind: "text", text: await pdfText(await file.arrayBuffer()), wrapped: true };
  if (["md", "markdown", "txt"].includes(ext)) return { kind: "text", text: await decode(file), wrapped: false };
  throw new Error("Envie um arquivo PDF, Markdown (.md), Excel (.xlsx) ou CSV.");
}
/** UTF-8 e, se não for, o padrão antigo do Windows (acentos de CSV do Excel). */
async function decode(file: File): Promise<string> {
  const data = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1252").decode(data);
  }
}

export async function questionsFrom(content: Content): Promise<ParseResult> {
  if (content.kind === "text") return parseQuestions(content.text, content.wrapped);
  return (await import("./parse-sheet")).questionsFromSheets(content.sheets);
}
export async function activitiesFrom(content: Content, fileName: string): Promise<Activity[]> {
  return resolveActivities(content.kind === "text" ? activitiesFromText(content.text, fileName) : (await import("./parse-sheet")).activitiesFromSheets(content.sheets));
}

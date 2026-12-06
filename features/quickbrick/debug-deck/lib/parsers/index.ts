import type { FileFormat, ParseResult } from "../../types";
import { assertText, ParseError, stripBom } from "./common";
import { parseCsv } from "./csv";
import { parseJson } from "./json";
import { parseTextLog } from "./logcat";

export { ParseError } from "./common";
export { telemetryFromTable } from "./table";

/** Formato pelo nome e, na dúvida, pelo conteúdo. */
export function detectFormat(fileName: string, text: string): FileFormat {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  const head = text.trimStart().slice(0, 2000);
  if (ext === "json") return "json";
  if (ext === "csv") return "csv";
  if ((head.startsWith("[") || head.startsWith("{")) && /[}\]]\s*$/.test(text.trimEnd().slice(-50))) return "json";
  if (ext === "txt" || ext === "log" || ext === "logcat" || ext === "") {
    // CSV disfarçado de .txt: primeira linha com vários separadores e as seguintes iguais
    const lines = head.split(/\r?\n/).filter(Boolean).slice(0, 6);
    if (lines.length >= 3) {
      for (const d of [",", ";", "\t"]) {
        const counts = lines.map((l) => l.split(d).length);
        if (counts[0] >= 3 && counts.every((c) => c === counts[0]) && !/^\d{2}-\d{2}\s+\d/.test(lines[1])) return "csv";
      }
    }
  }
  return "text";
}

/** Interpreta o conteúdo de um arquivo. Lança ParseError com mensagem pronta para a pessoa. */
export function parseContent(fileName: string, fileSize: number, rawText: string): ParseResult {
  const text = stripBom(rawText);
  assertText(text);
  if (!text.trim()) throw new ParseError("O arquivo está vazio.");
  const format = detectFormat(fileName, text);
  if (format === "json") return parseJson(fileName, fileSize, text);
  if (format === "csv") return parseCsv(fileName, fileSize, text);
  return parseTextLog(fileName, fileSize, text);
}

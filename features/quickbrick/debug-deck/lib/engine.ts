import type { Analysis, ParseResult } from "../types";
import { analyze, applyRules } from "./analysis";
import { ParseError, parseContent } from "./parsers";

export type EngineOutput = { ok: true; result: ParseResult; analysis: Analysis } | { ok: false; error: string };

/** Interpreta, aplica as regras do assistente e resume. Roda no worker ou na thread principal. */
export function processText(fileName: string, fileSize: number, text: string): EngineOutput {
  try {
    const result = parseContent(fileName, fileSize, text);
    applyRules(result.records);
    return { ok: true, result, analysis: analyze(result.records) };
  } catch (err) {
    if (err instanceof ParseError) return { ok: false, error: err.message };
    return { ok: false, error: "Não foi possível interpretar o arquivo. Confira se ele é um log em texto, CSV ou JSON." };
  }
}

import type { ParseResult } from "../../types";
import { ParseError } from "./common";
import { buildTable, recordsFromTable, telemetryFromTable, toNumber, type Cell } from "./table";

/**
 * CSV com aspas (RFC 4180), separador detectado (vírgula, ponto e vírgula
 * ou tabulação) e vírgula decimal quando o separador é ";".
 */

function detectDelimiter(firstLine: string): string {
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (const ch of firstLine) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch in counts) counts[ch]++;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : ",";
}

/** Divide o texto em linhas de células, respeitando aspas e quebras de linha dentro delas. */
export function splitCsv(text: string, delimiter: string): { rows: string[][]; lineStarts: number[] } {
  const rows: string[][] = [];
  const lineStarts: number[] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else {
        if (ch === "\n") line++;
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === "") quoted = true;
    else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.length > 1 || row[0] !== "") {
        rows.push(row);
        lineStarts.push(rowLine);
      }
      row = [];
      line++;
      rowLine = line;
    } else field += ch;
  }
  if (field !== "" || row.length) {
    row.push(field);
    if (row.length > 1 || row[0] !== "") {
      rows.push(row);
      lineStarts.push(rowLine);
    }
  }
  if (quoted) throw new ParseError("O CSV tem aspas sem fechamento. Confira se o arquivo foi salvo por inteiro.");
  return { rows, lineStarts };
}

export function parseCsv(fileName: string, fileSize: number, text: string): ParseResult {
  const firstLine = text.slice(0, text.search(/\r?\n/) === -1 ? text.length : text.search(/\r?\n/));
  const delimiter = detectDelimiter(firstLine);
  const { rows, lineStarts } = splitCsv(text, delimiter);
  if (rows.length < 2) throw new ParseError("O CSV precisa de um cabeçalho e pelo menos uma linha de dados.");

  const decimalComma = delimiter !== ",";
  const first = rows[0];
  const headerLooksLikeData = first.filter((c) => toNumber(c, decimalComma) != null).length > first.length / 2;
  const headers = headerLooksLikeData ? first.map((_, i) => `coluna ${i + 1}`) : first.map((h, i) => h.trim() || `coluna ${i + 1}`);
  const body = headerLooksLikeData ? rows : rows.slice(1);
  const bodyLines = headerLooksLikeData ? lineStarts : lineStarts.slice(1);

  const warnings: string[] = [];
  let ragged = 0;
  const cells: Cell[][] = body.map((r) => {
    if (r.length !== headers.length) ragged++;
    return r.length >= headers.length ? r.slice(0, headers.length) : [...r, ...new Array(headers.length - r.length).fill("")];
  });
  if (ragged) warnings.push(`${ragged.toLocaleString("pt-BR")} linha(s) têm um número de colunas diferente do cabeçalho; as células extras foram ignoradas e as que faltavam ficaram vazias.`);
  if (headerLooksLikeData) warnings.push("O CSV não tem cabeçalho: as colunas foram numeradas.");

  const table = buildTable(headers, cells, decimalComma);
  const records =
    recordsFromTable(
      headers,
      cells,
      table,
      (r) => bodyLines[r],
      (r) => body[r].join(delimiter === "\t" ? "\t" : delimiter),
    ) ?? [];

  if (!table.numericColumns.length && !records.length) {
    throw new ParseError("O CSV não tem colunas numéricas nem uma coluna de mensagens (message, msg, event). Confira o separador e o cabeçalho.");
  }

  const telemetry = telemetryFromTable(fileName, table, table.suggestedTime);
  if (table.suggestedTime === -1 && telemetry) warnings.push("Nenhuma coluna de tempo foi identificada: os gráficos usam o número da amostra. Escolha a coluna de tempo na aba Telemetria, se houver.");

  const timeCol = table.timeColumns.find((t) => t.index === table.suggestedTime);
  return {
    fileName,
    fileSize,
    format: "csv",
    formatLabel: `CSV (${delimiter === "\t" ? "tabulação" : delimiter === ";" ? "ponto e vírgula" : "vírgula"}) · ${headers.length} colunas`,
    origin: /dashboard/i.test(fileName) ? "FTC Dashboard (pelo nome do arquivo)" : null,
    records,
    logClock: timeCol?.clock ?? "none",
    logTimeUnit: timeCol?.timeUnit ?? "ms",
    table,
    telemetry,
    lineCount: rows.length,
    warnings,
  };
}

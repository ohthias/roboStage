import type { ParseResult } from "../../types";
import { ParseError } from "./common";
import { buildTable, recordsFromTable, telemetryFromTable, type Cell } from "./table";

/**
 * JSON: arrays de objetos com campo de tempo e valores numéricos ou
 * mensagens de eventos. Também aceita um objeto com uma única lista de
 * objetos (ex.: { "samples": [...] }). Objetos aninhados viram "a.b".
 */

const MAX_KEYS = 200;

function flatten(obj: Record<string, unknown>, prefix = "", out: Record<string, Cell> = {}, depth = 0): Record<string, Cell> {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v != null && typeof v === "object" && !Array.isArray(v) && depth < 2) flatten(v as Record<string, unknown>, key, out, depth + 1);
    else if (v == null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[key] = v ?? null;
    // arrays e objetos mais profundos ficam de fora da tabela
  }
  return out;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => v != null && typeof v === "object" && !Array.isArray(v);

export function parseJson(fileName: string, fileSize: number, text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new ParseError(`JSON inválido: ${err instanceof Error ? err.message : "erro de sintaxe"}.`);
  }

  let list: unknown[] | null = null;
  let path = "raiz";
  if (Array.isArray(data)) list = data;
  else if (isPlainObject(data)) {
    const arrays = Object.entries(data).filter(([, v]) => Array.isArray(v) && v.length && v.every(isPlainObject));
    if (arrays.length === 1) {
      list = arrays[0][1] as unknown[];
      path = arrays[0][0];
    }
  }
  if (!list) throw new ParseError("Estrutura JSON não compatível. O DebugDeck aceita, por enquanto, uma lista de objetos (ex.: [{\"t\": 0.02, \"voltage\": 12.6}]) ou um objeto com uma única lista desse tipo.");
  const objects = list.filter(isPlainObject);
  if (!objects.length) throw new ParseError("A lista do JSON não tem objetos. Cada item deve ser um objeto com tempo e valores, ou com uma mensagem de evento.");

  const flat = objects.map((o) => flatten(o));
  const keySet = new Set<string>();
  for (const o of flat) {
    for (const k of Object.keys(o)) {
      keySet.add(k);
      if (keySet.size >= MAX_KEYS) break;
    }
  }
  const headers = [...keySet];
  const rows: Cell[][] = flat.map((o) => headers.map((h) => (h in o ? o[h] : null)));
  const table = buildTable(headers, rows);
  const records = recordsFromTable(headers, rows, table, (r) => r + 1, (r) => JSON.stringify(objects[r])) ?? [];

  if (!table.numericColumns.length && !records.length) {
    throw new ParseError("Os objetos do JSON não têm valores numéricos nem um campo de mensagem (message, msg, event). Estrutura não compatível.");
  }

  const warnings: string[] = [];
  if (objects.length < list.length) warnings.push(`${(list.length - objects.length).toLocaleString("pt-BR")} item(ns) da lista não eram objetos e foram ignorados.`);
  if (path !== "raiz") warnings.push(`Dados lidos da lista "${path}".`);
  if (keySet.size >= MAX_KEYS) warnings.push(`Só os primeiros ${MAX_KEYS} campos foram considerados.`);
  const telemetry = telemetryFromTable(fileName, table, table.suggestedTime);
  if (table.suggestedTime === -1 && telemetry) warnings.push("Nenhum campo de tempo foi identificado: os gráficos usam a posição de cada item na lista.");
  const timeCol = table.timeColumns.find((t) => t.index === table.suggestedTime);

  return {
    fileName,
    fileSize,
    format: "json",
    formatLabel: `JSON · ${objects.length.toLocaleString("pt-BR")} objetos · ${headers.length} campos`,
    origin: null,
    records,
    logClock: timeCol?.clock ?? "none",
    logTimeUnit: timeCol?.timeUnit ?? "ms",
    table,
    telemetry,
    lineCount: objects.length,
    warnings,
  };
}

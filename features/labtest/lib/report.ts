// ---------------------------------------------------------------------------
// Relatório de um teste (/dashboard/labtest/[id]/export): colunas, placar, CSV
// e quebras de página do PDF. Puro, para o PDF e o CSV saírem sempre iguais.
// ---------------------------------------------------------------------------

import { getFieldValue, type FieldDefinition, type TestEntry } from "@/features/labtest/types";
import type { LabTestViewData } from "./view-data";
import type { FllMissionDefinition } from "./fll";
import { fllMissionPoints } from "./fll-analysis";
import { isFutureEditionConfig } from "./future-edition";
import { isObrConfig } from "./obr";
import { scoreEntries } from "./execution-score";

type Cell = string | number | boolean | null;

export interface ReportData {
  columns: Pick<FieldDefinition, "fieldKey" | "label" | "type" | "unit">[];
  rows: { entry: TestEntry; cells: Cell[]; total: number | null }[];
  /** false = o teste não tem placar (calibração, personalizado): sem coluna Total. */
  hasTotal: boolean;
  best: number | null;
}

const OBR_COLUMNS: ReportData["columns"] = [
  { fieldKey: "perigos", label: "Perigos", type: "number" },
  { fieldKey: "checkpoints", label: "Marcadores", type: "number" },
  { fieldKey: "chegada", label: "Chegada", type: "number" },
  { fieldKey: "multiplicador", label: "Multiplicador", type: "number" },
  { fieldKey: "tempo", label: "Tempo", type: "duration", unit: "s" },
];

/**
 * Tabela do relatório. O placar vem de `scoreEntries`, a mesma conta das outras
 * telas; nas runs da FLL cada coluna é a pontuação da missão.
 */
export function buildReport(data: LabTestViewData, seasonMissions: FllMissionDefinition[] | null): ReportData {
  const { test, fields, entries } = data;
  const scores = scoreEntries(test, fields, entries, seasonMissions);
  const isObr = isObrConfig(test.config);
  const isFll = test.mode === "runs" && Boolean(test.season) && !isObr && !isFutureEditionConfig(test.config);
  const missions = new Map((seasonMissions ?? []).map((m) => [m.id, m]));

  const columns = isObr
    ? OBR_COLUMNS
    : isFll
      ? fields.map((f) => ({ ...f, label: missions.get(f.fieldKey)?.name ?? f.label, unit: null }))
      : fields;

  const rows = entries.map((entry) => ({
    entry,
    cells: columns.map((c): Cell => {
      if (!isFll) return getFieldValue(entry.values, c.fieldKey);
      const mission = missions.get(c.fieldKey);
      return mission ? fllMissionPoints(mission, entry) : null;
    }),
    total: scores.get(entry.id) ?? null,
  }));
  const totals = rows.flatMap((r) => (r.total === null ? [] : [r.total]));
  return { columns, rows, hasTotal: totals.length > 0, best: totals.length ? Math.max(...totals) : null };
}

/**
 * Célula de CSV para o Excel em português: vírgula decimal (com ponto, "1.5"
 * vira 1º de maio) e texto que começa com = + - @ neutralizado, porque a
 * planilha o executaria como fórmula.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value).replace(".", ",") : "";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  const raw = String(value);
  const text = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** "28/12/2026 16:59" */
export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    .format(new Date(iso))
    .replace(",", "");

export function reportCsv(report: ReportData): string {
  const head = [
    "#",
    "Data",
    ...report.columns.map((c) => (c.unit ? `${c.label} (${c.unit})` : c.label)),
    ...(report.hasTotal ? ["Total"] : []),
    "Comentários",
  ];
  const body = report.rows.map((r) => [
    r.entry.executionNumber,
    shortDate(r.entry.createdAt),
    ...r.cells,
    ...(report.hasTotal ? [r.total] : []),
    r.entry.notes,
  ]);
  return "\ufeff" + [head, ...body].map((line) => line.map(csvCell).join(";")).join("\r\n");
}

/** Nome de arquivo a partir do nome do teste ("Precisão do PID" → "precisao-do-pid"). */
export function fileSlug(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "teste"
  );
}

/** Alturas em que dá para cortar sem atravessar nenhum bloco (linha, gráfico, parágrafo). */
export function safeCuts(blocks: { top: number; bottom: number }[]): number[] {
  const real = blocks.filter((b) => b.bottom > b.top).sort((a, b) => a.top - b.top);
  const cuts: number[] = [];
  let end = -Infinity;
  // Blocos que se sobrepõem viram um só; o corte cai no espaço entre os grupos.
  for (const b of real) {
    if (b.top >= end - 1 && end > 0) cuts.push(end);
    end = Math.max(end, b.bottom);
  }
  if (end > 0) cuts.push(end);
  return cuts;
}

/**
 * Onde cada página do PDF termina. `safe` são as alturas em que dá para cortar
 * sem partir uma linha ou um gráfico; sem nenhuma na metade final da página,
 * corta no limite.
 */
export function pageBreaks(total: number, page: number, safe: number[]): number[] {
  const marks = [...safe].sort((a, b) => a - b);
  const ends: number[] = [];
  let start = 0;
  while (total - start > page + 1) {
    const limit = start + page;
    const cut = marks.filter((y) => y > start + page / 2 && y <= limit).at(-1) ?? limit;
    ends.push(cut);
    start = cut;
  }
  return [...ends, total];
}

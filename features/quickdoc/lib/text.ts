/** Conteúdo textual do documento (botão "Copiar texto"): legível em chat, e-mail ou caderno. */
import type { DocBlock, DocModel } from "./model";
import { teamLine } from "./model";

const BLANK = "________________";
const head = (label: string) => (label ? [`${label}:`] : []);

function block(b: DocBlock): string[] {
  switch (b.kind) {
    case "row":
      return b.cells.map((c) => `${c.label}: ${c.value ?? (c.options ? c.options.map((o) => `( ) ${o}`).join("  ") : BLANK)}`);
    case "text":
      return [...head(b.label), b.text ?? BLANK, ""];
    case "code":
      return [...head(b.label), b.text ?? BLANK, ""];
    case "images":
      return [...head(b.label), ...b.items.filter((i) => i.src || i.caption).map((i) => `[imagem] ${i.caption || "sem legenda"}`), ""];
    case "checklist":
      return [
        ...head(b.label),
        ...b.items.map((i) => `[${i.checked ? "x" : " "}] ${i.label}`),
        ...Array.from({ length: b.extraLines }, () => `[ ] ${BLANK}`),
        "",
      ];
    case "table": {
      const cols = b.columns.map((c) => c.label).join(" | ");
      const rows = b.rows.map((r) =>
        r.map((cell, i) => (cell === null ? (b.columns[i].type === "check" ? "[ ]" : "") : typeof cell === "boolean" ? (cell ? "[x]" : "[ ]") : cell)).join(" | "),
      );
      return [...head(b.label), cols, "-".repeat(Math.min(cols.length, 60)), ...rows, ""];
    }
  }
}

export function documentToText(model: DocModel): string {
  const out: string[] = [model.title.toUpperCase()];
  const team = teamLine(model);
  if (team) out.push(team);
  if (model.date !== null) out.push(`Data: ${model.date || BLANK}`);
  if (model.responsibles !== null) out.push(`Responsáveis: ${model.responsibles || BLANK}`);
  out.push("");
  for (const s of model.sections) {
    out.push(`## ${s.title}`);
    for (const b of s.blocks) out.push(...block(b));
    if (out[out.length - 1] !== "") out.push("");
  }
  if (model.signatures?.length) {
    out.push("## Assinaturas");
    for (const role of model.signatures) out.push(`${role}: ${BLANK}`);
    out.push("");
  }
  if (!model.clean) out.push("Gerado com QuickDoc · RoboStage");
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

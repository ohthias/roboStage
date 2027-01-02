/**
 * Tipos de relação da Trama (navegador e servidor).
 *
 * Os tipos abaixo são sugestões; a equipe pode digitar o seu (texto livre,
 * normalizado por `normalizeRelation`). "contem" é reservado para projeto →
 * recurso: é ele que põe um recurso dentro de um projeto.
 */

export type RelationPreset = { id: string; label: string; inverse: string };

export const RELATION_PRESETS: RelationPreset[] = [
  { id: "relacionado", label: "Relacionado a", inverse: "Relacionado a" },
  { id: "origina", label: "Origina", inverse: "Originado por" },
  { id: "depende", label: "Depende de", inverse: "É pré-requisito de" },
  { id: "valida", label: "Valida", inverse: "Validado por" },
  { id: "evidencia", label: "É evidência de", inverse: "Tem como evidência" },
  { id: "decide", label: "Decide sobre", inverse: "Decidido em" },
  { id: "documenta", label: "Documenta", inverse: "Documentado em" },
  { id: "contem", label: "Contém", inverse: "Faz parte de" },
];

export const PROJECT_RELATION = "contem";

const BY_ID = new Map(RELATION_PRESETS.map((r) => [r.id, r]));

export const MAX_RELATION_LENGTH = 40;

/** "Testado em " → "testado em"; vazio → "relacionado". */
export function normalizeRelation(value: unknown): string {
  if (typeof value !== "string") return "relacionado";
  const clean = value.replace(/\s+/g, " ").trim().toLowerCase().slice(0, MAX_RELATION_LENGTH);
  return clean || "relacionado";
}

/** Rótulo do vínculo visto de um dos lados (saída = como foi criado). */
export function relationLabel(relation: string, direction: "out" | "in"): string {
  const preset = BY_ID.get(relation);
  if (preset) return direction === "out" ? preset.label : preset.inverse;
  const label = relation.charAt(0).toUpperCase() + relation.slice(1);
  return direction === "out" ? label : `${label} (recebido)`;
}

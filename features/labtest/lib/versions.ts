// ---------------------------------------------------------------------------
// Versões do experimento e conclusões: tipos e validação (sem servidor),
// compartilhados pela action e pela tela.
// ---------------------------------------------------------------------------

import { ValidationError } from "@/features/stagebook/lib/validation";

export interface TestVersionDTO {
  id: string;
  number: number;
  name: string;
  description: string | null;
  hypothesis: string | null;
  changes: string[];
  references: { label: string; url: string }[];
  createdAt: string;
  /** Execuções registradas com esta versão vigente. */
  attempts: number;
}

export const CONCLUSION_KINDS = [
  { value: "descoberta", label: "Descoberta" },
  { value: "decisao", label: "Decisão" },
  { value: "proximo_passo", label: "Próximo passo" },
] as const;

export type ConclusionKind = (typeof CONCLUSION_KINDS)[number]["value"];

export interface TestConclusionDTO {
  id: string;
  kind: ConclusionKind;
  body: string;
  versionId: string | null;
  createdAt: string;
}

export interface VersionInput {
  name: string;
  description?: string | null;
  hypothesis?: string | null;
  changes?: string[];
  references?: { label?: string; url: string }[];
}

const MAX_CHANGES = 20;
const MAX_REFERENCES = 10;

/** Só links http(s): evidências são arquivos já hospedados (vídeo, foto, projeto). */
export function isSafeUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function parseVersionInput(input: VersionInput) {
  const name = String(input?.name ?? "").trim();
  if (!name) throw new ValidationError("Dê um nome à versão.");
  if (name.length > 80) throw new ValidationError("O nome da versão deve ter no máximo 80 caracteres.");
  const text = (v: unknown, max: number, label: string) => {
    const t = String(v ?? "").trim();
    if (t.length > max) throw new ValidationError(`${label} deve ter no máximo ${max} caracteres.`);
    return t || null;
  };
  const changes = (Array.isArray(input.changes) ? input.changes : [])
    .map((c) => String(c ?? "").trim())
    .filter(Boolean);
  if (changes.length > MAX_CHANGES) throw new ValidationError(`Liste no máximo ${MAX_CHANGES} alterações.`);
  if (changes.some((c) => c.length > 160)) throw new ValidationError("Cada alteração deve ter no máximo 160 caracteres.");
  const references = (Array.isArray(input.references) ? input.references : [])
    .map((r) => ({ label: String(r?.label ?? "").trim().slice(0, 80), url: String(r?.url ?? "").trim() }))
    .filter((r) => r.url);
  if (references.length > MAX_REFERENCES) throw new ValidationError(`Adicione no máximo ${MAX_REFERENCES} referências.`);
  if (references.some((r) => !isSafeUrl(r.url) || r.url.length > 500)) {
    throw new ValidationError("Use links completos (https://…) nas referências.");
  }
  return {
    name,
    description: text(input.description, 500, "A descrição"),
    hypothesis: text(input.hypothesis, 300, "A hipótese"),
    changes,
    references: references.map((r) => ({ label: r.label || new URL(r.url).hostname, url: r.url })),
  };
}

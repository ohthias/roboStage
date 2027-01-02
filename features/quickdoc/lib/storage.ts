/**
 * Persistência local do QuickDoc: preferências de personalização e rascunhos.
 * Tudo fica no aparelho (sem login, sem servidor). localStorage pode estar
 * cheio, bloqueado ou indisponível: leitura e escrita nunca lançam.
 */
import type { DocDraft, DocLogo, DocSettings, DocTemplate } from "@/features/quickdoc/types";
import { getTemplate } from "./templates";
import { emptyMeta, emptyValues, newId, readMeta, readValues } from "./values";

export const QUICKDOC_KEYS = {
  settings: "robostage:quickdoc:v1:settings",
  /** Documentos por id: `{ [id]: DocDraft }`. */
  drafts: "robostage:quickdoc:v1:drafts",
  /** Último modelo aberto. */
  current: "robostage:quickdoc:v1:current",
} as const;

/** Vermelho da marca (primary do lightScheme). */
export const DEFAULT_ACCENT = "#cf2a2a";

export const ACCENT_PRESETS: { value: string; label: string }[] = [
  { value: "#cf2a2a", label: "Vermelho RoboStage" },
  { value: "#1e459f", label: "Azul RoboStage" },
  { value: "#0f766e", label: "Verde-petróleo" },
  { value: "#16a34a", label: "Verde" },
  { value: "#b7791f", label: "Âmbar" },
  { value: "#7c3aed", label: "Roxo" },
  { value: "#db2777", label: "Rosa" },
  { value: "#1f1c18", label: "Grafite" },
];

export const defaultSettings = (): DocSettings => ({
  teamName: "",
  teamNumber: "",
  logo: null,
  accent: DEFAULT_ACCENT,
  pageSize: "A4",
  orientation: "portrait",
  showDate: true,
  showResponsibles: true,
  showSignatures: true,
  mode: "filled",
  includeOptional: true,
  style: "auto",
});

export function safeRead(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function safeWrite(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function safeRemove(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* indisponível */
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const HEX = /^#[0-9a-f]{6}$/i;

function readLogo(raw: unknown): DocLogo | null {
  if (!isObj(raw)) return null;
  const { dataUrl, width, height } = raw;
  if (typeof dataUrl !== "string" || !/^data:image\/(png|jpeg);base64,/.test(dataUrl)) return null;
  if (typeof width !== "number" || typeof height !== "number" || width <= 0 || height <= 0) return null;
  return { dataUrl, width, height };
}

/** Preferências salvas, campo a campo, caindo no padrão quando inválido. */
export function readSettings(raw: unknown): DocSettings {
  const d = defaultSettings();
  if (!isObj(raw)) return d;
  const s = (v: unknown, max: number, fb: string) => (typeof v === "string" ? v.slice(0, max) : fb);
  const b = (v: unknown, fb: boolean) => (typeof v === "boolean" ? v : fb);
  return {
    teamName: s(raw.teamName, 80, d.teamName),
    teamNumber: s(raw.teamNumber, 20, d.teamNumber),
    logo: readLogo(raw.logo),
    accent: typeof raw.accent === "string" && HEX.test(raw.accent) ? raw.accent.toLowerCase() : d.accent,
    pageSize: raw.pageSize === "A5" ? "A5" : "A4",
    orientation: raw.orientation === "landscape" ? "landscape" : "portrait",
    showDate: b(raw.showDate, d.showDate),
    showResponsibles: b(raw.showResponsibles, d.showResponsibles),
    showSignatures: b(raw.showSignatures, d.showSignatures),
    mode: raw.mode === "blank" ? "blank" : "filled",
    includeOptional: b(raw.includeOptional, d.includeOptional),
    style: raw.style === "stage" || raw.style === "clean" ? raw.style : "auto",
  };
}

export function newDraft(template: DocTemplate, id: string = template.id): DocDraft {
  return { id, templateId: template.id, values: emptyValues(template), meta: emptyMeta(), updatedAt: new Date().toISOString() };
}

const allDrafts = (): Record<string, unknown> => {
  const all = safeRead(QUICKDOC_KEYS.drafts);
  return isObj(all) ? all : {};
};

/** Rascunho salvo, reconciliado com o schema atual. */
export function readDraft(template: DocTemplate, all: unknown, id: string = template.id): DocDraft {
  const raw = isObj(all) ? all[id] : null;
  if (!isObj(raw)) return newDraft(template, id);
  return {
    id,
    templateId: template.id,
    values: readValues(template, raw.values),
    meta: readMeta(raw.meta),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
  };
}

export const writeDraft = (draft: DocDraft): boolean => safeWrite(QUICKDOC_KEYS.drafts, { ...allDrafts(), [draft.id]: draft });

export function removeDraft(id: string) {
  const next = allDrafts();
  if (!(id in next)) return;
  delete next[id];
  safeWrite(QUICKDOC_KEYS.drafts, next);
}

/** Todos os documentos deste navegador, do mais recente para o mais antigo. */
export function listDrafts(): { template: DocTemplate; draft: DocDraft }[] {
  const all = allDrafts();
  return Object.entries(all)
    .flatMap(([id, raw]) => {
      // rascunhos antigos têm o id do modelo como chave e não trazem `id`
      const template = getTemplate(isObj(raw) && typeof raw.templateId === "string" ? raw.templateId : id);
      return template ? [{ template, draft: readDraft(template, all, id) }] : [];
    })
    .sort((a, b) => b.draft.updatedAt.localeCompare(a.draft.updatedAt));
}

/** Id livre para mais um documento do modelo; o primeiro usa o id do próprio modelo. */
export function freeDocId(templateId: string) {
  return templateId in allDrafts() ? `${templateId}~${newId("d")}` : templateId;
}

/** Endereço do documento dentro da página do QuickDoc. */
export const docQuery = (draft: Pick<DocDraft, "id" | "templateId">) =>
  `?modelo=${encodeURIComponent(draft.templateId)}${draft.id === draft.templateId ? "" : `&doc=${encodeURIComponent(draft.id)}`}`;

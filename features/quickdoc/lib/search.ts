import type { DocCategory, DocModality, DocTemplate } from "@/features/quickdoc/types";
import { CATEGORY_LABEL, MODALITY_LABEL } from "./templates";

/** Minúsculas e sem acento, para comparar "reunião" com "reuniao". */
export function fold(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

function haystack(t: DocTemplate) {
  return fold(
    [
      t.title,
      t.description,
      CATEGORY_LABEL[t.category],
      ...t.modalities.map((m) => MODALITY_LABEL[m]),
      ...t.keywords,
      ...t.sections.flatMap((s) => [s.title, ...s.fields.map((f) => f.label)]),
    ].join(" "),
  );
}

export type TemplateFilter = {
  query: string;
  category: DocCategory | "all";
  modality: DocModality | "all";
};

/**
 * Busca por nome ou finalidade (todas as palavras precisam aparecer) e filtros.
 * Liga escolhida mostra os modelos da liga e os universais, que também servem
 * para ela; "Universal" mostra só os universais.
 */
export function filterTemplates(list: readonly DocTemplate[], { query, category, modality }: TemplateFilter) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return list.filter((t) => {
    if (category !== "all" && t.category !== category) return false;
    if (modality !== "all" && !t.modalities.includes(modality) && !(modality !== "universal" && t.modalities.includes("universal"))) return false;
    if (!words.length) return true;
    const hay = haystack(t);
    return words.every((w) => hay.includes(w));
  });
}

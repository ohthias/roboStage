/** Cópia editável de um documento, com as fotos, para passar a outro aparelho ou colega. */
import type { DocDraft, DocImage, DocTemplate, ImageMap } from "@/features/quickdoc/types";
import { getTemplate } from "./templates";
import { allFields, imageIds, newId, readMeta, readValues } from "./values";

export const FILE_FORMAT = "robostage.quickdoc";
export const FILE_MAX_BYTES = 40 * 1024 * 1024;

export function toFile(template: DocTemplate, draft: DocDraft, images: ImageMap) {
  const used = imageIds(template, draft.values);
  return JSON.stringify({
    format: FILE_FORMAT,
    version: 1,
    templateId: template.id,
    values: draft.values,
    meta: draft.meta,
    images: Object.fromEntries(used.filter((id) => images[id]).map((id) => [id, images[id]])),
  });
}

/** Lê o arquivo campo a campo. As fotos ganham ids novos, para não trocar as que já existem aqui. */
export function fromFile(raw: string, id: (templateId: string) => string): { draft: DocDraft; images: ImageMap } | null {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || data.format !== FILE_FORMAT || data.version !== 1) return null;
  const template = getTemplate(typeof data.templateId === "string" ? data.templateId : null);
  if (!template) return null;
  const values = readValues(template, data.values);
  const source = (data.images && typeof data.images === "object" ? data.images : {}) as Record<string, unknown>;
  const images: ImageMap = {};
  for (const f of allFields(template)) {
    if (f.type !== "images") continue;
    values[f.id] = (values[f.id] as DocImage[]).flatMap((img) => {
      const src = source[img.id];
      if (typeof src !== "string" || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(src)) return [];
      const next = newId("i");
      images[next] = src;
      return [{ ...img, id: next }];
    });
  }
  return { draft: { id: id(template.id), templateId: template.id, values, meta: readMeta(data.meta), updatedAt: new Date().toISOString() }, images };
}

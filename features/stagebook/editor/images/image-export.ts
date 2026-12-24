import { resolveAssetImageUrl } from "./image-upload";
import type { ImagesResolved } from "../export-document";

/**
 * Imagens do Acervo na exportação. A URL do Acervo é temporária, então:
 *  - HTML: a imagem vai embutida (data URL) e o arquivo abre em qualquer lugar;
 *  - Markdown solto: vai a URL temporária (cerca de 1 hora, só na sessão de quem exportou);
 *  - Markdown em .zip: a imagem vai como arquivo na pasta `imagens/`.
 * Se o navegador não conseguir baixar (rede, CORS), cai para a URL.
 */

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/avif": "avif",
};

async function fetchBlob(url: string): Promise<Blob | null> {
  try {
    const res = await fetch(url);
    return res.ok ? await res.blob() : null;
  } catch {
    return null;
  }
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** id do Acervo → URL temporária (ou data URL, com `embed`). Ids que falham ficam de fora. */
export async function resolveImagesForExport(ids: string[], embed: boolean): Promise<ImagesResolved> {
  const out: ImagesResolved = {};
  await Promise.all(
    ids.map(async (id) => {
      const url = await resolveAssetImageUrl(id).catch(() => null);
      if (!url) return;
      if (!embed) {
        // Fora do site, o endereço relativo não abriria.
        out[id] = new URL(url, window.location.origin).href;
        return;
      }
      const blob = await fetchBlob(url);
      out[id] = blob ? await toDataUrl(blob).catch(() => url) : url;
    }),
  );
  return out;
}

/** Baixa as imagens para dentro de um .zip; devolve id → caminho relativo. */
export async function collectImageFiles(
  ids: string[],
  add: (path: string, blob: Blob) => void,
  folder = "imagens",
): Promise<ImagesResolved> {
  const out: ImagesResolved = {};
  await Promise.all(
    ids.map(async (id) => {
      const url = await resolveAssetImageUrl(id).catch(() => null);
      if (!url) return;
      const blob = await fetchBlob(url);
      if (!blob) {
        out[id] = url;
        return;
      }
      const path = `${folder}/${id}.${EXT[blob.type] ?? "png"}`;
      add(path, blob);
      out[id] = path;
    }),
  );
  return out;
}

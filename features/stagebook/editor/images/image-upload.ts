import { useEffect, useState } from "react";

/**
 * Imagens dos documentos (blocos de imagem e capas enviadas).
 *
 * O arquivo vai para o Acervo do espaço pelo mesmo caminho do resto do
 * Engrena: URL pré-assinada → PUT direto no R2 → confirmação no servidor.
 * O documento guarda só o id do arquivo no Acervo; a URL para exibir é
 * temporária e pedida na hora (com um cache curto aqui no navegador).
 */

/** Tipos aceitos (o navegador mostra; HEIC e afins ficam de fora). */
export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif";
export const IMAGE_MAX_BYTES = 15 * 1024 * 1024;

export function isSupportedImage(file: File) {
  return IMAGE_ACCEPT.split(",").includes(file.type);
}

/** Erro com mensagem pronta para o usuário. */
export class ImageUploadError extends Error {}

/** Envia uma imagem para o Acervo e devolve o id do arquivo. */
export async function uploadImageToAcervo(file: File): Promise<{ assetId: string; fileName: string }> {
  if (!isSupportedImage(file)) throw new ImageUploadError("Formato não suportado. Use PNG, JPG, WebP, GIF, SVG ou AVIF.");
  if (file.size > IMAGE_MAX_BYTES) throw new ImageUploadError("A imagem pode ter no máximo 15 MB.");
  const fileName = file.name || `imagem-${Date.now()}.${file.type.split("/")[1]?.replace("+xml", "") || "png"}`;

  // Carregadas sob demanda: o nó de imagem (e os testes do editor) não puxam o servidor.
  const { requestAssetUpload, finishAssetUpload } = await import("@/features/engrena/assets/actions");
  const requested = await requestAssetUpload({ fileName, size: file.size });
  if (!requested.ok) throw new ImageUploadError(requested.error);

  const put = await fetch(requested.data.uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type },
  }).catch(() => null);
  if (!put || !put.ok) throw new ImageUploadError("O envio da imagem falhou. Confira a conexão e tente de novo.");

  const done = await finishAssetUpload({ key: requested.data.key, fileName, contentType: file.type });
  if (!done.ok) throw new ImageUploadError(done.error);
  return { assetId: done.data.id, fileName };
}

// ---------------------------------------------------------------------------
// URL de exibição (pré-assinada, expira): cache de 45 min por arquivo
// ---------------------------------------------------------------------------

const TTL = 45 * 60 * 1000;
const cache = new Map<string, { url: string; at: number }>();
const inflight = new Map<string, Promise<string>>();

/** URL temporária de um arquivo do Acervo (com cache). Lança se não der. */
export function resolveAssetImageUrl(assetId: string): Promise<string> {
  const hit = cache.get(assetId);
  if (hit && Date.now() - hit.at < TTL) return Promise.resolve(hit.url);
  const running = inflight.get(assetId);
  if (running) return running;
  const p = import("@/features/engrena/assets/actions")
    .then(({ getAssetUrl }) => getAssetUrl("acervo", assetId))
    .then((r) => {
      if (!r.ok) throw new ImageUploadError(r.error);
      cache.set(assetId, { url: r.data.url, at: Date.now() });
      return r.data.url;
    })
    .finally(() => inflight.delete(assetId));
  inflight.set(assetId, p);
  return p;
}

/** URL pronta para `<img>`: a externa como veio, ou a do Acervo resolvida. */
export function useImageSource(src: string | null, assetId: string | null) {
  const [state, setState] = useState<{ key: string; url: string | null; error: string | null }>({ key: "", url: null, error: null });
  const key = assetId ? `a:${assetId}` : src ? `u:${src}` : "";

  useEffect(() => {
    if (!assetId) return;
    let alive = true;
    resolveAssetImageUrl(assetId)
      .then((url) => alive && setState({ key: `a:${assetId}`, url, error: null }))
      .catch((e: unknown) =>
        alive && setState({ key: `a:${assetId}`, url: null, error: e instanceof Error ? e.message : "Imagem indisponível." }),
      );
    return () => {
      alive = false;
    };
  }, [assetId]);

  if (!assetId) return { url: src, error: null, loading: false };
  if (state.key !== key) return { url: null, error: null, loading: true };
  return { url: state.url, error: state.error, loading: false };
}

/** Só http(s) — nada de javascript:, data: gigantes etc. */
export function safeImageUrl(raw: string): string | null {
  const text = raw.trim();
  if (!/^https?:\/\//i.test(text)) return null;
  try {
    return new URL(text).toString();
  } catch {
    return null;
  }
}

import "server-only";

import { fetchObject } from "./r2";
import { FILE_CSP } from "./security/headers";

/**
 * Entrega um arquivo do R2 pelo próprio site, em fluxo (sem carregar na memória).
 *
 * Os arquivos são enviados por pessoas e agora saem do nosso domínio. Por isso
 * só tipos que não executam código abrem na página; HTML e o que não for
 * conhecido viram download.
 */
const INLINE = /^(image\/(png|jpe?g|webp|gif|avif|bmp|heic|heif|svg\+xml)|video\/(mp4|webm|quicktime|ogg)|audio\/(mpeg|mp4|ogg|wav|webm)|application\/pdf)$/;

const PASS_THROUGH = ["content-length", "content-range", "accept-ranges", "etag", "last-modified"];

export async function fileResponse(
  req: Request,
  key: string,
  { fileName, cacheControl = "private, max-age=300" }: { fileName?: string | null; cacheControl?: string } = {},
): Promise<Response> {
  const range = req.headers.get("range");
  // Range: necessário para vídeo no Safari e para avançar.
  const res = await fetchObject(key, range && /^bytes=[\d,\s-]+$/.test(range) ? range : null);
  if (res.status === 416) return new Response(null, { status: 416 });
  if (!res.ok) {
    await res.body?.cancel();
    return new Response(null, { status: res.status === 404 ? 404 : 502 });
  }

  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const inline = INLINE.test(type);
  const headers = new Headers({
    "Content-Type": inline ? type : "application/octet-stream",
    "Content-Disposition": disposition(inline ? "inline" : "attachment", fileName),
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "no-referrer",
    // Vale a regra do next.config.ts (FILE_ROUTES); fica aqui também por garantia.
    "Content-Security-Policy": FILE_CSP,
  });
  for (const name of PASS_THROUGH) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.body, { status: res.status === 206 ? 206 : 200, headers });
}

function disposition(kind: "inline" | "attachment", fileName?: string | null) {
  if (!fileName) return kind;
  // Cabeçalho só aceita ASCII; o nome completo vai em filename*.
  const ascii = fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const encoded = encodeURIComponent(fileName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

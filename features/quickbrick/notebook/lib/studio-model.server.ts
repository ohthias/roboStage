import "server-only";

import * as zip from "@zip.js/zip.js";

/**
 * Abre o .io do BrickLink Studio NO SERVIDOR.
 *
 * O .io é um ZIP com senha. Antes ele era aberto no navegador, com a senha em
 * uma variável NEXT_PUBLIC_, ou seja, escrita no JavaScript do site. Agora a
 * senha (`STUDIO_ZIP_PASSWORD`) não sai daqui: o navegador recebe só o modelo.
 */
// Tamanho depois de aberto: um ZIP pequeno pode esconder um arquivo gigante.
const MAX_MODEL_BYTES = 60 * 1024 * 1024;
const MAX_THUMB_BYTES = 6 * 1024 * 1024;

export type StudioModel = { text: string | null; thumbnail: string | null };

export async function readStudioModel(file: Blob): Promise<StudioModel> {
  zip.configure({ useWebWorkers: false });
  const reader = new zip.ZipReader(new zip.BlobReader(file), { password: process.env.STUDIO_ZIP_PASSWORD ?? "" });
  try {
    const entries = (await reader.getEntries()).filter((e) => !e.directory);
    const byName = (re: RegExp) => entries.find((e) => re.test(e.filename));
    const model = byName(/(^|\/)model\.ldr$/i) ?? byName(/\.(ldr|mpd)$/i);
    const thumb = byName(/\.png$/i);
    const [text, png] = [await extract(model, MAX_MODEL_BYTES), await extract(thumb, MAX_THUMB_BYTES)];
    if (model && !text) throw new Error("Modelo do Studio grande demais.");
    return {
      text: text ? new TextDecoder().decode(text) : null,
      thumbnail: png ? `data:image/png;base64,${Buffer.from(png).toString("base64")}` : null,
    };
  } finally {
    await reader.close();
  }
}

/** Conta os bytes ao abrir: o tamanho escrito no ZIP pode ser mentira. */
async function extract(entry: zip.Entry | undefined, max: number): Promise<Uint8Array | null> {
  if (!entry || entry.directory || entry.uncompressedSize > max) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  await entry.getData(
    new WritableStream<Uint8Array>({
      write(chunk) {
        total += chunk.byteLength;
        if (total > max) throw new Error("Arquivo do Studio grande demais.");
        chunks.push(chunk);
      },
    }),
  );
  return Buffer.concat(chunks);
}

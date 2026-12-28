"use client";

import type { Item, Look } from "@/features/thinklab/types";
import { boardText } from "./board";
import { boardSvg, portable } from "./render";
import { PAPER, type Theme } from "./tones";

/**
 * Arquivos do quadro, feitos no navegador. As fontes e as imagens vão embutidas,
 * então o SVG abre igual em qualquer programa e o PNG não depende do site.
 */
export type ExportOptions = { theme: Theme; background: "paper" | "transparent"; title: string };

const FONTS: { family: string; weight: number; file: string; look: Look }[] = [
  { family: "Roboto", weight: 400, file: "/fonts/thinklab/roboto-400.woff2", look: "clean" },
  { family: "Roboto", weight: 700, file: "/fonts/thinklab/roboto-700.woff2", look: "clean" },
  { family: "Patrick Hand", weight: 400, file: "/fonts/thinklab/patrick-hand-400.woff2", look: "hand" },
];

const cache = new Map<string, Promise<string>>();

/** Arquivo do próprio site → data URL. */
function embed(url: string): Promise<string> {
  let hit = cache.get(url);
  if (!hit) {
    hit = fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${url}: ${r.status}`))))
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          }),
      );
    cache.set(url, hit);
    hit.catch(() => cache.delete(url));
  }
  return hit;
}

export async function standaloneSvg(board: { look: Look; items: Item[] }, o: ExportOptions) {
  const needed = FONTS.filter((f) => f.look === "clean" || f.look === board.look);
  const css = (
    await Promise.all(
      needed.map((f) =>
        embed(f.file)
          .then((src) => `@font-face{font-family:"${f.family}";font-weight:${f.weight};src:url(${src}) format("woff2")}`)
          // Sem a fonte o arquivo ainda sai, com a letra parecida do aparelho.
          .catch(() => ""),
      ),
    )
  ).join("");
  const items = await Promise.all(
    board.items.map(async (i): Promise<Item> => {
      if (i.type !== "image" || i.src.startsWith("data:")) return i;
      return { ...i, src: await embed(i.src).catch(() => i.src) };
    }),
  );
  const out = boardSvg({ look: board.look, items }, { ...o, css, desc: boardText(board, 1500) });
  return { ...out, svg: portable(out.svg) };
}

/** Navegadores recusam telas gigantes: reduz a escala em vez de falhar. */
const MAX_SIDE = 12000;
const MAX_AREA = 60_000_000;

export async function boardPng(board: { look: Look; items: Item[] }, o: ExportOptions, scale = 2): Promise<{ blob: Blob; width: number; height: number }> {
  const { svg, width, height } = await standaloneSvg(board, o);
  const s = Math.min(scale, MAX_SIDE / Math.max(width, height), Math.sqrt(MAX_AREA / (width * height)));
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * s);
    canvas.height = Math.round(height * s);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("O navegador não liberou memória para a imagem.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("A imagem ficou grande demais. Tente um tamanho menor.");
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Folha A4, deitada ou em pé conforme o desenho, com margem de 12 mm. */
export async function boardPdf(board: { look: Look; items: Item[] }, o: ExportOptions): Promise<Blob> {
  const [{ jsPDF }, png] = await Promise.all([import("jspdf"), boardPng(board, { ...o, background: "paper" }, 3)]);
  const landscape = png.width >= png.height;
  const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "mm", format: "a4", compress: true });
  const [pw, ph] = [pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight()];
  pdf.setProperties({ title: o.title });
  pdf.setFillColor(PAPER[o.theme].paper);
  pdf.rect(0, 0, pw, ph, "F");
  // Desenho pequeno não estoura até a folha inteira: no máximo 0,35 mm por unidade.
  const k = Math.min((pw - 24) / png.width, (ph - 24) / png.height, 0.35 / 3);
  const [w, h] = [png.width * k, png.height * k];
  pdf.addImage(new Uint8Array(await png.blob.arrayBuffer()), "PNG", (pw - w) / 2, (ph - h) / 2, w, h, undefined, "FAST");
  return pdf.output("blob");
}

export function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileName = (title: string, ext: string) =>
  `${
    title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "quadro"
  }.${ext}`;

/** Foto enviada pela pessoa: no máximo 1200 px e cerca de 150 KB, já dentro do quadro. */
export async function shrinkImage(file: File): Promise<{ src: string; w: number; h: number }> {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) throw new Error("Use uma imagem PNG, JPG, WebP ou GIF.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("Não foi possível abrir esta imagem.");
  for (const [side, quality] of [[1200, 0.82], [900, 0.75], [640, 0.7], [420, 0.6]] as const) {
    const s = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * s));
    canvas.height = Math.max(1, Math.round(bitmap.height * s));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let src = canvas.toDataURL("image/webp", quality);
    // O Safari não grava WebP e devolveria um PNG enorme.
    if (!src.startsWith("data:image/webp")) src = canvas.toDataURL("image/jpeg", quality);
    if (src.length < 210_000 || side === 420) return { src, w: canvas.width, h: canvas.height };
  }
  throw new Error("Não foi possível reduzir esta imagem.");
}

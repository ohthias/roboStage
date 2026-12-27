/**
 * Logotipo da equipe, processado só no navegador: o arquivo é lido, reduzido
 * num canvas e guardado como data URL no localStorage. Nada sai do aparelho.
 */
import type { DocImage, DocLogo } from "@/features/quickdoc/types";

export const LOGO_ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml";
const MAX_INPUT_MB = 8;
/** Lado maior em px: nítido até ~4 cm impressos a 300 dpi sem pesar no localStorage. */
const MAX_SIDE = 480;

export class LogoError extends Error {}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new LogoError("Não foi possível ler esta imagem."));
    img.src = url;
  });
}

/** Foto do documento: nítida em 17 cm de largura impressa, sempre sobre branco. */
const PHOTO_SIDE = 1500;

export async function processPhoto(file: Blob): Promise<Omit<DocImage, "id" | "caption"> & { dataUrl: string }> {
  if (!LOGO_ACCEPT.split(",").includes(file.type)) throw new LogoError("Use PNG, JPG, WebP ou SVG.");
  if (file.size > 25 * 1024 * 1024) throw new LogoError("A imagem passa de 25 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const w0 = img.naturalWidth || 1000;
    const h0 = img.naturalHeight || 750;
    const scale = Math.min(1, PHOTO_SIDE / Math.max(w0, h0));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w0 * scale));
    canvas.height = Math.max(1, Math.round(h0 * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new LogoError("O navegador não conseguiu processar a imagem.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.86), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function processLogo(file: File): Promise<DocLogo> {
  if (!LOGO_ACCEPT.split(",").includes(file.type)) throw new LogoError("Use PNG, JPG, WebP ou SVG.");
  if (file.size > MAX_INPUT_MB * 1024 * 1024) throw new LogoError(`A imagem passa de ${MAX_INPUT_MB} MB.`);

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    // SVG sem width/height informa 0 ou 150: usa um tamanho de trabalho razoável
    const w0 = img.naturalWidth || 300;
    const h0 = img.naturalHeight || 300;
    const scale = Math.min(1, MAX_SIDE / Math.max(w0, h0));
    const width = Math.max(1, Math.round(w0 * scale));
    const height = Math.max(1, Math.round(h0 * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new LogoError("O navegador não conseguiu processar a imagem.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    // PNG preserva a transparência; foto grande vira JPEG para caber no armazenamento
    let dataUrl = canvas.toDataURL("image/png");
    if (dataUrl.length > 350_000 && file.type === "image/jpeg") dataUrl = canvas.toDataURL("image/jpeg", 0.88);
    return { dataUrl, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

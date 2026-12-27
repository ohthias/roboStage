/** O telão como imagem: um quadro 16:9 que o palco 3D, a prévia, o projetor e a gravação copiam. */
import { base64ToBlob, getBlob } from "@/features/quickbrick/shared/lib/stage-core/storage";

export const SCREEN_W = 1280;
export const SCREEN_H = 720;

export interface ScreenSource {
  canvas: HTMLCanvasElement;
  /** há algo para mostrar agora? */
  active: () => boolean;
  subscribe: (fn: () => void) => () => void;
}

export function screenCanvas() {
  const c = document.createElement("canvas");
  c.width = SCREEN_W;
  c.height = SCREEN_H;
  return c;
}

/** desenha a mídia no quadro, cortando as sobras (cover) ou mostrando tudo (contain) */
export function drawFit(g: CanvasRenderingContext2D, src: CanvasImageSource, w: number, h: number, fit: "cover" | "contain") {
  if (!w || !h) return;
  const k = (fit === "cover" ? Math.max : Math.min)(SCREEN_W / w, SCREEN_H / h);
  g.drawImage(src, (SCREEN_W - w * k) / 2, (SCREEN_H - h * k) / 2, w * k, h * k);
}

/** abre a mídia guardada no navegador ou embutida no arquivo */
export async function mediaUrl(m: { blobKey: string; mime: string; data?: string }) {
  const blob = (await getBlob(m.blobKey)) ?? (m.data ? base64ToBlob(m.data, m.mime) : null);
  return blob ? URL.createObjectURL(blob) : null;
}

export function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = url;
  });
}

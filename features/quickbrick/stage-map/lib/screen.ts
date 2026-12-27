/** O que está no telão num instante. Função pura: palco 3D, projetor, prévia e gravação usam a mesma. */
import { sceneStart } from "@/features/quickbrick/stage-map/lib/model";
import type { ScreenClip, ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";

export interface ScreenLayer {
  clip: ScreenClip;
  /** segundos desde que o item entrou e quanto falta para sair */
  at: number;
  left: number;
  alpha: number;
}

/** início do item no tempo da apresentação inteira */
export function clipStart(doc: Pick<ShowDoc, "scenes">, c: ScreenClip) {
  const i = doc.scenes.findIndex((s) => s.id === c.sceneId);
  return i < 0 ? null : sceneStart(doc, i) + c.t;
}

/** itens no ar, do fundo para a frente: quem entrou por último cobre os outros */
export function screenAt(doc: Pick<ShowDoc, "scenes" | "screen">, t: number): ScreenLayer[] {
  return doc.screen
    .flatMap((clip): (ScreenLayer & { from: number })[] => {
      const from = clipStart(doc, clip);
      if (from === null || t < from || t >= from + clip.duration) return [];
      const [at, left] = [t - from, from + clip.duration - t];
      const fade = Math.min(clip.fade, clip.duration / 2);
      return [{ clip, at, left, alpha: fade > 0 ? Math.min(1, at / fade, left / fade) : 1, from }];
    })
    .sort((a, b) => a.from - b.from)
    .map(({ clip, at, left, alpha }) => ({ clip, at, left, alpha }));
}

/** ponto do arquivo de vídeo; `null` quando ele já acabou e não repete */
export function videoTime(c: ScreenClip, at: number): number | null {
  const span = c.fileDuration - c.offset;
  if (span <= 0) return c.offset;
  if (at < span) return c.offset + at;
  return c.loop ? c.offset + (at % span) : null;
}

/** quebra o texto no maior tamanho que cabe no quadro */
export function layoutText(text: string, measure: (line: string, size: number) => number, w: number, h: number, max = 150) {
  for (let size = max; size > 18; size -= 4) {
    const lines: string[] = [];
    let ok = true;
    for (const para of text.split("\n")) {
      let line = "";
      for (const word of para.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (measure(next, size) <= w) line = next;
        else {
          if (line) lines.push(line);
          line = word;
          if (measure(word, size) > w) ok = false;
        }
      }
      lines.push(line);
    }
    if (ok && lines.length * size * 1.18 <= h) return { size, lines };
  }
  return { size: 18, lines: text.split("\n") };
}

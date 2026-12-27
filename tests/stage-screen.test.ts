import { describe, expect, it } from "vitest";
import { screenArea, screenHeight } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { sanitizeStageSpec } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { clipStart, layoutText, screenAt, videoTime } from "@/features/quickbrick/stage-map/lib/screen";
import { defaultShow, newScene, newScreenClip, sanitizeShow } from "@/features/quickbrick/stage-map/lib/model";

function show() {
  const d = defaultShow();
  d.scenes = [newScene(1, { duration: 10 }), newScene(2, { duration: 20 })];
  return d;
}

describe("telão", () => {
  it("o item acompanha a cena dele, mesmo se a ordem mudar", () => {
    const d = show();
    const c = newScreenClip(d.scenes[1].id, "text", { t: 2 });
    expect(clipStart(d, c)).toBe(12);
    expect(clipStart({ scenes: [...d.scenes].reverse() }, c)).toBe(2);
  });

  it("quem entra por último cobre, e o fade abre e fecha", () => {
    const d = show();
    const a = newScreenClip(d.scenes[0].id, "image", { t: 0, duration: 30, fade: 0 });
    const b = newScreenClip(d.scenes[0].id, "text", { t: 4, duration: 4, fade: 1 });
    d.screen = [b, a];
    expect(screenAt(d, 3).map((l) => l.clip.id)).toEqual([a.id]);
    expect(screenAt(d, 5.5).map((l) => l.clip.id)).toEqual([a.id, b.id]);
    expect(screenAt(d, 4.25)[1].alpha).toBeCloseTo(0.25);
    expect(screenAt(d, 7.5)[1].alpha).toBeCloseTo(0.5);
    expect(screenAt(d, 8)).toHaveLength(1);
    // um item longo segue pela cena seguinte
    expect(screenAt(d, 25)).toHaveLength(1);
  });

  it("o vídeo respeita o ponto de início, para no fim ou repete", () => {
    const v = newScreenClip("s", "video", { fileDuration: 10, offset: 4 });
    expect(videoTime(v, 1)).toBe(5);
    expect(videoTime(v, 7)).toBeNull();
    expect(videoTime({ ...v, loop: true }, 7)).toBe(5);
  });

  it("o texto diminui até caber", () => {
    const measure = (l: string, s: number) => l.length * s * 0.5;
    expect(layoutText("Oi", measure, 1000, 500).size).toBe(150);
    const long = layoutText("uma frase bem mais comprida para o telão da equipe na apresentação de hoje", measure, 1000, 300);
    expect(long.lines.length * long.size * 1.18).toBeLessThanOrEqual(300);
    expect(Math.max(...long.lines.map((l) => measure(l, long.size)))).toBeLessThanOrEqual(1000);
  });

  it("arquivo recebido: guarda o que é válido e recusa SVG e cena inexistente", () => {
    const d = show();
    const ok = newScreenClip(d.scenes[0].id, "image", { blobKey: "k", mime: "image/png" });
    d.screen = [ok, { ...ok, id: "x", mime: "image/svg+xml" }, { ...ok, id: "y", sceneId: "nada" }];
    expect(sanitizeShow(JSON.parse(JSON.stringify(d)))!.screen).toEqual([ok]);
    expect(sanitizeShow({ ...JSON.parse(JSON.stringify(d)), screen: undefined })!.screen).toEqual([]);
    const spec = { ...d.stage.snapshot, screenImage: { name: "Logo", blobKey: "k", mime: "image/png" } };
    expect(sanitizeStageSpec(spec)!.screenImage).toEqual(spec.screenImage);
    expect(sanitizeStageSpec({ ...spec, screenImage: { ...spec.screenImage, mime: "text/html" } })!.screenImage).toBeUndefined();
  });

  it("a imagem fica 16:9 dentro da tela em qualquer medida", () => {
    for (const [w, h] of [[2000, 1800], [3000, 1200], [900, 2000], [2400, screenHeight(2400)]]) {
      const a = screenArea(w, 60, h);
      expect(a.w / a.h).toBeCloseTo(16 / 9);
      expect(a.w).toBeLessThan(w);
      expect(a.z + a.h / 2).toBeLessThan(h);
    }
  });
});

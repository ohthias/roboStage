import { describe, expect, it } from "vitest";
import { decodeNewsSlug, isNewsSlug, newsHref, sanitizeNewsSlug } from "@/features/institutional/lib/news";

describe("NECTA: slug das notícias", () => {
  it("monta o link com o slug exato do editor (sem passar para minúsculas)", () => {
    expect(newsHref("Guia-PID-Seguidor")).toBe("/news/Guia-PID-Seguidor");
    expect(newsHref("note_03_07_26")).toBe("/news/note_03_07_26");
    expect(newsHref("Release.v2026.12")).toBe("/news/Release.v2026.12");
    expect(newsHref("seletiva-são-paulo")).toBe("/news/seletiva-s%C3%A3o-paulo");
  });
  it("recusa slugs que quebrariam a URL e cai na lista", () => {
    for (const bad of ["", "  ", "a/b", "com espaço", "x?y", "#z", "-começa-com-hifen", null, 42]) {
      expect(newsHref(bad)).toBe("/news");
    }
    expect(isNewsSlug("ok-123")).toBe(true);
    expect(isNewsSlug("../etc")).toBe(false);
  });
  it("decodifica o segmento da URL sem quebrar com % solto", () => {
    expect(decodeNewsSlug("seletiva-s%C3%A3o-paulo")).toBe("seletiva-são-paulo");
    expect(decodeNewsSlug("100%")).toBe("100%");
  });
  it("normaliza só para comparar links antigos", () => {
    expect(sanitizeNewsSlug("Seletiva São Paulo")).toBe("seletiva-sao-paulo");
    expect(sanitizeNewsSlug("Release.v2026.12")).toBe("release-v2026-12");
  });
});

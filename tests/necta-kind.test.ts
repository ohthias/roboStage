import { describe, expect, it } from "vitest";
import { NECTA_ORDER, isNectaKindName, nectaKindOf } from "@/components/stage/platform/necta";

describe("NECTA: tipo de uma publicação", () => {
  it("reconhece o nome de cada tipo, com ou sem acento, no singular ou plural", () => {
    expect(nectaKindOf("Notícias")).toBe("noticia");
    expect(nectaKindOf("evento")).toBe("evento");
    expect(nectaKindOf("COMUNIDADE")).toBe("comunidade");
    expect(nectaKindOf("Tutoriais")).toBe("tutorial");
    expect(nectaKindOf("Atualizações")).toBe("atualizacao");
  });
  it("entende as categorias que o editor já usa", () => {
    expect(nectaKindOf("Novidades")).toBe("noticia");
    expect(nectaKindOf("Desenvolvimento")).toBe("atualizacao");
    expect(nectaKindOf("Infraestrutura")).toBe("atualizacao");
    expect(nectaKindOf("Passo a passo")).toBe("tutorial");
  });
  it("olha as tags quando a categoria não diz nada, e cai em Notícia sem pista", () => {
    expect(nectaKindOf("FLL", ["bioglow", "Torneio"])).toBe("evento");
    expect(nectaKindOf(undefined, ["guia"])).toBe("tutorial");
    expect(nectaKindOf("Qualquer coisa")).toBe("noticia");
    expect(nectaKindOf(null, null)).toBe("noticia");
  });
  it("sabe quando a tag é só o nome do tipo", () => {
    expect(isNectaKindName("Eventos", "evento")).toBe(true);
    expect(isNectaKindName("Desenvolvimento", "atualizacao")).toBe(false);
    expect(NECTA_ORDER).toHaveLength(5);
  });
});

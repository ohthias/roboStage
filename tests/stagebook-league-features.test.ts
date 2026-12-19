import { describe, expect, it } from "vitest";
import { getLeagueAccess, resolveProfileKey } from "@/features/stagebook/lib/league-features";

describe("perfil de recursos da OBR", () => {
  it("reconhece a modalidade artística pelo nome, inclusive sem acento", () => {
    expect(resolveProfileKey({ code: "OBR_ART", name: "Olimpíada Brasileira de Robótica - Artística" })).toBe("obr-artistica");
    expect(resolveProfileKey({ code: "OBR_ART", name: "Olimpíada Brasileira de Robótica - Artistica" })).toBe("obr-artistica");
  });

  it("exibe os recursos completos da Artística sem a observação de Resgate", () => {
    const access = getLeagueAccess({ code: "OBR_ART", name: "Olimpíada Brasileira de Robótica - Artística" });

    expect(access.profile).toBe("obr-artistica");
    expect(access.features.map(({ id, level }) => [id, level])).toEqual([
      ["runs", "full"],
      ["calibrabot", "full"],
      ["custom", "full"],
      ["anatix", "full"],
      ["quickbrick", "soon"],
    ]);
    expect(access.note).toContain("artística");
    expect(access.note).not.toContain("resgate");
    expect(access.features[0].detail).toBe("Cenas, sincronização e ensaios da modalidade artística");
  });

  it("continua identificando Resgate separadamente", () => {
    expect(resolveProfileKey({ code: "OBR_RES", name: "Olimpíada Brasileira de Robótica - Resgate" })).toBe("obr-resgate");
  });
});

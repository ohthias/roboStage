import { describe, expect, it } from "vitest";
import {
  KIND_TEMPLATES,
  leagueTemplateGroups,
  templateKindOf,
  type TemplateLeague,
} from "@/features/stagebook/editor/league-templates";
import { templateToEditorState } from "@/features/stagebook/editor/template-state";
import { documentToMarkdown } from "@/features/stagebook/editor/export-document";

// Mesmas linhas do banco usadas em tests/helpers/db.ts (com a tabulação dos códigos).
const ROWS = {
  FLL: { code: "FLLc", name: "FIRST LEGO League Challenge" },
  FE: { code: "FLL Future Edition\t", name: "FIRST LEGO League Future Edition" },
  FTC: { code: "FTC", name: "FIRST Tech Challenge" },
  OBR_ART: { code: "OBR Artística", name: "Olimpíada Brasileira de Robótica- Artística" },
  OBR_RES: { code: "OBR Resgate\t", name: "Olimpíada Brasileira de Robótica- Resgate" },
};

const league = (
  key: keyof typeof ROWS | string,
  relation: TemplateLeague["relation"] = "participante",
  extra: Partial<TemplateLeague> = {},
): TemplateLeague => ({
  id: `id-${key}`,
  ...(ROWS[key as keyof typeof ROWS] ?? { code: key, name: key }),
  relation,
  teamName: null,
  season: null,
  ...extra,
});

describe("modelos por liga", () => {
  it("reconhece cada liga do banco, com a OBR separada por modalidade", () => {
    expect(templateKindOf(ROWS.FLL)).toBe("fll");
    expect(templateKindOf(ROWS.FE)).toBe("fll-future");
    expect(templateKindOf(ROWS.FTC)).toBe("ftc");
    expect(templateKindOf(ROWS.OBR_RES)).toBe("obr-resgate");
    expect(templateKindOf(ROWS.OBR_ART)).toBe("obr-artistica");
    expect(templateKindOf({ code: "OBR", name: "Olimpíada Brasileira de Robótica" })).toBe("obr");
    expect(templateKindOf({ code: "WRO", name: "World Robot Olympiad" })).toBe("generic");
  });

  it("põe a liga da equipe primeiro, depois participo e acompanhando", () => {
    const groups = leagueTemplateGroups([
      league("FTC", "interessado"),
      league("OBR_RES", "participante"),
      league("FLL", "equipe"),
    ]);
    expect(groups.map((g) => g.kind)).toEqual(["fll", "obr-resgate", "ftc"]);
  });

  it("não repete liga nem modelo compartilhado entre as duas OBR", () => {
    const groups = leagueTemplateGroups([
      league("OBR_RES"),
      league("OBR_ART"),
      league("OBR_RES", "equipe"),
    ]);
    expect(groups).toHaveLength(2);
    const ids = groups.flatMap((g) => g.templates.map((t) => t.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => id.includes("estudo-teorica"))).toHaveLength(1);
    expect(groups[1].templates.map((t) => t.title)).toContain("Roteiro da apresentação");
  });

  it("usa a temporada e o nome da equipe informados, ou a temporada atual", () => {
    const [fll] = leagueTemplateGroups([league("FLL")]);
    expect(fll.season).toBe("BIOGLOW");
    expect(fll.templates[0].docTitle).toBe("Projeto de Inovação · BIOGLOW");

    const [mine] = leagueTemplateGroups([league("FTC", "participante", { season: "2027", teamName: "Robôs do Sul" })]);
    const state = templateToEditorState(mine.templates[0]);
    const md = documentToMarkdown(state, { title: mine.templates[0].docTitle ?? "" });
    expect(md).toContain("Portfólio de engenharia · 2027");
    expect(md).toContain("Equipe: Robôs do Sul");
  });

  it("liga sem perfil ganha os modelos gerais com o nome dela, com ids únicos", () => {
    const groups = leagueTemplateGroups([league("WRO"), league("VEX")]);
    expect(groups).toHaveLength(2);
    expect(groups[0].templates[0].title).toBe("Plano da competição · WRO");
    const ids = groups.flatMap((g) => g.templates.map((t) => t.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("todo modelo de todas as ligas monta um documento válido", () => {
    const groups = leagueTemplateGroups(
      (["FLL", "FE", "FTC", "OBR_RES", "OBR_ART", "WRO"] as const).map((k) => league(k)),
    );
    const total = groups.reduce((n, g) => n + g.templates.length, 0);
    // Teórica aparece uma vez só (Resgate vem antes da Artística).
    const expected = Object.entries(KIND_TEMPLATES)
      .filter(([kind]) => kind !== "obr")
      .reduce((n, [, ids]) => n + ids.length, 0) - 1;
    expect(total).toBe(expected);
    for (const tpl of groups.flatMap((g) => g.templates)) {
      const state = templateToEditorState(tpl) as { root: { children: unknown[] } };
      expect(state.root.children.length, tpl.id).toBeGreaterThan(3);
      expect(documentToMarkdown(state, { title: tpl.title }).length, tpl.id).toBeGreaterThan(50);
    }
  });
});

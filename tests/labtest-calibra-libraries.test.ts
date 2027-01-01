import { beforeAll, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { db } from "@/db/client";
import { leagues, userLeagueInterests } from "@/db/schema/leagues";
import {
  CALIBRA_LIBRARIES,
  DEPRECATED_PROTOCOL_PRESET,
  OBR_ELEMENT_PRESET,
  calibrabotHref,
  getLibraryPreset,
  groupPresets,
  librariesFor,
} from "@/features/labtest/lib/calibra-libraries";
import { OBR_PRESETS, getObrPreset } from "@/features/labtest/lib/obr-presets";
import { calcInputs, computeCalc, describeCalc, isValidCalc } from "@/features/labtest/lib/calc";
import { FAILURE_ELEMENTS } from "@/features/labtest/lib/obr";
import { getModality, getProtocol, modalitiesForLeague } from "@/features/labtest/competitions/registry";
import { LibrarySection } from "@/features/labtest/components/new/LibrarySection";
import { createTest, createTestExecution } from "@/features/labtest/actions/create";
import { getLabTestViewData } from "@/features/labtest/actions/labtest";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createUser } from "./helpers/db";

const all = CALIBRA_LIBRARIES.flatMap((l) => l.presets.map((p) => ({ library: l, preset: p })));

describe("bibliotecas do CalibraBot por liga", () => {
  it("tem as cinco ligas, cada uma ligada a uma modalidade do Competitivo", () => {
    expect(CALIBRA_LIBRARIES.map((l) => l.id)).toEqual(["fll-challenge", "fll-future-edition", "obr-resgate", "obr-artistica", "ftc"]);
    for (const l of CALIBRA_LIBRARIES) {
      const [competition, modality] = l.modalidade.split("/");
      expect(getModality(competition, modality), l.id).toBeTruthy();
      expect(l.presets.length).toBeGreaterThanOrEqual(6);
    }
  });

  it("ids de teste únicos em todas as bibliotecas e medições únicas em cada teste", () => {
    const ids = all.map((x) => x.preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { preset } of all) {
      const names = preset.params.map((p) => p.nome);
      expect(new Set(names).size, preset.id).toBe(names.length);
      expect(preset.params.some((p) => p.padrao), preset.id).toBe(true);
      for (const n of names) expect(n).toMatch(/^[a-z0-9_]+$/);
    }
  });

  it("todo campo calculado tem fórmula válida e usa medições do próprio teste", () => {
    for (const { preset } of all) {
      const names = new Set(preset.params.map((p) => p.nome));
      for (const p of preset.params.filter((x) => x.calc)) {
        expect(isValidCalc(p.calc), `${preset.id}.${p.nome}`).toBe(true);
        for (const input of calcInputs(p.calc!)) expect(names.has(input), `${preset.id}.${p.nome} → ${input}`).toBe(true);
      }
    }
  });

  it("todo teste diz como medir, quantas execuções fazer e quando está pronto", () => {
    for (const { preset } of all) {
      expect(preset.grupo, preset.id).toBeTruthy();
      expect(preset.comoMedir?.length ?? 0, preset.id).toBeGreaterThanOrEqual(2);
      expect(preset.repeticoes ?? 0, preset.id).toBeGreaterThanOrEqual(3);
      expect(preset.bomSinal, preset.id).toBeTruthy();
    }
  });

  it("testes antigos da OBR continuam achando o preset e as mesmas medições", () => {
    const before: Record<string, string[]> = {
      "obr-cor": ["luz", "sensor", "leitura_preto", "leitura_branco", "leitura_verde", "leitura_prata", "leitura_vermelho", "margem_cores", "confusoes"],
      "obr-seguidor": ["kp", "ki", "kd", "velocidade", "oscilacao", "tempo_volta", "curvas", "saidas_linha", "saidas_por_curva"],
      "obr-rampa": ["obstaculo", "pitch_max", "velocidade", "tempo", "escorregou", "travou", "passou"],
      "obr-vitimas": ["sensor", "vitima", "alcance", "tentativas", "deteccoes", "falsos_positivos", "taxa"],
    };
    for (const [id, names] of Object.entries(before)) {
      const preset = getObrPreset(id)!;
      for (const n of names) expect(preset.params.some((p) => p.nome === n), `${id}.${n}`).toBe(true);
    }
    expect(getObrPreset("obr-verde")?.params.some((p) => p.nome === "taxa_beco")).toBe(true);
    expect(OBR_PRESETS.length).toBeGreaterThan(5);
  });

  it("libera só as bibliotecas das ligas do usuário", () => {
    const keys = (code: string, name: string) => modalitiesForLeague({ code, name }).map((m) => `${m.competition.id}/${m.modality.id}`);
    expect(librariesFor(keys("FTC", "FIRST Tech Challenge")).map((l) => l.id)).toEqual(["ftc"]);
    expect(librariesFor(keys("FLL", "FIRST LEGO League Challenge")).map((l) => l.id)).toEqual(["fll-challenge"]);
    expect(librariesFor(keys("OBR", "Olimpíada Brasileira de Robótica")).map((l) => l.id)).toEqual(["obr-resgate", "obr-artistica"]);
  });

  it("agrupa os testes por tipo de componente", () => {
    const ftc = CALIBRA_LIBRARIES.find((l) => l.id === "ftc")!;
    expect(groupPresets(ftc.presets).map((g) => g.grupo)).toEqual(["Drivetrain", "Localização", "Mecanismos", "Visão", "Energia"]);
  });

  it("falhas da pista e protocolos descontinuados apontam para testes que existem", () => {
    for (const el of FAILURE_ELEMENTS) {
      if (el.id === "outro") continue;
      expect(getLibraryPreset("obr-resgate", OBR_ELEMENT_PRESET[el.id]), el.id).toBeDefined();
    }
    for (const [protocolId, target] of Object.entries(DEPRECATED_PROTOCOL_PRESET)) {
      expect(getProtocol(protocolId)?.status, protocolId).toBe("deprecated");
      if (target.teste) expect(getLibraryPreset(target.biblioteca, target.teste), protocolId).toBeDefined();
    }
    expect(calibrabotHref({ origem: "x", biblioteca: "obr-resgate", teste: "obr-gap", falha: "Gap" })).toBe(
      "/dashboard/labtest/new?modo=calibrabot&biblioteca=obr-resgate&teste=obr-gap&origem=x&falha=Gap",
    );
  });

  it("tela: escolher liga e teste mostra como medir; sem ligas, convida a ativar", () => {
    const noop = () => {};
    const empty = renderToStaticMarkup(
      createElement(LibrarySection, { libraries: [], library: "", selectLibrary: noop, preset: "", selectPreset: noop, params: [], toggleParam: noop }),
    );
    expect(empty).toContain("Ativar ligas");
    const html = renderToStaticMarkup(
      createElement(LibrarySection, {
        libraries: CALIBRA_LIBRARIES,
        library: "obr-artistica",
        selectLibrary: noop,
        preset: "art-tempo",
        selectPreset: noop,
        params: ["instante_previsto", "instante_real", "atraso"],
        toggleParam: noop,
      }),
    );
    expect(html).toContain("Como medir");
    expect(html).toContain("Tempo de uma ação");
    expect(html).toContain("Pronto quando");
  });
});

describe("fórmulas novas", () => {
  it("diferença, erro absoluto, erro relativo, média e amplitude (sem dado ≠ zero)", () => {
    expect(computeCalc("diff:a-b", { a: 2.5, b: 3 })).toBe(-0.5);
    expect(computeCalc("absdiff:a-b", { a: 2.5, b: 3 })).toBe(0.5);
    expect(computeCalc("pcterr:a/b", { a: 48, b: 50 })).toBe(4);
    expect(computeCalc("pcterr:a/b", { a: 48, b: 0 })).toBeNull();
    expect(computeCalc("mean:a,b,c", { a: 1, b: 2, c: null })).toBe(1.5);
    expect(computeCalc("spread:a,b,c", { a: 1, b: 4, c: 2 })).toBe(3);
    expect(computeCalc("spread:a,b", { a: 1 })).toBeNull();
    expect(computeCalc("absdiff:a-b", { a: 1 })).toBeNull();
    expect(computeCalc("ratio:a/b", { a: 3, b: 4 })).toBe(75);
  });

  it("valida o formato e descreve em palavras", () => {
    expect(isValidCalc("absdiff:a_b-c")).toBe(true);
    expect(isValidCalc("absdiff:a,b")).toBe(false);
    expect(isValidCalc("ratio:a-b")).toBe(false);
    expect(isValidCalc("mean:a")).toBe(false);
    expect(isValidCalc("eval:a")).toBe(false);
    expect(describeCalc("absdiff:real-alvo", (k) => (k === "real" ? "Real" : "Alvo"))).toBe("|Real − Alvo|");
  });
});

describe("criar e executar um teste da biblioteca (servidor)", () => {
  beforeAll(async () => {
    await applySchema();
    await createUser("user_bia");
    await createUser("user_sem_liga");
    const [ftc] = await db.insert(leagues).values({ code: "FTC", name: "FIRST Tech Challenge" }).returning();
    await db.insert(userLeagueInterests).values({ userId: "user_bia", leagueId: ftc.id });
  });

  const input = {
    mode: "calibrabot" as const,
    calibraMode: "biblioteca" as const,
    name: "Elevador v2",
    biblioteca: "ftc",
    libPreset: "ftc-elevador",
    libParams: ["altura_alvo", "erro"],
  };

  it("guarda a cópia do teste com as medições e as dependências do cálculo", async () => {
    actAs("user_bia");
    const test = await call(createTest(input));
    expect(test.mode).toBe("calibrabot");
    const config = test.config as Record<string, unknown>;
    expect(config).toMatchObject({ tipo: "biblioteca", biblioteca: "ftc", bibliotecaNome: "FTC", liga: "ftc/main", preset: "ftc-elevador" });
    const names = (config.parametros as { nome: string }[]).map((p) => p.nome);
    expect(names).toEqual(["altura_alvo", "altura_real", "erro"]);
    expect((config.parametros as { nome: string; menorMelhor?: boolean }[]).find((p) => p.nome === "erro")?.menorMelhor).toBe(true);
    expect((config.comoMedir as string[]).length).toBeGreaterThan(1);

    await call(createTestExecution({ testId: test.id, results: { altura_alvo: 60, altura_real: 57.5 } }));
    const view = await call(getLabTestViewData(test.id));
    const erro = view.fields.find((f) => f.fieldKey === "erro");
    expect(erro && "lowerIsBetter" in erro ? erro.lowerIsBetter : undefined).toBe(true);
    expect(view.entries[0].values.find((v) => v.fieldKey === "erro")?.value).toBe(2.5);
  });

  it("recusa liga que o usuário não tem, teste inexistente e medição de fora", async () => {
    actAs("user_sem_liga");
    await expect(call(createTest(input))).rejects.toThrow("Ative a liga FTC");
    actAs("user_bia");
    await expect(call(createTest({ ...input, biblioteca: "obr-artistica", libPreset: "art-tempo", libParams: ["atraso"] }))).rejects.toThrow(
      "Ative a liga OBR Artística",
    );
    await expect(call(createTest({ ...input, libPreset: "ftc-nada" }))).rejects.toThrow("Escolha um teste");
    await expect(call(createTest({ ...input, libParams: ["kp"] }))).rejects.toThrow("medição válida");
  });
});

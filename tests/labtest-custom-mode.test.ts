import { beforeAll, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CUSTOM_TEMPLATES, draftFromConfig } from "@/features/labtest/lib/custom-templates";
import { CUSTOM_LIMITS, CUSTOM_PARAM_TYPES, type CustomParam } from "@/features/labtest/hooks/useCreateTest";
import { CustomSection } from "@/features/labtest/components/new/CustomSection";
import { FieldValueInput } from "@/features/labtest/components/FieldValueInput";
import { createTest, createTestExecution } from "@/features/labtest/actions/create";
import { listCustomParamSources } from "@/features/labtest/actions/custom";
import { getLabTestViewData } from "@/features/labtest/actions/labtest";
import type { FieldDefinition } from "@/features/labtest/types";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createUser } from "./helpers/db";

const TYPES = new Set(CUSTOM_PARAM_TYPES.map((t) => t.value));
type Param = Omit<CustomParam, "id"> & { required?: boolean; description?: string };
const custom = (name: string, params: Param[]) => ({
  mode: "custom" as const,
  name,
  params: params.map((p, i) => ({ id: `p${i}`, ...p })),
});

describe("Personalizado · modelos prontos", () => {
  it("cada modelo tem nomes únicos, tipos válidos e listas com 2+ opções", () => {
    expect(CUSTOM_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    for (const t of CUSTOM_TEMPLATES) {
      const names = t.params.map((p) => p.name.toLowerCase());
      expect(new Set(names).size, t.id).toBe(names.length);
      expect(t.params.length).toBeLessThanOrEqual(CUSTOM_LIMITS.params);
      for (const p of t.params) {
        expect(TYPES.has(p.type), `${t.id}.${p.name}`).toBe(true);
        if (p.type === "select") expect(p.options?.length ?? 0).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("converte parâmetros de outro teste (sem campos calculados, usando o rótulo)", () => {
    const drafts = draftFromConfig({
      tipo: "biblioteca",
      parametros: [
        { nome: "distancia_alvo", rotulo: "Distância programada", tipo: "number", unidade: "cm", descricao: "x" },
        { nome: "erro", rotulo: "Erro", tipo: "number", calc: "absdiff:a-b", menorMelhor: true },
        { nome: "carga", rotulo: "Carga", tipo: "select", opcoes: ["Sem carga", "Com carga"], obrigatorio: true },
        { nome: "x", tipo: "select", opcoes: ["só uma"] },
      ],
    });
    expect(drafts.map((d) => d.name)).toEqual(["Distância programada", "Carga", "x"]);
    expect(drafts[0]).toMatchObject({ type: "number", unit: "cm", description: "x" });
    expect(drafts[1]).toMatchObject({ type: "select", options: ["Sem carga", "Com carga"], required: true });
    expect(drafts[2].type).toBe("text");
    expect(draftFromConfig({ tipo: "pid", parametros: ["kp", "ki"] }).map((d) => d.name)).toEqual(["kp", "ki"]);
    expect(draftFromConfig(null)).toEqual([]);
  });

  it("tela: modelos, cópia, todos os tipos e cronômetro na duração", () => {
    const noop = () => {};
    const params: CustomParam[] = [
      { id: "a", name: "Distância", type: "number", min: 0, max: 100, unit: "cm", target: 50 },
      { id: "b", name: "Tempo", type: "duration", lowerIsBetter: true },
      { id: "c", name: "Configuração", type: "select", options: ["A", "B"] },
      { id: "d", name: "Passou", type: "boolean" },
      { id: "e", name: "Nota", type: "text" },
    ];
    const html = renderToStaticMarkup(
      createElement(CustomSection, {
        customParams: params,
        addCustomParam: noop,
        updateCustomParam: noop,
        removeCustomParam: noop,
        moveCustomParam: noop,
        applyCustomDrafts: noop,
        customMeta: {},
        updateCustomMeta: noop,
      }),
    );
    for (const text of ["Começar de um modelo", "Copiar de outro teste", "Opções da lista", "Melhor quando", "Meta (opcional)", "Repetir uma tarefa"]) {
      expect(html).toContain(text);
    }
    const duration = renderToStaticMarkup(
      createElement(FieldValueInput, {
        field: { fieldKey: "t", label: "Tempo", type: "duration", order: 0 },
        value: null,
        onChange: noop,
      }),
    );
    expect(duration).toContain("Cronometrar");
  });
});

describe("Personalizado · servidor", () => {
  beforeAll(async () => {
    await applySchema();
    await createUser("user_caio");
    await createUser("user_outro");
  });

  it("todos os modelos viram testes válidos", async () => {
    actAs("user_caio");
    for (const t of CUSTOM_TEMPLATES) {
      const test = await call(createTest(custom(t.nome, t.params)));
      expect((test.config as { parametros: unknown[] }).parametros).toHaveLength(t.params.length);
    }
  });

  it("guarda unidade, meta, direção, opções e duração em segundos", async () => {
    actAs("user_caio");
    const test = await call(
      createTest(
        custom("Configurações", [
          { name: "Configuração", type: "select", options: ["A", " B ", "a", ""], required: true },
          { name: "Distância", type: "number", min: 0, max: 200, unit: "cm", target: 100 },
          { name: "Tempo", type: "duration", target: 12, lowerIsBetter: true, unit: "min" },
          { name: "Passou", type: "boolean" },
        ]),
      ),
    );
    const params = (test.config as { parametros: Record<string, unknown>[] }).parametros;
    expect(params[0]).toMatchObject({ nome: "Configuração", rotulo: "Configuração", tipo: "select", opcoes: ["A", "B"], obrigatorio: true });
    expect(params[1]).toMatchObject({ tipo: "number", min: 0, max: 200, unidade: "cm", meta: 100 });
    expect(params[1]).not.toHaveProperty("menorMelhor");
    expect(params[2]).toMatchObject({ tipo: "duration", unidade: "s", meta: 12, menorMelhor: true });

    await call(createTestExecution({ testId: test.id, results: { Configuração: "B", Distância: 98.5, Tempo: 10.2, Passou: true } }));
    await expect(call(createTestExecution({ testId: test.id, results: { Configuração: "Z" } }))).rejects.toThrow("opção da lista");
    await expect(call(createTestExecution({ testId: test.id, results: { Configuração: "A", Distância: 500 } }))).rejects.toThrow("no máximo 200");
    await expect(call(createTestExecution({ testId: test.id, results: { Configuração: "A", Tempo: -1 } }))).rejects.toThrow("negativo");
    await expect(call(createTestExecution({ testId: test.id, results: { Configuração: "A", Passou: "sim" } }))).rejects.toThrow("sim ou não");
    await expect(call(createTestExecution({ testId: test.id, results: { Distância: 10 } }))).rejects.toThrow("obrigatórios");

    const view = await call(getLabTestViewData(test.id));
    const byKey = Object.fromEntries(view.fields.map((f) => [f.fieldKey, f as FieldDefinition]));
    expect(byKey["Configuração"]).toMatchObject({ type: "select", label: "Configuração" });
    expect(byKey["Configuração"].options?.map((o: { value: string }) => o.value)).toEqual(["A", "B"]);
    expect(byKey["Tempo"]).toMatchObject({ type: "duration", unit: "s", targetValue: 12, lowerIsBetter: true });
  });

  it("recusa lista curta, faixa invertida, tipo desconhecido e parâmetros demais", async () => {
    actAs("user_caio");
    await expect(call(createTest(custom("x", [{ name: "L", type: "select", options: ["A", "a"] }])))).rejects.toThrow("2 opções");
    await expect(call(createTest(custom("x", [{ name: "N", type: "number", min: 10, max: 1 }])))).rejects.toThrow("mínimo é maior");
    await expect(call(createTest(custom("x", [{ name: "N", type: "imagem" }])))).rejects.toThrow("Tipo inválido");
    const many = Array.from({ length: 16 }, (_, i) => ({ name: `P${i}`, type: "number" }));
    await expect(call(createTest(custom("x", many)))).rejects.toThrow("no máximo 15");
  });

  it("copiar de outro teste lista só testes do próprio espaço", async () => {
    actAs("user_outro");
    await call(createTest(custom("Alheio", [{ name: "Segredo", type: "number" }])));
    actAs("user_caio");
    const sources = await call(listCustomParamSources());
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.some((s) => s.name === "Alheio")).toBe(false);
    const cfg = sources.find((s) => s.name === "Configurações")!;
    expect(cfg.params.map((p) => p.name)).toEqual(["Configuração", "Distância", "Tempo", "Passou"]);
    expect(cfg.params[2]).toMatchObject({ type: "duration", target: 12, lowerIsBetter: true });
  });
});

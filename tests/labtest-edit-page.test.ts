import { beforeAll, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getProtocol } from "@/features/labtest/competitions/registry";
import {
  applyPlan,
  editablePlan,
  lockedConfigFacts,
  planChanges,
  planDraftError,
} from "@/features/labtest/lib/edit-plan";
import { initialPlanDraft, PlanSection } from "@/features/labtest/components/edit/PlanSection";
import { formatWait, StatusSection } from "@/features/labtest/components/edit/StatusSection";
import { EditTestForm } from "@/features/labtest/components/edit/edit-form";
import { createProtocolTest, createTest, createTestExecution, updateTestStatus } from "@/features/labtest/actions/create";
import { getLabTestViewData, getTestEditData, updateTestPlan } from "@/features/labtest/actions/labtest";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createUser, joinLeagues } from "./helpers/db";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/dashboard/labtest/x/edit",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/providers/ToastContext", () => ({ useToast: () => ({ addToast: () => {} }) }));
vi.mock("@/features/stagebook/components/labels/resource-labels", () => ({ ResourceLabels: () => null }));

const FTC = getProtocol("ftc.main.autonomous")!;
const [M1, M2] = FTC.metrics;
const protocolConfig = (goals: unknown[] = []) => ({
  protocol: { id: FTC.id, version: FTC.version },
  competition: { id: "ftc", modality: "main" },
  ruleset: "ftc.biobuzz",
  settings: { rotina: "Lado vermelho", objetivos: [{ id: "l", name: "L" }] },
  goals,
  objective: "Pontuar no autônomo",
  conditions: null,
});
const customConfig = {
  parametros: [
    { nome: "Distância", rotulo: "Distância", tipo: "number", unidade: "cm", meta: 100 },
    { nome: "Tempo", rotulo: "Tempo", tipo: "duration", unidade: "s", menorMelhor: true },
    { nome: "Passou", rotulo: "Passou", tipo: "boolean" },
  ],
};

describe("edição · o que pode mudar", () => {
  it("protocolo: metas, objetivo e condições; personalizado: metas dos numéricos", () => {
    const plan = editablePlan("runs", protocolConfig([{ metric: M1.key, target: 10, direction: M1.direction }]));
    expect(plan).toMatchObject({ kind: "protocol", protocolName: FTC.name, objective: "Pontuar no autônomo", conditions: "" });
    expect(plan?.kind === "protocol" && plan.goals).toHaveLength(1);

    const params = editablePlan("custom", customConfig);
    expect(params).toEqual({
      kind: "params",
      params: [
        { nome: "Distância", label: "Distância", unit: "cm", lowerIsBetter: false, meta: 100 },
        { nome: "Tempo", label: "Tempo", unit: "s", lowerIsBetter: true, meta: null },
      ],
    });
    // PID guarda só nomes; motores não têm metas.
    expect(editablePlan("calibrabot", { tipo: "pid", parametros: ["kp", "ki"] })).toBeNull();
    expect(editablePlan("individual", { motores: ["A"] })).toBeNull();
  });

  it("lista o que mudou e aplica sem tocar no resto do config", () => {
    const config = protocolConfig([{ metric: M1.key, target: 10, direction: M1.direction }]);
    const plan = editablePlan("runs", config);
    const draft = {
      ...initialPlanDraft(plan),
      conditions: "Campo oficial",
      goals: [
        { metric: M1.key, target: "12,5", direction: M1.direction },
        { metric: M2.key, target: "3", direction: M2.direction },
      ],
    };
    expect(planChanges(plan, initialPlanDraft(plan))).toEqual([]);
    expect(planChanges(plan, draft)).toEqual(["Condições", `Meta: ${M1.label}`, `Meta: ${M2.label}`]);

    const next = applyPlan("runs", config, draft);
    expect(next.goals).toEqual([
      { metric: M1.key, target: 12.5, direction: M1.direction },
      { metric: M2.key, target: 3, direction: M2.direction },
    ]);
    expect(next).toMatchObject({ conditions: "Campo oficial", objective: "Pontuar no autônomo" });
    expect(next.settings).toEqual(config.settings);
    expect(next.protocol).toEqual(config.protocol);
    expect(next.ruleset).toBe("ftc.biobuzz");

    const custom = applyPlan("custom", customConfig, { paramTargets: { Distância: "", Tempo: "9.5" } });
    const out = custom.parametros as Record<string, unknown>[];
    expect(out[0]).not.toHaveProperty("meta");
    expect(out[1]).toMatchObject({ meta: 9.5, menorMelhor: true, unidade: "s" });
    expect(out[2]).toEqual(customConfig.parametros[2]);
  });

  it("recusa meta inválida, repetida, de indicador desconhecido ou de parâmetro que não existe", () => {
    const config = protocolConfig();
    const plan = editablePlan("runs", config);
    expect(planDraftError(plan, { goals: [{ metric: M1.key, target: "abc" }] })).toContain("valor válido");
    expect(() => applyPlan("runs", config, { goals: [{ metric: M1.key, target: "" }] })).toThrow("valor válido");
    expect(() =>
      applyPlan("runs", config, { goals: [{ metric: M1.key, target: 1 }, { metric: M1.key, target: 2 }] }),
    ).toThrow("repetida");
    expect(() => applyPlan("runs", config, { goals: [{ metric: "nada", target: 1 }] })).toThrow("indicador inválido");
    expect(() => applyPlan("custom", customConfig, { paramTargets: { Passou: 1 } })).toThrow("não existe");
    expect(() => applyPlan("individual", { motores: [] }, {})).toThrow("não tem metas");
  });

  it("configuração travada em linhas legíveis", () => {
    const facts = lockedConfigFacts("runs", protocolConfig(), "x");
    const labels = facts.map((f) => f.label);
    expect(labels).toEqual(expect.arrayContaining(["Competição", "Protocolo", "Temporada"]));
    expect(facts.find((f) => f.label === "Protocolo")?.value).toBe(`${FTC.name} · v${FTC.version}`);
    const legacy = lockedConfigFacts("runs", { edition: "obr-resgate" }, "OBR Resgate · rodada");
    expect(legacy.find((f) => f.label === "Protocolo")?.value).toContain("formato antigo");
    expect(lockedConfigFacts("custom", customConfig, "3 parâmetros")).toEqual([
      { label: "Configuração", value: "3 parâmetros" },
      { label: "Parâmetros", value: "Distância, Tempo, Passou" },
    ]);
  });

  it("tempo até reabrir", () => {
    expect(formatWait(28 * 3_600_000)).toBe("1 dia e 4 h");
    expect(formatWait(200 * 60_000)).toBe("3 h e 20 min");
    expect(formatWait(30_000)).toBe("1 min");
  });
});

describe("edição · tela", () => {
  const baseTest = {
    id: "t1",
    name: "Autônomo vermelho",
    description: null,
    folderId: null,
    season: null,
    status: "em_andamento",
    completedAt: null,
    reopenedAt: null,
    createdAt: "2026-11-01T12:00:00.000Z",
    modeLabel: "Competitivo",
    configSummary: "FTC · Autônomo",
  };

  it("mostra metas, estado em cartões, configuração travada e exclusão", () => {
    const config = protocolConfig([{ metric: M1.key, target: 10, direction: M1.direction }]);
    const html = renderToStaticMarkup(
      createElement(EditTestForm, {
        test: baseTest,
        folders: [],
        initialTags: [],
        initialMilestone: null,
        stats: { executions: 4, lastExecutionAt: "2026-12-10T15:00:00.000Z", versions: 2 },
        otherNames: ["Outro"],
        plan: editablePlan("runs", config),
        lockedFacts: lockedConfigFacts("runs", config, baseTest.configSummary),
      }),
    );
    for (const text of [
      "4 execuções",
      "2 versões",
      "Metas e plano",
      "Condições do teste",
      M1.label,
      "Adicionar meta para…",
      "Planejamento",
      "Fecha o teste e bloqueia lançamentos",
      "Somente leitura",
      "Travada porque 4 execuções já usam esta configuração.",
      "Excluir teste",
      "Nada para salvar",
      "Nesta página",
    ]) {
      expect(html, text).toContain(text);
    }
    expect(html).toContain('aria-checked="true"');
  });

  it("teste sem metas não mostra a seção; concluído mostra espera para reabrir", () => {
    const html = renderToStaticMarkup(
      createElement(EditTestForm, { test: baseTest, folders: [], initialTags: [], initialMilestone: null }),
    );
    expect(html).not.toContain("Metas e plano");
    expect(html).toContain("Nenhuma execução");

    const done = renderToStaticMarkup(
      createElement(StatusSection, {
        testId: "t1",
        testName: "x",
        createdAt: baseTest.createdAt,
        lastExecutionAt: null,
        initial: { status: "concluido", completedAt: new Date().toISOString(), reopenedAt: null },
      }),
    );
    expect(done).toContain("Reabrir fica disponível em 2 dias");
  });

  it("metas de parâmetros: campo vazio = sem meta", () => {
    const plan = editablePlan("custom", customConfig)!;
    const html = renderToStaticMarkup(
      createElement(PlanSection, { plan, draft: initialPlanDraft(plan), onChange: () => {}, changed: [] }),
    );
    expect(html).toContain("Quanto menor, melhor");
    expect(html).toContain('value="100"');
    expect(html).toContain('placeholder="Sem meta"');
  });
});

describe("edição · servidor", () => {
  beforeAll(async () => {
    await applySchema();
    await createUser("user_eva");
    await createUser("user_out");
    await joinLeagues("user_eva", ["FTC"], "participante");
  });

  it("dados da edição trazem execuções, versões e nomes dos outros testes", async () => {
    actAs("user_eva");
    const a = await call(createTest({ mode: "custom", name: "Medição A", params: [{ id: "p", name: "Distância", type: "number", min: 0, max: 200, target: 100 }] }));
    await call(createTest({ mode: "custom", name: "Medição B", params: [{ id: "p", name: "X", type: "number" }] }));
    await call(createTestExecution({ testId: a.id, results: { Distância: 90 } }));
    const data = await getTestEditData(a.id);
    expect(data?.stats).toMatchObject({ executions: 1, versions: 0 });
    expect(data?.stats.lastExecutionAt).toBeTruthy();
    expect(data?.otherNames).toContain("Medição B");
    expect(data?.otherNames).not.toContain("Medição A");

    await call(updateTestPlan(a.id, { paramTargets: { Distância: "95" } }));
    const view = await call(getLabTestViewData(a.id));
    expect(view.fields.find((f) => f.fieldKey === "Distância")?.targetValue).toBe(95);
    // A execução gravada não muda.
    expect(view.entries).toHaveLength(1);
    expect(JSON.stringify(view.entries[0])).toContain("90");
  });

  it("metas do protocolo: salva, valida, respeita escopo e trava no cancelado", async () => {
    actAs("user_eva");
    const test = await call(
      createProtocolTest({ name: "Auto", protocolId: FTC.id, settings: { rotina: "R", ruleset: "ftc.biobuzz", objetivos: [{ name: "L" }] } }),
    );
    await call(updateTestPlan(test.id, { objective: "Mais consistência", goals: [{ metric: M1.key, target: 7, direction: M1.direction }] }));
    const saved = (await getTestEditData(test.id))!.test.config as Record<string, unknown>;
    expect(saved).toMatchObject({ objective: "Mais consistência", goals: [{ metric: M1.key, target: 7 }] });
    expect((saved.protocol as { id: string }).id).toBe(FTC.id);

    await expect(call(updateTestPlan(test.id, { goals: [{ metric: "x", target: 1 }] }))).rejects.toThrow("indicador inválido");

    actAs("user_out");
    await expect(call(updateTestPlan(test.id, { objective: "invasão" }))).rejects.toThrow("sem permissão");

    actAs("user_eva");
    await call(updateTestStatus(test.id, "cancelado"));
    await expect(call(updateTestPlan(test.id, { objective: "depois" }))).rejects.toThrow("cancelado");
  });
});

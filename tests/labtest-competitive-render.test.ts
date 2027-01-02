import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { allModalities, availableProtocols, getProtocol } from "@/features/labtest/competitions/registry";
import {
  CompetitionPicker,
  ProtocolPicker,
} from "@/features/labtest/components/competitive/CompetitivePickers";
import {
  ProtocolSetupForm,
  initialSettings,
  serializeSettings,
} from "@/features/labtest/components/competitive/ProtocolSetupForm";
import ProtocolAnalysisView from "@/features/labtest/components/protocol/ProtocolAnalysisView";
import ProtocolExecution from "@/features/labtest/components/protocol/ProtocolExecution";
import { CompetitiveHub } from "@/features/labtest/components/competitive/CompetitiveHub";
import { attachCatalogSnapshot } from "@/features/labtest/competitions/fll/catalog.server";
import { buildProtocolConfig, flattenRecord, parseProtocolRecord } from "@/features/labtest/protocols/runtime";
import type { ProtocolDefinition, ProtocolSettings } from "@/features/labtest/core/types";
import type { TestEntry } from "@/features/labtest/types";
import { MISSIONS_CATALOG, FUTURE_EDITION_DATA } from "@/lib/data/static-data";

// Renderização no servidor: pega erros de execução nas telas de todos os
// protocolos (criação, execução e análise) sem precisar de navegador.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/dashboard/labtest",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/providers/ToastContext", () => ({ useToast: () => ({ addToast: () => {} }) }));

const noop = () => {};
const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const firstChallengeSeason = Object.keys(MISSIONS_CATALOG).find((k) => (MISSIONS_CATALOG[k] as unknown[]).length > 3)!;
const robotMissions = (MISSIONS_CATALOG[firstChallengeSeason] as { id: string }[]).filter((m) => !["GP", "EL", "PT"].includes(m.id));
const feMissions = FUTURE_EDITION_DATA.missions;

/** Preenche o que os padrões deixam vazio para formar uma configuração válida. */
function fillSettings(protocol: ProtocolDefinition): ProtocolSettings {
  const filled = serializeSettings(initialSettings(protocol)) as ProtocolSettings;
  for (const field of protocol.settings) {
    if (field.type === "list") {
      const items = (filled[field.key] as { id: string }[] | null) ?? [];
      if (items.length === 0 && (field.required || (field.minItems ?? 0) > 0)) {
        const item: Record<string, string | number | boolean | null> = { id: `${field.key.slice(0, 4)}1` };
        for (const sub of field.itemFields) {
          if (sub.optionsFrom) {
            const src = filled[sub.optionsFrom] as { id: string }[] | undefined;
            item[sub.key] = src?.[0]?.id ?? null;
          } else if (sub.required) {
            item[sub.key] = sub.type === "text" ? "Item" : sub.type === "select" ? (sub.options?.[0]?.value ?? null) : 5;
          }
        }
        filled[field.key] = [item as { id: string }];
      }
      continue;
    }
    if (filled[field.key] != null || !field.required) continue;
    if (field.key === "temporada") filled[field.key] = firstChallengeSeason;
    else if (field.key === "missao") filled[field.key] = protocol.catalog === "fll-future-edition" ? feMissions[0].id : robotMissions[0].id;
    else if (field.key === "missoes")
      filled[field.key] = (protocol.catalog === "fll-future-edition" ? feMissions.slice(0, 2).map((m) => m.id) : robotMissions.slice(0, 2).map((m) => m.id)).join(",");
    else filled[field.key] = field.type === "select" ? (field.options?.[0]?.value ?? null) : field.type === "number" ? 3 : "x";
  }
  return filled;
}

function build(protocol: ProtocolDefinition) {
  return buildProtocolConfig(
    {
      protocolId: protocol.id,
      settings: fillSettings(protocol),
      compare: protocol.compares
        ? { groups: [{ name: "A", testIds: [UUID(1)] }, { name: "B", testIds: [UUID(2)], plannedScore: 200 }] }
        : undefined,
    },
    attachCatalogSnapshot,
  );
}

describe("telas do Competitivo", () => {
  it("seletores de competição e protocolo mostram chamadas de treino, sem jargão interno", () => {
    const html = renderToStaticMarkup(
      createElement(CompetitionPicker, {
        value: { competition: "obr", modality: "artistic" },
        onChange: noop,
        access: { "obr/artistic": "participant", "obr/rescue": "follower" },
      }),
    );
    expect(html).toContain("Artística");
    expect(html).toContain("Participando");
    expect(html).toContain("Acompanhando");
    expect(html).not.toContain("Challenge");
    expect(html).not.toMatch(/FRC|WRO/);
    for (const { modality } of allModalities()) {
      const out = renderToStaticMarkup(createElement(ProtocolPicker, { modality, value: "", onChange: noop }));
      for (const p of availableProtocols(modality)) expect(out).toContain(p.name);
      expect(out).not.toMatch(/Motor|engine|adapter|schema/i);
    }
    const fll = renderToStaticMarkup(
      createElement(ProtocolPicker, { modality: allModalities().find((m) => m.modality.id === "challenge")!.modality, value: "", onChange: noop }),
    );
    expect(fll).toContain("Testar uma missão");
    expect(fll).toContain("Comparar estratégias");
  });

  it("descontinuados não aparecem para criação", () => {
    for (const { modality } of allModalities()) {
      expect(availableProtocols(modality).some((p) => p.status === "deprecated")).toBe(false);
    }
    expect(getProtocol("fll.challenge.mechanism")?.status).toBe("deprecated");
    expect(getProtocol("obr.rescue.obstacles")?.status).toBe("deprecated");
    expect(getProtocol("obr.rescue.line-follower")?.deprecated?.calibrabot).toBe(true);
  });

  it("hub mostra só os protocolos da competição escolhida", () => {
    const all = { "fll/challenge": "participant", "fll/future-edition": "participant", "obr/rescue": "participant", "obr/artistic": "participant", "ftc/main": "participant" } as const;
    const html = renderToStaticMarkup(createElement(CompetitiveHub, { tests: [], selected: "obr/rescue", access: all }));
    expect(html).toContain("Percurso completo");
    expect(html).not.toContain("Testar uma missão");
    expect(html).not.toMatch(/Motor|engine/i);
    const ftc = renderToStaticMarkup(createElement(CompetitiveHub, { tests: [], selected: "ftc/main", access: all }));
    for (const cta of ["Treinar uma rotina autônoma", "Medir meus ciclos", "Simular uma partida", "Comparar estratégias"]) {
      expect(ftc).toContain(cta);
    }
  });

  const protocols = allModalities().flatMap(({ modality }) => availableProtocols(modality).filter((p) => !p.legacy));

  it.each(protocols.map((p) => [p.id, p] as const))("criação, execução e análise vazia de %s", (_id, protocol) => {
    const settings = initialSettings(protocol);
    const setup = renderToStaticMarkup(
      createElement(ProtocolSetupForm, {
        protocol,
        settings,
        onSettings: noop,
        goals: [],
        onGoals: noop,
        objective: "",
        onObjective: noop,
        conditions: "",
        onConditions: noop,
        sources: [],
        onSources: noop,
        compareGroups: [],
        onCompareGroups: noop,
      }),
    );
    expect(setup).toContain("Metas");

    const { config } = build(protocol);
    if (protocol.catalog) expect(config.catalog?.missions.length).toBeGreaterThan(0);

    if (!protocol.compares) {
      const exec = renderToStaticMarkup(
        createElement(ProtocolExecution, { testId: UUID(9), testName: "T", protocol, config, nextExecutionNumber: 1 }),
      );
      expect(exec).toContain("TENTATIVA #1");
      expect(exec).not.toMatch(/Motor/);
    }

    if (protocol.compares) {
      expect(config.compare?.groups).toHaveLength(2);
      return;
    }
    const empty = renderToStaticMarkup(createElement(ProtocolAnalysisView, { protocol, config, entries: [], versions: [] }));
    expect(empty).toContain("Nenhuma tentativa");
  });

  it("análise com tentativas: sincronização com marcação rápida e sem dado", () => {
    const sync = buildProtocolConfig({
      protocolId: "obr.artistic.sync",
      settings: { eventos: [{ name: "A", expectedSec: 1 }, { name: "B", expectedSec: 3 }], tolerancia: 0.5 },
    });
    const [a] = sync.config.settings.eventos as { id: string }[];
    const record = parseProtocolRecord(sync.config, { events: [{ eventId: a.id, actualSec: null, status: "late" }] });
    const entry: TestEntry = {
      id: "e1",
      executionNumber: 1,
      notes: null,
      createdAt: new Date().toISOString(),
      values: flattenRecord(sync.protocol, sync.config.settings, record),
      protocol: record,
      versionId: null,
    };
    const html = renderToStaticMarkup(
      createElement(ProtocolAnalysisView, { protocol: sync.protocol, config: sync.config, entries: [entry], versions: [] }),
    );
    expect(html).toContain("Linha do tempo da sincronização");
    expect(html).toContain("atrasado");
    expect(html).toContain("sem marcação");
    expect(html).toContain("n = 1");
  });

  it("missões: análise por missão com os pontos do pontuador oficial", () => {
    const protocol = getProtocol("fll.challenge.run")!;
    const { config } = build(protocol);
    const [m1, m2] = config.catalog!.missions;
    const record = parseProtocolRecord(config, {
      outcome: "partial",
      missions: [
        { missionId: m1.id, status: "success" },
        { missionId: m2.id, status: "failure", failure: protocol.failureTypes[0].id },
      ],
    });
    const entry: TestEntry = {
      id: "e1",
      executionNumber: 1,
      notes: null,
      createdAt: new Date().toISOString(),
      values: flattenRecord(protocol, config.settings, record, config.catalog),
      protocol: record,
      versionId: null,
    };
    const html = renderToStaticMarkup(createElement(ProtocolAnalysisView, { protocol, config, entries: [entry], versions: [] }));
    expect(html).toContain("Por missão");
    expect(html).toContain(m1.id);
  });
});

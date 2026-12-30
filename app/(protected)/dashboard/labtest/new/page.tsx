"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Circle,
  Gauge,
  Loader2,
  SlidersHorizontal,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { InlineAlert, Panel, ToolBadge, ToolButton } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { FactList, Highlight, Kbd } from "@robostage/stageui/core/Typography";
import { useHotkey, useModKey } from "@/features/labtest/hooks/useHotkey";
import { useToast } from "@/components/providers/ToastContext";
import {
  CALIBRA_OPTIONS,
  useCreateTest,
  type CreateTestMode,
} from "@/features/labtest/hooks/useCreateTest";
import { createProtocolTest, createTest, type CreateTestInput } from "@/features/labtest/actions/create";
import { connectResources } from "@/features/engrena/connections/actions";
import { linkStudyToTest } from "@/features/labtest/actions/links";
import { LABTEST_MODES } from "@/features/labtest/modes";
import {
  getModality,
  getProtocol,
  modalitiesForLeague,
} from "@/features/labtest/competitions/registry";
import { parseGoals, parseSettings } from "@/features/labtest/core/validation";
import {
  CompetitionPicker,
  ProtocolPicker,
  modalityKey,
  type ModalityRef,
} from "@/features/labtest/components/competitive/CompetitivePickers";
import {
  ProtocolSetupForm,
  initialSettings,
  serializeGoals,
  serializeSettings,
  type DraftGoal,
  type DraftSettings,
} from "@/features/labtest/components/competitive/ProtocolSetupForm";
import {
  initialCompareGroups,
  serializeCompareGroups,
  type DraftCompareGroup,
} from "@/features/labtest/components/competitive/ProtocolImports";
import { parseCompareGroups } from "@/features/labtest/protocols/runtime";
import type { SourceRef } from "@/features/labtest/core/types";
import { getLibrary, getLibraryPreset } from "@/features/labtest/lib/calibra-libraries";
import { accessFromLeagues, protocolAllowed } from "@/features/labtest/competitions/access";
import { TestDetailsSection } from "@/features/labtest/components/new/TestDetailsSection";
import { RunsSection } from "@/features/labtest/components/new/RunsSection";
import { CalibrabotSection } from "@/features/labtest/components/new/CalibrabotSection";
import { CustomSection } from "@/features/labtest/components/new/CustomSection";
import type { CustomDraftParam } from "@/features/labtest/lib/custom-templates";
import { Step } from "@/features/labtest/components/new/FormBits";

import { unwrapAction } from "@/lib/action-result";
type CustomParamMeta = {
  required: boolean;
  description: string;
};

// "runs" é o identificador legado do modo Competitivo.
const MODE_ICON: Record<CreateTestMode, LucideIcon> = {
  runs: Trophy,
  calibrabot: Gauge,
  custom: SlidersHorizontal,
};
const TYPES: Array<{
  value: CreateTestMode;
  label: string;
  description: string;
  icon: LucideIcon;
}> = LABTEST_MODES.map((m) => ({
  value: m.filter as CreateTestMode,
  label: m.label,
  description: m.description,
  icon: MODE_ICON[m.filter as CreateTestMode],
}));

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export default function CreateTest() {
  const t = useCreateTest();
  const searchParams = useSearchParams();
  const folderId = searchParams.get("folderId");

  const [testName, setTestName] = useState("");
  const [testDescription, setTestDescription] = useState("");

  const [customMeta, setCustomMeta] = useState<
    Record<string, CustomParamMeta>
  >({});

  const [isSaving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);

  const { addToast } = useToast();
  const router = useRouter();
  const modKey = useModKey();

  /* ------------------------------------------------------------ */
  /* Competitivo: competição → protocolo → configuração            */
  /* ------------------------------------------------------------ */

  // Pré-seleção pela URL (?modo=competitivo&competicao=obr&modalidade=artistic&protocolo=…).
  const [modalityRef, setModalityRef] = useState<ModalityRef | null>(() => {
    const m = getModality(searchParams.get("competicao"), searchParams.get("modalidade"));
    return m ? { competition: searchParams.get("competicao")!, modality: m.id } : null;
  });
  const [protocolId, setProtocolId] = useState(() => {
    const p = getProtocol(searchParams.get("protocolo"));
    return p && p.status === "available" ? p.id : "";
  });
  const [protocolSettings, setProtocolSettings] = useState<DraftSettings>(() => {
    const p = getProtocol(searchParams.get("protocolo"));
    return p && !p.legacy ? initialSettings(p) : {};
  });
  const [protocolGoals, setProtocolGoals] = useState<DraftGoal[]>([]);
  const [protocolSources, setProtocolSources] = useState<SourceRef[]>([]);
  const [compareGroups, setCompareGroups] = useState<DraftCompareGroup[]>(() => initialCompareGroups());
  const [objective, setObjective] = useState("");
  const [conditions, setConditions] = useState("");

  // Ligas da conta → acesso por modalidade (participando ou acompanhando). Uma
  // pré-seleção pela URL de liga que a conta não tem (ou de protocolo bloqueado)
  // é ignorada assim que as ligas chegam.
  const access = useMemo(
    () =>
      accessFromLeagues(
        t.competitions.map((c) => ({ code: c.code ?? null, name: c.name, relationType: c.relationType ?? "interessado" })),
      ),
    [t.competitions],
  );
  const shownModalityRef =
    modalityRef && (!t.competitionsLoaded || access[modalityKey(modalityRef)]) ? modalityRef : null;
  const modalityAccess = shownModalityRef ? access[modalityKey(shownModalityRef)] : undefined;
  const modality = shownModalityRef ? getModality(shownModalityRef.competition, shownModalityRef.modality) : null;
  // Estudo técnico aberto a partir de uma falha de um teste competitivo.
  const originTestId = /^[0-9a-f-]{36}$/i.test(searchParams.get("origem") ?? "") ? searchParams.get("origem") : null;
  /** Caderno do QuickBrick de onde o teste nasceu: os dois ficam ligados. */
  const notebookId = /^[0-9a-f-]{36}$/i.test(searchParams.get("caderno") ?? "") ? searchParams.get("caderno") : null;
  const linkToNotebook = async (testId: string) => {
    if (notebookId) await connectResources({ sourceKind: "quickbrick", sourceId: notebookId, targetKind: "test", targetId: testId, relation: "origina" }).catch(() => undefined);
  };
  const originFailure = searchParams.get("falha")?.slice(0, 120) ?? null;
  const requestedProtocol = protocolId ? getProtocol(protocolId) : null;
  const protocolLocked = Boolean(
    requestedProtocol &&
      t.mode === "runs" &&
      t.competitionsLoaded &&
      (!shownModalityRef || !protocolAllowed(requestedProtocol, modalityAccess)),
  );
  const protocol = protocolLocked ? null : requestedProtocol;
  const legacyFlow = protocol?.legacy ?? null;

  useEffect(() => {
    const modo = searchParams.get("modo");
    if (modo === "calibrabot" || modo === "custom") t.setMode(modo);
    // Só na montagem: a URL é um ponto de partida, não um estado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Link direto para um teste da biblioteca da liga (ex.: falha "gap" no Competitivo
  // → biblioteca OBR Resgate, teste "Gap e perda de linha"). Espera as ligas carregarem.
  const libraryLink = useRef(false);
  useEffect(() => {
    if (libraryLink.current || searchParams.get("modo") !== "calibrabot") return;
    const wanted = searchParams.get("biblioteca");
    if (!wanted || !t.libraries.some((l) => l.id === wanted)) return;
    libraryLink.current = true;
    const preset = searchParams.get("teste");
    t.setCalibraMode("biblioteca");
    t.selectLibrary(wanted);
    if (preset && getLibraryPreset(wanted, preset)) t.selectLibPreset(preset, wanted);
  }, [t, searchParams]);


  // Fluxos legados usam a liga cadastrada do usuário (competição do RunsSection).
  const matchingLeagues = useMemo(
    () =>
      modalityRef
        ? t.competitions.filter((c) =>
            modalitiesForLeague({ code: c.code ?? "", name: c.name }).some(
              (m) => modalityKey({ competition: m.competition.id, modality: m.modality.id }) === modalityKey(modalityRef),
            ),
          )
        : [],
    [t.competitions, modalityRef],
  );

  useEffect(() => {
    if (!legacyFlow || t.mode !== "runs") return;
    const current = matchingLeagues.find((c) => c.id === t.competition);
    if (!current && matchingLeagues[0]) {
      t.setCompetition(matchingLeagues[0].id);
      return;
    }
    if (current && legacyFlow.runMode && t.runMode !== legacyFlow.runMode) t.setRunMode(legacyFlow.runMode);
  }, [legacyFlow, matchingLeagues, t]);

  function chooseModality(ref: ModalityRef) {
    setSaveError(null);
    if (modalityKey(ref) === modalityKey(modalityRef)) return;
    setModalityRef(ref);
    setProtocolId("");
    t.setCompetition("");
  }

  function chooseProtocol(id: string) {
    setSaveError(null);
    const next = getProtocol(id);
    if (!next) return;
    setProtocolId(id);
    setProtocolSettings(next.legacy ? {} : initialSettings(next));
    setProtocolGoals([]);
    setProtocolSources([]);
    setCompareGroups(initialCompareGroups());
    if (!testName.trim()) {
      const date = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
      setTestName(`${next.name} · ${date}`);
    }
  }

  /** Modelo pronto ou cópia de outro teste: troca os parâmetros e as descrições. */
  function applyCustomDrafts(drafts: CustomDraftParam[]) {
    const created = t.replaceCustomParams(
      drafts.map(({ required: _r, description: _d, ...param }) => param),
    );
    setCustomMeta(
      Object.fromEntries(
        created.map((param, i) => [
          param.id,
          { required: drafts[i]?.required ?? false, description: drafts[i]?.description ?? "" },
        ]),
      ),
    );
  }

  function updateCustomMeta(id: string, patch: Partial<CustomParamMeta>) {
    setCustomMeta((prev) => ({
      ...prev,
      [id]: {
        required: prev[id]?.required ?? false,
        description: prev[id]?.description ?? "",
        ...patch,
      },
    }));
  }

  /* ------------------------------------------------------------ */
  /* O que falta para criar o teste                                */
  /* ------------------------------------------------------------ */

  const configMissing: string[] = (() => {
    if (t.mode === "runs") {
      if (!modality) return ["Escolha a competição"];
      if (!protocol) return ["Escolha o protocolo"];
      if (!legacyFlow) {
        try {
          parseSettings(protocol, serializeSettings(protocolSettings));
          parseGoals(protocol, serializeGoals(protocolGoals));
          if (protocol.compares) parseCompareGroups(serializeCompareGroups(compareGroups));
          return [];
        } catch (err) {
          return [err instanceof Error ? err.message : "Revise a configuração"];
        }
      }
      if (matchingLeagues.length === 0) return [`Adicione ${modality.name} em Ligas e Competições`];
      if (!t.competition) return ["Escolha a competição"];
      // OBR: a rodada não tem missões; a arena é opcional.
      if (t.isObr) return [];
      if (t.needsSeasonPick && !t.season) return ["Escolha a temporada"];
      if (t.loadingMissions) return ["Aguarde as missões carregarem"];
      if (t.missionsError) return ["Não foi possível carregar as missões"];
      const chosen = t.orderedSelected.filter(
        (m) => !t.requiredMissionIds.includes(m.id),
      );
      if (chosen.length === 0)
        return ["Adicione ao menos uma missão à saída"];
      return [];
    }

    if (t.mode === "calibrabot") {
      if (t.calibraMode === "motores") {
        if (t.motors.length === 0) return ["Adicione ao menos um motor"];
        if (t.motorTestType === "duplas" && t.motors.length < 2)
          return ["Duplas precisam de 2 motores ou mais"];
        return [];
      }
      if (t.calibraMode === "biblioteca") {
        if (!t.library) return ["Escolha a biblioteca da liga"];
        if (!t.libPreset) return ["Escolha um teste da biblioteca"];
        return t.libParams.length === 0 ? ["Marque ao menos uma medição"] : [];
      }
      if (t.calibraMode === "giroscópio") {
        return t.giroAnalysis.length === 0
          ? ["Marque ao menos um indicador"]
          : [];
      }
      return t.pidParams.length === 0
        ? ["Marque ao menos um parâmetro do PID"]
        : [];
    }

    if (t.customParams.length === 0) return ["Adicione ao menos um parâmetro"];
    if (t.customParams.some((p) => !p.name.trim()))
      return ["Dê nome a todos os parâmetros"];
    const names = t.customParams.map((p) => p.name.trim().toLowerCase());
    if (new Set(names).size !== names.length)
      return ["Use nomes diferentes nos parâmetros"];
    const shortList = t.customParams.find(
      (p) => p.type === "select" && new Set((p.options ?? []).map((o) => o.trim().toLowerCase()).filter(Boolean)).size < 2,
    );
    if (shortList) return [`Dê pelo menos 2 opções à lista "${shortList.name}"`];
    const badRange = t.customParams.find((p) => p.type === "number" && (p.min ?? 0) > (p.max ?? 100));
    if (badRange) return [`Em "${badRange.name}", o mínimo é maior que o máximo`];
    return [];
  })();

  const nameMissing = testName.trim() ? [] : ["Dê um nome ao teste"];
  const missing = [...nameMissing, ...configMissing];
  const canCreateTest = missing.length === 0;

  /* ------------------------------------------------------------ */
  /* Payload e envio (mesma lógica de antes)                       */
  /* ------------------------------------------------------------ */

  function buildPayload(): CreateTestInput | null {
    const base = {
      name: testName.trim(),
      description: testDescription.trim() || undefined,
      folderId,
    };

    if (t.mode === "runs") {
      return {
        ...base,
        mode: "runs",
        competitionId: t.competition,
        competitionName: t.selectedCompetition?.name ?? null,
        season: t.season || null,
        runMode: t.runMode || null,
        competitionCode: t.selectedCompetition?.code ?? null,
        ...(t.isFutureEdition
          ? { edition: "future-edition", matchDuration: t.matchDuration }
          : {}),
        ...(t.isObr
          ? { edition: "obr-resgate", missionOrder: [], answers: {}, arena: t.arena ?? undefined }
          : {}),
        missionOrder: t.orderedSelected.map((m) => m.id),
        answers: t.answers,
      };
    }

    if (t.mode === "calibrabot") {
      if (t.calibraMode === "motores") {
        return {
          ...base,
          mode: "calibrabot",
          calibraMode: "motores",
          motores: t.motors,
          motorTestType: t.motorTestType,
        };
      }
      if (t.calibraMode === "biblioteca") {
        return {
          ...base,
          mode: "calibrabot",
          calibraMode: "biblioteca",
          biblioteca: t.library,
          libPreset: t.libPreset,
          libParams: t.libParams,
        };
      }
      if (t.calibraMode === "giroscópio") {
        return {
          ...base,
          mode: "calibrabot",
          calibraMode: "giroscópio",
          giroAngle: t.giroAngle,
          giroAnalysis: t.giroAnalysis,
        };
      }
      return {
        ...base,
        mode: "calibrabot",
        calibraMode: "pid",
        pidDistance: t.pidDistance,
        pidParams: t.pidParams,
      };
    }

    return {
      ...base,
      mode: "custom",
      params: t.customParams.map((p) => ({
        id: p.id,
        name: p.name,
        type: p.type,
        min: p.min,
        max: p.max,
        unit: p.unit,
        target: p.target,
        lowerIsBetter: p.lowerIsBetter,
        options: p.options,
        required: customMeta[p.id]?.required ?? false,
        description: customMeta[p.id]?.description ?? "",
      })),
    };
  }

  function handleSave() {
    setSaveError(null);

    if (!canCreateTest) {
      setSaveError(missing[0]);
      return;
    }

    if (t.mode === "runs" && protocol && !legacyFlow) {
      startSaving(async () => {
        try {
          const created = unwrapAction(
            await createProtocolTest({
              name: testName.trim(),
              description: testDescription.trim() || undefined,
              folderId,
              protocolId: protocol.id,
              settings: serializeSettings(protocolSettings),
              goals: serializeGoals(protocolGoals),
              objective,
              conditions,
              sources: protocolSources,
              compare: protocol.compares ? serializeCompareGroups(compareGroups) : undefined,
            }),
          );
          await linkToNotebook(created.id);
        addToast(`Teste "${created.name}" criado.`, "success");
          router.push(`/dashboard/labtest/${created.id}`);
        } catch (err) {
          const message = err instanceof Error ? err.message : "Erro ao salvar o teste.";
          addToast(message, "error");
          setSaveError(message);
        }
      });
      return;
    }

    const payload = buildPayload();
    if (!payload) return;

    startSaving(async () => {
      try {
        const created = unwrapAction(await createTest(payload));
        // Estudo aberto a partir de uma falha do Competitivo: fica ligado a ele.
        if (originTestId && created.mode !== "runs") {
          await linkStudyToTest({ fromTestId: originTestId, toTestId: created.id, failure: originFailure }).catch(() => undefined);
        }
        await linkToNotebook(created.id);
        addToast(`Teste "${created.name}" criado.`, "success");
        router.push(`/dashboard/labtest/${created.id}`);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Erro ao salvar o teste.";
        addToast(message, "error");
        setSaveError(message);
      }
    });
  }

  // ⌘/Ctrl + Enter cria o teste de qualquer campo.
  useHotkey("Enter", () => !isSaving && handleSave(), { mod: true });

  /* ------------------------------------------------------------ */
  /* Resumo                                                        */
  /* ------------------------------------------------------------ */

  const typeLabel = TYPES.find((x) => x.value === t.mode)?.label ?? "";

  const configSummary: string | null = (() => {
    if (t.mode === "runs") {
      if (!modality) return null;
      if (!protocol) return modality.name;
      if (!legacyFlow) return `${modality.name} · ${protocol.name}`;
      if (!t.selectedCompetition) return `${modality.name} · ${protocol.name}`;
      if (t.isObr) {
        return `${t.selectedCompetition.name} · rodada de resgate · ${t.arena ? `arena “${t.arena.name}”` : "sem arena"}`;
      }
      if (t.isFutureEdition) {
        const m = Math.floor(t.matchDuration / 60);
        const sec = String(t.matchDuration % 60).padStart(2, "0");
        return `${t.selectedCompetition.name} · partida de ${m}:${sec} · ${plural(t.orderedSelected.length, "missão", "missões")}`;
      }
      const parts = [t.selectedCompetition.name, protocol.name];
      if (t.season) {
        parts.push(
          t.seasonOptions.find((s) => s.value === t.season)?.label ?? t.season,
        );
      }
      parts.push(plural(t.orderedSelected.length, "missão", "missões"));
      return parts.join(" · ");
    }
    if (t.mode === "calibrabot") {
      const mode =
        CALIBRA_OPTIONS.find((o) => o.value === t.calibraMode)?.label ?? "";
      if (t.calibraMode === "motores") {
        const extra =
          t.motorTestType === "duplas"
            ? plural(t.motorPairs().length, "dupla", "duplas")
            : "individual";
        return `${mode} · ${plural(t.motors.length, "motor", "motores")} · ${extra}`;
      }
      if (t.calibraMode === "biblioteca") {
        const lib = getLibrary(t.library);
        const preset = getLibraryPreset(t.library, t.libPreset);
        return `${lib?.nome ?? "Biblioteca da liga"} · ${preset?.label ?? "escolha um teste"} · ${plural(t.libParams.length, "medição", "medições")}`;
      }
      if (t.calibraMode === "giroscópio") {
        return `${mode} · ${t.giroAngle}° · ${plural(t.giroAnalysis.length, "indicador", "indicadores")}`;
      }
      return `${mode} · ${t.pidDistance} cm · ${plural(t.pidParams.length, "parâmetro", "parâmetros")}`;
    }
    return plural(t.customParams.length, "parâmetro", "parâmetros");
  })();

  const submitButton = (className = "") => (
    <ToolButton
      variant="primary"
      size="md"
      onClick={handleSave}
      className={className}
      disabled={isSaving}
      aria-disabled={!canCreateTest}
      aria-keyshortcuts="Control+Enter Meta+Enter"
      icon={isSaving ? <Loader2 className="animate-spin" /> : <Check />}
    >
      {isSaving ? "Criando…" : "Criar teste"}
    </ToolButton>
  );

  return (
    <div
      className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 md:px-8 lg:pb-12"
    >
      {/* Cabeçalho */}
      <Link href="/dashboard/labtest" className={`${kit.btn} ${kit.xs} ${kit.ghost} text-base-content/60`}>
        <ArrowLeft />
        LabTest
      </Link>

      <header className="mt-4 mb-8 motion-safe:animate-rise">
        <p className="font-mono text-xs tracking-[0.2em] text-base-content/45">
          / NOVO TESTE
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">
          Criar{" "}
          <Highlight variant="block" tone="accent">
            teste
          </Highlight>
        </h1>
        <p className="mt-2 max-w-xl text-sm text-base-content/60">
          Três passos: dê um nome, escolha o tipo e configure. Depois é só{" "}
          <Highlight variant="marker">executar e comparar</Highlight> os resultados.
          <span className="mt-1 block text-xs text-base-content/50">
            Pronto? <Kbd>{modKey}</Kbd> + <Kbd>Enter</Kbd> cria o teste de qualquer campo.
          </span>
        </p>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex flex-col gap-8">
        {/* Passos */}
        {originTestId && t.mode !== "runs" && (
          <InlineAlert type="info" title="Estudo ligado a um teste competitivo">
            {originFailure ? `Investigando: ${originFailure}. ` : ""}Ao criar, este estudo fica vinculado ao teste de origem para comparar
            antes e depois da correção.
          </InlineAlert>
        )}

        <ol className="rounded-lg border border-base-300 bg-base-100 p-5 sm:p-8">
          <Step n={1} title="Modo" hint="O que você quer testar?" done>
            <div
              role="radiogroup"
              aria-label="Modo do teste"
              className="grid gap-2 sm:grid-cols-3"
            >
              {TYPES.map(({ value, label, description, icon: Icon }) => {
                const active = t.mode === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setSaveError(null);
                      t.setMode(value);
                    }}
                    className={`relative flex cursor-pointer flex-col items-start gap-2 rounded-lg border p-4 text-left transition-[border-color,background-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-out)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      active
                        ? "border-primary bg-primary/5 ring-2 ring-primary/15"
                        : "border-base-300 hover:border-base-content/25"
                    }`}
                  >
                    <Icon
                      className={`size-5 ${active ? "text-primary" : "text-base-content/45"}`}
                    />
                    <span className="text-sm font-semibold">{label}</span>
                    <span className="text-xs leading-5 text-base-content/55">
                      {description}
                    </span>
                    {active && (
                      <span className="absolute right-3 top-3 motion-safe:animate-pop">
                        <ToolBadge tone="primary">
                          <Check className="size-3" /> Escolhido
                        </ToolBadge>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </Step>

          {t.mode === "runs" && (
            <Step n={2} title="Competição" hint="Só as ligas ativas na sua conta. Quem participa da liga vê todos os protocolos." done={Boolean(modality)}>
              <CompetitionPicker value={shownModalityRef} onChange={chooseModality} access={access} loading={!t.competitionsLoaded} />
            </Step>
          )}

          {t.mode === "runs" && modality && (
            <Step n={3} title="Protocolo" hint="Cada protocolo é um tipo de experimento, com os próprios indicadores." done={Boolean(protocol)}>
              <ProtocolPicker modality={modality} value={protocolId} onChange={chooseProtocol} access={modalityAccess ?? "follower"} />
            </Step>
          )}

          {(t.mode !== "runs" || protocol) && (
            <Step
              n={t.mode === "runs" ? 4 : 2}
              title="Configuração"
              hint={
                t.mode === "runs"
                  ? legacyFlow
                    ? t.isObr
                      ? "Dê um nome e, se quiser, escolha a arena para marcar as falhas."
                      : "Dê um nome e monte a estratégia com as missões da temporada."
                    : "Só o nome e o que estiver marcado com * são obrigatórios."
                  : t.mode === "calibrabot"
                    ? "Dê um nome, escolha o que calibrar e o que medir."
                    : "Dê um nome e crie os campos preenchidos em cada execução."
              }
              done={nameMissing.length === 0 && configMissing.length === 0}
              last
            >
              <div className="flex flex-col gap-6">
                <TestDetailsSection
                  testName={testName}
                  testDescription={testDescription}
                  setTestName={setTestName}
                  setTestDescription={setTestDescription}
                />

                {t.mode === "runs" && protocol && !legacyFlow && (
                  <ProtocolSetupForm
                    protocol={protocol}
                    settings={protocolSettings}
                    onSettings={setProtocolSettings}
                    goals={protocolGoals}
                    onGoals={setProtocolGoals}
                    objective={objective}
                    onObjective={setObjective}
                    conditions={conditions}
                    onConditions={setConditions}
                    sources={protocolSources}
                    onSources={setProtocolSources}
                    compareGroups={compareGroups}
                    onCompareGroups={setCompareGroups}
                  />
                )}

                {t.mode === "runs" && legacyFlow && modality && matchingLeagues.length === 0 && (
                  <InlineAlert
                    type="info"
                    title={`${modality.name} não está nas suas ligas`}
                    action={
                      <Link href="/dashboard/settings?tab=ligas" className={`${kit.btn} ${kit.xs}`}>
                        Ligas e Competições
                      </Link>
                    }
                  >
                    Este protocolo usa as missões e regras da sua liga cadastrada. Adicione a competição para continuar.
                  </InlineAlert>
                )}

                {t.mode === "runs" && legacyFlow && matchingLeagues.length > 0 && (
                  <RunsSection
                    competitions={matchingLeagues}
                    competition={t.competition}
                    setCompetition={t.setCompetition}
                    selectedCompetition={t.selectedCompetition}
                    selectedCompetitionConfig={t.selectedCompetitionConfig}
                    runModes={t.runModes.filter((m) => !legacyFlow?.runMode || m.value === legacyFlow.runMode)}
                    runMode={t.runMode}
                    requiredMissionIds={t.requiredMissionIds}
                    setRunMode={(v) => {
                      setSaveError(null);
                      t.setRunMode(v);
                    }}
                    isFullRun={t.isFullRun}
                    missionEndpoint={t.missionEndpoint}
                    loadingMissions={t.loadingMissions}
                    missionsError={t.missionsError}
                    needsSeasonPick={t.needsSeasonPick}
                    season={t.season}
                    setSeason={t.setSeason}
                    seasonOptions={t.seasonOptions}
                    readyToFetchMissions={t.readyToFetchMissions}
                    missions={t.missions}
                    availableMissions={t.availableMissions}
                    orderedSelected={t.orderedSelected}
                    answers={t.answers}
                    toggleMission={t.toggleMission}
                    moveMission={t.moveMission}
                    updateAnswerValue={t.updateAnswerValue}
                    updateSubAnswer={t.updateSubAnswer}
                    updateObjectiveAnswer={t.updateObjectiveAnswer}
                    matchDuration={t.matchDuration}
                    setMatchDuration={t.setMatchDuration}
                    isObr={t.isObr}
                    arena={t.arena}
                    setArena={t.setArena}
                  />
                )}

    {t.mode === "calibrabot" && (
              <CalibrabotSection
                calibraMode={t.calibraMode}
                setCalibraMode={t.setCalibraMode}
                motorInput={t.motorInput}
                setMotorInput={t.setMotorInput}
                addMotor={t.addMotor}
                removeMotor={t.removeMotor}
                motors={t.motors}
                motorTestType={t.motorTestType}
                setMotorTestType={t.setMotorTestType}
                motorPairs={t.motorPairs}
                giroAngle={t.giroAngle}
                setGiroAngle={t.setGiroAngle}
                giroAnalysis={t.giroAnalysis}
                toggleGiroAnalysis={t.toggleGiroAnalysis}
                pidDistance={t.pidDistance}
                setPidDistance={t.setPidDistance}
                pidParams={t.pidParams}
                togglePidParam={t.togglePidParam}
                libraries={t.libraries}
                library={t.library}
                selectLibrary={t.selectLibrary}
                libPreset={t.libPreset}
                selectLibPreset={t.selectLibPreset}
                libParams={t.libParams}
                toggleLibParam={t.toggleLibParam}
              />
            )}

    {t.mode === "custom" && (
              <CustomSection
                customParams={t.customParams}
                addCustomParam={t.addCustomParam}
                updateCustomParam={t.updateCustomParam}
                removeCustomParam={t.removeCustomParam}
                moveCustomParam={t.moveCustomParam}
                applyCustomDrafts={applyCustomDrafts}
                customMeta={customMeta}
                updateCustomMeta={updateCustomMeta}
              />
            )}
              </div>
            </Step>
          )}
        </ol>
        </div>

        {/* Resumo (desktop) */}
        <aside className="hidden motion-safe:animate-rise lg:sticky lg:top-24 lg:block" style={{ animationDelay: "120ms" }}>
          <Panel
            title="Resumo"
            footer={
              <div className="flex w-full flex-col gap-2">
                {submitButton("w-full")}
                <p className="text-center text-[11px] text-base-content/50">
                  <Kbd>{modKey}</Kbd> + <Kbd>Enter</Kbd>
                </p>
              </div>
            }
          >
            <FactList
              className="[&>div]:py-2 [&_dd]:max-w-[60%] [&_dd]:break-words [&_dd]:text-[13px]"
              items={[
                { label: "Nome", value: testName.trim() || <span className="font-normal text-base-content/35">—</span> },
                { label: "Tipo", value: typeLabel },
                { label: "Config.", value: configSummary ?? <span className="font-normal text-base-content/35">—</span> },
              ]}
            />

            <div className="mt-3">
              {missing.length > 0 ? (
                <ul className="space-y-1.5 text-[13px]" aria-label="O que falta">
                  {missing.map((m) => (
                    <li key={m} className="flex items-start gap-2 text-base-content/60">
                      <Circle className="mt-0.5 size-3.5 shrink-0" />
                      {m}
                    </li>
                  ))}
                </ul>
              ) : (
                <InlineAlert type="success">Tudo pronto para criar.</InlineAlert>
              )}
            </div>

            {saveError && (
              <InlineAlert type="error" className="mt-3" onClose={() => setSaveError(null)}>
                {saveError}
              </InlineAlert>
            )}
          </Panel>
        </aside>
      </div>

      {/* Barra fixa (celular / tablet) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-base-300 bg-base-100/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <p
            className={`min-w-0 flex-1 truncate text-sm ${
              saveError
                ? "text-error"
                : canCreateTest
                  ? "text-success"
                  : "text-base-content/60"
            }`}
            aria-live="polite"
          >
            {saveError ??
              (canCreateTest ? "Tudo pronto." : `Falta: ${missing[0]}`)}
          </p>
          {submitButton("shrink-0")}
        </div>
      </div>
    </div>
  );
}

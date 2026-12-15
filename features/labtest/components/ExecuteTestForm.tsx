"use client";

// ---------------------------------------------------------------------------
// Registro de execuções de um teste (/dashboard/labtest/[id]/execute).
// Uma ou mais execuções podem ser preenchidas de uma vez; cada uma vira uma
// linha em test_executions. Funciona para todos os modos:
//  - Runs (FLL): pontua cada missão com o mesmo motor do pontuador público
//    (resposta = índice da opção), mais discos de precisão. Na "Run completa"
//    a inspeção de equipamentos e os discos também somam no placar.
//  - Calibrabot · Motores: rotação/tempo por motor (ou por dupla escolhida).
//  - Calibrabot · Giroscópio / PID e Personalizado: campos do config,
//    com obrigatórios e limites mínimo/máximo.
// O modo "Round 2:30" tem tela própria (FllRoundExecution).
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import {
  IconButton,
  InlineAlert,
  Panel,
  Segmented,
  ToolBadge,
  ToolButton,
} from "@/components/stage/tool/Tool";
import { Highlight, Kbd } from "@/components/stage/core/Typography";
import { useHotkey, useModKey } from "@/features/labtest/hooks/useHotkey";

import type { FieldDefinition, FieldValue } from "@/features/labtest/types";
import { getModeMeta } from "@/features/labtest/lib/catalog";
import { loadSeasonMissions } from "@/lib/data/missions-client";
import { getSubMissionKey } from "@/features/labtest/lib/fll";
import {
  computeMissionBreakdown,
  computePoints,
} from "@/features/scoring/lib/scores";
import { MissionCard } from "@/features/scoring/components/MissionCard";
import { createTestExecution } from "@/features/labtest/actions/labtest";
import { useExecutionOperator } from "@/features/labtest/components/execution-operator";
import { updateLabTestStatus } from "@/features/labtest/actions/create";
import {
  FLL_INSPECTION_ID,
  FLL_PRECISION_ID,
} from "@/features/labtest/lib/fll-run-score";
import { FieldValueInput } from "./FieldValueInput";
import { computeCalc, describeCalc } from "@/features/labtest/lib/calc";
import { LabTestModels } from "./LabTestModels";

import { unwrapAction } from "@/lib/action-result";
interface ExecuteTestFormProps {
  testId: string;
  mode: string;
  season?: string | null;
  testName: string;
  fields: FieldDefinition[];
  nextExecutionNumber: number;
  isMotorPairs?: boolean;
  config?: Record<string, unknown> | null;
}

type Value = FieldValue["value"];

interface Draft {
  id: number;
  pair: string;
  values: Record<string, Value>;
  responses: Record<string, Record<number, number>>;
  discs: number;
  /** Run completa: inspeção de equipamentos (0 = Não, 1 = Sim). */
  inspection?: number;
  notes: string;
}

const DISCS = 6;
let nextDraftId = 1;

const isFilled = (v: Value | undefined) =>
  v !== null && v !== undefined && !(typeof v === "string" && !v.trim());

/** Agrupa campos de motor (base__rotacao, base__tempo) por motor/dupla. */
function groupMotorFields(fields: FieldDefinition[]) {
  const groups = new Map<string, FieldDefinition[]>();
  for (const f of fields) {
    const base = f.fieldKey.replace(/__(rotacao|tempo)$/, "");
    groups.set(base, [...(groups.get(base) ?? []), f]);
  }
  return [...groups.entries()].map(([base, list]) => ({
    base,
    title: list[0]?.label.split(" · ")[0] ?? base,
    fields: list,
  }));
}

function contextLine(
  mode: string,
  season: string | null | undefined,
  config: Record<string, unknown> | null | undefined,
  fieldCount: number,
) {
  const c = config ?? {};
  if (mode === "runs") {
    const parts = [season ? season.toUpperCase() : null];
    if (c.runMode === "run-completa") parts.push("Round completo");
    parts.push(`${fieldCount} ${fieldCount === 1 ? "missão" : "missões"}`);
    return parts.filter(Boolean).join(" · ");
  }
  if (c.tipo === "motores")
    return `Motores · ${c.modo === "duplas" ? "duplas" : "individual"}`;
  if (c.tipo === "giroscopio")
    return `Giroscópio · ângulo alvo ${c.anguloAlvo ?? "?"}°`;
  if (c.tipo === "biblioteca")
    return `${typeof c.bibliotecaNome === "string" ? c.bibliotecaNome : "Biblioteca"} · ${typeof c.presetNome === "string" ? c.presetNome : "teste"}`;
  if (c.tipo === "obr")
    return `OBR Resgate · ${typeof c.presetNome === "string" ? c.presetNome : "teste"}`;
  if (c.tipo === "kit-ia")
    return `Kit Ciência e IA · ${typeof c.presetNome === "string" ? c.presetNome : "teste"}`;
  if (c.tipo === "pid")
    return `PID · distância alvo ${c.distanciaAlvo ?? "?"} cm`;
  return `${fieldCount} ${fieldCount === 1 ? "parâmetro" : "parâmetros"}`;
}

export default function ExecuteTestForm({
  testId,
  mode,
  season,
  testName,
  fields,
  nextExecutionNumber,
  isMotorPairs = false,
  config,
}: ExecuteTestFormProps) {
  const operatorId = useExecutionOperator();
  const router = useRouter();
  const modeLabel = getModeMeta(mode).label;
  const isFllRuns = mode === "runs" && Boolean(season);
  const isMotor = config?.tipo === "motores";
  // Run completa: placar oficial (missões + inspeção + discos de precisão).
  const isFullRun = isFllRuns && config?.runMode === "run-completa";

  /* ------------------------- catálogo FLL (runs) ------------------------- */
  const [catalog, setCatalog] = useState<Mission[] | null>(null);
  const [catalogError, setCatalogError] = useState(false);

  useEffect(() => {
    if (!isFllRuns) return;
    let active = true;
    loadSeasonMissions<Mission>(season ?? "")
      .then((list) => {
        if (!active) return;
        if (!list.length) throw new Error();
        setCatalog(list);
      })
      .catch(() => active && setCatalogError(true));
    return () => {
      active = false;
    };
  }, [isFllRuns, season]);

  const fllMissions = useMemo(
    () =>
      fields
        .filter(
          (f) =>
            !isFullRun ||
            (f.fieldKey !== FLL_INSPECTION_ID && f.fieldKey !== FLL_PRECISION_ID),
        )
        .map((f) => catalog?.find((m) => m.id === f.fieldKey))
        .filter((m): m is Mission => Boolean(m)),
    [fields, catalog, isFullRun],
  );
  const inspectionMission = isFullRun
    ? catalog?.find((m) => m.id === FLL_INSPECTION_ID)
    : undefined;
  const precisionMission = isFullRun
    ? catalog?.find((m) => m.id === FLL_PRECISION_ID)
    : undefined;

  /* ------------------------------ duplas ------------------------------ */
  const pairOptions = useMemo(
    () => (isMotorPairs ? groupMotorFields(fields) : []),
    [isMotorPairs, fields],
  );

  /* ------------------------------ rascunhos ------------------------------ */
  const makeDraft = (): Draft => ({
    id: nextDraftId++,
    pair: pairOptions[0]?.base ?? "",
    values: {},
    responses: {},
    discs: DISCS,
    notes: "",
  });

  const [drafts, setDrafts] = useState<Draft[]>(() => [makeDraft()]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const patchDraft = (id: number, patch: (d: Draft) => Partial<Draft>) =>
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch(d) } : d)),
    );

  const fieldsFor = (d: Draft) =>
    pairOptions.length
      ? (pairOptions.find((p) => p.base === d.pair)?.fields ?? [])
      : fields;

  /** Problemas que impedem salvar um rascunho (lista vazia = ok). */
  const problemsOf = (d: Draft): { message: string; keys: string[] }[] => {
    if (isFllRuns) {
      if (catalogError || !catalog)
        return [{ message: "Missões não carregadas", keys: [] }];
      if (inspectionMission && d.inspection === undefined)
        return [{ message: "Responda a inspeção de equipamentos", keys: [] }];
      return [];
    }
    // Campos calculados não são digitados.
    const list = fieldsFor(d).filter((f) => !f.calc);
    const out: { message: string; keys: string[] }[] = [];
    if (!list.some((f) => isFilled(d.values[f.fieldKey]))) {
      out.push({ message: "Preencha ao menos um campo", keys: [] });
    }
    const missing = list.filter(
      (f) => f.required && !isFilled(d.values[f.fieldKey]),
    );
    if (missing.length) {
      out.push({
        message: `Obrigatório: ${missing.map((f) => f.label).join(", ")}`,
        keys: missing.map((f) => f.fieldKey),
      });
    }
    const outOfRange = list.filter((f) => {
      const v = d.values[f.fieldKey];
      if (typeof v !== "number") return false;
      return (f.min != null && v < f.min) || (f.max != null && v > f.max);
    });
    for (const f of outOfRange) {
      out.push({
        message: `${f.label} deve ficar entre ${f.min ?? "−∞"} e ${f.max ?? "∞"}`,
        keys: [f.fieldKey],
      });
    }
    return out;
  };

  // GP (Gracious Professionalism) não soma no placar do robô.
  const missionPoints = (d: Draft) =>
    fllMissions
      .filter((m) => m.id !== "GP")
      .reduce(
        (sum, m) => sum + computeMissionBreakdown(m, d.responses[m.id]).total,
        0,
      );
  const inspectionPoints = (d: Draft) =>
    inspectionMission
      ? computePoints(inspectionMission.type, inspectionMission.points, d.inspection)
      : 0;
  const precisionPoints = (d: Draft) =>
    precisionMission
      ? computePoints(precisionMission.type, precisionMission.points, d.discs)
      : 0;
  const fllPoints = (d: Draft) =>
    missionPoints(d) + inspectionPoints(d) + precisionPoints(d);

  const inputFields = (d: Draft) => fieldsFor(d).filter((f) => !f.calc);
  const filledCount = (d: Draft) =>
    inputFields(d).filter((f) => isFilled(d.values[f.fieldKey])).length;

  const allProblems = drafts.map(problemsOf);
  const readyCount = allProblems.filter((p) => p.length === 0).length;

  /* -------------------------------- salvar -------------------------------- */
  const buildResults = (d: Draft): Record<string, unknown> => {
    if (isFllRuns) {
      const answers: Record<string, unknown> = Object.fromEntries(
          fllMissions.map((mission, order) => {
            const r = d.responses[mission.id] ?? {};
            return [
              mission.id,
              {
                missionId: mission.id,
                order,
                value: r[0] ?? 0,
                subAnswers: Object.fromEntries(
                  (mission["sub-mission"] ?? []).map((sub, i) => [
                    getSubMissionKey(mission, sub, i),
                    r[i + 1] ?? 0,
                  ]),
                ),
                objectiveAnswers: {},
              },
            ];
          }),
        );
      if (inspectionMission && d.inspection !== undefined) {
        answers[FLL_INSPECTION_ID] = {
          missionId: FLL_INSPECTION_ID,
          order: -1,
          value: d.inspection,
          subAnswers: {},
          objectiveAnswers: {},
        };
      }
      return {
        answers,
        missions: fllMissions.map((m) => m.id),
        precisionDiscs: {
          total: DISCS,
          remaining: d.discs,
          used: DISCS - d.discs,
        },
        // Run completa: placar fechado, como no Round 2:30 (sem cronômetro).
        ...(isFullRun
          ? {
              round: {
                total: fllPoints(d),
                missionsTotal: missionPoints(d),
                inspectionPoints: inspectionPoints(d),
                precisionPoints: precisionPoints(d),
              },
            }
          : {}),
      };
    }
    // Só os campos preenchidos (e, em duplas, só os da dupla escolhida).
    // Calculados entram com o valor da fórmula (o servidor recalcula).
    return Object.fromEntries(
      fieldsFor(d).flatMap((f) => {
        if (f.calc) {
          const v = computeCalc(f.calc, d.values);
          return v === null ? [] : [[f.fieldKey, v]];
        }
        return isFilled(d.values[f.fieldKey])
          ? [[f.fieldKey, d.values[f.fieldKey]]]
          : [];
      }),
    );
  };

  const handleSave = async () => {
    setError(null);
    if (allProblems.some((p) => p.length)) {
      setShowErrors(true);
      const idx = allProblems.findIndex((p) => p.length);
      document
        .getElementById(`draft-${drafts[idx].id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      setError(
        drafts.length > 1
          ? `Execução ${idx + 1}: ${allProblems[idx][0].message}.`
          : `${allProblems[idx][0].message}.`,
      );
      return;
    }

    setSubmitting(true);
    let saved = 0;
    try {
      for (const d of drafts) {
        unwrapAction(await createTestExecution({
          testId,
          notes: d.notes.trim() || undefined,
          results: buildResults(d),
          operatorId,
        }));
        saved += 1;
        // Tira da tela o que já foi salvo: tentar de novo não duplica.
        setDrafts((prev) => prev.filter((x) => x.id !== d.id));
        if (nextExecutionNumber === 1 && saved === 1) {
          // Melhor esforço: falhar aqui não impede o lançamento já salvo.
          await updateLabTestStatus({ testId, status: "em_andamento" }).catch(() => undefined);
        }
      }
      router.push(`/dashboard/labtest/${testId}`);
      router.refresh();
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      const msg =
        !raw || /failed to fetch|network/i.test(raw)
          ? "Sem conexão com o servidor. Tente de novo."
          : raw;
      setError(saved ? `${saved} salva(s). As demais falharam: ${msg}` : msg);
      setSubmitting(false);
    }
  };

  /* ------------------------------- atalhos ------------------------------- */
  const modKey = useModKey();
  // ⌘/Ctrl + Enter salva; ⌘/Ctrl + J adiciona outra execução.
  useHotkey("Enter", () => !submitting && drafts.length > 0 && handleSave(), { mod: true, enabled: fields.length > 0 });
  useHotkey("j", () => setDrafts((prev) => [...prev, makeDraft()]), { mod: true, enabled: fields.length > 0 });

  /* --------------------------------- tela --------------------------------- */
  const saveLabel =
    drafts.length > 1 ? `Salvar ${drafts.length} execuções` : "Salvar execução";

  const renderFields = (
    d: Draft,
    list: FieldDefinition[],
    badKeys: Set<string>,
  ) => (
    <div className="grid gap-4 sm:grid-cols-2">
      {list.map((f) => {
        const inputId = `f-${d.id}-${f.fieldKey}`;
        return (
          <div key={f.fieldKey} className="min-w-0">
            <label
              htmlFor={f.type === "boolean" ? undefined : inputId}
              className="mb-1.5 flex items-baseline gap-1.5 text-sm font-medium text-base-content/80"
            >
              {isMotor ? f.label.split(" · ").pop() : f.label}
              {f.required && (
                <span className="text-error" aria-label="obrigatório">
                  *
                </span>
              )}
            </label>
            {f.description && (
              <p className="-mt-1 mb-1.5 text-xs text-base-content/50">
                {f.description}
              </p>
            )}
            {f.calc ? (
              <div className="flex flex-col gap-1">
              <div
                id={inputId}
                className="flex h-9 w-full max-w-56 items-center justify-between rounded-md border border-dashed border-base-300 bg-base-200/40 px-3"
                aria-live="polite"
              >
                <span className="font-mono tabular-nums">
                  {(() => {
                    const v = computeCalc(f.calc, d.values);
                    return v === null
                      ? "—"
                      : `${v}${f.unit ? ` ${f.unit}` : ""}`;
                  })()}
                </span>
                <ToolBadge tone="primary">auto</ToolBadge>
              </div>
              <span className="text-[11px] text-base-content/50">
                Calculado: {describeCalc(f.calc, (k) => fields.find((x) => x.fieldKey === k)?.label ?? k)}
              </span>
              </div>
            ) : (
              <FieldValueInput
                id={inputId}
                field={f}
                value={d.values[f.fieldKey] ?? null}
                invalid={badKeys.has(f.fieldKey)}
                onChange={(v) =>
                  patchDraft(d.id, (x) => ({
                    values: { ...x.values, [f.fieldKey]: v },
                  }))
                }
              />
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="flex flex-col gap-6 pb-28 lg:pb-0">
      {/* Cabeçalho */}
      <header className="motion-safe:animate-rise">
        <div className="flex flex-wrap items-center gap-1">
          <ToolBadge tone="secondary">{modeLabel}</ToolBadge>
          <ToolBadge className="font-mono">Execução #{nextExecutionNumber}</ToolBadge>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          {testName}
        </h1>
        <p className="mt-1 text-sm text-base-content/60">
          {contextLine(mode, season, config, fields.length)}
        </p>
        {fields.length > 0 && (
          <p className="mt-2 hidden text-xs text-base-content/50 sm:block">
            <Kbd>{modKey}</Kbd> + <Kbd>Enter</Kbd> salva · <Kbd>{modKey}</Kbd> + <Kbd>J</Kbd> adiciona outra execução
          </p>
        )}
      </header>

      {fields.length === 0 ? (
        <InlineAlert type="warning" title="Nada para registrar">
          Este teste não tem campos. Confira a configuração dele em <Highlight variant="marker">Editar</Highlight>.
        </InlineAlert>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="flex flex-col gap-5">
            {Array.isArray(config?.comoMedir) && config.comoMedir.length > 0 && (
              <details className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/40 px-4 py-3" open={nextExecutionNumber === 1}>
                <summary className="cursor-pointer text-sm font-semibold">
                  Como medir{typeof config.repeticoes === "number" ? ` · ${config.repeticoes} execuções recomendadas` : ""}
                </summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] text-base-content/70">
                  {(config.comoMedir as unknown[]).filter((x): x is string => typeof x === "string").map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
                {typeof config.bomSinal === "string" && (
                  <p className="mt-2 text-xs text-base-content/60">
                    <span className="font-semibold">Pronto quando:</span> {config.bomSinal}
                  </p>
                )}
              </details>
            )}

            {isFllRuns && catalogError && (
              <InlineAlert type="error" title="Missões não carregadas">
                Não foi possível carregar as missões da temporada. Recarregue a página.
              </InlineAlert>
            )}

            {drafts.map((d, index) => {
              const problems = showErrors ? allProblems[index] : [];
              const badKeys = new Set(problems.flatMap((p) => p.keys));
              const number = nextExecutionNumber + index;
              return (
                <div
                  key={d.id}
                  id={`draft-${d.id}`}
                  className="scroll-mt-24 motion-safe:animate-rise"
                >
                <Panel
                  className={`transition-colors duration-[var(--duration-base)] ${problems.length ? "border-error/50 motion-safe:animate-shake" : ""}`}
                  title={
                    <span className="inline-flex items-center gap-2">
                      <span className="grid size-6 place-items-center rounded-tl-md rounded-br-md bg-primary font-mono text-[11px] font-bold text-primary-content">
                        {String(number).padStart(2, "0")}
                      </span>
                      Execução #{number}
                    </span>
                  }
                  actions={
                    <>
                      {isFllRuns && catalog && (
                        <ToolBadge tone="primary" className="font-mono tabular-nums">
                          {fllPoints(d)} pts
                        </ToolBadge>
                      )}
                      {!isFllRuns && (
                        <ToolBadge className="font-mono">
                          {filledCount(d)}/{inputFields(d).length}
                        </ToolBadge>
                      )}
                      {drafts.length > 1 && (
                        <IconButton
                          label={`Remover execução #${number}`}
                          icon={<Trash2 />}
                          size="xs"
                          className="text-base-content/50 hover:text-error"
                          onClick={() => setDrafts((prev) => prev.filter((x) => x.id !== d.id))}
                        />
                      )}
                    </>
                  }
                >
                  <div className="p-1 sm:p-2">

                  {/* Runs FLL */}
                  {isFllRuns ? (
                    !catalog ? (
                      !catalogError && (
                        <p className="flex items-center gap-2 text-sm text-base-content/55">
                          <span className="loading loading-spinner loading-xs" />
                          Carregando missões…
                        </p>
                      )
                    ) : (
                      <div className="flex flex-col gap-4">
                        <div className="[&_.card]:mb-3 [&_.card]:rounded-tl-2xl [&_.card]:rounded-br-2xl [&_.card]:rounded-tr-md [&_.card]:rounded-bl-md [&_.card]:border-base-300 space-y-4">
                          {fllMissions.map((mission) => (
                            <MissionCard
                              key={mission.id}
                              mission={mission}
                              responses={d.responses[mission.id]}
                              imagesEnabled={false}
                              onSelect={(missionId, i, idx) =>
                                patchDraft(d.id, (x) => ({
                                  responses: {
                                    ...x.responses,
                                    [missionId]: {
                                      ...x.responses[missionId],
                                      [i]: idx,
                                    },
                                  },
                                }))
                              }
                            />
                          ))}
                        </div>
                        {inspectionMission && (
                          <div
                            className={`rounded-tl-2xl rounded-br-2xl border bg-base-100 p-4 ${
                              showErrors && d.inspection === undefined
                                ? "border-error"
                                : "border-base-300"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="flex items-center gap-2 text-sm font-semibold">
                                  Inspeção de equipamentos
                                  <span className="badge badge-error badge-sm">
                                    Obrigatório
                                  </span>
                                </p>
                                <p className="mt-0.5 text-xs text-base-content/55">
                                  {inspectionMission.mission}
                                </p>
                              </div>
                              <span className="shrink-0 font-mono text-xs text-base-content/50">
                                {inspectionPoints(d)} pts
                              </span>
                            </div>
                            <div
                              className="mt-3 flex gap-2"
                              role="radiogroup"
                              aria-label={`Inspeção de equipamentos da execução #${number}`}
                            >
                              {["Não", "Sim"].map((label, idx) => (
                                <button
                                  key={label}
                                  type="button"
                                  role="radio"
                                  aria-checked={d.inspection === idx}
                                  onClick={() =>
                                    patchDraft(d.id, () => ({ inspection: idx }))
                                  }
                                  className={`btn btn-sm min-w-20 ${
                                    d.inspection === idx
                                      ? "btn-primary"
                                      : "btn-outline border-base-300"
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        <LabTestModels
                          total={DISCS}
                          value={d.discs}
                          onChange={(v) =>
                            patchDraft(d.id, () => ({ discs: v }))
                          }
                        />
                        {precisionMission && (
                          <p className="-mt-2 text-right font-mono text-xs text-base-content/50">
                            Discos de precisão: {precisionPoints(d)} pts · Missões:{" "}
                            {missionPoints(d)} pts
                          </p>
                        )}
                      </div>
                    )
                  ) : isMotor ? (
                    /* Motores */
                    <div className="flex flex-col gap-4">
                      {pairOptions.length > 0 && (
                        <div>
                          <p className="mb-1.5 text-sm font-medium text-base-content/80">
                            Dupla testada
                          </p>
                          <Segmented
                            label="Dupla testada"
                            value={d.pair}
                            onChange={(pair) => patchDraft(d.id, () => ({ pair }))}
                            options={pairOptions.map((p) => ({ value: p.base, label: <span className="font-mono">{p.title}</span> }))}
                            className="max-w-full flex-wrap"
                          />
                        </div>
                      )}
                      {groupMotorFields(fieldsFor(d)).map((g) => (
                        <div
                          key={g.base}
                          className="rounded-md border border-base-300 p-3"
                        >
                          <p className="mb-3 font-mono text-xs font-semibold text-base-content/70">
                            {g.title}
                          </p>
                          {renderFields(d, g.fields, badKeys)}
                        </div>
                      ))}
                    </div>
                  ) : (
                    /* Giroscópio, PID e Personalizado */
                    renderFields(d, fieldsFor(d), badKeys)
                  )}

                  <textarea
                    rows={2}
                    placeholder="Observações (opcional)"
                    value={d.notes}
                    onChange={(e) =>
                      patchDraft(d.id, () => ({ notes: e.target.value }))
                    }
                    className="mt-5 w-full resize-none rounded-md border border-base-300 bg-base-100 px-2.5 py-2 text-[13px] transition-colors placeholder:text-base-content/40 hover:border-base-content/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    aria-label={`Observações da execução #${number}`}
                  />

                  {problems.length > 0 && (
                    <InlineAlert type="error" className="mt-3" title="Falta ajustar">
                      <ul className="list-disc space-y-0.5 pl-4">
                        {problems.map((p) => (
                          <li key={p.message}>{p.message}</li>
                        ))}
                      </ul>
                    </InlineAlert>
                  )}
                  </div>
                </Panel>
                </div>
              );
            })}

            <ToolButton
              size="md"
              icon={<Plus />}
              onClick={() => setDrafts((prev) => [...prev, makeDraft()])}
              className="h-12 border-dashed text-base-content/65 hover:border-primary hover:text-primary"
              aria-keyshortcuts="Control+J Meta+J"
            >
              Adicionar outra execução
              <span className="ml-2 hidden text-[11px] font-normal sm:inline">
                <Kbd>{modKey}</Kbd> + <Kbd>J</Kbd>
              </span>
            </ToolButton>
          </div>

          {/* Resumo */}
          <aside className="hidden motion-safe:animate-rise lg:sticky lg:top-24 lg:block" style={{ animationDelay: "100ms" }}>
            <Panel
              title="Resumo"
              actions={
                <ToolBadge tone={readyCount === drafts.length && drafts.length > 0 ? "success" : "ink"}>
                  {readyCount}/{drafts.length} pronta{drafts.length > 1 ? "s" : ""}
                </ToolBadge>
              }
              footer={
                <div className="flex w-full flex-col gap-1.5">
                  <ToolButton
                    variant="primary"
                    size="md"
                    className="w-full"
                    onClick={handleSave}
                    disabled={submitting || drafts.length === 0}
                    icon={submitting ? <Loader2 className="animate-spin" /> : <Save />}
                    aria-keyshortcuts="Control+Enter Meta+Enter"
                  >
                    {submitting ? "Salvando…" : saveLabel}
                  </ToolButton>
                  <ToolButton variant="ghost" size="xs" icon={<X />} className="w-full text-base-content/55" onClick={() => router.back()}>
                    Cancelar
                  </ToolButton>
                </div>
              }
            >
              <ul className="space-y-2 text-[13px]">
                {drafts.map((d, i) => {
                  const ok = allProblems[i].length === 0;
                  return (
                    <li key={d.id} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        {ok ? (
                          <CheckCircle2 className="size-4 text-success motion-safe:animate-pop" />
                        ) : (
                          <Circle className="size-4 text-base-content/35" />
                        )}
                        Execução #{nextExecutionNumber + i}
                      </span>
                      <span className="font-mono text-xs text-base-content/55">
                        {isFllRuns ? (catalog ? `${fllPoints(d)} pts` : "—") : `${filledCount(d)}/${inputFields(d).length}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {error && (
                <InlineAlert type="error" className="mt-3" onClose={() => setError(null)}>
                  {error}
                </InlineAlert>
              )}
            </Panel>
          </aside>
        </div>
      )}

      {/* Barra fixa (celular / tablet) */}
      {fields.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-base-300 bg-base-100/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <p
              className={`min-w-0 flex-1 truncate text-sm ${error ? "text-error" : "text-base-content/60"}`}
              aria-live="polite"
            >
              {error ??
                `${readyCount} de ${drafts.length} pronta${drafts.length > 1 ? "s" : ""}`}
            </p>
            <ToolButton
              variant="primary"
              size="md"
              onClick={handleSave}
              disabled={submitting || drafts.length === 0}
              icon={submitting ? <Loader2 className="animate-spin" /> : <Save />}
            >
              {drafts.length > 1 ? `Salvar (${drafts.length})` : "Salvar"}
            </ToolButton>
          </div>
        </div>
      )}
    </div>
  );
}

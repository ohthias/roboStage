"use client";

// Registro de uma tentativa de um protocolo do Competitivo. A tela se adapta
// ao motor (campos, itens, cenas, eventos, ciclos, critérios, partida); a
// validação é a mesma do servidor, rodada antes de enviar.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw, Undo2 } from "lucide-react";
import { InlineAlert, Panel, Segmented, ToolBadge, ToolButton, ToolSwitch } from "@robostage/stageui/tool/Tool";
import { FactList } from "@robostage/stageui/core/Typography";
import { useToast } from "@/components/providers/ToastContext";
import { unwrapAction } from "@/lib/action-result";
import { createTestExecution } from "@/features/labtest/actions/labtest";
import { updateLabTestStatus } from "@/features/labtest/actions/create";
import { useExecutionOperator } from "@/features/labtest/components/execution-operator";
import { RULESETS, getRuleset } from "@/features/labtest/competitions/registry";
import { Kbd } from "@robostage/stageui/core/Typography";
import { asNumber, fieldOptions, settingList } from "@/features/labtest/core/validation";
import { parseProtocolRecord } from "@/features/labtest/protocols/runtime";
import type {
  CycleItem,
  EventResult,
  ItemResult,
  MissionResult,
  Outcome,
  ParticipantResult,
  ProtocolDefinition,
  ProtocolTestConfig,
  ScalarValue,
  SceneResult,
} from "@/features/labtest/core/types";
import { ScalarInput } from "@/features/labtest/components/competitive/ProtocolSetupForm";
import {
  CyclesEditor,
  EventsEditor,
  ItemsEditor,
  MatchEditor,
  ScenesEditor,
  ScoresEditor,
  Stepper,
  useElapsed,
} from "./ProtocolParts";
import {
  CountersBoard,
  DrillButtons,
  MissionsEditor,
  ParticipantsEditor,
  PhaseTimer,
  SceneRunner,
  blankMissions,
  typingTarget,
} from "./ProtocolLive";
import { ToolTextarea } from "@/components/kit";

type Draft = {
  outcome: Outcome | null;
  values: Record<string, ScalarValue>;
  failures: string[];
  interventions: number;
  cycles: CycleItem[];
  scenes: SceneResult[];
  events: EventResult[];
  items: ItemResult[];
  scores: Record<string, number | null>;
  match: Record<string, number | boolean>;
  missions: MissionResult[];
  participants: ParticipantResult[];
  counters: Record<string, number>;
  detail: "quick" | "detailed";
  valid: boolean;
  notes: string;
  source: "manual" | "cycle-test";
  /** Identifica a tentativa: o servidor recusa salvar a mesma duas vezes. */
  clientKey: string;
};

const newClientKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "")
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;

const emptyDraft = (): Draft => ({
  outcome: null,
  values: {},
  failures: [],
  interventions: 0,
  cycles: [],
  scenes: [],
  events: [],
  items: [],
  scores: {},
  match: {},
  missions: [],
  participants: [],
  counters: {},
  detail: "quick",
  valid: true,
  notes: "",
  source: "manual",
  clientKey: newClientKey(),
});

/** Rascunho inicial: no ensaio completo, uma linha por cena já aparece. */
function initialDraft(protocol: ProtocolDefinition, config: ProtocolTestConfig): Draft {
  const scenes = protocol.structure?.scenes;
  return {
    ...emptyDraft(),
    missions: protocol.structure?.missions && config.catalog ? blankMissions(config.catalog) : [],
    counters: Object.fromEntries(settingList(config.settings, protocol.structure?.counters?.list).map((c) => [c.id, 0])),
    scenes:
      scenes?.mode === "all"
        ? settingList(config.settings, scenes.list).map((scene) => ({
            sceneId: scene.id,
            actualSec: null,
            actionsDone: null,
            completed: false,
            failures: 0,
            interventions: 0,
          }))
        : [],
  };
}

const OUTCOME_OPTIONS: { value: Outcome; label: string }[] = [
  { value: "success", label: "Sucesso" },
  { value: "partial", label: "Parcial" },
  { value: "failure", label: "Falha" },
];

export default function ProtocolExecution({
  testId,
  testName,
  protocol,
  config,
  nextExecutionNumber,
}: {
  testId: string;
  testName: string;
  protocol: ProtocolDefinition;
  config: ProtocolTestConfig;
  nextExecutionNumber: number;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const operatorId = useExecutionOperator();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(protocol, config));
  const [history, setHistory] = useState<Draft[]>([]);
  const [number, setNumber] = useState(nextExecutionNumber);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState(0);
  const clock = useElapsed();
  // Desfazer: guarda o rascunho anterior a cada mudança (até 40 passos).
  // Refs evitam efeitos colaterais dentro dos atualizadores de estado.
  const draftRef = useRef(draft);
  const historyRef = useRef(history);
  useEffect(() => {
    draftRef.current = draft;
    historyRef.current = history;
  });
  const patch = useCallback((p: Partial<Draft>) => {
    setError(null);
    const prev = draftRef.current;
    const next = { ...prev, ...p };
    draftRef.current = next;
    historyRef.current = [...historyRef.current.slice(-39), prev];
    setHistory(historyRef.current);
    setDraft(next);
  }, []);
  const undo = useCallback(() => {
    const h = historyRef.current;
    if (!h.length) return;
    const prev = h[h.length - 1];
    historyRef.current = h.slice(0, -1);
    draftRef.current = prev;
    setHistory(historyRef.current);
    setDraft(prev);
  }, []);

  const settings = config.settings;
  const s = protocol.structure ?? {};
  const ruleset = protocol.engine === "match" ? getRuleset(config.ruleset) : null;
  // Cronômetro das fases: o regulamento escolhido, senão o mais recente da competição.
  const phaseRuleset =
    getRuleset(config.ruleset ?? (typeof settings.ruleset === "string" ? settings.ruleset : null)) ??
    [...RULESETS].reverse().find((r) => r.competition === protocol.competition) ??
    null;
  const has = (f: ProtocolDefinition["features"][number]) => protocol.features.includes(f);
  const setTime = useCallback(
    (key: string) => (sec: number) => {
      const next = { ...draftRef.current, values: { ...draftRef.current.values, [key]: sec } };
      draftRef.current = next;
      setDraft(next);
    },
    [],
  );
  const timeKey = protocol.recordFields.find((f) => ["tempo", "duracao_total", "tempo_total"].includes(f.key))?.key ?? null;

  const payload = useMemo(
    () => ({
      outcome: protocol.askOutcome ? draft.outcome : undefined,
      values: Object.fromEntries(protocol.recordFields.map((f) => [f.key, draft.values[f.key] ?? null])),
      failures: draft.failures,
      ...(protocol.askInterventions ? { interventions: draft.interventions } : {}),
      ...(protocol.engine === "cycle" ? { cycles: draft.cycles } : {}),
      ...(s.scenes ? { scenes: draft.scenes } : {}),
      ...(s.events ? { events: draft.events } : {}),
      ...(s.items ? { items: draft.items } : {}),
      ...(s.criteria ? { scores: draft.scores } : {}),
      ...(protocol.engine === "match" && has("match-ruleset") ? { match: { elements: draft.match } } : {}),
      ...(s.missions ? { missions: draft.missions } : {}),
      ...(s.participants ? { participants: draft.participants } : {}),
      ...(s.counters ? { counters: draft.counters } : {}),
      ...(has("quick-detailed") ? { detail: draft.detail } : {}),
      valid: draft.valid,
      source: draft.source,
      clientKey: draft.clientKey,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draft, protocol, s.scenes, s.events, s.items, s.criteria, s.missions, s.participants, s.counters],
  );

  // Mesma validação do servidor, só para avisar antes.
  const problem = useMemo(() => {
    try {
      parseProtocolRecord(config, payload);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Revise a tentativa.";
    }
  }, [config, payload]);

  const savingRef = useRef(false);
  async function save(another: boolean) {
    if (problem) {
      setError(problem);
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      unwrapAction(
        await createTestExecution({
          testId,
          notes: draft.notes.trim() || undefined,
          results: { protocol: payload },
          operatorId,
        }),
      );
      if (number === 1) {
        // Melhor esforço, como nos outros formulários.
        await updateLabTestStatus({ testId, status: "em_andamento" }).catch(() => undefined);
      }
      addToast(`Tentativa #${number} registrada.`, "success");
      if (another) {
        // Mantém a configuração da sessão (cena, mecanismo, modo de registro…), zera os resultados.
        setHistory([]);
        setFlash((f) => f + 1);
        clock.reset();
        setDraft((d) => {
          const fresh = initialDraft(protocol, config);
          return {
            ...fresh,
            detail: d.detail,
            values: Object.fromEntries(
              protocol.recordFields
                .filter((f) => f.type === "select" || f.type === "text")
                .map((f) => [f.key, d.values[f.key] ?? null]),
            ),
            scenes:
              s.scenes?.mode === "single"
                ? d.scenes.slice(0, 1).map((x) => ({ ...x, actualSec: null, actionsDone: null, completed: false, failures: 0, interventions: 0 }))
                : fresh.scenes,
          };
        });
        setNumber((n) => n + 1);
        router.refresh();
      } else {
        router.push(`/dashboard/labtest/${testId}`);
        router.refresh();
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      setError(!raw || /failed to fetch|network/i.test(raw) ? "Sem conexão com o servidor. Tente de novo." : raw);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // Atalhos: S/P/F = resultado, Ctrl+Z = desfazer, Ctrl+Enter = salvar e registrar outra.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  const drill = has("drill-counters");
  // No ensaio geral, a sincronização fica junto do roteiro ao vivo (mesmo relógio).
  const liveEvents = has("scene-runner") && s.scenes?.mode === "all";
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void saveRef.current(true);
        return;
      }
      if (typingTarget(e.target)) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) {
        e.preventDefault();
        undo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || !protocol.askOutcome || drill) return;
      const outcome = ({ s: "success", p: "partial", f: "failure" } as const)[e.key.toLowerCase() as "s" | "p" | "f"];
      if (outcome) {
        e.preventDefault();
        patch({ outcome });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [patch, undo, protocol.askOutcome, drill]);

  const tolerance = asNumber(settings[s.events?.toleranceKey ?? ""]) ?? 0.5;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <header className="motion-safe:animate-rise">
          <p key={flash} className={`font-mono text-xs tracking-[0.2em] text-base-content/45 ${flash ? "motion-safe:animate-rise" : ""}`}>
            / TENTATIVA #{number}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{protocol.view.attemptLabel ?? "Registrar tentativa"}</h1>
          <p className="mt-1 text-sm text-base-content/55">
            {testName} · {protocol.name}
          </p>
        </header>

        {protocol.status === "deprecated" && protocol.deprecated && (
          <InlineAlert type="info" title="Protocolo descontinuado">
            {protocol.deprecated.reason} As tentativas deste teste continuam valendo e aparecem na análise.
          </InlineAlert>
        )}
        {protocol.notice && <InlineAlert type="warning">{protocol.notice}</InlineAlert>}

        {has("phase-timer") && phaseRuleset && (
          <PhaseTimer
            ruleset={phaseRuleset}
            only={protocol.id === "ftc.main.autonomous" ? ["auto"] : undefined}
            onElapsed={timeKey ? setTime(timeKey) : undefined}
          />
        )}

        {s.counters && (
          <Panel title="Contadores">
            <CountersBoard
              list={settingList(settings, s.counters.list)}
              durationSec={
                asNumber(settings.duracao) ??
                phaseRuleset?.phases.find((ph) => ph.id === "teleop")?.durationSec ??
                120
              }
              value={draft.counters}
              onChange={(counters) => patch({ counters })}
              onTime={setTime("tempo")}
            />
          </Panel>
        )}

        {s.missions && config.catalog && (
          <Panel
            title={s.missions.mode === "single" ? "Missão" : "Missões da saída"}
            actions={
              has("quick-detailed") ? (
                <Segmented<"quick" | "detailed">
                  label="Modo de registro"
                  value={draft.detail}
                  onChange={(detail) => patch({ detail })}
                  options={[
                    { value: "quick", label: "Rápido" },
                    { value: "detailed", label: "Detalhado" },
                  ]}
                />
              ) : undefined
            }
          >
            <MissionsEditor
              catalog={config.catalog}
              detail={has("quick-detailed") ? draft.detail : "detailed"}
              failureTypes={protocol.failureTypes}
              value={draft.missions}
              onChange={(missions) => patch({ missions })}
            />
          </Panel>
        )}
        {s.missions && !config.catalog && (
          <InlineAlert type="error">Este teste não tem a cópia das missões do catálogo. Crie o teste de novo.</InlineAlert>
        )}

        {s.participants && (
          <Panel title="Participantes">
            <ParticipantsEditor
              people={settingList(settings, s.participants.list)}
              duties={settingList(settings, s.participants.duties)}
              value={draft.participants}
              onChange={(participants) => patch({ participants })}
            />
          </Panel>
        )}

        {has("scene-runner") && s.scenes?.mode === "all" && (
          <Panel title="Roteiro ao vivo">
            <SceneRunner
              list={settingList(settings, s.scenes.list)}
              clock={clock}
              value={draft.scenes}
              onChange={(scenes) => patch({ scenes })}
              onTotal={(sec) => timeKey && setTime(timeKey)(sec)}
            />
          </Panel>
        )}

        {s.events && liveEvents && settingList(settings, s.events.list).length > 0 && (
          <Panel title="Sincronização">
            <EventsEditor
              list={settingList(settings, s.events.list)}
              value={draft.events}
              tolerance={tolerance}
              statuses={Boolean(s.events.statuses)}
              clock={has("scene-runner") ? clock : undefined}
              onChange={(events) => patch({ events })}
            />
          </Panel>
        )}

        {protocol.recordFields.length > 0 && (
          <Panel title="Dados da tentativa">
            <div className="grid gap-4 sm:grid-cols-2">
              {protocol.recordFields.map((field) => (
                <div key={field.key}>
                  <label htmlFor={`rec-${field.key}`} className="mb-1 block text-sm font-medium text-base-content/80">
                    {field.label}
                    {field.required && <span className="text-error"> *</span>}
                  </label>
                  <ScalarInput
                    id={`rec-${field.key}`}
                    field={{ ...field, options: field.optionsFrom ? fieldOptions(field, settings) : field.options }}
                    value={draft.values[field.key]}
                    onChange={(v) => patch({ values: { ...draft.values, [field.key]: v } })}
                  />
                </div>
              ))}
            </div>
          </Panel>
        )}

        {s.items && (
          <Panel title={s.items.mode === "movement" ? "Movimentos" : s.items.mode === "interaction" ? "Interações" : "Objetivos e tarefas"}>
            <ItemsEditor
              mode={s.items.mode}
              list={settingList(settings, s.items.list)}
              value={draft.items}
              onChange={(items) => patch({ items })}
            />
          </Panel>
        )}

        {s.scenes && (
          <Panel title={s.scenes.mode === "single" ? "Cena ensaiada" : "Cenas"}>
            <ScenesEditor
              mode={s.scenes.mode}
              list={settingList(settings, s.scenes.list)}
              value={draft.scenes}
              onChange={(scenes) => patch({ scenes })}
            />
          </Panel>
        )}


        {s.events && !liveEvents && settingList(settings, s.events.list).length > 0 && (
          <Panel title="Sincronização">
            <EventsEditor
              list={settingList(settings, s.events.list)}
              value={draft.events}
              tolerance={tolerance}
              statuses={Boolean(s.events.statuses)}
              clock={has("scene-runner") ? clock : undefined}
              onChange={(events) => patch({ events })}
            />
          </Panel>
        )}

        {protocol.engine === "cycle" && drill && (
          <Panel title="Repetições">
            <DrillButtons
              value={draft.cycles}
              onChange={(cycles) => patch({ cycles })}
              failureTypes={protocol.failureTypes}
              limitSec={asNumber(settings.limite_tempo)}
            />
          </Panel>
        )}

        {protocol.engine === "cycle" && !drill && (
          <Panel title="Ciclos">
            <CyclesEditor
              protocol={protocol}
              stages={settingList(settings, s.stages?.list)}
              value={draft.cycles}
              targetSec={asNumber(settings.meta_ciclo)}
              onChange={(cycles) => patch({ cycles })}
              onSource={(source) => patch({ source })}
            />
          </Panel>
        )}

        {s.criteria && (
          <Panel title="Critérios">
            <ScoresEditor list={settingList(settings, s.criteria.list)} value={draft.scores} onChange={(scores) => patch({ scores })} />
          </Panel>
        )}

        {protocol.engine === "match" &&
          has("match-ruleset") &&
          (ruleset ? (
            <Panel title="Partida">
              <MatchEditor ruleset={ruleset} value={draft.match} onChange={(match) => patch({ match })} />
            </Panel>
          ) : (
            <InlineAlert type="error">O regulamento desta partida não está mais disponível.</InlineAlert>
          ))}

        <Panel title="Resultado e observações">
          <div className="flex flex-col gap-4">
            {protocol.askOutcome && (
              <div>
                <p className="mb-1.5 text-sm font-medium text-base-content/80">
                  Resultado <span className="text-error">*</span>
                </p>
                <Segmented<Outcome>
                  label="Resultado da tentativa"
                  value={draft.outcome ?? ("" as Outcome)}
                  onChange={(outcome) => patch({ outcome })}
                  options={OUTCOME_OPTIONS}
                />
                <p className="mt-1 text-xs text-base-content/50">Critério de sucesso: {protocol.successCriteria}</p>
              </div>
            )}

            {protocol.failureTypes.length > 0 && (
              <div>
                <p className="mb-1.5 text-sm font-medium text-base-content/80">Falhas observadas</p>
                <div className="flex flex-wrap gap-1.5">
                  {protocol.failureTypes.map((f) => {
                    const on = draft.failures.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          patch({ failures: on ? draft.failures.filter((x) => x !== f.id) : [...draft.failures, f.id] })
                        }
                        className={`rounded-full border px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                          on ? "border-error bg-error/10 text-error" : "border-base-300 text-base-content/65 hover:border-base-content/30"
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {protocol.askInterventions && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-base-content/80">Intervenções humanas</span>
                <Stepper label="intervenções" value={draft.interventions} onChange={(interventions) => patch({ interventions })} />
              </div>
            )}

            <div>
              <label htmlFor="attempt-notes" className="mb-1 block text-sm font-medium text-base-content/80">
                Observações
              </label>
              <ToolTextarea
                id="attempt-notes"
                className="w-full"
                rows={3}
                maxLength={1000}
                placeholder="O que aconteceu, o que mudar na próxima…"
                value={draft.notes}
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </div>

            <ToolSwitch
              label="Contar nas estatísticas (desligue para tentativas inválidas: robô errado, regra violada…)"
              checked={draft.valid}
              onChange={(valid) => patch({ valid })}
            />
          </div>
        </Panel>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
        <Panel
          title="Resumo"
          footer={
            <div className="flex w-full flex-col gap-2">
              <ToolButton
                variant="primary"
                size="md"
                className="w-full"
                disabled={saving}
                aria-disabled={Boolean(problem)}
                icon={saving ? <Loader2 className="animate-spin" /> : <Check />}
                onClick={() => save(false)}
              >
                {saving ? "Salvando…" : "Salvar tentativa"}
              </ToolButton>
              <ToolButton className="w-full" disabled={saving} icon={<RotateCcw />} onClick={() => save(true)}>
                Salvar e registrar outra
              </ToolButton>
              <ToolButton className="w-full" size="sm" variant="ghost" disabled={!history.length || saving} icon={<Undo2 />} onClick={undo}>
                Desfazer última marcação
              </ToolButton>
            </div>
          }
        >
          <FactList
            className="[&>div]:py-2"
            items={[
              { label: "Protocolo", value: protocol.name },
              { label: "Tentativa", value: `#${number}` },
              ...(config.objective ? [{ label: "Objetivo", value: config.objective }] : []),
              ...(config.conditions ? [{ label: "Condições", value: config.conditions }] : []),
            ]}
          />
          <div className="mt-3" aria-live="polite">
            {error ? (
              <InlineAlert type="error" onClose={() => setError(null)}>
                {error}
              </InlineAlert>
            ) : problem ? (
              <p className="text-[13px] text-base-content/60">Falta: {problem}</p>
            ) : (
              <InlineAlert type="success">Pronto para salvar.</InlineAlert>
            )}
          </div>
          {!draft.valid && (
            <div className="mt-2">
              <ToolBadge tone="warning">Não conta nas estatísticas</ToolBadge>
            </div>
          )}
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 border-t border-base-300 pt-3 text-[11px] text-base-content/55">
            {protocol.askOutcome && !drill && (
              <>
                <dt>
                  <Kbd>S</Kbd> <Kbd>P</Kbd> <Kbd>F</Kbd>
                </dt>
                <dd>sucesso, parcial, falha</dd>
              </>
            )}
            <dt>
              <Kbd>Ctrl</Kbd>+<Kbd>Z</Kbd>
            </dt>
            <dd>desfazer</dd>
            <dt>
              <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd>
            </dt>
            <dd>salvar e registrar outra</dd>
          </dl>
        </Panel>
      </aside>
    </div>
  );
}

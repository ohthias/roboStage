"use client";

// Modo Personalizado: a equipe monta os próprios parâmetros. Pode começar de
// um modelo pronto ou copiar os parâmetros de outro teste, e cada parâmetro
// tem tipo, unidade, meta, direção ("menor é melhor"), opções de lista,
// limites, descrição e obrigatoriedade.

import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, LayoutTemplate, Loader2, Plus, Trash2, X } from "lucide-react";

import { CUSTOM_LIMITS, CUSTOM_PARAM_TYPES, type CustomParam } from "@/features/labtest/hooks/useCreateTest";
import { CUSTOM_TEMPLATES, type CustomDraftParam } from "@/features/labtest/lib/custom-templates";
import { listCustomParamSources, type CustomParamSource } from "@/features/labtest/actions/custom";
import { unwrapAction } from "@/lib/action-result";
import { CharCount, Segmented } from "./FormBits";

type ParamType = (typeof CUSTOM_PARAM_TYPES)[number]["value"];
type Meta = { required: boolean; description: string };

const smallLabel = "mb-1 block text-xs text-base-content/55";
const numOrUndef = (v: string) => (v === "" ? undefined : Number(v));

function OptionsEditor({
  id,
  options,
  onChange,
}: {
  id: string;
  options: string[];
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim().slice(0, CUSTOM_LIMITS.optionLength);
    if (!v || options.some((o) => o.toLowerCase() === v.toLowerCase()) || options.length >= CUSTOM_LIMITS.options) return;
    onChange([...options, v]);
    setDraft("");
  };
  return (
    <div>
      <label htmlFor={`param-opt-${id}`} className={smallLabel}>
        Opções da lista ({options.length}/{CUSTOM_LIMITS.options}) — pelo menos 2
      </label>
      {options.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {options.map((o) => (
            <li key={o} className="flex items-center gap-1 rounded-tl-lg rounded-br-lg border border-base-300 bg-base-200/40 py-0.5 pl-2.5 pr-0.5 text-xs">
              {o}
              <button
                type="button"
                className="btn btn-ghost btn-xs btn-square text-base-content/45 hover:text-error"
                aria-label={`Remover opção ${o}`}
                onClick={() => onChange(options.filter((x) => x !== o))}
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex max-w-sm gap-2">
        <input
          id={`param-opt-${id}`}
          type="text"
          className="input input-sm w-full"
          value={draft}
          maxLength={CUSTOM_LIMITS.optionLength}
          placeholder="Digite e aperte Enter"
          autoComplete="off"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn btn-sm btn-outline border-base-300" onClick={add} disabled={!draft.trim()}>
          Adicionar
        </button>
      </div>
    </div>
  );
}

function StartFrom({
  count,
  onApply,
}: {
  count: number;
  onApply: (params: CustomDraftParam[]) => void;
}) {
  const [sources, setSources] = useState<CustomParamSource[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ label: string; params: CustomDraftParam[] } | null>(null);

  const choose = (label: string, params: CustomDraftParam[]) => {
    if (count === 0) onApply(params);
    else setPending({ label, params });
  };
  const loadSources = async () => {
    if (sources || loading) return;
    setLoading(true);
    try {
      setSources(unwrapAction(await listCustomParamSources()));
    } catch {
      setError("Não foi possível carregar os testes.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/30 p-4">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <LayoutTemplate className="size-4 text-primary" /> Começar de um modelo
        </p>
        <p className="text-xs text-base-content/55">Opcional. O modelo preenche os parâmetros; você ajusta tudo depois.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {CUSTOM_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => choose(t.nome, t.params)}
            className="flex flex-col items-start gap-1 rounded-tl-lg rounded-br-lg border border-base-300 bg-base-100 p-3 text-left transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="text-sm font-semibold">{t.nome}</span>
            <span className="text-xs leading-5 text-base-content/55">{t.descricao}</span>
            <span className="mt-0.5 font-mono text-[10px] uppercase tracking-wide text-base-content/45">
              {t.params.map((p) => p.name).join(" · ")}
            </span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-base-300 pt-3">
        <Copy className="size-4 text-base-content/50" />
        <label htmlFor="custom-copy-source" className="text-sm font-medium">
          Copiar de outro teste
        </label>
        <select
          id="custom-copy-source"
          className="select select-sm min-w-0 flex-1 sm:max-w-sm"
          value=""
          onFocus={loadSources}
          onMouseDown={loadSources}
          onChange={(e) => {
            const src = sources?.find((s) => s.id === e.target.value);
            if (src) choose(src.name, src.params);
          }}
        >
          <option value="">
            {loading ? "Carregando…" : sources && sources.length === 0 ? "Nenhum teste com parâmetros ainda" : "Escolha um teste…"}
          </option>
          {(sources ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {s.params.length} parâmetro(s)
            </option>
          ))}
        </select>
        {loading && <Loader2 className="size-4 animate-spin text-base-content/50" />}
        {error && <span className="text-xs text-error">{error}</span>}
      </div>

      {pending && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md border border-warning/50 bg-warning/10 px-3 py-2 text-sm">
          <span className="min-w-0 flex-1">
            Usar “{pending.label}” troca os {count} parâmetro(s) atuais.
          </span>
          <button
            type="button"
            className="btn btn-xs btn-warning"
            onClick={() => {
              onApply(pending.params);
              setPending(null);
            }}
          >
            Substituir
          </button>
          <button type="button" className="btn btn-xs btn-ghost" onClick={() => setPending(null)}>
            Cancelar
          </button>
        </div>
      )}
    </div>
  );
}

export function CustomSection({
  customParams,
  addCustomParam,
  updateCustomParam,
  removeCustomParam,
  moveCustomParam,
  applyCustomDrafts,
  customMeta,
  updateCustomMeta,
}: {
  customParams: CustomParam[];
  addCustomParam: () => void;
  updateCustomParam: (id: string, patch: Partial<CustomParam>) => void;
  removeCustomParam: (id: string) => void;
  moveCustomParam: (id: string, delta: -1 | 1) => void;
  applyCustomDrafts: (params: CustomDraftParam[]) => void;
  customMeta: Record<string, Meta>;
  updateCustomMeta: (id: string, patch: Partial<Meta>) => void;
}) {
  const full = customParams.length >= CUSTOM_LIMITS.params;

  const changeType = (p: CustomParam, type: ParamType) => {
    const patch: Partial<CustomParam> = { type };
    if (type === "duration") {
      if (p.lowerIsBetter === undefined) patch.lowerIsBetter = true;
      if (!p.unit) patch.unit = "s";
    }
    if (type === "select" && !p.options) patch.options = [];
    if (type === "number" && p.max === undefined) {
      patch.min = 0;
      patch.max = 100;
    }
    updateCustomParam(p.id, patch);
  };

  return (
    <div className="flex flex-col gap-3">
      <StartFrom count={customParams.length} onApply={applyCustomDrafts} />

      {customParams.map((p, index) => {
        const description = customMeta[p.id]?.description ?? "";
        const numeric = p.type === "number" || p.type === "duration";
        return (
          <div key={p.id} className="rounded-tl-xl rounded-br-xl border border-base-300 p-4">
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center gap-0.5 pt-1.5">
                <span className="font-mono text-xs text-base-content/40">{String(index + 1).padStart(2, "0")}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square text-base-content/45"
                  aria-label={`Subir parâmetro ${index + 1}`}
                  disabled={index === 0}
                  onClick={() => moveCustomParam(p.id, -1)}
                >
                  <ArrowUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square text-base-content/45"
                  aria-label={`Descer parâmetro ${index + 1}`}
                  disabled={index === customParams.length - 1}
                  onClick={() => moveCustomParam(p.id, 1)}
                >
                  <ArrowDown className="size-3.5" />
                </button>
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`param-name-${p.id}`} className="sr-only">
                      Nome do parâmetro {index + 1}
                    </label>
                    <input
                      id={`param-name-${p.id}`}
                      type="text"
                      className="input w-full font-medium"
                      value={p.name}
                      maxLength={50}
                      placeholder="Nome, ex: velocidade"
                      autoComplete="off"
                      onChange={(e) => updateCustomParam(p.id, { name: e.target.value })}
                    />
                  </div>
                  <Segmented
                    label={`Tipo do parâmetro ${index + 1}`}
                    value={p.type as ParamType}
                    options={CUSTOM_PARAM_TYPES}
                    onChange={(type) => changeType(p, type)}
                  />
                </div>

                {p.type === "select" && (
                  <OptionsEditor id={p.id} options={p.options ?? []} onChange={(options) => updateCustomParam(p.id, { options })} />
                )}

                {numeric && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {p.type === "number" && (
                      <>
                        <div>
                          <label htmlFor={`param-min-${p.id}`} className={smallLabel}>
                            Mínimo
                          </label>
                          <input
                            id={`param-min-${p.id}`}
                            type="number"
                            className="input input-sm w-full"
                            value={p.min ?? ""}
                            placeholder="0"
                            onChange={(e) => updateCustomParam(p.id, { min: numOrUndef(e.target.value) })}
                          />
                        </div>
                        <div>
                          <label htmlFor={`param-max-${p.id}`} className={smallLabel}>
                            Máximo
                          </label>
                          <input
                            id={`param-max-${p.id}`}
                            type="number"
                            className="input input-sm w-full"
                            value={p.max ?? ""}
                            placeholder="100"
                            onChange={(e) => updateCustomParam(p.id, { max: numOrUndef(e.target.value) })}
                          />
                        </div>
                      </>
                    )}
                    {p.type === "number" && (
                    <div>
                      <label htmlFor={`param-unit-${p.id}`} className={smallLabel}>
                        Unidade
                      </label>
                      <input
                        id={`param-unit-${p.id}`}
                        type="text"
                        className="input input-sm w-full"
                        value={p.unit ?? ""}
                        maxLength={CUSTOM_LIMITS.unitLength}
                        placeholder="cm, %, V…"
                        onChange={(e) => updateCustomParam(p.id, { unit: e.target.value || undefined })}
                      />
                    </div>
                    )}
                    <div>
                      <label htmlFor={`param-target-${p.id}`} className={smallLabel}>
                        Meta (opcional)
                      </label>
                      <input
                        id={`param-target-${p.id}`}
                        type="number"
                        step="any"
                        className="input input-sm w-full"
                        value={p.target ?? ""}
                        onChange={(e) => updateCustomParam(p.id, { target: numOrUndef(e.target.value) })}
                      />
                    </div>
                    <div>
                      <span className={smallLabel}>Melhor quando</span>
                      <Segmented
                        label={`Melhor quando (${p.name || `parâmetro ${index + 1}`})`}
                        value={p.lowerIsBetter ? "menor" : "maior"}
                        options={[
                          { value: "maior", label: "Maior" },
                          { value: "menor", label: "Menor" },
                        ]}
                        onChange={(v) => updateCustomParam(p.id, { lowerIsBetter: v === "menor" })}
                      />
                    </div>
                  </div>
                )}
                {p.type === "duration" && (
                  <p className="text-xs text-base-content/50">Em segundos. Na execução, o campo tem cronômetro: iniciar e parar preenche o tempo.</p>
                )}

                <div>
                  <div className="flex items-baseline justify-between">
                    <label htmlFor={`param-desc-${p.id}`} className={smallLabel}>
                      Descrição (opcional)
                    </label>
                    <CharCount value={description} max={200} />
                  </div>
                  <input
                    id={`param-desc-${p.id}`}
                    type="text"
                    className="input input-sm w-full"
                    value={description}
                    maxLength={200}
                    placeholder="ex: como medir este valor"
                    onChange={(e) => updateCustomMeta(p.id, { description: e.target.value })}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-base-content/70">
                    <input
                      type="checkbox"
                      className="toggle toggle-primary toggle-xs"
                      checked={customMeta[p.id]?.required ?? false}
                      onChange={(e) => updateCustomMeta(p.id, { required: e.target.checked })}
                    />
                    Obrigatório
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs text-base-content/50 hover:text-error"
                    onClick={() => removeCustomParam(p.id)}
                  >
                    <Trash2 className="size-3.5" />
                    Remover
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={addCustomParam}
        disabled={full}
        className="flex cursor-pointer items-center justify-center gap-2 rounded-tl-xl rounded-br-xl border border-dashed border-base-300 py-4 text-sm text-base-content/60 transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-base-300 disabled:hover:text-base-content/60"
      >
        <Plus className="size-4" />
        {full
          ? `Limite de ${CUSTOM_LIMITS.params} parâmetros`
          : customParams.length === 0
            ? "Adicionar o primeiro parâmetro"
            : `Adicionar parâmetro (${customParams.length}/${CUSTOM_LIMITS.params})`}
      </button>
    </div>
  );
}

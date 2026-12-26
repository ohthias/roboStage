"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { ArrowLeft, CalendarCheck, ClipboardCopy, Eraser, Eye, FileDown, MoreHorizontal, PencilLine, Printer } from "lucide-react";

import {
  InlineAlert,
  Panel,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolMenu,
  ToolTabs,
  Toolbar,
  ToolbarSpacer,
  cn,
  useToast,
  useToolConfirm,
} from "@robostage/stageui";
import type { DocDraft, DocSettings, DocTemplate, FieldValue } from "@/features/quickdoc/types";
import { buildDocument } from "@/features/quickdoc/lib/model";
import { documentToText } from "@/features/quickdoc/lib/text";
import { exportPdf, pageMargin } from "@/features/quickdoc/lib/pdf";
import { emptyValues, progress, todayIso } from "@/features/quickdoc/lib/values";
import { CATEGORY_LABEL } from "@/features/quickdoc/lib/templates";
import { FormRenderer } from "./FormRenderer";
import { DocumentPaper, DocumentPreview } from "./DocumentRenderer";
import { CustomizePanel } from "./CustomizePanel";
import { CATEGORY_TONE, DOC_ICONS } from "./icons";
import { ToolSpinner } from "@/components/kit";

export type SaveState = "idle" | "saved" | "error";
type Tab = "fill" | "customize";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // navegador sem Clipboard API (ou sem permissão): cópia pela seleção
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/**
 * Impressão: a cópia da folha só existe enquanto o navegador imprime. O
 * `beforeprint` também cobre o Ctrl+P, e o atributo no <body> limita o CSS de
 * impressão a este momento.
 */
function usePrintCopy() {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const before = () => {
      document.body.setAttribute("data-qd-printing", "");
      flushSync(() => setPrinting(true));
    };
    const after = () => {
      document.body.removeAttribute("data-qd-printing");
      setPrinting(false);
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
      document.body.removeAttribute("data-qd-printing");
    };
  }, []);
  return printing;
}

const STEPS: { n: number; label: string }[] = [
  { n: 1, label: "Modelo" },
  { n: 2, label: "Preencher" },
  { n: 3, label: "Personalizar e exportar" },
];

export function DocEditor({
  template,
  draft,
  onDraftChange,
  settings,
  onSettingsChange,
  onBack,
  saveState,
}: {
  template: DocTemplate;
  draft: DocDraft;
  onDraftChange: (updater: (d: DocDraft) => DocDraft) => void;
  settings: DocSettings;
  onSettingsChange: (patch: Partial<DocSettings>) => void;
  onBack: () => void;
  saveState: SaveState;
}) {
  const [tab, setTab] = useState<Tab>("fill");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const printing = usePrintCopy();

  const model = useMemo(() => buildDocument(template, draft.values, draft.meta, settings), [template, draft.values, draft.meta, settings]);
  const { filled, total } = progress(template, draft.values);
  const Icon = DOC_ICONS[template.icon];

  const onField = useCallback(
    (fieldId: string, value: FieldValue) => onDraftChange((d) => ({ ...d, values: { ...d.values, [fieldId]: value } })),
    [onDraftChange],
  );

  const onPdf = async () => {
    setBusy(true);
    try {
      await exportPdf(model);
      addToast(settings.mode === "blank" ? "PDF em branco baixado." : "PDF baixado.", "success");
    } catch {
      addToast("Não foi possível gerar o PDF. Tente de novo.", "error");
    } finally {
      setBusy(false);
    }
  };
  const onPrint = () => window.print();
  const onCopy = async () => {
    const ok = await copyText(documentToText(model));
    addToast(ok ? "Texto copiado." : "Não foi possível copiar.", ok ? "success" : "error");
  };
  const onClear = async () => {
    const ok = await confirm({
      title: "Limpar todos os campos?",
      message: `Apaga o que foi digitado em “${template.title}”. As preferências de equipe, logotipo e página continuam.`,
      confirmLabel: "Limpar",
    });
    if (!ok) return;
    onDraftChange((d) => ({ ...d, values: emptyValues(template), meta: { date: todayIso(), responsibles: "" } }));
    addToast("Campos limpos.", "info");
  };
  const actions = { onPdf, onPrint, onCopy, onClear, busy };

  const goStep = (n: number) => {
    if (n === 1) onBack();
    else {
      setTab(n === 2 ? "fill" : "customize");
      setView("edit");
    }
  };
  const currentStep = tab === "fill" ? 2 : 3;
  const { pageSize: size, orientation } = settings;

  const metaPanel =
    settings.showDate || settings.showResponsibles ? (
      <Panel title="Cabeçalho" icon={<CalendarCheck />}>
        <div className="grid gap-3 sm:grid-cols-[11rem_1fr]">
          {settings.showDate && (
            <div>
              <label htmlFor="qd-meta-date" className="mb-1 block text-[12px] font-semibold text-base-content/75">
                Data
              </label>
              <ToolInput id="qd-meta-date" type="date" value={draft.meta.date} onChange={(e) => onDraftChange((d) => ({ ...d, meta: { ...d.meta, date: e.target.value } }))} />
            </div>
          )}
          {settings.showResponsibles && (
            <div className={cn(!settings.showDate && "sm:col-span-2")}>
              <label htmlFor="qd-meta-resp" className="mb-1 block text-[12px] font-semibold text-base-content/75">
                Responsáveis
              </label>
              <ToolInput
                id="qd-meta-resp"
                value={draft.meta.responsibles}
                maxLength={300}
                placeholder="Nomes separados por vírgula"
                onChange={(e) => onDraftChange((d) => ({ ...d, meta: { ...d.meta, responsibles: e.target.value } }))}
              />
            </div>
          )}
        </div>
      </Panel>
    ) : null;

  return (
    <div className="overflow-clip rounded-xl border border-base-300 bg-base-100">
      <Toolbar label="Documento" className="sticky top-(--stage-nav-h) z-20 gap-2 px-2 sm:px-3">
        <ToolButton variant="ghost" icon={<ArrowLeft />} onClick={onBack} aria-label="Voltar para a biblioteca de modelos">
          <span className="hidden sm:inline">Modelos</span>
        </ToolButton>
        <span aria-hidden className="mx-0.5 hidden h-5 w-px bg-base-300 sm:block" />
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-base-200 text-base-content/70">
            <Icon className="size-4" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-bold leading-tight">{template.title}</span>
            <span className="hidden truncate text-[11px] text-base-content/55 sm:block">
              {CATEGORY_LABEL[template.category]} · {filled} de {total} campos
            </span>
          </span>
        </span>
        <ToolbarSpacer />
        <span className="hidden text-[11px] text-base-content/50 md:inline" role="status" aria-live="polite">
          {saveState === "saved" ? "Salvo neste aparelho" : ""}
        </span>
        <div className="hidden items-center gap-1 md:flex">
          <ToolButton icon={<ClipboardCopy />} onClick={onCopy}>
            Copiar
          </ToolButton>
          <ToolButton icon={<Printer />} onClick={onPrint}>
            Imprimir
          </ToolButton>
        </div>
        <ToolButton variant="primary" icon={busy ? <ToolSpinner size="xs" /> : <FileDown />} onClick={onPdf} disabled={busy}>
          PDF
        </ToolButton>
        <ToolMenu
          label={<span className="sr-only">Mais ações</span>}
          icon={<MoreHorizontal />}
          align="end"
          items={[
            { label: "Copiar texto", icon: <ClipboardCopy />, onSelect: onCopy },
            { label: "Imprimir", icon: <Printer />, hint: "Ctrl+P", onSelect: onPrint },
            "divider",
            { label: "Limpar campos", icon: <Eraser />, danger: true, onSelect: onClear },
          ]}
        />
      </Toolbar>

      {/* etapas + alternância editar/visualizar no celular */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-base-300 bg-base-200/40 px-3 py-2">
        <nav aria-label="Etapas">
          <ol className="flex items-center gap-1 text-[12px]">
            {STEPS.map((s, i) => {
              const current = s.n === currentStep;
              return (
                <li key={s.n} className="flex items-center gap-1">
                  {i > 0 && <span aria-hidden className="h-px w-3 bg-base-300 sm:w-5" />}
                  <button
                    type="button"
                    onClick={() => goStep(s.n)}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                      current ? "text-base-content" : "text-base-content/55 hover:text-base-content",
                    )}
                  >
                    <span className={cn("grid size-5 place-items-center rounded-full font-mono text-[10px]", current ? "bg-primary text-primary-content" : s.n < currentStep ? "bg-base-content/15" : "border border-base-300")}>{s.n}</span>
                    <span className={cn(!current && "hidden sm:inline")}>{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        <Segmented
          className="ml-auto lg:hidden"
          label="Modo de exibição"
          value={view}
          onChange={setView}
          options={[
            { value: "edit", label: "Editar", icon: <PencilLine /> },
            { value: "preview", label: "Visualizar", icon: <Eye /> },
          ]}
        />
      </div>

      {saveState === "error" && (
        <InlineAlert type="warning" className="m-3 mb-0" title="Não foi possível salvar neste aparelho">
          O armazenamento do navegador está cheio ou bloqueado. Exporte o PDF antes de fechar a página.
        </InlineAlert>
      )}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className={cn("min-w-0 border-base-300 bg-base-200/40 p-3 sm:p-4 lg:border-r", view === "preview" && "hidden lg:block")}>
          <ToolTabs
            className="mb-3"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "fill", label: "Preencher", count: filled },
              { value: "customize", label: "Personalizar e exportar" },
            ]}
          />
          <div role="tabpanel" aria-label={tab === "fill" ? "Preencher" : "Personalizar e exportar"}>
            {tab === "fill" ? (
              <>
                <FormRenderer template={template} values={draft.values} onChange={onField} header={metaPanel} />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-base-300 px-3 py-2.5">
                  <p className="text-[12px] text-base-content/60">Pronto? Ajuste equipe, cor e página e exporte.</p>
                  <ToolButton variant="secondary" onClick={() => setTab("customize")}>
                    Personalizar e exportar
                  </ToolButton>
                </div>
              </>
            ) : (
              <CustomizePanel settings={settings} onChange={onSettingsChange} actions={actions} />
            )}
          </div>
        </div>

        <div className={cn("min-w-0 bg-base-300/40", view === "edit" && "hidden lg:block")}>
          <div className="lg:sticky lg:top-[calc(var(--stage-nav-h)+2.75rem)] lg:max-h-[calc(100dvh-var(--stage-nav-h)-2.75rem)] lg:overflow-y-auto">
            <div className="flex items-center justify-between gap-2 px-3 pt-3 text-[11px] text-base-content/55 sm:px-4">
              <span className="font-semibold uppercase tracking-wider">Pré-visualização</span>
              <span className="flex items-center gap-1.5">
                <ToolBadge>
                  {size} · {orientation === "portrait" ? "retrato" : "paisagem"}
                </ToolBadge>
                <ToolBadge tone={settings.mode === "blank" ? "warning" : "success"}>{settings.mode === "blank" ? "Em branco" : "Preenchido"}</ToolBadge>
              </span>
            </div>
            <div className="p-3 sm:p-4">
              <DocumentPreview model={model} />
            </div>
          </div>
        </div>
      </div>

      {dialog}
      {printing &&
        createPortal(
          <div className="qd-print-root">
            <style>{`@page { size: ${size} ${orientation}; margin: ${pageMargin(model)}mm; @bottom-left { content: "ROBOSTAGE / QUICKDOC"; font: 700 6.5pt "QD Roboto Mono", ui-monospace, monospace; letter-spacing: 0.15em; color: #8a8275; } @bottom-right { content: counter(page) " / " counter(pages); font: 700 6.5pt "QD Roboto Mono", ui-monospace, monospace; letter-spacing: 0.1em; color: #8a8275; } }`}</style>
            <DocumentPaper model={model} variant="print" />
          </div>,
          document.body,
        )}
    </div>
  );
}

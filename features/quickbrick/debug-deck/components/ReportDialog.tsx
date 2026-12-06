"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { ClipboardCopy, FileJson, FileSpreadsheet, Printer, ShieldCheck, Sparkles } from "lucide-react";
import { InlineAlert, ToolButton, ToolDialog, ToolInput, ToolSwitch, cn, useToast } from "@/components/stage";
import { downloadFile, slug } from "@/features/leagues/ftc/lib/storage";
import { findSensitive, redact } from "../lib/privacy";
import { analysisJson, recordsCsv, reportText, suggestedCauses, suggestedChecks, summaryLines, type ReportForm } from "../lib/report";
import type { Analysis, LogRecord, ParseResult } from "../types";
import { copyText, fmtInt } from "./ui";

const PRINT_ID = "debug-deck-print";
const field = "w-full rounded-md border border-base-300 bg-base-100 px-2.5 py-1.5 text-[13px] placeholder:text-base-content/40 hover:border-base-content/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export default function ReportDialog({
  open,
  onClose,
  file,
  analysis,
  marked,
  filtered,
  form,
  onForm,
}: {
  open: boolean;
  onClose: () => void;
  file: ParseResult;
  analysis: Analysis;
  marked: LogRecord[];
  filtered: LogRecord[];
  form: ReportForm;
  onForm: (f: ReportForm) => void;
}) {
  const { addToast } = useToast();
  const [mask, setMask] = useState(true);
  const [printing, setPrinting] = useState(false);
  const set = (patch: Partial<ReportForm>) => onForm({ ...form, ...patch });

  const text = useMemo(() => reportText(form, file, analysis, marked), [form, file, analysis, marked]);
  const findings = useMemo(() => (open ? findSensitive(`${text}\n${filtered.map((r) => r.raw).join("\n")}`) : []), [open, text, filtered]);
  const out = (s: string) => (mask && findings.length ? redact(s) : s);

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  const base = `debugdeck-${slug(form.testName || file.fileName.replace(/\.\w+$/, ""))}`;

  const fillCauses = () => {
    const s = suggestedCauses(marked);
    if (!s.length) return addToast("Os eventos marcados não têm registros associados pelo assistente.", "info");
    set({ causes: [form.causes.trim(), ...s.map((x) => `- Possível causa ${x}`)].filter(Boolean).join("\n") });
  };
  const fillChecks = () => {
    const s = suggestedChecks(marked);
    if (!s.length) return addToast("Os eventos marcados não têm verificações sugeridas.", "info");
    set({ actions: [form.actions.trim(), ...s.map((x) => `- Verificação recomendada: ${x}`)].filter(Boolean).join("\n") });
  };

  return (
    <>
      <ToolDialog
        open={open}
        onClose={onClose}
        size="lg"
        title="Relatório de diagnóstico"
        description="Monte o relatório a partir dos eventos marcados, revise os dados e exporte."
        footer={
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <ToolButton
              icon={<FileSpreadsheet />}
              onClick={() => {
                downloadFile(`${base}-registros.csv`, out(recordsCsv(filtered)), "text/csv;charset=utf-8");
                addToast(`${fmtInt(filtered.length)} registros exportados em CSV.`, "success");
              }}
              disabled={!filtered.length}
            >
              CSV filtrado ({fmtInt(filtered.length)})
            </ToolButton>
            <ToolButton
              icon={<FileJson />}
              onClick={() => {
                downloadFile(`${base}-analise.json`, out(analysisJson(form, file, analysis, marked)));
                addToast("Análise exportada em JSON.", "success");
              }}
            >
              JSON
            </ToolButton>
            <ToolButton icon={<Printer />} onClick={() => setPrinting(true)}>
              Imprimir / PDF
            </ToolButton>
            <ToolButton variant="primary" icon={<ClipboardCopy />} onClick={async () => addToast((await copyText(out(text))) ? "Relatório copiado." : "Não foi possível copiar.", "info")}>
              Copiar texto
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_10rem]">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-base-content/60">
              Nome do teste
              <ToolInput value={form.testName} onChange={(e) => set({ testName: e.target.value.slice(0, 120) })} placeholder="Ex.: TeleOp — treino de 04/12" data-autofocus />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-base-content/60">
              Data
              <ToolInput type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
            </label>
          </div>

          <div className="rounded-md border border-base-300 bg-base-200/40 px-3 py-2 text-[12px]">
            <p className="font-semibold">Arquivo analisado: <span className="font-mono">{file.fileName}</span></p>
            <ul className="mt-0.5 list-disc pl-4 text-base-content/70">
              {summaryLines(file, analysis).map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>

          {marked.length === 0 ? (
            <InlineAlert type="warning" title="Nenhum evento marcado">
              Na aba Eventos, marque os registros importantes com a estrela (ou a tecla M). O relatório lista só os eventos marcados.
            </InlineAlert>
          ) : (
            <p className="text-[12px] text-base-content/70">{fmtInt(marked.length)} evento(s) marcado(s) entram no relatório.</p>
          )}

          <Area
            label="Possíveis causas"
            value={form.causes}
            onChange={(v) => set({ causes: v })}
            placeholder="Hipóteses a verificar (não são diagnósticos confirmados)."
            action={
              <ToolButton size="xs" variant="ghost" icon={<Sparkles />} onClick={fillCauses} disabled={!marked.length}>
                Inserir sugestões do assistente
              </ToolButton>
            }
          />
          <Area
            label="Ações corretivas"
            value={form.actions}
            onChange={(v) => set({ actions: v })}
            placeholder="O que a equipe vai fazer ou já fez."
            action={
              <ToolButton size="xs" variant="ghost" icon={<Sparkles />} onClick={fillChecks} disabled={!marked.length}>
                Inserir verificações recomendadas
              </ToolButton>
            }
          />
          <Area label="Observações da equipe" value={form.notes} onChange={(v) => set({ notes: v })} placeholder="Condições do teste, bateria usada, mudanças no robô…" />

          <section aria-label="Revisão de privacidade" className={cn("rounded-md border px-3 py-2", findings.length ? "border-warning/40 bg-warning/[0.08]" : "border-success/30 bg-success/[0.06]")}>
            <p className="flex items-center gap-1.5 text-[13px] font-semibold">
              <ShieldCheck size={15} /> Revisão antes de exportar
            </p>
            {findings.length ? (
              <>
                <p className="mt-0.5 text-[12px] text-base-content/75">Encontramos dados técnicos que podem identificar o aparelho ou a rede no relatório e nos registros filtrados:</p>
                <ul className="mt-1 space-y-0.5 text-[12px]">
                  {findings.map((f) => (
                    <li key={f.id}>
                      <strong>{f.label}</strong> ({fmtInt(f.count)}): <span className="font-mono text-[11px] text-base-content/60">{f.samples.join(", ")}</span>
                    </li>
                  ))}
                </ul>
                <ToolSwitch label="Mascarar esses dados nas exportações e no texto copiado" checked={mask} onChange={setMask} className="mt-1" />
              </>
            ) : (
              <p className="mt-0.5 text-[12px] text-base-content/70">Nenhum endereço de rede, número de série ou nome de Wi-Fi reconhecido. Mesmo assim, confira a prévia.</p>
            )}
          </section>

          <details>
            <summary className="cursor-pointer text-[12px] font-semibold text-base-content/70">Prévia do texto</summary>
            <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md border border-base-300 bg-base-200/50 p-2.5 font-mono text-[11px] leading-relaxed">{out(text)}</pre>
          </details>
        </div>
      </ToolDialog>

      {printing && (
        <div id={PRINT_ID} className="hidden print:block">
          <style>{`@media print { @page { size: A4; margin: 14mm; } body * { visibility: hidden !important; } #${PRINT_ID}, #${PRINT_ID} * { visibility: visible !important; } #${PRINT_ID} { position: absolute; left: 0; top: 0; width: 100%; color: #000; background: #fff; } }`}</style>
          <p style={{ font: "700 10px/1.2 monospace", letterSpacing: "0.08em", textTransform: "uppercase", margin: 0 }}>RoboStage · QuickBrick Studio · DebugDeck</p>
          <h1 style={{ font: "900 22px/1.2 sans-serif", margin: "4px 0 10px" }}>{form.testName || "Relatório de diagnóstico"}</h1>
          <pre style={{ whiteSpace: "pre-wrap", font: "11px/1.5 monospace", margin: 0 }}>{out(text)}</pre>
        </div>
      )}
    </>
  );
}

function Area({ label, value, onChange, placeholder, action }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; action?: React.ReactNode }) {
  const id = useId();
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[11px] font-semibold text-base-content/60">
          {label}
        </label>
        {action}
      </div>
      <textarea id={id} value={value} onChange={(e) => onChange(e.target.value.slice(0, 4000))} placeholder={placeholder} rows={3} className={cn(field, "resize-y")} />
    </div>
  );
}

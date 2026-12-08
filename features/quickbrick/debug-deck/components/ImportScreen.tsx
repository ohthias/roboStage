"use client";

import { useRef, useState, type DragEvent } from "react";
import { ClipboardPaste, FileUp, FlaskConical, Lock, ScanSearch, ShieldAlert } from "lucide-react";
import { InlineAlert, ToolButton, ToolDialog, cn } from "@/components/stage";
import { ACCEPTED_EXTENSIONS, DEBUG_DECK_CONFIG } from "../lib/config";
import LogSourcesGuide from "./LogSourcesGuide";
import { ProcessingBar } from "./ProcessingBar";

export default function ImportScreen({
  busy,
  error,
  onFile,
  onPaste,
  onDemo,
  onDismissError,
}: {
  busy: string | null;
  error: string | null;
  onFile: (file: File) => void;
  onPaste: (text: string) => void;
  onDemo: () => void;
  onDismissError: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState("");

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-3">
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(",")}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          aria-busy={!!busy}
          className={cn(
            "relative flex min-h-72 flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors",
            drag ? "border-primary bg-primary/[0.06]" : "border-base-300 bg-base-100",
          )}
        >
          {/* grade de bancada, discreta */}
          <div aria-hidden className="stage-dots pointer-events-none absolute inset-0 opacity-40 [background-size:14px_14px]" />
          <span className="relative grid size-14 place-items-center rounded-xl bg-base-200 text-base-content/70">
            <ScanSearch size={28} />
          </span>
          <div className="relative space-y-1">
            <p className="text-lg font-black tracking-tight">{drag ? "Solte para analisar" : "Arraste o log ou a telemetria até aqui"}</p>
            <p className="font-mono text-[12px] text-base-content/55">
              {ACCEPTED_EXTENSIONS.join(" · ")} · até {DEBUG_DECK_CONFIG.maxFileMB} MB
            </p>
          </div>
          <div className="relative flex flex-wrap justify-center gap-2">
            <ToolButton variant="primary" size="md" icon={<FileUp />} onClick={() => inputRef.current?.click()} disabled={!!busy}>
              Selecionar arquivo
            </ToolButton>
            <ToolButton size="md" icon={<ClipboardPaste />} onClick={() => setPasteOpen(true)} disabled={!!busy}>
              Colar conteúdo
            </ToolButton>
            <ToolButton size="md" variant="ghost" icon={<FlaskConical />} onClick={onDemo} disabled={!!busy}>
              Experimentar com arquivo demonstrativo
            </ToolButton>
          </div>
          {busy && (
            <div className="relative w-full max-w-sm">
              <ProcessingBar label={busy} />
            </div>
          )}
        </div>

        {error && (
          <InlineAlert type="error" title="Não foi possível analisar" onClose={onDismissError}>
            {error}
          </InlineAlert>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          <InlineAlert type="info" title="Processado só no seu navegador">
            <span className="inline-flex items-start gap-1">
              <Lock size={13} className="mt-0.5 shrink-0" />
              Nenhum log é enviado a servidores. Ao sair da página ou limpar a sessão, tudo é descartado.
            </span>
          </InlineAlert>
          <InlineAlert type="warning" title="Logs têm dados técnicos">
            <span className="inline-flex items-start gap-1">
              <ShieldAlert size={13} className="mt-0.5 shrink-0" />
              Podem conter identificadores do aparelho, endereços de rede e nomes de Wi-Fi. Você revisa tudo antes de exportar.
            </span>
          </InlineAlert>
        </div>
      </div>

      <aside aria-labelledby="dd-guide" className="space-y-2">
        <h2 id="dd-guide" className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
          Onde encontrar os logs do robô
        </h2>
        <LogSourcesGuide />
      </aside>

      <ToolDialog
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        size="lg"
        title="Colar conteúdo do log"
        description="Cole linhas do Logcat, do robotControllerLog.txt, um CSV ou um JSON."
        footer={
          <>
            <ToolButton onClick={() => setPasteOpen(false)}>Cancelar</ToolButton>
            <ToolButton
              variant="primary"
              icon={<ScanSearch />}
              disabled={!pasted.trim()}
              onClick={() => {
                setPasteOpen(false);
                onPaste(pasted);
                setPasted("");
              }}
            >
              Analisar
            </ToolButton>
          </>
        }
      >
        <label className="sr-only" htmlFor="dd-paste">
          Conteúdo do log
        </label>
        <textarea
          id="dd-paste"
          data-autofocus
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          spellCheck={false}
          placeholder="12-04 14:03:21.512  2817  2850 W LynxModule: Problem communicating with Expansion Hub…"
          className="h-72 w-full resize-y rounded-md border border-base-300 bg-base-100 p-2.5 font-mono text-[12px] leading-relaxed focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <p className="mt-1 text-right font-mono text-[11px] text-base-content/45">{pasted ? `${pasted.split("\n").length.toLocaleString("pt-BR")} linhas` : ""}</p>
      </ToolDialog>
    </div>
  );
}

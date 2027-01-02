"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Check, ClipboardCopy, Eraser, FileDown, ImagePlus, Printer, Trash2 } from "lucide-react";

import { InlineAlert, Panel, PropertyRow, Segmented, ToolButton, ToolInput, ToolSwitch, cn } from "@robostage/stageui";
import type { DocSettings } from "@/features/quickdoc/types";
import { ACCENT_PRESETS, HEX } from "@/features/quickdoc/lib/storage";
import { LOGO_ACCEPT, LogoError, processLogo } from "@/features/quickdoc/lib/logo";
import { ToolSpinner } from "@/components/kit";

export type ExportActions = {
  onPdf: () => void;
  onPrint: () => void;
  onCopy: () => void;
  onClear: () => void;
  busy?: boolean;
};

function Field({ label, children, htmlFor }: { label: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-[12px] font-semibold text-base-content/75">
        {label}
      </label>
      {children}
    </div>
  );
}

export function CustomizePanel({ settings, clean, onChange, actions }: { settings: DocSettings; /** estilo em uso neste documento */ clean: boolean; onChange: (patch: Partial<DocSettings>) => void; actions: ExportActions }) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const custom = !ACCENT_PRESETS.some((p) => p.value === settings.accent);

  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    setLogoError(null);
    setLogoBusy(true);
    try {
      onChange({ logo: await processLogo(file) });
    } catch (e) {
      setLogoError(e instanceof LogoError ? e.message : "Não foi possível usar esta imagem.");
    } finally {
      setLogoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="space-y-3">
      <Panel title="Equipe">
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field label="Nome da equipe" htmlFor={`${id}-team`}>
            <ToolInput id={`${id}-team`} value={settings.teamName} maxLength={80} placeholder="Ex.: Equipe Bit" onChange={(e) => onChange({ teamName: e.target.value })} />
          </Field>
          <Field label="Número" htmlFor={`${id}-number`}>
            <ToolInput id={`${id}-number`} value={settings.teamNumber} maxLength={20} placeholder="1234" inputMode="numeric" onChange={(e) => onChange({ teamNumber: e.target.value })} />
          </Field>
        </div>
        <div className="mt-3 space-y-1.5">
          <p className="text-[12px] font-semibold text-base-content/75">Logotipo</p>
          <div className="flex items-center gap-3">
            <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-md border border-dashed border-base-300 bg-white">
              {settings.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={settings.logo.dataUrl} alt="Logotipo atual" className="max-h-full max-w-full object-contain" />
              ) : (
                <ImagePlus className="size-5 text-[#9b948a]" aria-hidden />
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <input ref={fileRef} id={`${id}-logo`} type="file" accept={LOGO_ACCEPT} className="sr-only" onChange={(e) => pickLogo(e.target.files?.[0])} />
              <ToolButton icon={logoBusy ? <ToolSpinner size="xs" /> : <ImagePlus />} onClick={() => fileRef.current?.click()} disabled={logoBusy}>
                {settings.logo ? "Trocar" : "Escolher imagem"}
              </ToolButton>
              {settings.logo && (
                <ToolButton variant="ghost" icon={<Trash2 />} onClick={() => onChange({ logo: null })}>
                  Remover
                </ToolButton>
              )}
            </div>
          </div>
          <p className="text-[11px] text-base-content/50">PNG, JPG, WebP ou SVG. A imagem é reduzida e fica só neste aparelho.</p>
          {logoError && <InlineAlert type="error" onClose={() => setLogoError(null)}>{logoError}</InlineAlert>}
        </div>
      </Panel>

      <Panel title="Aparência e página">
        <p id={`${id}-accent`} className="mb-1.5 text-[12px] font-semibold text-base-content/75">
          Cor de destaque
        </p>
        <div role="radiogroup" aria-labelledby={`${id}-accent`} className="flex flex-wrap items-center gap-1.5">
          {ACCENT_PRESETS.map((p) => {
            const on = settings.accent === p.value;
            return (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={p.label}
                title={p.label}
                onClick={() => onChange({ accent: p.value })}
                className={cn("grid size-8 place-items-center rounded-md border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary", on ? "border-base-content" : "border-transparent hover:scale-105")}
                style={{ background: p.value }}
              >
                {on && <Check className="size-4 text-white drop-shadow" aria-hidden />}
              </button>
            );
          })}
          <label className={cn("relative grid size-8 cursor-pointer place-items-center overflow-hidden rounded-md border-2", custom ? "border-base-content" : "border-base-300")} title="Outra cor">
            <span className="sr-only">Outra cor</span>
            <input
              type="color"
              value={HEX.test(settings.accent) ? settings.accent : "#cf2a2a"}
              onChange={(e) => onChange({ accent: e.target.value.toLowerCase() })}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <span aria-hidden className="size-full" style={{ background: custom ? settings.accent : "conic-gradient(#cf2a2a,#b7791f,#16a34a,#1e459f,#7c3aed,#cf2a2a)" }} />
          </label>
        </div>

        <div className="mt-3 divide-y divide-base-300">
          <PropertyRow label="Estilo">
            <Segmented
              label="Estilo da folha"
              value={clean ? "clean" : "stage"}
              onChange={(v) => onChange({ style: v })}
              options={[
                { value: "stage", label: "RoboStage" },
                { value: "clean", label: "Limpo", title: "Sem a marca do RoboStage, para entregar aos juízes" },
              ]}
            />
          </PropertyRow>
          <PropertyRow label="Tamanho">
            <Segmented
              label="Tamanho do papel"
              value={settings.pageSize}
              onChange={(v) => onChange({ pageSize: v })}
              options={[
                { value: "A4", label: "A4" },
                { value: "A5", label: "A5" },
              ]}
            />
          </PropertyRow>
          <PropertyRow label="Orientação">
            <Segmented
              label="Orientação"
              value={settings.orientation}
              onChange={(v) => onChange({ orientation: v })}
              options={[
                { value: "portrait", label: "Retrato" },
                { value: "landscape", label: "Paisagem" },
              ]}
            />
          </PropertyRow>
        </div>
      </Panel>

      <Panel title="Conteúdo">
        <PropertyRow label="Documento">
          <Segmented
            label="Documento preenchido ou em branco"
            value={settings.mode}
            onChange={(v) => onChange({ mode: v })}
            options={[
              { value: "filled", label: "Preenchido" },
              { value: "blank", label: "Em branco" },
            ]}
          />
        </PropertyRow>
        <p className="mb-1 text-[11px] text-base-content/50">
          {settings.mode === "blank" ? "Campos vazios com linhas e caixas para preencher à mão. O que você digitou continua salvo." : "Mostra o que foi digitado; campos opcionais vazios ficam de fora."}
        </p>
        <div className="divide-y divide-base-300">
          <ToolSwitch label="Mostrar data" checked={settings.showDate} onChange={(v) => onChange({ showDate: v })} />
          <ToolSwitch label="Mostrar responsáveis" checked={settings.showResponsibles} onChange={(v) => onChange({ showResponsibles: v })} />
          <ToolSwitch label="Espaço para assinaturas" checked={settings.showSignatures} onChange={(v) => onChange({ showSignatures: v })} />
          {settings.mode === "blank" && <ToolSwitch label="Incluir campos opcionais" checked={settings.includeOptional} onChange={(v) => onChange({ includeOptional: v })} />}
        </div>
      </Panel>

      <Panel title="Exportar">
        <div className="grid grid-cols-2 gap-2">
          <ToolButton variant="primary" size="md" className="col-span-2" icon={actions.busy ? <ToolSpinner size="xs" /> : <FileDown />} onClick={actions.onPdf} disabled={actions.busy}>
            Baixar PDF {settings.mode === "blank" ? "em branco" : ""}
          </ToolButton>
          <ToolButton size="md" icon={<Printer />} onClick={actions.onPrint}>
            Imprimir
          </ToolButton>
          <ToolButton size="md" icon={<ClipboardCopy />} onClick={actions.onCopy}>
            Copiar texto
          </ToolButton>
          <ToolButton size="md" variant="danger" className="col-span-2" icon={<Eraser />} onClick={actions.onClear}>
            Limpar campos
          </ToolButton>
        </div>
      </Panel>
    </div>
  );
}

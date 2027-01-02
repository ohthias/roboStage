"use client";

import { useEffect, useRef, useState } from "react";
import { ImageOff, Loader2, Upload } from "lucide-react";
import { DocCover, docCoverStyle } from "./doc-cover";
import { SWATCHES } from "./editor-colors";
import { GRADIENTS } from "@/features/stagebook/lib/doc-icon";
import {
  COVER_IMAGES,
  parseDocCover,
  serializeDocCover,
  type DocCoverValue,
} from "@/features/stagebook/lib/doc-cover";
import { IMAGE_ACCEPT, ImageUploadError, uploadImageToAcervo } from "./images/image-upload";
import { ToolButton } from "@robostage/stageui/tool/Tool";

const ringOn = "ring-2 ring-primary ring-offset-1 ring-offset-base-100";
const label = "mb-1.5 mt-3 text-[11px] font-medium uppercase tracking-wide text-base-content/40 first:mt-0";

/**
 * Seletor de capa: imagem enviada pela equipe (vai para o Acervo), imagens
 * prontas (paisagens e temas de robótica), cores da paleta e gradientes.
 */
export function DocCoverPicker({
  value,
  onChange,
  onClose,
}: {
  value: string | null;
  onChange: (next: string | null) => void;
  onClose: () => void;
}) {
  const current = parseDocCover(value);
  const rootRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"soft" | "solid">(current?.kind === "palette" ? current.mode : "soft");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const { assetId } = await uploadImageToAcervo(file);
      onChange(serializeDocCover({ kind: "asset", id: assetId }));
      onClose();
    } catch (e) {
      setUploadError(e instanceof ImageUploadError ? e.message : "Não foi possível enviar a imagem.");
    } finally {
      setUploading(false);
    }
  }

  useEffect(() => {
    const down = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!rootRef.current?.contains(t) && !t.closest("[data-cover-trigger]")) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      onClose();
      document.querySelector<HTMLElement>("[data-cover-trigger]")?.focus();
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [onClose]);

  const set = (v: DocCoverValue | null) => onChange(serializeDocCover(v));
  const is = (pred: (c: DocCoverValue) => boolean) => !!current && pred(current);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label="Escolher capa da página"
      className="absolute left-0 top-full z-50 mt-2 max-h-[70vh] w-[26rem] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-base-300 bg-base-100 p-3 shadow-2xl"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium">Capa da página</span>
        {current && (
          <ToolButton
            type="button"
            variant="ghost" size="xs" className="gap-1 text-error"
            onClick={() => {
              onChange(null);
              onClose();
            }}
          >
            <ImageOff size={12} /> Remover capa
          </ToolButton>
        )}
      </div>

      <button
        type="button"
        disabled={uploading}
        onClick={() => fileRef.current?.click()}
        className={`flex w-full items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-sm transition-colors ${
          current?.kind === "asset" ? "border-primary bg-primary/5 text-primary" : "border-base-300 text-base-content/70 hover:border-primary/50 hover:bg-base-200/50"
        }`}
      >
        {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
        {uploading ? "Enviando…" : current?.kind === "asset" ? "Trocar a imagem enviada" : "Enviar uma imagem"}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          void upload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {uploadError && <p className="mt-1.5 text-xs text-error">{uploadError}</p>}

      <div className={label}>Imagens</div>
      <div className="grid grid-cols-3 gap-2">
        {COVER_IMAGES.map((img) => {
          const on = is((c) => c.kind === "image" && c.id === img.id);
          return (
            <button
              key={img.id}
              type="button"
              title={img.label}
              aria-label={`Imagem: ${img.label}`}
              aria-pressed={on}
              onClick={() => set({ kind: "image", id: img.id })}
              className={`group relative h-12 overflow-hidden rounded-lg border border-base-300 transition-transform hover:scale-[1.03] ${on ? ringOn : ""}`}
            >
              <DocCover value={{ kind: "image", id: img.id }} className="h-full" />
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <div className={label}>Cores</div>
        <div className="mt-3 flex gap-1">
          {(["soft", "solid"] as const).map((m) => (
            <ToolButton
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                if (current?.kind === "palette") set({ ...current, mode: m });
              }}
              variant="ghost" size="xs" active={mode === m} className="h-6 px-2 font-normal"
            >
              {m === "soft" ? "Suave" : "Sólido"}
            </ToolButton>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {SWATCHES.map((s) => {
          const on = is((c) => c.kind === "palette" && c.id === s.id);
          return (
            <button
              key={s.id}
              type="button"
              title={s.label}
              aria-label={`Cor ${s.label}`}
              aria-pressed={on}
              className={`h-7 w-7 rounded-lg border border-base-300 transition-transform hover:scale-110 ${on ? ringOn : ""}`}
              style={docCoverStyle({ kind: "palette", id: s.id, mode })}
              onClick={() => set({ kind: "palette", id: s.id, mode })}
            />
          );
        })}
      </div>

      <div className={label}>Gradientes</div>
      <div className="flex flex-wrap gap-1.5">
        {GRADIENTS.map((g) => {
          const on = is((c) => c.kind === "gradient" && c.id === g.id);
          return (
            <button
              key={g.id}
              type="button"
              title={g.label}
              aria-label={`Gradiente ${g.label}`}
              aria-pressed={on}
              className={`h-7 w-12 rounded-lg border border-base-300 transition-transform hover:scale-110 ${on ? ringOn : ""}`}
              style={docCoverStyle({ kind: "gradient", id: g.id })}
              onClick={() => set({ kind: "gradient", id: g.id })}
            />
          );
        })}
      </div>
    </div>
  );
}

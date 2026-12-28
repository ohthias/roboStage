"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { IconButton, InlineAlert, ToolButton, ToolInput, cn } from "@robostage/stageui";
import { ToolSpinner } from "@/components/kit";
import type { DocImage, ImagesField } from "@/features/quickdoc/types";
import { LOGO_ACCEPT, LogoError } from "@/features/quickdoc/lib/logo";
import { maxImages } from "@/features/quickdoc/lib/values";
import { useDocImages } from "./images-context";

/** Fotos do documento: escolher, soltar ou colar; cada uma com legenda e ordem. */
export function ImagesInput({ field, value, onChange, inputId }: { field: ImagesField; value: DocImage[]; onChange: (v: DocImage[]) => void; inputId: string }) {
  const { map, add } = useDocImages();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const max = maxImages(field);
  const full = value.length >= max;

  const take = async (files: readonly File[]) => {
    const list = files.filter((f) => f.type.startsWith("image/"));
    if (!list.length || busy) return;
    setBusy(true);
    setError(null);
    const added: DocImage[] = [];
    try {
      for (const f of list.slice(0, max - value.length)) added.push(await add(f));
      if (list.length > max - value.length) setError(`Cabem ${max} imagens neste campo.`);
    } catch (e) {
      setError(e instanceof LogoError ? e.message : "Não foi possível guardar a imagem neste navegador.");
    } finally {
      if (added.length) onChange([...value, ...added]);
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  };
  const move = (i: number, by: number) => {
    const next = [...value];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };

  return (
    <div
      className={cn("space-y-2 rounded-md", over && "outline-2 outline-offset-4 outline-primary")}
      onDragOver={(e) => {
        if (full || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        void take([...e.dataTransfer.files]);
      }}
      onPaste={(e) => {
        if (!e.clipboardData.files.length) return;
        e.preventDefault();
        void take([...e.clipboardData.files]);
      }}
    >
      {value.length > 0 && (
        <ul className="grid gap-2 @md:grid-cols-2">
          {value.map((img, i) => (
            <li key={img.id} className="rounded-md border border-base-300 bg-base-100 p-2">
              <div className="grid h-32 place-items-center overflow-hidden rounded bg-base-200">
                {map[img.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- data URL local
                  <img src={map[img.id]} alt={img.caption || `Imagem ${i + 1}`} className="max-h-32 max-w-full object-contain" />
                ) : (
                  <span className="text-xs text-base-content/60">Imagem não encontrada neste navegador</span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-1">
                <ToolInput
                  aria-label={`Legenda da imagem ${i + 1}`}
                  placeholder="Legenda"
                  maxLength={300}
                  value={img.caption}
                  onChange={(e) => onChange(value.map((x) => (x.id === img.id ? { ...x, caption: e.target.value } : x)))}
                />
                {value.length > 1 && (
                  <>
                    <IconButton label="Mover para antes" icon={<ArrowLeft />} size="xs" disabled={i === 0} onClick={() => move(i, -1)} />
                    <IconButton label="Mover para depois" icon={<ArrowRight />} size="xs" disabled={i === value.length - 1} onClick={() => move(i, 1)} />
                  </>
                )}
                <IconButton label={`Remover imagem ${i + 1}`} icon={<Trash2 />} size="xs" onClick={() => onChange(value.filter((x) => x.id !== img.id))} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <input ref={file} id={inputId} type="file" multiple accept={LOGO_ACCEPT} className="sr-only" tabIndex={-1} onChange={(e) => void take([...(e.target.files ?? [])])} />
      <div className="flex flex-wrap items-center gap-2">
        <ToolButton icon={busy ? <ToolSpinner size="xs" /> : <ImagePlus />} disabled={busy || full} onClick={() => file.current?.click()}>
          Adicionar imagens
        </ToolButton>
        <span className="text-[11px] text-base-content/60">{full ? `Limite de ${max} imagens.` : "Ou solte aqui. Ficam só neste navegador."}</span>
      </div>
      {error && (
        <InlineAlert type="warning" onClose={() => setError(null)}>
          {error}
        </InlineAlert>
      )}
    </div>
  );
}

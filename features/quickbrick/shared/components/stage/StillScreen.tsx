"use client";

import { useEffect, useMemo, useRef } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { useToast } from "@/components/providers/ToastContext";
import type { ScreenImage } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { putBlob } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { uid } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { drawFit, loadImage, mediaUrl, SCREEN_H, SCREEN_W, screenCanvas, type ScreenSource } from "@/features/quickbrick/shared/lib/stage3d/screen";

/** telão com uma imagem parada, para o Design de palcos */
export function useStillScreen(image: ScreenImage | null | undefined): ScreenSource {
  const source = useMemo(() => {
    const canvas = screenCanvas();
    const listeners = new Set<() => void>();
    const state = { on: false };
    const show = (img: HTMLImageElement | null) => {
      const g = canvas.getContext("2d")!;
      g.fillStyle = "#000";
      g.fillRect(0, 0, SCREEN_W, SCREEN_H);
      if (img) drawFit(g, img, img.naturalWidth, img.naturalHeight, "contain");
      state.on = !!img;
      listeners.forEach((fn) => fn());
    };
    return {
      show,
      canvas,
      active: () => state.on,
      subscribe: (fn: () => void) => {
        listeners.add(fn);
        return () => void listeners.delete(fn);
      },
    };
  }, []);
  const key = image?.blobKey;
  useEffect(() => {
    let alive = true;
    (async () => {
      const url = image ? await mediaUrl(image) : null;
      const img = url ? await loadImage(url).catch(() => null) : null;
      if (url) URL.revokeObjectURL(url);
      if (alive) source.show(img);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, source]);
  return source;
}

export function ScreenImageField({ value, onChange }: { value: ScreenImage | null | undefined; onChange: (v: ScreenImage | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const { addToast } = useToast();
  async function pick(f: File) {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type) || f.size > 20 * 1024 * 1024) return addToast("Use uma imagem PNG, JPG, WebP ou GIF de até 20 MB.");
    const blobKey = uid("tel-");
    await putBlob(blobKey, f);
    onChange({ name: f.name.replace(/\.[^.]+$/, ""), blobKey, mime: f.type });
  }
  return (
    <div className="text-xs">
      <div className="flex items-center gap-1.5">
        <ToolButton size="xs" onClick={() => input.current?.click()}>
          <ImagePlus size={12} /> {value ? "Trocar imagem" : "Pôr imagem"}
        </ToolButton>
        {value && (
          <>
            <span className="min-w-0 flex-1 truncate">{value.name}</span>
            <ToolButton variant="ghost" size="xs" className="text-error" onClick={() => onChange(null)}>
              <Trash2 size={12} /> Tirar
            </ToolButton>
          </>
        )}
      </div>
      <p className="mt-1.5 leading-relaxed text-base-content/60">Fica no telão enquanto a cena não mostra outra coisa. Vídeos, textos e contagem entram no Criador de cenas.</p>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        aria-label="Imagem do telão"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) pick(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

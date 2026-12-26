"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { finishAssetUpload, requestAssetUpload } from "../actions";
import { ASSET_MAX_BYTES, formatBytes } from "../lib/asset-core";
import { ToolButton } from "@robostage/stageui/tool/Tool";

/**
 * Envio ao Acervo: o arquivo vai direto do navegador para o R2 (URL
 * pré-assinada), como no QuickBrick, e o servidor só confere e registra.
 * Aceita vários arquivos de uma vez e arrastar e soltar.
 */
export function AssetUploader({ enabled, projectId, compact = false }: { enabled: boolean; projectId?: string; compact?: boolean }) {
  const router = useRouter();
  const { addToast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [over, setOver] = useState(false);

  const upload = async (files: File[]) => {
    if (!files.length) return;
    setProgress({ done: 0, total: files.length });
    let ok = 0;
    for (const [i, file] of files.entries()) {
      try {
        if (file.size > ASSET_MAX_BYTES) throw new Error(`${file.name}: maior que ${formatBytes(ASSET_MAX_BYTES)}.`);
        const prep = await requestAssetUpload({ fileName: file.name, size: file.size });
        if (!prep.ok) throw new Error(prep.error);
        const put = await fetch(prep.data.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
        if (!put.ok) throw new Error(`${file.name}: o envio falhou (${put.status}).`);
        const done = await finishAssetUpload({ key: prep.data.key, fileName: file.name, contentType: file.type, projectId });
        if (!done.ok) throw new Error(done.error);
        if (done.data.reused) addToast(`${file.name} já estava no Acervo: usamos o arquivo existente.`, "info");
        ok++;
      } catch (error) {
        addToast(error instanceof Error ? error.message : "Não foi possível enviar.", "error");
      }
      setProgress({ done: i + 1, total: files.length });
    }
    setProgress(null);
    if (ok) addToast(ok === 1 ? "Arquivo enviado ao Acervo." : `${ok} arquivos enviados ao Acervo.`, "success");
    router.refresh();
  };

  if (!enabled) {
    return <p className="text-xs text-base-content/50">O envio de arquivos não está configurado neste ambiente (Cloudflare R2).</p>;
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void upload([...e.dataTransfer.files]);
      }}
      className={compact ? "" : `rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-colors ${over ? "border-[#D96936] bg-[#D96936]/5" : "border-base-300"}`}
    >
      <input ref={input} type="file" multiple hidden onChange={(e) => void upload([...(e.target.files ?? [])])} />
      <ToolButton type="button" variant="primary" className="gap-1.5" disabled={!!progress} onClick={() => input.current?.click()}>
        {progress ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
        {progress ? `Enviando ${progress.done}/${progress.total}…` : "Enviar arquivos"}
      </ToolButton>
      {!compact && (
        <p className="mt-2 text-xs text-base-content/50">
          ou arraste para cá · até {formatBytes(ASSET_MAX_BYTES)} por arquivo · imagens, vídeos, PDFs, código, CAD, Studio 2.0, CSV/JSON…
        </p>
      )}
    </div>
  );
}

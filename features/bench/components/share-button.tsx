"use client";

import { Share2 } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { IconButton } from "@robostage/stageui/tool/Tool";

/** Compartilha pelo sistema; onde não existe (computador), copia o endereço. */
export function ShareButton({ title, url }: { title: string; url: string }) {
  const { addToast } = useToast();
  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      addToast("Endereço copiado.", "success");
    } catch (error) {
      // Fechar a janela de compartilhar não é erro.
      if ((error as Error)?.name !== "AbortError") addToast("Não deu para copiar o endereço.", "error");
    }
  };
  return <IconButton label={`Compartilhar ${title}`} icon={<Share2 />} onClick={() => void share()} />;
}

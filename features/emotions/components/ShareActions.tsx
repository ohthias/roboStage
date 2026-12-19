"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { cn } from "@/components/stage";
import { useToast } from "@/components/providers/ToastContext";

const subscribeNothing = () => () => {};

/**
 * Compartilhar por link e redes. Usa o compartilhamento nativo quando o
 * aparelho oferece (celular), e links diretos para WhatsApp, X, LinkedIn e
 * Facebook. Nenhum contador: compartilhar não vira métrica.
 */
export function ShareActions({
  path,
  title,
  text,
  className,
  tone = "base",
}: {
  /** Caminho interno (`/faz-parte/...`). */
  path: string;
  title: string;
  text: string;
  className?: string;
  tone?: "base" | "inverse";
}) {
  const { addToast } = useToast();
  const [copied, setCopied] = useState(false);
  // Só existe no navegador (e quase sempre só no celular): o servidor renderiza sem o botão.
  const canShare = useSyncExternalStore(
    subscribeNothing,
    () => typeof navigator.share === "function",
    () => false,
  );

  const url = () => `${window.location.origin}${path}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      addToast("Link copiado.", "success");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      addToast("Não foi possível copiar o link.", "error");
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title, text, url: url() });
    } catch {
      /* cancelado */
    }
  };

  const open = (network: "whatsapp" | "x" | "linkedin" | "facebook") => {
    const u = encodeURIComponent(url());
    const t = encodeURIComponent(text);
    const href = {
      whatsapp: `https://wa.me/?text=${t}%20${u}`,
      x: `https://x.com/intent/post?text=${t}&url=${u}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    }[network];
    window.open(href, "_blank", "noopener,noreferrer");
  };

  const btn = cn(
    "inline-flex h-9 items-center gap-2 rounded-tl-lg rounded-br-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    tone === "inverse"
      ? "border-current/25 hover:bg-current/10"
      : "border-base-300 bg-base-100 hover:border-primary hover:text-primary",
  );

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)} role="group" aria-label="Compartilhar">
      {canShare && (
        <button type="button" className={btn} onClick={nativeShare}>
          <Share2 size={16} aria-hidden /> Compartilhar
        </button>
      )}
      <button type="button" className={btn} onClick={copy}>
        {copied ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
        {copied ? "Copiado" : "Copiar link"}
      </button>
      <button type="button" className={btn} onClick={() => open("whatsapp")}>
        WhatsApp
      </button>
      <button type="button" className={btn} onClick={() => open("x")}>
        X
      </button>
      <button type="button" className={btn} onClick={() => open("linkedin")}>
        LinkedIn
      </button>
      <button type="button" className={btn} onClick={() => open("facebook")}>
        Facebook
      </button>
    </div>
  );
}

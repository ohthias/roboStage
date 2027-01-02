"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

/** Bloco de código com contraste fixo e botão copiar que informa o resultado. */
export function CodeBlock({ code, language = "cpp", caption }: { code: string; language?: string; caption?: string }) {
  const [status, setStatus] = useState<"idle" | "ok" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("ok");
    } catch {
      setStatus("fail");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2500);
  };

  return (
    <figure className="not-prose my-6 overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-content/10 bg-[#16130f] text-[#f3ecdc]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/55">{caption ?? language}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#fabd32]"
        >
          {status === "ok" ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
          {status === "ok" ? "Copiado" : status === "fail" ? "Não foi possível copiar" : "Copiar código"}
        </button>
      </div>
      <pre tabIndex={0} className="overflow-x-auto px-4 py-4 text-[13px] leading-6">
        <code className="font-mono">{code}</code>
      </pre>
      <span className="sr-only" role="status" aria-live="polite">
        {status === "ok" ? "Código copiado para a área de transferência." : status === "fail" ? "Não foi possível copiar o código." : ""}
      </span>
    </figure>
  );
}

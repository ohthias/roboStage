"use client";

import { useEffect, useRef } from "react";

/** O texto do item é a chave: serve na leitura corrida e no passo a passo, e sobrevive a uma republicação. */
const keyOf = (li: Element | null) => (li?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 120);

/**
 * HTML gerado no servidor a partir dos nós do editor, com todo texto escapado
 * (export-document.ts). Aqui os itens de marcar ganham vida, e o link do
 * simulador pode abrir dentro da aula.
 */
export function LessonHtml({ html, checks, onCheck, onChallenge, className }: { html: string; checks?: ReadonlySet<string>; onCheck?: (key: string, on: boolean) => void; onChallenge?: (href: string) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelectorAll<HTMLInputElement>('.sb-checklist input[type="checkbox"]').forEach((box) => {
      const key = keyOf(box.closest("li"));
      box.disabled = !onCheck;
      box.setAttribute("aria-label", key);
      if (checks) box.checked = checks.has(key);
    });
  }, [html, checks, onCheck]);
  // Ouvinte nativo: o `onChange` do React não dispara para campos que ele não criou.
  useEffect(() => {
    const root = ref.current;
    if (!root || !onCheck) return;
    const change = (e: Event) => {
      const box = e.target as HTMLInputElement;
      if (box.type === "checkbox") onCheck(keyOf(box.closest("li")), box.checked);
    };
    root.addEventListener("change", change);
    return () => root.removeEventListener("change", change);
  }, [onCheck]);
  return (
    <div
      ref={ref}
      className={className}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        const link = target.closest("a");
        if (link && onChallenge && link.origin === window.location.origin && link.pathname === "/obr/simulador" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault();
          onChallenge(link.pathname + link.search);
          return;
        }
        // O item inteiro marca, não só o quadradinho: no celular ele é pequeno.
        const li = target.closest(".sb-checklist li");
        const box = li?.querySelector<HTMLInputElement>(':scope > input[type="checkbox"]');
        if (box && onCheck && target !== box && !link) box.click();
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

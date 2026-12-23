"use client";

import { cn } from "../lib";

/**
 * SkipLink — primeiro Tab da página: pula a navegação e vai direto ao alvo.
 * Sem `targetId`, procura `#conteudo` e, se a página não marcou, o <main id="conteudo">.
 * Fica no layout raiz; páginas novas só precisam ter um <main id="conteudo">.
 */
export function SkipLink({
  targetId,
  label = "Pular para o conteúdo",
  className,
}: {
  targetId?: string;
  label?: string;
  className?: string;
}) {
  return (
    <a
      href={`#${targetId ?? "conteudo"}`}
      onClick={(e) => {
        const target = targetId
          ? document.getElementById(targetId)
          : (document.getElementById("conteudo") ?? document.querySelector<HTMLElement>("main"));
        if (!target) return;
        e.preventDefault();
        if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
        target.focus({ preventScroll: true });
        // Com menu fixo, a margem de rolagem do CSS evita o topo escondido.
        target.scrollIntoView({ block: "start" });
      }}
      className={cn("stage-skip-link", className)}
    >
      {label}
    </a>
  );
}

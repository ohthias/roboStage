"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/stage";

/**
 * Imprime só os cartões das etapas.
 *
 * Copia a grade de cartões para um contêiner no fim do <body>
 * (#esm-print-root), marca o <html> com data-print-cards e abre a
 * impressão: o esm.css tira todo o resto com display:none (assim a
 * página não sai com folhas em branco). Ao fechar, desfaz tudo.
 * Sem JS, Ctrl+P imprime a página inteira, cartões incluídos.
 */
export function PrintCardsButton() {
  const print = () => {
    const area = document.querySelector("[data-print-cards-area]");
    if (!area) return window.print();
    const html = document.documentElement;
    const root = document.createElement("div");
    root.id = "esm-print-root";
    root.appendChild(area.cloneNode(true));
    document.body.appendChild(root);
    html.setAttribute("data-print-cards", "");

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      html.removeAttribute("data-print-cards");
      root.remove();
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    window.print();
    // Navegadores que não disparam afterprint (alguns móveis).
    window.setTimeout(done, 60_000);
  };

  return (
    <Button onClick={print} tone="primary" size="lg" iconLeft={<Printer size={18} aria-hidden />}>
      Imprimir os cartões
    </Button>
  );
}

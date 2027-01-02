"use client";

import { useMemo } from "react";
import { cn } from "@robostage/stageui/lib";
import type { BoardPreviewData } from "../types";
import { useDrawTheme } from "../hooks/useDrawTheme";
import { boardText } from "../lib/board";
import { boardSvg } from "../lib/render";
import "../thinklab.css";

/**
 * O quadro desenhado, para olhar: lista do ThinkLab, Bancada e páginas do
 * Engrena. É o mesmo desenhista do editor e acompanha o tema do site.
 */
export function BoardPreview({ board, name, className = "h-44 rounded-box", decorative }: { board: BoardPreviewData; name: string; className?: string; /** O nome já está escrito ao lado: o leitor de tela pula a figura. */ decorative?: boolean }) {
  const theme = useDrawTheme();
  const svg = useMemo(() => (board.items.length ? boardSvg(board, { theme, background: "transparent", padding: 24, minWidth: 420 }).svg : ""), [board, theme]);
  // O texto do desenho entra no nome: sem ele, quem não vê saberia só o título.
  const text = useMemo(() => (decorative ? "" : boardText(board, 300)), [board, decorative]);
  const label = `Quadro ${name}${board.items.length ? (text ? `: ${text}` : "") : ", ainda vazio"}`;
  return (
    <div {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": label })} className={cn("relative flex items-center justify-center overflow-hidden bg-base-100", className)}>
      {svg ? <div className="size-full p-1 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="text-[13px] text-base-content/70">Quadro em branco</span>}
    </div>
  );
}

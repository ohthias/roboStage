"use client";

import { useMemo } from "react";
import { cn } from "@robostage/stageui/lib";
import type { BoardPreviewData } from "../types";
import { useDrawTheme } from "../hooks/useDrawTheme";
import { boardSvg } from "../lib/render";
import "../thinklab.css";

/**
 * O quadro desenhado, para olhar: lista do ThinkLab, Bancada e páginas do
 * Engrena. É o mesmo desenhista do editor e acompanha o tema do site.
 */
export function BoardPreview({ board, name, className = "h-44 rounded-box" }: { board: BoardPreviewData; name: string; className?: string }) {
  const theme = useDrawTheme();
  const svg = useMemo(() => (board.items.length ? boardSvg(board, { theme, background: "transparent", padding: 24, minWidth: 420 }).svg : ""), [board, theme]);
  return (
    <div role="img" aria-label={board.items.length ? `Quadro ${name}` : `Quadro ${name}, ainda vazio`} className={cn("relative flex items-center justify-center overflow-hidden bg-base-100", className)}>
      {svg ? <div className="size-full p-1 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="text-[13px] text-base-content/60">Quadro em branco</span>}
    </div>
  );
}

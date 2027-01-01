import type { ShapeKind } from "../types";
import { shapeDetail, shapePath } from "../lib/geometry";

/** Nome pelo uso num fluxograma; a figura mostra a forma. */
export const SHAPES: { id: ShapeKind; label: string }[] = [
  { id: "card", label: "Passo" },
  { id: "diamond", label: "Decisão" },
  { id: "pill", label: "Início ou fim" },
  { id: "input", label: "Entrada ou saída" },
  { id: "note", label: "Nota" },
  { id: "ellipse", label: "Círculo" },
  { id: "rect", label: "Retângulo" },
  { id: "doc", label: "Documento" },
  { id: "data", label: "Dados" },
  { id: "hexagon", label: "Preparação" },
  { id: "triangle", label: "Triângulo" },
  { id: "cloud", label: "Nuvem" },
  { id: "bubble", label: "Balão" },
  { id: "chevron", label: "Etapa" },
  { id: "arrow", label: "Seta cheia" },
  { id: "flag", label: "Bandeira" },
  { id: "burst", label: "Explosão" },
  { id: "octagon", label: "Pare" },
  { id: "ticket", label: "Ficha" },
  { id: "folder", label: "Pasta" },
  { id: "delay", label: "Espera" },
  { id: "gear", label: "Engrenagem" },
  { id: "brick", label: "Bloco" },
  { id: "frame", label: "Moldura" },
];

/** A própria forma, em 20 × 20. */
export function ShapeGlyph({ kind }: { kind: ShapeKind }) {
  const tall = kind === "ellipse" || kind === "note" || kind === "triangle" || kind === "data" || kind === "doc";
  const box = kind === "burst" || kind === "gear" || kind === "octagon" ? { x: 2, y: 2, w: 16, h: 16 } : kind === "frame" || kind === "bubble" || kind === "folder" || kind === "brick" || kind === "arrow" ? { x: 1.5, y: 3.5, w: 17, h: 13 } : tall ? { x: 3, y: 2.5, w: 14, h: 15 } : kind === "diamond" || kind === "cloud" ? { x: 1.5, y: 3, w: 17, h: 14 } : { x: 1.5, y: 5, w: 17, h: 10 };
  const detail = kind === "frame" ? "M1.5 8.5H9.5V3.5" : shapeDetail(kind, box);
  return (
    <svg viewBox="0 0 20 20" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" className="size-5!">
      <path d={shapePath(kind, box)} />
      {detail && <path d={detail} />}
    </svg>
  );
}

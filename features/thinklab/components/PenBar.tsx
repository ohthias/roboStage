"use client";

import { Brush, Eraser, Highlighter, PenLine, Shapes, SlidersHorizontal } from "lucide-react";
import { IconButton } from "@robostage/stageui/tool/Tool";
import { withKind, type Pen } from "../lib/draw";
import { BarDivider, Pop, Swatch, TonePicker, toolbarKeys } from "./bits";
import { Weight } from "./SelectionBar";

const PENS = [
  { kind: "pen", label: "Caneta (P)", icon: <PenLine /> },
  { kind: "marker", label: "Marca-texto (M)", icon: <Highlighter /> },
  { kind: "brush", label: "Pincel (B)", icon: <Brush /> },
] as const;

/** Estojo: aparece no lugar da barra de seleção enquanto se desenha. */
export function PenBar({ pen, erasing, onPen, onErase }: { pen: Pen; erasing: boolean; onPen: (p: Pen) => void; onErase: () => void }) {
  return (
    <div role="toolbar" aria-label="Desenho" onKeyDown={toolbarKeys} className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-xl border border-base-300 bg-base-100 p-1 shadow-lg">
      {PENS.map((p) => (
        <IconButton key={p.kind} label={p.label} icon={p.icon} active={!erasing && pen.kind === p.kind} onClick={() => onPen(withKind(pen, p.kind))} />
      ))}
      <IconButton label="Borracha (X): apaga traços inteiros" icon={<Eraser />} active={erasing} onClick={onErase} />
      <BarDivider />
      <Pop label="Cor" icon={<Swatch tone={pen.tone} />}>
        <TonePicker value={pen.tone} onChange={(tone) => onPen({ ...pen, tone })} />
      </Pop>
      <Pop label="Espessura" icon={<SlidersHorizontal />}>
        <Weight items={[pen]} onPatch={(fn) => onPen({ ...pen, weight: (fn({ ...pen, type: "draw" } as never) as { weight: number }).weight })} />
      </Pop>
      {pen.kind === "pen" && !erasing && <IconButton label="Endireitar: círculo, caixa ou reta torta vira a forma certa" icon={<Shapes />} active={pen.tidy} onClick={() => onPen({ ...pen, tidy: !pen.tidy })} />}
    </div>
  );
}

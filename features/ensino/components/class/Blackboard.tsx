"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, Undo2, X } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";

const INKS = [
  { id: "#171717", label: "Preto" },
  { id: "#dc2626", label: "Vermelho" },
  { id: "#1d4ed8", label: "Azul" },
  { id: "#15803d", label: "Verde" },
];
/** Em fundo escuro, tinta clara. */
const CHALKS = [
  { id: "#ffffff", label: "Branco" },
  { id: "#ffd34d", label: "Amarelo" },
  { id: "#ff9b93", label: "Vermelho" },
  { id: "#8fe3b4", label: "Verde" },
];
type Stroke = { ink: string; points: [number, number][] };

/** Desenhar por cima da aula. Os traços são vetores em fração da tela: virar o projetor não os perde. */
export function Blackboard({ dark = false, onClose }: { dark?: boolean; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [ink, setInk] = useState((dark ? CHALKS : INKS)[1].id);
  const [blank, setBlank] = useState(false);
  const live = useRef<Stroke | null>(null);

  useEffect(() => {
    const c = canvas.current!;
    const paint = () => {
      const { width: w, height: h } = c.getBoundingClientRect();
      const k = window.devicePixelRatio || 1;
      c.width = w * k;
      c.height = h * k;
      const g = c.getContext("2d")!;
      g.scale(k, k);
      g.lineCap = g.lineJoin = "round";
      g.lineWidth = 5;
      for (const s of strokes) {
        g.strokeStyle = s.ink;
        g.beginPath();
        s.points.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)));
        // Um toque só também marca.
        if (s.points.length === 1) g.lineTo(s.points[0][0] * w + 0.1, s.points[0][1] * h);
        g.stroke();
      }
    };
    paint();
    const o = new ResizeObserver(paint);
    o.observe(c);
    return () => o.disconnect();
  }, [strokes]);

  const at = (e: React.PointerEvent): [number, number] => {
    const b = canvas.current!.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
  };
  return (
    <div className={cn("absolute inset-0 z-10", blank && "bg-(--sl-bg)")}>
      <canvas
        ref={canvas}
        aria-label="Quadro para desenhar"
        className="size-full cursor-crosshair touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const s = { ink, points: [at(e)] };
          live.current = s;
          setStrokes((l) => [...l, s]);
        }}
        onPointerMove={(e) => {
          const s = live.current;
          if (!s) return;
          const next = { ...s, points: [...s.points, at(e)] };
          live.current = next;
          setStrokes((l) => [...l.slice(0, -1), next]);
        }}
        onPointerUp={() => (live.current = null)}
        onPointerCancel={() => (live.current = null)}
      />
      <div role="toolbar" aria-label="Quadro" className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-base-300 bg-base-100 p-2">
        {(dark ? CHALKS : INKS).map((i) => (
          <button key={i.id} type="button" aria-label={`Caneta ${i.label.toLowerCase()}`} aria-pressed={ink === i.id} onClick={() => setInk(i.id)} className={cn("size-8 rounded-full border-2 border-base-100 outline-2 outline-offset-1", ink === i.id ? "outline" : "outline-none")} style={{ background: i.id, outlineColor: i.id }} />
        ))}
        <ToolButton size="md" icon={<Undo2 />} aria-label="Desfazer" disabled={!strokes.length} onClick={() => setStrokes((l) => l.slice(0, -1))} />
        <ToolButton size="md" icon={<Eraser />} aria-label="Apagar tudo" disabled={!strokes.length} onClick={() => setStrokes([])} />
        <ToolButton size="md" aria-pressed={blank} onClick={() => setBlank(!blank)}>
          {blank ? "Ver a aula" : "Quadro limpo"}
        </ToolButton>
        <ToolButton size="md" icon={<X />} aria-label="Fechar o quadro" onClick={onClose} />
      </div>
    </div>
  );
}

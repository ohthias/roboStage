"use client";

import { useState } from "react";
import { AlignCenter, AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignLeft, AlignRight, AlignStartHorizontal, AlignStartVertical, AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter, ArrowLeft, ArrowRight, Bold, BringToFront, Equal, Frame, Highlighter, CopyPlus, Download, ExternalLink, FlipHorizontal2, Group, MoreHorizontal, MoveUpRight, Scaling, SendToBack, SlidersHorizontal, SquareDashed, Stamp, Sticker, Table2, TextCursorInput, Trash2, Type, Ungroup, Waypoints } from "lucide-react";
import { IconButton, Segmented, ToolButton, ToolMenu, type ToolMenuItem } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { ToolRange } from "@/components/kit";
import type { ArtItem, Fill, Item, LineItem, Look, ShapeKind, Tone } from "../types";
import { artPiece, artValues } from "../lib/art";
import { TURNS } from "../lib/board";
import { alignItems, distributeItems, finder, matchSize, reorder, scaleItems, type AlignTo } from "../lib/edit";
import { itemBounds, unionBox } from "../lib/geometry";
import { BarDivider, ICON_MENU, Pop, Swatch, TonePicker, WIDE, toolbarKeys } from "./bits";
import { SHAPES, ShapeGlyph } from "./shapes";

type Props = {
  items: Item[];
  look: Look;
  /** Muda os itens escolhidos; cada chamada é um passo no desfazer. */
  onPatch: (fn: (i: Item) => Item) => void;
  onItems: (fn: (all: Item[], ids: Set<string>) => Item[]) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onFrame: () => void;
  /** Só com dois itens escolhidos: seta de um para o outro. */
  onLink?: () => void;
  onExport: () => void;
  onArrange: (d: "down" | "right") => void;
  onOpen: (i: Item) => void;
  /** Diagrama que veio de um texto: reabre o texto. */
  onOutline?: () => void;
};

const SIZES = [
  { value: "13", label: "P" },
  { value: "15", label: "M" },
  { value: "20", label: "G" },
  { value: "28", label: "GG" },
  { value: "44", label: "Título" },
];

const FILLS: { value: Fill; label: string }[] = [
  { value: "paper", label: "Papel" },
  { value: "soft", label: "Claro" },
  { value: "solid", label: "Cheio" },
  { value: "none", label: "Vazio" },
];

const common = <T,>(items: Item[], read: (i: Item) => T | undefined): T | null => {
  const values = new Set(items.map(read).filter((v) => v !== undefined));
  return values.size === 1 ? ([...values][0] as T) : null;
};

/** Só o que serve para o que está selecionado. Nada disso fica na tela sem seleção. */
export function SelectionBar({ items, look, onPatch, onItems, onDuplicate, onDelete, onGroup, onUngroup, onFrame, onLink, onExport, onArrange, onOpen, onOutline }: Props) {
  const one = items.length === 1 ? items[0] : null;
  const toned = items.filter((i): i is Extract<Item, { tone: Tone }> => "tone" in i);
  const written = items.filter((i) => i.type === "shape" || i.type === "text");
  const filled = items.filter((i) => i.type === "shape" || (i.type === "draw" && i.closed));
  const lines = items.filter((i): i is LineItem => i.type === "line");
  const boxes = items.filter((i) => i.type !== "line");
  const tone = common(toned, (i) => (i as { tone: Tone }).tone);
  const grouped = items.some((i) => i.group);
  const together = items.length > 1 && !!items[0].group && items.every((i) => i.group === items[0].group);
  const connected = lines.some((l) => l.a.item && l.b.item);

  const more: ToolMenuItem[] = [
    { label: "Exportar só isto", icon: <Download />, onSelect: onExport },
    "divider",
    { label: "Trazer para a frente", icon: <BringToFront />, hint: "]", onSelect: () => onItems((all, ids) => reorder(all, ids, "front")) },
    { label: "Mandar para trás", icon: <SendToBack />, hint: "[", onSelect: () => onItems((all, ids) => reorder(all, ids, "back")) },
    ...(filled.some((i) => i.type === "shape") ? (["divider", { label: "Sombra dura", icon: <Stamp />, onSelect: () => onPatch((i) => (i.type === "shape" ? { ...i, stamp: !i.stamp || undefined } : i)) }, { label: "Contorno tracejado", icon: <SquareDashed />, onSelect: () => onPatch((i) => (i.type === "shape" ? { ...i, dash: !i.dash || undefined } : i)) }] as ToolMenuItem[]) : []),
  ];

  return (
    <div role="toolbar" aria-label="Seleção" onKeyDown={toolbarKeys} className="pointer-events-auto flex max-w-full items-center max-sm:flex-wrap max-sm:justify-center gap-0.5 rounded-xl border border-base-300 bg-base-100 p-1 shadow-lg">
      {onOutline && (
        <ToolButton variant="ghost" icon={<TextCursorInput />} onClick={onOutline}>
          <span className="max-sm:sr-only">Editar texto</span>
        </ToolButton>
      )}
      {one?.type === "chart" && (
        <ToolButton variant="ghost" icon={<Table2 />} onClick={() => onOpen(one)}>
          Dados
        </ToolButton>
      )}
      {one?.type === "resource" && (
        <ToolButton variant="ghost" icon={<ExternalLink />} onClick={() => onOpen(one)}>
          Abrir
        </ToolButton>
      )}

      {one?.type === "shape" && (
        <Pop label="Forma" icon={<ShapeGlyph kind={one.shape} />}>
          {(close) => (
            <div className="grid grid-cols-6 gap-1">
              {SHAPES.map((s) => (
                <IconButton key={s.id} label={s.label} icon={<ShapeGlyph kind={s.id} />} active={one.shape === s.id} onClick={() => (onPatch((i) => (i.type === "shape" ? { ...i, shape: s.id as ShapeKind } : i)), close())} />
              ))}
            </div>
          )}
        </Pop>
      )}

      {toned.length > 0 && (
        <Pop label="Cor" icon={tone ? <Swatch tone={tone} /> : <span className="block size-4 rounded-full bg-[conic-gradient(#cf2a2a,#fabd32,#4f7a2a,#1e459f,#cf2a2a)]" />}>
          <div className="space-y-2">
            <TonePicker value={tone} onChange={(t) => onPatch((i) => ("tone" in i ? ({ ...i, tone: t } as Item) : i))} />
            {one?.type === "art" && (
              <div className="border-t border-base-300 pt-2">
                <p className="mb-1 text-xs text-base-content/70">Segunda cor</p>
                <TonePicker label="Segunda cor" value={one.tone2} onChange={(t) => onPatch((i) => (i.type === "art" ? { ...i, tone2: t } : i))} />
              </div>
            )}
            {filled.length > 0 && <Segmented className={WIDE} label="Preenchimento" options={FILLS} value={common(filled, (i) => (i as { fill: Fill }).fill) ?? ("" as Fill)} onChange={(fill) => onPatch((i) => ("fill" in i ? ({ ...i, fill } as Item) : i))} />}
          </div>
        </Pop>
      )}

      {written.length > 0 && (
        <Pop label="Texto" icon={<Type />}>
          <div className="space-y-2">
            <Segmented label="Tamanho" options={SIZES} value={String(common(written, (i) => (i as { size: number }).size) ?? "")} onChange={(v) => onPatch((i) => (i.type === "shape" || i.type === "text" ? { ...i, size: Number(v) } : i))} />
            <div className="flex items-center gap-1">
              <IconButton label="Negrito" icon={<Bold />} active={written.every((i) => (i as { bold?: boolean }).bold)} onClick={() => {
                const on = !written.every((i) => (i as { bold?: boolean }).bold);
                onPatch((i) => (i.type === "shape" || i.type === "text" ? { ...i, bold: on || undefined } : i));
              }} />
              <BarDivider />
              {([["left", "Texto à esquerda", <AlignLeft key="l" />], ["center", "Texto no centro", <AlignCenter key="c" />], ["right", "Texto à direita", <AlignRight key="r" />]] as const).map(([a, label, icon]) => (
                <IconButton key={a} label={label} icon={icon} active={common(written, (i) => (i as { align: string }).align) === a} onClick={() => onPatch((i) => (i.type === "shape" || i.type === "text" ? { ...i, align: a } : i))} />
              ))}
              {written.every((i) => i.type === "text") && (
                <>
                  <BarDivider />
                  <IconButton label="Tarja atrás do texto" icon={<Highlighter />} active={written.every((i) => i.type === "text" && i.mark)} onClick={() => {
                    const on = !written.every((i) => i.type === "text" && i.mark);
                    onPatch((i) => (i.type === "text" ? { ...i, mark: on || undefined } : i));
                  }} />
                </>
              )}
            </div>
          </div>
        </Pop>
      )}

      {lines.length > 0 && !boxes.length && (
        <Pop label="Tipo de seta" icon={<Waypoints />}>
          <div className="space-y-2">
            <Segmented
              className={WIDE}
              label="Caminho"
              options={[
                { value: "elbow", label: "Cotovelo" },
                { value: "straight", label: "Reta" },
                { value: "curve", label: "Curva" },
              ]}
              value={common(lines, (i) => (i as LineItem).route) ?? ("" as LineItem["route"])}
              onChange={(route) => onPatch((i) => (i.type === "line" ? { ...i, route, bend: undefined } : i))}
            />
            <div className="flex items-center gap-1">
              <IconButton label="Ponta no começo" icon={<ArrowLeft />} active={lines.every((l) => l.headA)} onClick={() => onPatch((i) => (i.type === "line" ? { ...i, headA: !i.headA || undefined } : i))} />
              <IconButton label="Ponta no fim" icon={<ArrowRight />} active={lines.every((l) => l.headB)} onClick={() => onPatch((i) => (i.type === "line" ? { ...i, headB: !i.headB || undefined } : i))} />
              <IconButton label="Tracejada" icon={<SquareDashed />} active={lines.every((l) => l.dash)} onClick={() => onPatch((i) => (i.type === "line" ? { ...i, dash: !i.dash || undefined } : i))} />
              <BarDivider />
              <Weight items={lines} onPatch={onPatch} />
            </div>
          </div>
        </Pop>
      )}
      {one?.type === "draw" && (
        <Pop label="Espessura" icon={<SlidersHorizontal />}>
          <Weight items={[one]} onPatch={onPatch} />
        </Pop>
      )}

      {one?.type === "art" && (
        <>
          {artPiece(one.art)?.options && (
            <Pop label="Montar" icon={<SlidersHorizontal />}>
              <ArtOptions item={one} onChange={(options) => onPatch((i) => (i.type === "art" ? { ...i, options } : i))} />
            </Pop>
          )}
          <IconButton label="Borda de adesivo" icon={<Sticker />} active={!!one.cut} onClick={() => onPatch((i) => (i.type === "art" ? { ...i, cut: !i.cut || undefined } : i))} />
          <IconButton label="Espelhar" icon={<FlipHorizontal2 />} active={!!one.flip} onClick={() => onPatch((i) => (i.type === "art" ? { ...i, flip: !i.flip || undefined } : i))} />
        </>
      )}

      {boxes.length > 0 && (
        <Pop label="Tamanho" icon={<Scaling />}>
          <SizeControls items={items} look={look} onItems={onItems} onPatch={onPatch} />
        </Pop>
      )}
      {(items.length > 1 || grouped) && (
        <ToolMenu
          label={<Group className="size-4" />}
          title="Grupo"
          className={ICON_MENU}
          items={[
            { label: "Agrupar", icon: <Group />, hint: "Ctrl G", disabled: items.length < 2 || together, onSelect: onGroup },
            { label: "Agrupar numa moldura", icon: <Frame />, hint: "Ctrl Alt G", disabled: items.length < 2, onSelect: onFrame },
            { label: "Desagrupar", icon: <Ungroup />, hint: "Ctrl Shift G", disabled: !grouped, onSelect: onUngroup },
          ]}
        />
      )}
      {onLink && <IconButton label="Ligar com uma seta (L)" icon={<MoveUpRight />} onClick={onLink} />}
      {boxes.length > 1 && (
        <Pop label="Alinhar" icon={<AlignStartVertical />}>
          <div className="flex gap-1">
            {ALIGN.map(([to, label, icon]) => (
              <IconButton key={to} label={label} icon={icon} onClick={() => onItems((all, ids) => alignItems(all, ids, to))} />
            ))}
            {boxes.length > 2 && (
              <>
                <BarDivider />
                <IconButton label="Mesmo espaço na horizontal" icon={<AlignHorizontalDistributeCenter />} onClick={() => onItems((all, ids) => distributeItems(all, ids, "x"))} />
                <IconButton label="Mesmo espaço na vertical" icon={<AlignVerticalDistributeCenter />} onClick={() => onItems((all, ids) => distributeItems(all, ids, "y"))} />
              </>
            )}
          </div>
        </Pop>
      )}
      {connected && boxes.length > 1 && (
        <ToolMenu
          label={<Waypoints className="size-4" />}
          title="Arrumar diagrama"
          className={ICON_MENU}
          items={[
            { label: "Arrumar de cima para baixo", onSelect: () => onArrange("down") },
            { label: "Arrumar da esquerda para a direita", onSelect: () => onArrange("right") },
          ]}
        />
      )}

      <BarDivider />
      <IconButton label="Duplicar (Ctrl+D)" icon={<CopyPlus />} onClick={onDuplicate} />
      <ToolMenu label={<MoreHorizontal className="size-4" />} title="Mais opções" align="end" className={ICON_MENU} items={more} />
      <IconButton label="Excluir (Delete)" icon={<Trash2 />} onClick={onDelete} />
    </div>
  );
}

const ALIGN: [AlignTo, string, React.ReactNode][] = [
  ["left", "Alinhar à esquerda", <AlignStartVertical key="l" />],
  ["center", "Centralizar na horizontal", <AlignCenterVertical key="c" />],
  ["right", "Alinhar à direita", <AlignEndVertical key="r" />],
  ["top", "Alinhar ao alto", <AlignStartHorizontal key="t" />],
  ["middle", "Centralizar na vertical", <AlignCenterHorizontal key="m" />],
  ["bottom", "Alinhar embaixo", <AlignEndHorizontal key="b" />],
];

/** Escala em porcentagem, medidas exatas e inclinação. */
function SizeControls({ items, look, onItems, onPatch }: Pick<Props, "items" | "look" | "onItems" | "onPatch">) {
  const one = items.length === 1 ? items[0] : null;
  const exact = one && one.type !== "line" && one.type !== "text" ? one : null;
  const turns = items.every((i) => TURNS.has(i.type));
  const angle = turns ? common(items, (i) => i.rot ?? 0) : null;
  const scale = (k: number) =>
    onItems((all, ids) => {
      const find = finder(all);
      const b = unionBox(all.filter((i) => ids.has(i.id)).map((i) => itemBounds(i, find)));
      return b ? scaleItems(all, ids, { x: b.x + b.w / 2, y: b.y + b.h / 2 }, k, look) : all;
    });
  const free = exact && (exact.type === "shape" || exact.type === "chart" || exact.type === "resource");
  return (
    <div className="space-y-2.5">
      <div>
        <p className="mb-1 text-xs text-base-content/70">Escala</p>
        <div role="group" aria-label="Escala" className="flex gap-1">
          {[50, 75, 125, 150, 200].map((p) => (
            <ToolButton key={p} size="xs" variant="ghost" className="tabular-nums" onClick={() => scale(p / 100)}>
              {p}%
            </ToolButton>
          ))}
        </div>
      </div>
      {exact && (
        <div className="flex gap-2">
          <SizeField key={`w${exact.w}`} label="Largura" value={exact.w} onChange={(w) => onPatch((i) => ({ ...i, w, ...(free ? {} : { h: Math.round((i.h * w) / (i.w || 1)) }) }))} />
          <SizeField key={`h${exact.h}`} label="Altura" value={exact.h} onChange={(h) => onPatch((i) => ({ ...i, h, ...(free ? {} : { w: Math.round((i.w * h) / (i.h || 1)) }) }))} />
        </div>
      )}
      {items.filter((i) => i.type !== "line" && i.type !== "text").length > 1 && (
        <ToolButton size="xs" variant="ghost" icon={<Equal />} onClick={() => onItems((all, ids) => matchSize(all, ids, look))}>
          Todos do tamanho do maior
        </ToolButton>
      )}
      {turns && (
        <div>
          <p className="mb-1 flex justify-between text-xs text-base-content/70">
            Inclinação <span className="font-semibold tabular-nums text-base-content">{angle === null ? "vários" : `${angle}°`}</span>
          </p>
          <div role="group" aria-label="Inclinação" className="flex gap-1">
            {[-90, -15, -5, 0, 5, 15, 90].map((d) => (
              <ToolButton key={d} size="xs" variant="ghost" className="tabular-nums" active={angle === d} onClick={() => onPatch((i) => ({ ...i, rot: d || undefined }))}>
                {d}°
              </ToolButton>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SizeField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(String(Math.round(value)));
  const done = () => {
    const v = Math.round(Number(text.replace(",", ".")));
    if (Number.isFinite(v) && v >= 8 && v <= 8000 && v !== Math.round(value)) onChange(v);
    else setText(String(Math.round(value)));
  };
  return (
    <label className="flex-1 text-xs text-base-content/70">
      {label}
      <input inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="mt-1 h-8 w-full min-w-0 rounded-md border border-base-300 bg-base-100 px-2.5 text-[13px] tabular-nums text-base-content focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
    </label>
  );
}

export function Weight({ items, onPatch }: { items: { weight: number }[]; onPatch: Props["onPatch"] }) {
  return (
    <div role="group" aria-label="Espessura" className="flex gap-1">
      {[1.75, 2.5, 4, 7].map((w) => (
        <IconButton key={w} label={`Espessura ${String(w).replace(".", ",")}`} icon={<span className="block w-4 rounded-full bg-current" style={{ height: Math.max(1.5, w) }} />} active={items.every((i) => i.weight === w)} onClick={() => onPatch((i) => ("weight" in i ? ({ ...i, weight: w } as Item) : i))} />
      ))}
    </div>
  );
}

export function ArtOptions({ item, onChange }: { item: ArtItem; onChange: (o: NonNullable<ArtItem["options"]>) => void }) {
  const piece = artPiece(item.art);
  if (!piece?.options) return null;
  const values = artValues(piece, item.options);
  const set = (id: string, v: string | number) => onChange({ ...values, [id]: v });
  return (
    <div className="w-64 space-y-3">
      {piece.options.map((o) => (
        <div key={o.id}>
          <p className="mb-1 flex justify-between text-xs text-base-content/70">
            {o.label}
            {o.type === "number" && <span className="font-semibold tabular-nums text-base-content">{values[o.id] as number}</span>}
          </p>
          {o.type === "choice" && <Segmented className={WIDE} label={o.label} options={o.choices} value={String(values[o.id])} onChange={(v) => set(o.id, v)} />}
          {o.type === "number" && <ToolRange aria-label={o.label} min={o.min} max={o.max} value={Number(values[o.id])} onChange={(e) => set(o.id, Number(e.target.value))} />}
          {o.type === "text" && <input aria-label={o.label} maxLength={o.max} value={String(values[o.id])} onChange={(e) => set(o.id, e.target.value)} className={cn("h-8 w-full rounded-md border border-base-300 bg-base-100 px-2.5 text-[13px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20")} />}
        </div>
      ))}
    </div>
  );
}

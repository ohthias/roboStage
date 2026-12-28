"use client";

import { AlignCenter, AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignLeft, AlignRight, AlignStartHorizontal, AlignStartVertical, ArrowLeft, ArrowRight, Bold, BringToFront, CopyPlus, ExternalLink, FlipHorizontal2, Group, MoreHorizontal, SendToBack, SlidersHorizontal, SquareDashed, Stamp, Table2, TextCursorInput, Trash2, Type, Ungroup, Waypoints } from "lucide-react";
import { IconButton, Segmented, ToolButton, ToolMenu, type ToolMenuItem } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { ToolRange } from "@/components/kit";
import type { ArtItem, Fill, Item, LineItem, ShapeKind, Tone } from "../types";
import { artPiece, artValues } from "../lib/art";
import { alignItems, reorder, type AlignTo } from "../lib/edit";
import { BarDivider, ICON_MENU, Pop, Swatch, TonePicker, WIDE } from "./bits";
import { SHAPES, ShapeGlyph } from "./shapes";

type Props = {
  items: Item[];
  /** Muda os itens escolhidos; cada chamada é um passo no desfazer. */
  onPatch: (fn: (i: Item) => Item) => void;
  onItems: (fn: (all: Item[], ids: Set<string>) => Item[]) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup: () => void;
  onUngroup: () => void;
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
export function SelectionBar({ items, onPatch, onItems, onDuplicate, onDelete, onGroup, onUngroup, onArrange, onOpen, onOutline }: Props) {
  const one = items.length === 1 ? items[0] : null;
  const toned = items.filter((i): i is Extract<Item, { tone: Tone }> => "tone" in i);
  const written = items.filter((i) => i.type === "shape" || i.type === "text");
  const filled = items.filter((i) => i.type === "shape" || (i.type === "draw" && i.closed));
  const lines = items.filter((i): i is LineItem => i.type === "line");
  const boxes = items.filter((i) => i.type !== "line");
  const tone = common(toned, (i) => (i as { tone: Tone }).tone);
  const grouped = items.some((i) => i.group);
  const connected = lines.some((l) => l.a.item && l.b.item);

  const more: ToolMenuItem[] = [
    { label: "Trazer para a frente", icon: <BringToFront />, hint: "]", onSelect: () => onItems((all, ids) => reorder(all, ids, "front")) },
    { label: "Mandar para trás", icon: <SendToBack />, hint: "[", onSelect: () => onItems((all, ids) => reorder(all, ids, "back")) },
    ...(items.length > 1 ? (["divider", { label: "Agrupar", icon: <Group />, hint: "Ctrl G", onSelect: onGroup }] as ToolMenuItem[]) : []),
    ...(grouped ? [{ label: "Desagrupar", icon: <Ungroup />, hint: "Ctrl Shift G", onSelect: onUngroup }] : []),
    ...(filled.some((i) => i.type === "shape") ? (["divider", { label: "Sombra dura", icon: <Stamp />, onSelect: () => onPatch((i) => (i.type === "shape" ? { ...i, stamp: !i.stamp || undefined } : i)) }, { label: "Contorno tracejado", icon: <SquareDashed />, onSelect: () => onPatch((i) => (i.type === "shape" ? { ...i, dash: !i.dash || undefined } : i)) }] as ToolMenuItem[]) : []),
  ];

  return (
    <div role="toolbar" aria-label="Seleção" className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-xl border border-base-300 bg-base-100 p-1 shadow-lg">
      {onOutline && (
        <ToolButton variant="ghost" icon={<TextCursorInput />} onClick={onOutline}>
          Editar texto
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
          <IconButton label="Espelhar" icon={<FlipHorizontal2 />} active={!!one.flip} onClick={() => onPatch((i) => (i.type === "art" ? { ...i, flip: !i.flip || undefined } : i))} />
        </>
      )}

      {boxes.length > 1 && (
        <Pop label="Alinhar" icon={<AlignStartVertical />}>
          <div className="flex gap-1">
            {ALIGN.map(([to, label, icon]) => (
              <IconButton key={to} label={label} icon={icon} onClick={() => onItems((all, ids) => alignItems(all, ids, to))} />
            ))}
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

function Weight({ items, onPatch }: { items: { weight: number }[]; onPatch: Props["onPatch"] }) {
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

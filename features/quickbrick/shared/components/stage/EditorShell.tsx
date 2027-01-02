"use client";

import type { ObjectTemplate } from "@/features/quickbrick/shared/lib/stage-core/library";
import type { StageObject } from "@/features/quickbrick/shared/lib/stage-core/contract";
import type { Object3D } from "three";
import { PieceTop } from "./PlanArt";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { Redo2, SlidersHorizontal, Undo2, X } from "lucide-react";
import { IconButton, ToolScope } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { ResizeHandle, usePanelSize } from "./layout";

export interface RailItem<T extends string> {
  id: T;
  label: string;
  icon: ReactNode;
  /** Pendências (ex.: alertas). */
  count?: number;
  /** Conteúdo do painel; montado só quando aberto. */
  panel: () => ReactNode;
}

interface EditorShellProps<T extends string> {
  /** Prefixo das larguras salvas neste navegador. */
  id: string;
  /** Nome da ferramenta, para leitores de tela. */
  tool: string;
  name: string;
  nameLabel: string;
  onName: (v: string) => void;
  onNameFocus: () => void;
  saved: "saved" | "saving" | "dirty";
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Menus à esquerda, etapas no meio e ação principal à direita. */
  menus: ReactNode;
  center?: ReactNode;
  actions: ReactNode;
  rail: RailItem<T>[];
  /** Painel aberto; `null` deixa a tela inteira livre. */
  open: T | "props" | null;
  onOpen: (id: T | "props" | null) => void;
  /** Barra flutuante sobre a tela. */
  toolbar?: ReactNode;
  /** Ações do que está selecionado, no alto da tela. */
  context?: ReactNode;
  /** Painel direito. Ausente = sem painel. */
  inspector?: ReactNode;
  /** Faixa de baixo (linha do tempo). */
  bottom?: ReactNode;
  notice?: ReactNode;
  children: ReactNode;
}

const SAVED = { saved: "Salvo neste navegador", saving: "Salvando…", dirty: "Alterações por salvar" } as const;

/**
 * Moldura dos editores de palco e de cenas: trilho de ícones que abre um
 * painel, tela ocupando a janela, ferramentas flutuando embaixo e propriedades
 * do que está selecionado à direita. No celular, os painéis sobem de baixo.
 */
export function EditorShell<T extends string>(p: EditorShellProps<T>) {
  const mobile = useIsMobile();
  const [leftW, setLeftW] = usePanelSize(`${p.id}-left`, 270, 220, 420);
  const [rightW, setRightW] = usePanelSize(`${p.id}-right`, 280, 240, 480);
  const item = p.rail.find((r) => r.id === p.open);
  const mobileProps = mobile && p.open === "props" && p.inspector;
  const toggle = (id: T | "props") => p.onOpen(p.open === id ? null : id);

  const panel = (title: string, body: ReactNode) => (
    <aside
      aria-label={title}
      className={cn(
        "flex flex-col overflow-hidden bg-base-100",
        mobile ? "absolute inset-x-0 bottom-0 z-30 max-h-[60%] rounded-t-xl border-t border-base-300 shadow-lg" : "shrink-0 border-r border-base-300",
      )}
      style={mobile ? undefined : { width: leftW }}
    >
      <div className="flex h-10 shrink-0 items-center justify-between pl-3 pr-1.5">
        <h2 className="text-[13px] font-bold">{title}</h2>
        <IconButton label={`Fechar ${title}`} icon={<X />} size="xs" onClick={() => p.onOpen(null)} />
      </div>
      <div className="min-h-0 flex-1 overflow-auto">{body}</div>
    </aside>
  );

  const railButton = (id: T | "props", label: string, icon: ReactNode, count?: number) => {
    const on = p.open === id;
    return (
      <button
        key={id}
        type="button"
        aria-expanded={on}
        onClick={() => toggle(id)}
        className={cn(
          "relative flex shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary [&_svg]:size-5",
          mobile ? "h-14 min-w-16" : "h-15 w-15",
          on ? "bg-primary/10 text-primary" : "text-base-content/70 hover:bg-base-content/[0.06] hover:text-base-content",
        )}
      >
        {icon}
        {label}
        {!!count && (
          <span className="absolute right-1.5 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-warning px-1 text-[10px] font-bold text-warning-content">
            {count}
            <span className="sr-only"> pendências</span>
          </span>
        )}
      </button>
    );
  };

  const rail = (
    <nav
      aria-label="Painéis do editor"
      className={cn("flex shrink-0 gap-1 bg-base-100 p-1.5", mobile ? "overflow-x-auto border-t border-base-300" : "flex-col overflow-y-auto border-r border-base-300")}
    >
      {p.rail.map((r) => railButton(r.id, r.label, r.icon, r.count))}
      {mobile && p.inspector && railButton("props", "Ajustes", <SlidersHorizontal />)}
    </nav>
  );

  return (
    <ToolScope className="flex h-[calc(100dvh-var(--stage-nav-h))] min-h-[600px] w-full flex-col overflow-hidden bg-base-200">
      <h1 className="sr-only">{p.tool}</h1>
      <header className="relative z-40 flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-base-300 bg-base-100 px-2 py-1.5">
        {p.menus}
        <span className="flex">
          <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} disabled={!p.canUndo} onClick={p.onUndo} />
          <IconButton label="Refazer (Ctrl+Shift+Z)" icon={<Redo2 />} disabled={!p.canRedo} onClick={p.onRedo} />
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <input
            aria-label={p.nameLabel}
            value={p.name}
            onFocus={p.onNameFocus}
            onChange={(e) => p.onName(e.target.value)}
            className="h-8 w-44 min-w-0 truncate rounded-md border border-transparent bg-transparent px-2 text-[13px] font-bold hover:border-base-300 focus:border-primary focus:bg-base-100 focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <span role="status" title={SAVED[p.saved]} className="flex items-center">
            <span aria-hidden className={cn("size-2 rounded-full", p.saved === "saved" ? "bg-success" : "bg-warning")} />
            <span className="sr-only">{SAVED[p.saved]}</span>
          </span>
        </span>
        <div className={cn("flex min-w-0 justify-center", mobile ? "order-last basis-full" : "flex-1")}>{p.center}</div>
        {p.actions}
      </header>
      {p.notice}

      <div className="relative flex min-h-0 flex-1">
        {!mobile && rail}
        {item && panel(item.label, item.panel())}
        {mobileProps && panel("Ajustes", p.inspector)}
        {item && !mobile && <ResizeHandle dir="x" value={leftW} label="Redimensionar painel" onDelta={(d) => setLeftW(leftW + d)} />}

        <div className="relative min-w-0 flex-1 overflow-hidden">
          {p.children}
          {p.context && <div className="pointer-events-none absolute inset-x-2 top-3 z-20 flex justify-center">{p.context}</div>}
          {p.toolbar && <div className="pointer-events-none absolute inset-x-2 bottom-3 z-20 flex justify-center">{p.toolbar}</div>}
        </div>

        {!mobile && p.inspector && (
          <>
            <ResizeHandle dir="x" value={rightW} label="Redimensionar propriedades" onDelta={(d) => setRightW(rightW - d)} />
            <aside aria-label="Propriedades" className="shrink-0 overflow-auto border-l border-base-300 bg-base-100" style={{ width: rightW }}>
              {p.inspector}
            </aside>
          </>
        )}
      </div>
      {p.bottom}
      {mobile && rail}
    </ToolScope>
  );
}

/** Barra que flutua sobre a tela. Aceita cliques; a área em volta, não. */
export function FloatingBar({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      className={cn("pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-0.5 rounded-xl border border-base-300 bg-base-100 p-1 shadow-lg", className)}
    >
      {children}
    </div>
  );
}

export const BarDivider = () => <span aria-hidden className="mx-1 h-5 w-px bg-base-300" />;

/** Miniatura 3D de uma peça ou de alguém do elenco. Enquanto ela não chega, ou sem WebGL, fica a planta. */
export function Thumb({ id, make, children }: { id: string; make: () => Promise<() => Object3D>; children: ReactNode }) {
  const url = useSyncExternalStore(watchThumbs, () => thumbs?.thumbOf(id) ?? null, () => null);
  useEffect(() => {
    let alive = true;
    // o three só é baixado aqui: a biblioteca abre antes dele
    Promise.all([import("@/features/quickbrick/shared/lib/stage3d/thumbs"), make()]).then(([t, build]) => {
      thumbs ??= t;
      ready.forEach((fn) => fn());
      if (alive) t.requestThumb(id, build);
    }).catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" draggable={false} className="mx-auto h-20 w-full object-contain" /> : <span className="flex h-20 items-center justify-center opacity-70">{children}</span>;
}

let thumbs: typeof import("@/features/quickbrick/shared/lib/stage3d/thumbs") | null = null;
const ready = new Set<() => void>();
function watchThumbs(fn: () => void) {
  let stop = thumbs?.onThumbs(fn);
  const arm = () => {
    stop ??= thumbs?.onThumbs(fn);
    fn();
  };
  ready.add(arm);
  return () => {
    ready.delete(arm);
    stop?.();
  };
}

type ThumbItem = Pick<ObjectTemplate, "key" | "kind" | "w" | "d" | "h" | "thickness" | "color" | "material">;
export function ObjectThumb({ item }: { item: ThumbItem }) {
  if (item.kind.startsWith("zone-"))
    return (
      <svg viewBox="0 0 100 60" className="h-20 w-full" aria-hidden>
        <path d="M50 8L92 30L50 52L8 30Z" fill={item.color} fillOpacity=".22" stroke={item.color} strokeWidth="2.5" strokeDasharray="7 4" strokeLinejoin="round" />
      </svg>
    );
  const { key, ...rest } = item;
  const piece = { id: key, scale: 1, texture: "none" as const, ...rest, thickness: item.thickness ?? 20 };
  const pad = Math.max(item.w, item.d) * 0.1;
  return (
    <Thumb id={`item:${item.key}`} make={() => import("@/features/quickbrick/shared/lib/stage3d/procedural").then((m) => () => m.buildObject(piece as unknown as StageObject))}>
      <svg viewBox={`${-item.w / 2 - pad} ${-item.d / 2 - pad} ${item.w + pad * 2} ${item.d + pad * 2}`} className="h-12 w-full" aria-hidden>
        <PieceTop id={key} kind={item.kind} w={item.w} d={item.d} h={item.h} thickness={piece.thickness} color={item.color} material={item.material} texture="none" />
      </svg>
    </Thumb>
  );
}

/** Tipo do arrasto da biblioteca para a tela. */
export const DRAG_TYPE = "application/x-robostage-item";

/** Ponto da tela → coordenadas do SVG (mm no palco). */
export function svgPoint(svg: SVGSVGElement, e: { clientX: number; clientY: number }) {
  const m = svg.getScreenCTM();
  if (!m) return null;
  const r = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return { x: Math.round(r.x), y: Math.round(r.y) };
}

"use client";

import type { ReactNode } from "react";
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

/** Desenho em perspectiva simples, com as proporções e a cor do objeto. */
export function ObjectThumb({ w, d, h, color, flat }: { w: number; d: number; h: number; color: string; flat?: boolean }) {
  const H = flat ? 0 : h;
  const cos = 0.87;
  const width = (w + d) * cos;
  const height = (w + d) / 2 + H;
  const pad = Math.max(width, height) * 0.08;
  const pt = (x: number, y: number, z: number) => `${(x - y) * cos + d * cos},${(x + y) / 2 + H - z}`;
  const top = [pt(0, 0, H), pt(w, 0, H), pt(w, d, H), pt(0, d, H)].join(" ");
  const front = [pt(0, d, H), pt(w, d, H), pt(w, d, 0), pt(0, d, 0)].join(" ");
  const side = [pt(w, 0, H), pt(w, d, H), pt(w, d, 0), pt(w, 0, 0)].join(" ");
  return (
    <svg viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`} className="h-14 w-full" aria-hidden>
      {!flat && (
        <>
          <polygon points={front} fill={color} />
          <polygon points={front} fill="#000" opacity="0.18" />
          <polygon points={side} fill={color} />
          <polygon points={side} fill="#000" opacity="0.32" />
        </>
      )}
      <polygon points={top} fill={color} stroke="#0002" strokeWidth={pad / 6} />
    </svg>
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

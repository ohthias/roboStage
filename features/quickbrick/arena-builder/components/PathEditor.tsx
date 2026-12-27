"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { collides, rotateBoard, rotatedIndex, emptyBoard } from "@/features/quickbrick/arena-builder/lib/project";
import { roomCols, roomRows, roomH, roomW, WALL_T } from "@/features/quickbrick/arena-builder/lib/rescue";
import {
  canHaveMarks,
  CELL,
  isBuiltinHazard,
  MARK_HINT,
  markSlots,
  COLS,
  emptyTile,
  HAZARDS,
  hazardAllowed,
  layerTile,
  ROWS,
  rotateTile,
  setShape,
  SHAPE_GROUPS,
  SHAPE_LABEL,
  SHAPES,
  stackTile,
  swapLayers,
  toggleHazard,
  withLayer,
  type Layer,
} from "@/features/quickbrick/arena-builder/lib/tiles";
import { canBeCheckpoint, markedTiles, MAX_CHECKPOINTS, tileKey, withCheckpoints } from "@/features/quickbrick/arena-builder/lib/checkpoints";
import type { Project, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import { heightsCm, isRamp } from "@/features/quickbrick/arena-builder/lib/elevation";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, Eraser, Flag, Maximize2, MousePointer2, Pipette, RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { StatusBar, StatusItem } from "@/features/quickbrick/shared/components/LocalLibrary";
import type { CellRef } from "@/features/quickbrick/arena-builder/lib/analysis";
import { IconButton, Kbd, Segmented, ToolBadge, ToolButton, ToolSelect, cn } from "@robostage/stageui";
import RescueArt from "./RescueArt";
import { CellArt, SvgDefs, TilePreview } from "./TileSvg";

export interface Selection {
  boardId: number;
  idx: number;
}
export type Mode = "select" | "paint";

interface Props {
  project: Project;
  commit: (p: Project) => void;
  live: (p: Project) => void;
  checkpoint: () => void;
  selection: Selection | null;
  setSelection: (s: Selection | null) => void;
  mode: Mode;
  setMode: (m: Mode) => void;
  brush: Tile;
  setBrush: (t: Tile) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onEditRescue?: () => void;
  /** exibe a sala de resgate no espaço de trabalho (padrão: sim). O Mapa de palco usa `false`. */
  showRoom?: boolean;
  /** rótulo das peças 3×3 (padrão: "Tablado") */
  boardLabel?: string;
  /** destaca uma área a partir da origem (em cm), ex.: o palco do Mapa de palco */
  area?: { w: number; h: number; label: string };
  /** ladrilhos destacados (problema clicado no painel de verificação) */
  highlight?: CellRef[];
  /** itens extras na barra de status (pontuação, problemas) */
  status?: ReactNode;
  /** conteúdo abaixo do painel do ladrilho, na coluna da direita (ex.: verificação) */
  sidebar?: ReactNode;
}

const ZOOMS = [0.75, 1, 1.25, 1.5, 2];
/** formas da linha base, na ordem dos atalhos 1–9 */
const BASE_SHAPES = SHAPES.filter((s) => s.group === "base");

const PAD_TOP = 16;

export default function PathEditor(props: Props) {
  const { project, commit, live, checkpoint, selection, setSelection, mode, setMode, brush, setBrush, svgRef, onEditRescue } = props;
  const showRoom = props.showRoom ?? true;
  const boardLabel = props.boardLabel ?? "Tablado";
  const drag = useRef<{ key: string; dx: number; dy: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [hoverCell, setHoverCell] = useState<{ boardId: number; idx: number } | null>(null);
  const clipboard = useRef<Tile | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((n) => (n === msg ? null : n)), 1800);
  };
  const highlighted = new Set((props.highlight ?? []).map((c) => `${c.boardId}:${c.idx}`));

  /** andar editado nas posições com dois ladrilhos (padrão: o de cima, que é o visível) */
  const [layer, setLayer] = useState<Layer>(1);
  const selCell = selection && project.boards.find((b) => b.id === selection.boardId)?.tiles[selection.idx];
  const selTile = selCell && layerTile(selCell, layer);
  // no palco da Artística não há andares
  const heights = useMemo(() => (showRoom ? heightsCm(project) : null), [project, showRoom]);
  const target: Tile | null = mode === "paint" ? brush : selTile ?? null;

  /* ------------------------------ edição ------------------------------ */

  function patchTarget(fn: (t: Tile) => Tile) {
    if (mode === "paint") {
      setBrush(fn(brush));
      return;
    }
    if (!selection) return;
    commit({
      ...project,
      boards: project.boards.map((b) =>
        b.id !== selection.boardId
          ? b
          : { ...b, tiles: b.tiles.map((t, i) => (i === selection.idx ? withLayer(t, layer, fn(layerTile(t, layer))) : t)) },
      ),
    });
  }

  const marked = useMemo(() => markedTiles(project), [project]);
  const tileId = selection && tileKey({ ...selection, layer: project.boards.find((b) => b.id === selection.boardId)?.tiles[selection.idx].over ? layer : 0 });

  /** muda a posição inteira, com os dois andares */
  function patchCell(fn: (cell: Tile) => Tile) {
    if (!selection) return;
    commit({
      ...project,
      boards: project.boards.map((b) => (b.id !== selection.boardId ? b : { ...b, tiles: b.tiles.map((t, i) => (i === selection.idx ? fn(t) : t)) })),
    });
  }

  /** escolhe uma peça da paleta: vira o pincel (clicar de novo volta a selecionar) */
  function pickShape(shape: Tile["shape"]) {
    if (mode === "paint" && brush.shape === shape) {
      setMode("select");
      return;
    }
    setBrush(setShape(brush, shape));
    setMode("paint");
  }

  /** conta-gotas: o ladrilho vira o pincel */
  function pickBrush(t: Tile) {
    setBrush({ ...t, hazards: [...t.hazards] });
    setMode("paint");
    flash(`Pincel: ${SHAPE_LABEL[t.shape]}`);
  }

  function setTile(boardId: number, idx: number, t: Tile) {
    commit({
      ...project,
      boards: project.boards.map((b) =>
        b.id !== boardId ? b : { ...b, tiles: b.tiles.map((x, i) => (i === idx ? withLayer(x, layer, t) : x)) },
      ),
    });
  }

  /** ladrilho vizinho no espaço de trabalho (pode estar em outro tablado) */
  function neighborCell(sel: Selection, dx: number, dy: number): Selection | null {
    const b = project.boards.find((x) => x.id === sel.boardId);
    if (!b) return null;
    const x = b.col + (sel.idx % 3) + dx;
    const y = b.row + Math.floor(sel.idx / 3) + dy;
    const nb = project.boards.find((o) => x >= o.col && x < o.col + 3 && y >= o.row && y < o.row + 3);
    return nb ? { boardId: nb.id, idx: (y - nb.row) * 3 + (x - nb.col) } : null;
  }

  function paintCell(boardId: number, idx: number) {
    commit({
      ...project,
      boards: project.boards.map((b) =>
        b.id !== boardId
          ? b
          : { ...b, tiles: b.tiles.map((t, i) => (i === idx ? withLayer(t, layer, brush) : t)) },
      ),
    });
  }

  function clearBoard(id: number) {
    commit({ ...project, boards: project.boards.map((b) => (b.id === id ? emptyBoard(b.id, b.col, b.row) : b)) });
  }

  function turnBoard(id: number) {
    commit({
      ...project,
      boards: project.boards.map((b) => (b.id === id ? { ...rotateBoard(b), } : b)),
    });
    if (selection?.boardId === id) setSelection({ boardId: id, idx: rotatedIndex(selection.idx) });
  }

  const rW = roomCols(project.rescue);
  const rH = roomRows(project.rescue);

  /** posição válida (dentro do espaço e sem colidir) para uma peça? */
  function canPlace(key: string, col: number, row: number) {
    if (key === "room") {
      if (col < 0 || row < 0 || col + rW > COLS || row + rH > ROWS) return false;
      return !collides(project, { col, row, w: rW, h: rH });
    }
    if (col < 0 || row < 0 || col + 3 > COLS || row + 3 > ROWS) return false;
    return !collides(project, { col, row, w: 3, h: 3 }, { ignoreBoard: Number(key.slice(1)), checkRoom: showRoom });
  }

  function place(key: string, col: number, row: number): Project {
    if (key === "room") return { ...project, roomPos: { col, row } };
    const id = Number(key.slice(1));
    return { ...project, boards: project.boards.map((x) => (x.id === id ? { ...x, col, row } : x)) };
  }

  const posOf = (key: string) =>
    key === "room" ? project.roomPos : project.boards.find((x) => x.id === Number(key.slice(1)))!;

  function nudge(key: string, dc: number, dr: number) {
    const cur = posOf(key);
    if (!canPlace(key, cur.col + dc, cur.row + dr)) return;
    commit(place(key, cur.col + dc, cur.row + dr));
  }

  /* ------------------------------ arrastar ------------------------------ */

  function svgPoint(e: React.PointerEvent) {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  }

  /**
   * Avança a peça célula a célula rumo ao alvo. Se a diagonal estiver bloqueada,
   * desliza na horizontal ou na vertical, contornando peças coladas.
   */
  function slideTo(key: string, from: { col: number; row: number }, to: { col: number; row: number }) {
    let { col, row } = from;
    for (let guard = 0; guard < 60 && (col !== to.col || row !== to.row); guard++) {
      const sc = Math.sign(to.col - col);
      const sr = Math.sign(to.row - row);
      const tries: [number, number][] = [];
      if (sc && sr) tries.push([sc, sr]);
      // prefere deslizar pelo eixo com maior distância restante
      const horizFirst = Math.abs(to.col - col) >= Math.abs(to.row - row);
      if (horizFirst) {
        if (sc) tries.push([sc, 0]);
        if (sr) tries.push([0, sr]);
      } else {
        if (sr) tries.push([0, sr]);
        if (sc) tries.push([sc, 0]);
      }
      const ok = tries.find(([a, b]) => canPlace(key, col + a, row + b));
      if (!ok) break;
      col += ok[0];
      row += ok[1];
    }
    return { col, row };
  }

  function onHandleDown(e: React.PointerEvent, key: string) {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const cur = posOf(key);
    const p = svgPoint(e);
    checkpoint();
    drag.current = { key, dx: p.x - cur.col * CELL, dy: p.y - cur.row * CELL };
    setDragging(key);
  }

  function onHandleMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = svgPoint(e);
    const w = d.key === "room" ? rW : 3;
    const h = d.key === "room" ? rH : 3;
    const col = Math.min(COLS - w, Math.max(0, Math.round((p.x - d.dx) / CELL)));
    const row = Math.min(ROWS - h, Math.max(0, Math.round((p.y - d.dy) / CELL)));
    const cur = posOf(d.key);
    if (cur.col === col && cur.row === row) return;
    const next = slideTo(d.key, cur, { col, row });
    if (next.col === cur.col && next.row === cur.row) return;
    live(place(d.key, next.col, next.row));
  }

  function onHandleUp() {
    drag.current = null;
    setDragging(null);
  }

  /* ------------------------------ teclado ------------------------------ */

  function onKeyDown(e: React.KeyboardEvent) {
    const k = e.key.toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    const arrows: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
    if (mod && k === "c" && selTile && mode === "select") {
      e.preventDefault();
      clipboard.current = { ...selTile, hazards: [...selTile.hazards] };
      flash(`Copiado: ${SHAPE_LABEL[selTile.shape]}`);
      return;
    }
    if (mod && k === "v" && selection && clipboard.current && mode === "select") {
      e.preventDefault();
      setTile(selection.boardId, selection.idx, clipboard.current);
      flash("Colado");
      return;
    }
    if (mod || e.altKey) return;
    if (arrows[k] && selection && mode === "select") {
      e.preventDefault();
      const n = neighborCell(selection, ...arrows[k]);
      if (n) setSelection(n);
      return;
    }
    if (k === "b") {
      setMode(mode === "paint" ? "select" : "paint");
      return;
    }
    if (k === "i" && selTile && mode === "select") {
      pickBrush(selTile);
      return;
    }
    if (/^[1-9]$/.test(k) && BASE_SHAPES[Number(k) - 1]) {
      e.preventDefault();
      setBrush(setShape(brush, BASE_SHAPES[Number(k) - 1].id));
      setMode("paint");
      return;
    }
    if (k === "+" || k === "=") return setZoom((z) => ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(z) + 1)]);
    if (k === "-") return setZoom((z) => ZOOMS[Math.max(0, ZOOMS.indexOf(z) - 1)]);
    if (k === "r") {
      e.preventDefault();
      patchTarget((t) => rotateTile(t, e.shiftKey ? -1 : 1));
    } else if (k === "delete" || k === "backspace") {
      e.preventDefault();
      patchTarget(() => emptyTile());
    } else if (k === "escape") {
      if (mode === "paint") setMode("select");
      else setSelection(null);
    }
  }

  const W = COLS * CELL;
  const H = ROWS * CELL;

  const showHandle = (key: string) => hover === key || dragging === key;

  /** alça de arraste + legenda: aparece só ao passar o mouse sobre a peça */
  function renderHandle(props: {
    k: string;
    y: number;
    width: number;
    title: string;
    sub: string;
    actions?: { label: string; title: string; run: () => void; danger?: boolean }[];
  }) {
    const { k, y, width, title, sub, actions = [] } = props;
    const BTN = 13;
    const actionsW = actions.length * (BTN + 1);
    return (
      <g
        className="transition-opacity duration-150"
        opacity={showHandle(k) ? 1 : 0}
      >
        <rect
          x="0"
          y={y}
          width={width}
          height="7.4"
          rx="1.6"
          fill="#334155"
          className="cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => onHandleDown(e, k)}
          onPointerMove={onHandleMove}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
        />
        <text x="3" y={y + 5} fontSize="4" fontWeight="700" fill="#fff" pointerEvents="none">
          ⠿ {title}
        </text>
        <text x={width - 3 - actionsW} y={y + 4.9} fontSize="3" textAnchor="end" fill="#cbd5e1" pointerEvents="none">
          {sub}
        </text>
        {actions.map((a, i) => {
          const x = width - 1 - (actions.length - i) * (BTN + 1);
          return (
            <g key={a.label} className="cursor-pointer" onPointerDown={(e) => e.stopPropagation()} onClick={a.run}>
              <title>{a.title}</title>
              <rect x={x} y={y + 1} width={BTN} height="5.4" rx="1.2" fill={a.danger ? "#dc2626" : "#0ea5e9"} />
              <text x={x + BTN / 2} y={y + 4.9} fontSize="3" fontWeight="700" textAnchor="middle" fill="#fff" pointerEvents="none">
                {a.label}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  return (
    <div
      ref={rootRef}
      className="grid items-start gap-4 outline-none lg:grid-cols-[11.5rem_minmax(0,1fr)] xl:grid-cols-[11.5rem_minmax(0,1fr)_17.5rem] 2xl:grid-cols-[13rem_minmax(0,1fr)_19rem]"
      onKeyDown={onKeyDown}
      tabIndex={0}
    >
      {/* ------------------------------- paleta ------------------------------- */}
      <aside aria-label="Paleta de peças" className="h-fit overflow-hidden rounded-lg border border-base-300 bg-base-100 lg:sticky lg:top-[calc(var(--stage-nav-h)+1rem)]">
        <div className="border-b border-base-300 p-2">
          <button
            type="button"
            aria-pressed={mode === "select"}
            onClick={() => setMode("select")}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
              mode === "select" ? "bg-primary/10 text-primary" : "hover:bg-base-content/[0.05]",
            )}
          >
            <MousePointer2 className="size-4" />
            Selecionar
            <span className="ml-auto font-mono text-[10px] text-base-content/40">Esc</span>
          </button>
        </div>
        <div className="p-2">
          <p className="px-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Pintar com</p>
          {SHAPE_GROUPS.map((g) => {
            const items = SHAPES.filter((x) => x.group === g.id);
            const grid = (
              <div className="grid grid-cols-3 gap-1">
                {items.map((sh) => {
                  const active = mode === "paint" && brush.shape === sh.id;
                  const n = g.id === "base" ? BASE_SHAPES.findIndex((x) => x.id === sh.id) + 1 : 0;
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      title={`${sh.label}: ${sh.hint}${n ? ` (tecla ${n})` : ""}`}
                      aria-pressed={active}
                      onClick={() => pickShape(sh.id)}
                      className={cn(
                        "relative flex flex-col items-center gap-0.5 rounded-md border p-1 text-[10px] font-semibold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                        active ? "border-primary bg-primary/10 text-primary" : "border-transparent hover:border-base-300 hover:bg-base-200/60",
                      )}
                    >
                      <TilePreview
                        className="size-10"
                        tile={{ shape: sh.id, rot: active ? brush.rot : 0, hazards: [], markL: false, markR: false }}
                      />
                      <span className="line-clamp-2 text-center">{sh.label}</span>
                      {n > 0 && <span className="absolute left-1 top-0.5 font-mono text-[9px] text-base-content/35">{n}</span>}
                    </button>
                  );
                })}
              </div>
            );
            if (g.id === "base") return <div key={g.id}>{grid}</div>;
            const hasActive = mode === "paint" && items.some((x) => x.id === brush.shape);
            return (
              <details key={g.id} name="shape-palette-groups" className="group mt-1.5 border-t border-base-300 pt-1.5" open={hasActive || undefined}>
                <summary className="flex cursor-pointer select-none items-center gap-1.5 rounded px-1 py-1 text-[12px] font-semibold text-base-content/65 hover:text-base-content">
                  {g.label}
                  <ToolBadge className="ml-auto">{items.length}</ToolBadge>
                </summary>
                <div className="pt-1">{grid}</div>
              </details>
            );
          })}
        </div>
      </aside>

      {/* ----------------------------- espaço de trabalho ----------------------------- */}
      <div className="flex min-w-0 flex-col gap-3">
        <div className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
          <div className="relative max-h-[80vh] overflow-auto">
            <svg
              ref={svgRef}
              viewBox={`-2 ${-PAD_TOP} ${W + 4} ${H + PAD_TOP + 2}`}
              className="arena-canvas mx-auto block"
              style={{ width: `${100 * zoom}%`, minWidth: 720 * zoom, maxWidth: zoom > 1 ? "none" : 1500 }}
              role="img"
              aria-label="Espaço de trabalho com 3 tablados de 3 por 3 ladrilhos e a sala de resgate"
            >
              <SvgDefs />
              <rect x="-2" y={-PAD_TOP} width={W + 4} height={H + PAD_TOP + 2} fill="#f3f3f3" />
              {/* grade do chão: 1 ladrilho = 30 cm */}
              <g stroke="#cbd5e1" strokeWidth=".3">
                {Array.from({ length: COLS + 1 }, (_, i) => (
                  <line key={`v${i}`} x1={i * CELL} y1="0" x2={i * CELL} y2={H} />
                ))}
                {Array.from({ length: ROWS + 1 }, (_, i) => (
                  <line key={`h${i}`} x1="0" y1={i * CELL} x2={W} y2={i * CELL} />
                ))}
              </g>
              <text x={W} y={H + 1.2} textAnchor="end" fontSize="3" fill="#64748b" className="pointer-events-none">
                quadrícula = 30 cm
              </text>

              {props.area && (
                <g pointerEvents="none">
                  <rect
                    x="0"
                    y="0"
                    width={Math.min(W, props.area.w)}
                    height={Math.min(H, props.area.h)}
                    fill="#0ea5e9"
                    fillOpacity=".06"
                    stroke="#0ea5e9"
                    strokeWidth=".8"
                    strokeDasharray="4 2"
                  />
                  <text x={Math.min(W, props.area.w) - 2} y={Math.min(H, props.area.h) - 2} textAnchor="end" fontSize="4" fontWeight="700" fill="#0284c7">
                    {props.area.label}
                  </text>
                </g>
              )}

              {/* sala de resgate */}
              {showRoom && (
              <g
                transform={`translate(${project.roomPos.col * CELL} ${project.roomPos.row * CELL})`}
                onPointerEnter={() => setHover("room")}
                onPointerLeave={() => setHover((h) => (h === "room" ? null : h))}
              >
                <RescueArt rescue={project.rescue} level={project.level} />
                <rect
                  x={-WALL_T}
                  y={-WALL_T}
                  width={roomW(project.rescue) + WALL_T * 2}
                  height={roomH(project.rescue) + WALL_T * 2}
                  fill="transparent"
                  className="no-export"
                  onDoubleClick={onEditRescue}
                />
                <g className="no-export" transform={`translate(${-WALL_T} 0)`}>
                  {renderHandle({
                    k: "room",
                    y: -WALL_T - 7.4,
                    width: roomW(project.rescue) + WALL_T * 2,
                    title: "Sala de resgate",
                    sub: `${roomW(project.rescue)}×${roomH(project.rescue)} cm`,
                    actions: [{ label: "editar", title: "Editar a sala de resgate", run: () => onEditRescue?.() }],
                  })}
                </g>
              </g>
              )}

              {project.boards.map((b) => {
                const key = `b${b.id}`;
                return (
                  <g
                    key={b.id}
                    transform={`translate(${b.col * CELL} ${b.row * CELL})`}
                    onPointerEnter={() => setHover(key)}
                    onPointerLeave={() => setHover((h) => (h === key ? null : h))}
                  >
                    <rect width="90" height="90" fill="#fff" stroke="#334155" strokeWidth=".8" />
                    <g stroke="#94a3b8" strokeWidth=".3" strokeDasharray="1.5 1.5">
                      <path d="M30 0V90M60 0V90M0 30H90M0 60H90" />
                    </g>
                    {b.tiles.map((t, i) => {
                      const c = i % 3;
                      const r = Math.floor(i / 3);
                      const selected = selection?.boardId === b.id && selection.idx === i && mode === "select";
                      return (
                        <g key={i} transform={`translate(${c * CELL} ${r * CELL})`}>
                          <CellArt tile={t} dim={selected && t.over ? (layer === 1 ? 0 : 1) : null} />
                          {[0, 1].some((l) => marked.includes(tileKey({ boardId: b.id, idx: i, layer: l as 0 | 1 }))) && (
                            <g pointerEvents="none">
                              <circle cx="25.5" cy="4.5" r="2.6" fill="#f97316" stroke="#fff" strokeWidth=".6" />
                              <path d="M24.6 5.9V3L26.8 3.8L24.6 4.7" fill="#fff" stroke="#fff" strokeWidth=".3" />
                            </g>
                          )}
                          <HeightBadge cm={heights?.get(`${b.id}:${i}:${t.over ? 1 : 0}`) ?? 0} ramp={isRamp(layerTile(t, 1))} />
                          <rect
                            width="30"
                            height="30"
                            fill="transparent"
                            className={cn("no-export cursor-pointer hover:fill-info/10", mode === "paint" && "cursor-crosshair hover:fill-primary/15")}
                            onPointerDown={(e) => {
                              rootRef.current?.focus();
                              if (e.altKey) return pickBrush(layerTile(t, layer));
                              if (mode === "paint") paintCell(b.id, i);
                              else setSelection({ boardId: b.id, idx: i });
                            }}
                            onPointerEnter={(e) => {
                              setHoverCell({ boardId: b.id, idx: i });
                              if (mode === "paint" && e.buttons === 1) paintCell(b.id, i);
                            }}
                            onPointerLeave={() => setHoverCell((h) => (h?.boardId === b.id && h.idx === i ? null : h))}
                            onDoubleClick={() => {
                              if (mode === "select") {
                                setSelection({ boardId: b.id, idx: i });
                                if (t.shape !== "empty")
                                  commit({
                                    ...project,
                                    boards: project.boards.map((bb) =>
                                      bb.id !== b.id
                                        ? bb
                                        : { ...bb, tiles: bb.tiles.map((tt, k) => (k === i ? withLayer(tt, layer, rotateTile(layerTile(tt, layer), 1)) : tt)) },
                                    ),
                                  });
                              }
                            }}
                          />
                          {highlighted.has(`${b.id}:${i}`) && (
                            <rect
                              className="no-export animate-pulse"
                              x="1"
                              y="1"
                              width="28"
                              height="28"
                              rx="2"
                              fill="rgb(239 68 68 / 0.12)"
                              stroke="#ef4444"
                              strokeWidth="1.4"
                              pointerEvents="none"
                            />
                          )}
                          {selected && (
                            <rect
                              className="no-export"
                              x=".6"
                              y=".6"
                              width="28.8"
                              height="28.8"
                              fill="none"
                              stroke="#2563eb"
                              strokeWidth="1"
                              strokeDasharray="3 1.5"
                              pointerEvents="none"
                            />
                          )}
                        </g>
                      );
                    })}
                    <g className="no-export">
                      {renderHandle({
                        k: key,
                        y: -7.4,
                        width: 90,
                        title: `${boardLabel} ${b.id}`,
                        sub: `${b.col * 30}, ${b.row * 30} cm`,
                        actions: [
                          { label: "girar", title: `Girar ${boardLabel.toLowerCase()} 90°`, run: () => turnBoard(b.id) },
                          { label: "limpar", title: `Limpar ${boardLabel.toLowerCase()}`, run: () => clearBoard(b.id), danger: true },
                        ],
                      })}
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>
          <StatusBar className="font-sans">
            <StatusItem label={mode === "paint" ? "pintando" : "selecionando"}>{mode === "paint" ? SHAPE_LABEL[brush.shape] : "clique num ladrilho"}</StatusItem>
            {(() => {
              const c = hoverCell ?? selection;
              const b = c && project.boards.find((x) => x.id === c.boardId);
              if (!c || !b) return <StatusItem>{showRoom ? "arraste tablados e sala pela barra de título" : "arraste as peças pela barra de título"}</StatusItem>;
              const t = layerTile(b.tiles[c.idx], layer);
              const cm = heights?.get(`${b.id}:${c.idx}:${b.tiles[c.idx].over ? layer : 0}`) ?? 0;
              return (
                <StatusItem label={`${boardLabel.toLowerCase()} ${b.id}`}>
                  L{Math.floor(c.idx / 3) + 1} C{(c.idx % 3) + 1} · {SHAPE_LABEL[t.shape]}
                  {t.shape !== "empty" ? ` ${t.rot * 90}°` : ""}
                  {t.hazards.length ? ` · ${t.hazards.length} perigo(s)` : ""}
                  {cm > 0 ? ` · a ${cm.toLocaleString("pt-BR")} cm do chão` : ""}
                </StatusItem>
              );
            })()}
            {notice && <StatusItem tone="ok">{notice}</StatusItem>}
            {props.status}
            <span className="ml-auto flex items-center gap-0.5">
              <IconButton size="xs" label="Afastar (−)" icon={<ZoomOut />} disabled={zoom === ZOOMS[0]} onClick={() => setZoom(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)])} />
              <button
                type="button"
                className="h-6 w-11 rounded font-mono text-[11px] font-semibold hover:bg-base-content/[0.06]"
                title="Voltar a 100%"
                onClick={() => setZoom(1)}
              >
                {Math.round(zoom * 100)}%
              </button>
              <IconButton size="xs" label="Aproximar (+)" icon={<ZoomIn />} disabled={zoom === ZOOMS[ZOOMS.length - 1]} onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)])} />
              <IconButton size="xs" label="Ajustar à tela" icon={<Maximize2 />} onClick={() => setZoom(1)} />
            </span>
          </StatusBar>
        </div>

      </div>

      {/* --------------------------- painel do ladrilho --------------------------- */}
      <div className="flex flex-col gap-3 lg:col-span-2 lg:grid lg:grid-cols-2 lg:items-start xl:col-span-1 xl:sticky xl:top-[calc(var(--stage-nav-h)+1rem)] xl:flex xl:flex-col">
        <section aria-label="Ladrilho" className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
          {target ? (
            <>
              <header className="flex items-center gap-3 border-b border-base-300 p-3">
                <TilePreview className="size-14 shrink-0" tile={target} />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
                    {mode === "paint"
                      ? "Pincel"
                      : `${boardLabel} ${selection!.boardId} · L${Math.floor(selection!.idx / 3) + 1} C${(selection!.idx % 3) + 1}`}
                  </p>
                  <p className="truncate text-[15px] font-bold">{SHAPE_LABEL[target.shape]}</p>
                  {target.shape !== "empty" && <p className="text-[11px] text-base-content/55">girado {target.rot * 90}°</p>}
                </div>
              </header>

              <div className="flex flex-col gap-3 p-3">
                {mode === "paint" ? (
                  <p className="rounded-md bg-primary/[0.07] px-2.5 py-2 text-[12px] leading-snug text-base-content/75">
                    Clique ou arraste no mapa para pintar. <Kbd>Esc</Kbd> volta a selecionar.
                  </p>
                ) : (
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-base-content/60">
                    Peça
                    <ToolSelect value={target.shape} onChange={(e) => patchTarget((t) => setShape(t, e.target.value as Tile["shape"]))}>
                      {SHAPE_GROUPS.map((g) => (
                        <optgroup key={g.id} label={g.label}>
                          {SHAPES.filter((x) => x.group === g.id).map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </ToolSelect>
                  </label>
                )}

                {target.shape !== "empty" && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <ToolButton icon={<RotateCcw />} onClick={() => patchTarget((t) => rotateTile(t, -1))} title="Girar para a esquerda (Shift+R)">
                      Girar
                    </ToolButton>
                    <ToolButton iconRight={<RotateCw />} onClick={() => patchTarget((t) => rotateTile(t, 1))} title="Girar para a direita (R)">
                      Girar
                    </ToolButton>
                  </div>
                )}

                {target.shape !== "empty" && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Perigos</p>
                    <div className="grid grid-cols-2 gap-1">
                      {HAZARDS.map((h) => {
                        const builtin = isBuiltinHazard(target.shape, h.id);
                        const ok = hazardAllowed(target.shape, h.id) && !builtin;
                        const on = builtin || target.hazards.includes(h.id);
                        if (!ok && !on) return null;
                        return (
                          <button
                            key={h.id}
                            type="button"
                            aria-pressed={on}
                            disabled={!ok}
                            title={builtin ? `${h.label}: já faz parte desta peça` : h.hint}
                            onClick={() => patchTarget((t) => toggleHazard(t, h.id))}
                            className={cn(
                              "flex items-center justify-between gap-1 rounded-md border px-2 py-1.5 text-left text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default",
                              on ? "border-primary/40 bg-primary/10 text-primary" : "border-base-300 hover:border-base-content/30",
                            )}
                          >
                            {h.label}
                            <span className="font-mono text-[10px] opacity-60">{h.points}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {showRoom && isRamp(target) && (
                  <div className="flex flex-col gap-1.5">
                    <ToolButton icon={<ArrowUpDown />} onClick={() => patchTarget((t) => rotateTile(rotateTile(t, 1), 1))}>
                      Inverter a subida
                    </ToolButton>
                    <p className="text-[11px] leading-4 text-base-content/55">A seta aponta para o lado alto. O que vem depois continua nessa altura até uma rampa de descida.</p>
                  </div>
                )}

                {showRoom && mode === "select" && selCell && selCell.shape !== "empty" && (
                  <div className="border-t border-base-300 pt-3">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Andares</p>
                    {selCell.over ? (
                      <div className="flex flex-col gap-1.5">
                        <Segmented
                          label="Andar editado"
                          value={layer === 1 ? "over" : "under"}
                          onChange={(v) => setLayer(v === "over" ? 1 : 0)}
                          options={[
                            { value: "over", label: "Em cima" },
                            { value: "under", label: "Embaixo" },
                          ]}
                        />
                        <ToolButton size="xs" icon={<ArrowUpDown />} onClick={() => patchCell(swapLayers)}>
                          Trocar os andares
                        </ToolButton>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1">
                        <ToolButton size="xs" onClick={() => { patchCell((c) => stackTile(c, "under")); setLayer(0); }}>
                          Passar por baixo
                        </ToolButton>
                        <ToolButton size="xs" onClick={() => { patchCell((c) => stackTile(c, "over")); setLayer(1); }}>
                          Passar por cima
                        </ToolButton>
                      </div>
                    )}
                  </div>
                )}

                {canHaveMarks(target.shape) && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Marcações verdes</p>
                    <div className="grid grid-cols-2 gap-1">
                      {markSlots(target.shape).map((m) => {
                        const on = !!target[m.key];
                        return (
                          <button
                            key={m.key}
                            type="button"
                            aria-pressed={on}
                            onClick={() => patchTarget((t) => ({ ...t, [m.key]: !t[m.key] }))}
                            className={cn(
                              "rounded-md border px-2 py-1.5 text-left text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                              on ? "border-success/40 bg-success/10 text-success" : "border-base-300 hover:border-base-content/30",
                            )}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                    {MARK_HINT[target.shape] && <p className="mt-1 text-[11px] leading-4 text-base-content/55">{MARK_HINT[target.shape]}</p>}
                  </div>
                )}

                {showRoom && mode === "select" && tileId && canBeCheckpoint(target) && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Checkpoint</p>
                    <div className="flex flex-wrap gap-1.5">
                      <ToolButton
                        size="xs"
                        icon={<Flag />}
                        active={marked.includes(tileId)}
                        aria-pressed={marked.includes(tileId)}
                        disabled={!marked.includes(tileId) && marked.length >= MAX_CHECKPOINTS}
                        onClick={() => commit(withCheckpoints(project, marked.includes(tileId) ? marked.filter((k) => k !== tileId) : [...marked, tileId]))}
                      >
                        {marked.includes(tileId) ? "Desmarcar" : "Marcar aqui"}
                      </ToolButton>
                      {project.checkpoints === "manual" && (
                        <ToolButton size="xs" onClick={() => commit(withCheckpoints(project, null))}>
                          Voltar ao automático
                        </ToolButton>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-4 text-base-content/55">
                      {project.checkpoints === "manual" ? `${marked.length} de ${MAX_CHECKPOINTS} marcados. O simulador usa estes.` : `Automáticos: o simulador espalha até ${MAX_CHECKPOINTS} pelo trajeto. Marque um para escolher você.`}
                    </p>
                  </div>
                )}

                {mode === "select" && selection && (
                  <div className="flex flex-wrap gap-1.5 border-t border-base-300 pt-3">
                    <ToolButton size="xs" icon={<Pipette />} onClick={() => selTile && pickBrush(selTile)} title="Conta-gotas (I ou Alt+clique)">
                      Pintar com este
                    </ToolButton>
                    <ToolButton size="xs" variant="danger" icon={<Eraser />} onClick={() => patchTarget(() => emptyTile())} title="Apagar (Del)">
                      {selCell?.over ? "Apagar este andar" : "Apagar"}
                    </ToolButton>
                  </div>
                )}
              </div>

              {mode === "select" && selection && (
                <footer className="flex items-center gap-3 border-t border-base-300 bg-base-200/40 p-3">
                  <NudgePad onMove={(dc, dr) => nudge(`b${selection.boardId}`, dc, dr)} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
                      {boardLabel} {selection.boardId}
                    </p>
                    <ToolButton size="xs" icon={<RotateCw />} onClick={() => turnBoard(selection.boardId)}>
                      Girar 90°
                    </ToolButton>
                    <ToolButton size="xs" variant="danger" icon={<Eraser />} onClick={() => clearBoard(selection.boardId)}>
                      Limpar
                    </ToolButton>
                  </div>
                </footer>
              )}
            </>
          ) : (
            <div className="p-4">
              <p className="text-[13px] font-bold">Como montar</p>
              <ol className="mt-2 space-y-2 text-[12px] leading-snug text-base-content/70">
                {[
                  "Escolha uma peça na paleta (ou tecle 1 a 9).",
                  "Clique ou arraste no mapa para pintar.",
                  "Em Selecionar, clique num ladrilho para girar, trocar a peça e marcar perigos.",
                  showRoom ? "Arraste tablados e a sala pela barra de título." : "Arraste as peças pela barra de título.",
                ].map((t, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="grid size-5 shrink-0 place-items-center rounded bg-primary/10 font-mono text-[10px] font-bold text-primary">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[11px] text-base-content/50">
                <Kbd>?</Kbd> mostra todos os atalhos.
              </p>
            </div>
          )}
        </section>
        {props.sidebar}
      </div>
    </div>
  );
}

/** altura do ladrilho no mapa, quando o trajeto está acima do chão */
function HeightBadge({ cm, ramp }: { cm: number; ramp: boolean }) {
  if (cm <= 0 || ramp) return null;
  const text = `${cm.toLocaleString("pt-BR")} cm`;
  const w = 3 + text.length * 1.75;
  return (
    <g pointerEvents="none">
      <rect x="1" y="25" width={w} height="4.2" rx="1" fill="#0f172a" />
      <text x={1 + w / 2} y="28.1" textAnchor="middle" fontSize="3" fontWeight="700" fill="#fff">
        {text}
      </text>
    </g>
  );
}

function NudgePad({ onMove }: { onMove: (dc: number, dr: number) => void }) {
  return (
    <div className="grid grid-cols-3 gap-0.5">
      <span />
      <IconButton size="xs" variant="outline" label="Mover para cima" icon={<ArrowUp />} onClick={() => onMove(0, -1)} />
      <span />
      <IconButton size="xs" variant="outline" label="Mover para a esquerda" icon={<ArrowLeft />} onClick={() => onMove(-1, 0)} />
      <IconButton size="xs" variant="outline" label="Mover para baixo" icon={<ArrowDown />} onClick={() => onMove(0, 1)} />
      <IconButton size="xs" variant="outline" label="Mover para a direita" icon={<ArrowRight />} onClick={() => onMove(1, 0)} />
    </div>
  );
}

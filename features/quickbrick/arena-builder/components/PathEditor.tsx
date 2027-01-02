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
  type ShapeGroup,
} from "@/features/quickbrick/arena-builder/lib/tiles";
import { canBeCheckpoint, markedTiles, MAX_CHECKPOINTS, tileKey, withCheckpoints } from "@/features/quickbrick/arena-builder/lib/checkpoints";
import type { Project, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import { heightsCm, isRamp } from "@/features/quickbrick/arena-builder/lib/elevation";
import { boardAt, extendStroke, traceLine, type Spot } from "@/features/quickbrick/arena-builder/lib/trace";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, Eraser, Flag, Maximize2, MousePointer2, PaintBucket, PenLine, Pipette, RotateCcw, RotateCw, Scan, ZoomIn, ZoomOut } from "lucide-react";
import { StatusBar, StatusItem } from "@/features/quickbrick/shared/components/LocalLibrary";
import type { CellRef } from "@/features/quickbrick/arena-builder/lib/analysis";
import { IconButton, Kbd, Segmented, ToolButton, ToolSelect, ToolTabs, cn } from "@robostage/stageui";
import RescueArt from "./RescueArt";
import { CellArt, SvgDefs, TilePreview } from "./TileSvg";

export interface Selection {
  boardId: number;
  idx: number;
}
export type Mode = "select" | "paint" | "trace";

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
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** enquadra o que está em uso, com espaço em volta para mover as peças */
function fitBox(p: Project, showRoom: boolean) {
  const rects = [...p.boards.map((b) => ({ x: b.col, y: b.row, w: 3, h: 3 })), ...(showRoom ? [{ x: p.roomPos.col, y: p.roomPos.row, w: roomCols(p.rescue), h: roomRows(p.rescue) }] : [])];
  const x0 = Math.max(0, Math.min(...rects.map((q) => q.x)) - 1);
  const y0 = Math.max(0, Math.min(...rects.map((q) => q.y)) - 0.4);
  const x1 = Math.min(COLS, Math.max(...rects.map((q) => q.x + q.w)) + 1);
  const y1 = Math.min(ROWS, Math.max(...rects.map((q) => q.y + q.h)) + 0.4);
  return `${x0 * CELL - 2} ${y0 * CELL - 10} ${(x1 - x0) * CELL + 4} ${(y1 - y0) * CELL + 12}`;
}

export default function PathEditor(props: Props) {
  const { project, commit, live, checkpoint, selection, setSelection, mode, setMode, brush, setBrush, svgRef, onEditRescue } = props;
  const showRoom = props.showRoom ?? true;
  const boardLabel = props.boardLabel ?? "Tablado";
  const drag = useRef<{ key: string; dx: number; dy: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [whole, setWhole] = useState(false);
  const [group, setGroup] = useState<ShapeGroup>("base");
  /** traço em andamento: a arena de antes do gesto e as posições por onde passou */
  const stroke = useRef<{ base: Project; spots: Spot[] } | null>(null);
  const painting = useRef(false);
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
  const erasing = mode === "paint" && brush.shape === "empty";
  const selCell = selection && project.boards.find((b) => b.id === selection.boardId)?.tiles[selection.idx];
  const selTile = selCell && layerTile(selCell, layer);
  // no palco da Artística não há andares
  const heights = useMemo(() => (showRoom ? heightsCm(project) : null), [project, showRoom]);
  const target: Tile | null = mode === "paint" ? (erasing ? null : brush) : mode === "select" ? (selTile ?? null) : null;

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
    const old = project.boards.find((b) => b.id === boardId)!.tiles[idx];
    const next = withLayer(old, layer, brush);
    if (JSON.stringify(old) === JSON.stringify(next)) return;
    live({ ...project, boards: project.boards.map((b) => (b.id !== boardId ? b : { ...b, tiles: b.tiles.map((t, i) => (i === idx ? next : t)) })) });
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

  /** posição (em ladrilhos) sob o ponteiro */
  function spotAt(e: React.PointerEvent): Spot {
    const p = svgPoint(e);
    return { x: Math.floor(p.x / CELL), y: Math.floor(p.y / CELL) };
  }

  /** pintar e traçar valem no mapa inteiro, também com o dedo */
  function onMapDown(e: React.PointerEvent) {
    if (mode === "select" || e.button !== 0) return;
    const at = spotAt(e);
    const b = boardAt(project, at);
    if (!b) return;
    rootRef.current?.focus({ preventScroll: true });
    const idx = (at.y - b.row) * 3 + (at.x - b.col);
    if (e.altKey) return pickBrush(layerTile(b.tiles[idx], layer));
    svgRef.current?.setPointerCapture(e.pointerId);
    checkpoint();
    if (mode === "trace") stroke.current = { base: project, spots: [at] };
    else {
      painting.current = true;
      paintCell(b.id, idx);
    }
  }
  function onMapMove(e: React.PointerEvent) {
    const t = stroke.current;
    if (!t && !painting.current) return;
    const at = spotAt(e);
    if (t) {
      const spots = extendStroke(t.base, t.spots, at);
      if (spots === t.spots) return;
      t.spots = spots;
      live(traceLine(t.base, spots));
      return;
    }
    const b = boardAt(project, at);
    if (b) paintCell(b.id, (at.y - b.row) * 3 + (at.x - b.col));
  }
  function onMapUp() {
    const t = stroke.current;
    if (t && t.spots.length === 1) flash("Arraste por mais de um ladrilho para traçar a linha");
    stroke.current = null;
    painting.current = false;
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
    if (k === "l") {
      setMode(mode === "trace" ? "select" : "trace");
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
      if (mode !== "select") setMode("select");
      else setSelection(null);
    }
  }

  const W = COLS * CELL;
  const H = ROWS * CELL;
  const fit = fitBox(project, showRoom);
  const all = `-2 ${-PAD_TOP} ${W + 4} ${H + PAD_TOP + 2}`;
  // arrastando um tablado o quadro abre para a área toda e só volta quando solta
  const viewBox = whole || dragging || props.area ? all : fit;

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
          fill="#2a2925"
          className="cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => onHandleDown(e, k)}
          onPointerMove={onHandleMove}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
        />
        <text x="3" y={y + 5} fontSize="4" fontWeight="700" fill="#fff" pointerEvents="none">
          {title}
        </text>
        <text x={width - 3 - actionsW} y={y + 4.9} fontSize="3" textAnchor="end" fill="#cfcabd" pointerEvents="none">
          {sub}
        </text>
        {actions.map((a, i) => {
          const x = width - 1 - (actions.length - i) * (BTN + 1);
          return (
            <g key={a.label} className="cursor-pointer" onPointerDown={(e) => e.stopPropagation()} onClick={a.run}>
              <title>{a.title}</title>
              <rect x={x} y={y + 1} width={BTN} height="5.4" rx="1.2" fill={a.danger ? "#cf2a2a" : "#5a574e"} />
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
      className="grid items-start gap-3 outline-none xl:grid-cols-[minmax(0,1fr)_19rem]"
      onKeyDown={onKeyDown}
      tabIndex={0}
    >
      <div className="flex min-w-0 flex-col gap-3">
        <div className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-base-300 px-3 py-2">
            <ToolButton size="sm" icon={<MousePointer2 />} active={mode === "select"} aria-pressed={mode === "select"} title="Selecionar (Esc)" onClick={() => setMode("select")}>
              Selecionar
            </ToolButton>
            <ToolButton size="sm" icon={<PenLine />} active={mode === "trace"} aria-pressed={mode === "trace"} title="Traçar a linha arrastando (L)" onClick={() => setMode("trace")}>
              Traçar linha
            </ToolButton>
            <ToolButton
              size="sm"
              icon={<PaintBucket />}
              active={mode === "paint" && !erasing}
              aria-pressed={mode === "paint" && !erasing}
              title="Pintar com o ladrilho escolhido (B)"
              onClick={() => {
                if (brush.shape === "empty") setBrush(setShape(emptyTile(), "straight"));
                setMode("paint");
              }}
            >
              Pintar
            </ToolButton>
            <ToolButton
              size="sm"
              icon={<Eraser />}
              active={erasing}
              aria-pressed={erasing}
              title="Apagar ladrilhos (1)"
              onClick={() => {
                setBrush(emptyTile());
                setMode("paint");
              }}
            >
              Apagar
            </ToolButton>
            <span className="ml-1 min-w-0 flex-1 text-sm text-base-content/65 max-md:basis-full" role="status">
              {notice ??
                {
                  select: showRoom ? "Toque num ladrilho para editar. Tablados e sala se movem pela barra de título." : "Toque num ladrilho para editar.",
                  trace: "Arraste pelos ladrilhos. Retas, curvas e cruzamentos saem do caminho que você fizer.",
                  paint: erasing ? "Toque ou arraste para apagar." : `Toque ou arraste para pôr: ${lower(SHAPE_LABEL[brush.shape])}. R gira.`,
                }[mode]}
            </span>
            <IconButton size="xs" label="Afastar (−)" icon={<ZoomOut />} disabled={zoom === ZOOMS[0]} onClick={() => setZoom(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)])} />
            <IconButton size="xs" label="Aproximar (+)" icon={<ZoomIn />} disabled={zoom === ZOOMS[ZOOMS.length - 1]} onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)])} />
            <IconButton size="xs" label={whole ? "Enquadrar a arena" : "Ver toda a área"} icon={whole ? <Scan /> : <Maximize2 />} onClick={() => { setWhole(!whole); setZoom(1); }} />
          </div>

          <div className="relative overflow-auto bg-[#d5d1c7]">
            <svg
              ref={svgRef}
              viewBox={viewBox}
              className={cn("arena-canvas mx-auto block", mode !== "select" && "cursor-crosshair touch-none")}
              style={{ width: `${100 * zoom}%`, height: `calc(${zoom} * max(20rem, 58vh))` }}
              role="img"
              aria-label="Mapa da arena, com os tablados de 3 por 3 ladrilhos e a sala de resgate"
              onPointerDown={onMapDown}
              onPointerMove={onMapMove}
              onPointerUp={onMapUp}
              onPointerCancel={onMapUp}
            >
              <SvgDefs />
              <rect x="-2" y={-PAD_TOP} width={W + 4} height={H + PAD_TOP + 2} fill="#d5d1c7" />
              {/* grade do chão: 1 ladrilho = 30 cm */}
              <g stroke="#c6c1b5" strokeWidth=".25">
                {Array.from({ length: COLS + 1 }, (_, i) => (
                  <line key={`v${i}`} x1={i * CELL} y1="0" x2={i * CELL} y2={H} />
                ))}
                {Array.from({ length: ROWS + 1 }, (_, i) => (
                  <line key={`h${i}`} x1="0" y1={i * CELL} x2={W} y2={i * CELL} />
                ))}
              </g>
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
                    <rect x="1" y="1.6" width="90" height="90" fill="#000" fillOpacity=".12" />
                    <rect width="90" height="90" fill="#fbf9f4" stroke="#b9995f" strokeWidth=".9" />
                    <g stroke="#cfc9bb" strokeWidth=".25">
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
                            className={cn("no-export", mode === "select" ? "cursor-pointer hover:fill-black/5" : "hover:fill-primary/10")}
                            onPointerDown={() => {
                              if (mode !== "select") return;
                              rootRef.current?.focus({ preventScroll: true });
                              setSelection({ boardId: b.id, idx: i });
                            }}
                            onPointerEnter={() => setHoverCell({ boardId: b.id, idx: i })}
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
                              className="no-export"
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
                              stroke="#cf2a2a"
                              strokeWidth="1.1"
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
            {(() => {
              const c = hoverCell ?? selection;
              const b = c && project.boards.find((x) => x.id === c.boardId);
              if (!c || !b) return <StatusItem>Cada quadrado tem 30 cm</StatusItem>;
              const t = layerTile(b.tiles[c.idx], layer);
              const cm = heights?.get(`${b.id}:${c.idx}:${b.tiles[c.idx].over ? layer : 0}`) ?? 0;
              return (
                <StatusItem>
                  {[
                    `${boardLabel} ${b.id}, linha ${Math.floor(c.idx / 3) + 1}, coluna ${(c.idx % 3) + 1}: ${lower(SHAPE_LABEL[t.shape])}`,
                    ...HAZARDS.filter((h) => t.hazards.includes(h.id)).map((h) => h.label.toLowerCase()),
                    ...(cm > 0 ? [`a ${cm.toLocaleString("pt-BR")} cm do chão`] : []),
                  ].join(", ")}
                </StatusItem>
              );
            })()}
            {props.status}
          </StatusBar>

          <section aria-label="Bandeja de ladrilhos" className="border-t border-base-300">
            <ToolTabs label="Tipo de ladrilho" className="overflow-x-auto px-3 pt-1 [&_[role=tab]]:shrink-0 [&_[role=tab]]:whitespace-nowrap" value={group} onChange={setGroup} tabs={SHAPE_GROUPS.map((g) => ({ value: g.id, label: g.label }))} />
            <ul className="flex gap-1 overflow-x-auto px-3 py-2">
              {SHAPES.filter((x) => x.group === group && x.id !== "empty").map((sh) => {
                const active = mode === "paint" && brush.shape === sh.id;
                const n = BASE_SHAPES.findIndex((x) => x.id === sh.id) + 1;
                return (
                  <li key={sh.id} className="shrink-0">
                    <button
                      type="button"
                      title={`${sh.label}: ${sh.hint}${n ? ` (tecla ${n})` : ""}`}
                      aria-pressed={active}
                      onClick={() => pickShape(sh.id)}
                      className={cn(
                        "flex h-full w-24 flex-col items-center gap-1 rounded-md px-1.5 py-2 text-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                        active ? "bg-primary/10 text-primary" : "hover:bg-base-200",
                      )}
                    >
                      <TilePreview className="size-14" tile={{ shape: sh.id, rot: active ? brush.rot : 0, hazards: [], markL: false, markR: false }} />
                      <span className="line-clamp-2 text-xs leading-tight">{sh.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>

      {/* --------------------------- painel do ladrilho --------------------------- */}
      <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:items-start xl:sticky xl:top-[calc(var(--stage-nav-h)+1rem)] xl:flex xl:flex-col xl:items-stretch">
        <section aria-label="Ladrilho" className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
          {target ? (
            <>
              <header className="flex items-center gap-3 border-b border-base-300 p-3">
                <TilePreview className="size-14 shrink-0" tile={target} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-base-content/60">
                    {mode === "paint"
                      ? "Pincel"
                      : `${boardLabel} ${selection!.boardId}, linha ${Math.floor(selection!.idx / 3) + 1}, coluna ${(selection!.idx % 3) + 1}`}
                  </p>
                  <p className="truncate text-[15px] font-bold">{SHAPE_LABEL[target.shape]}</p>
                </div>
              </header>

              <div className="flex flex-col gap-3 p-3">
                {mode === "paint" ? (
                  <p className="text-xs leading-relaxed text-base-content/65">
                    O que você marcar aqui vai junto em cada ladrilho pintado. <Kbd>Esc</Kbd> volta a selecionar.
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
                    <p className="mb-1.5 text-xs font-bold">Perigos</p>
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
                    <p className="text-xs leading-relaxed text-base-content/60">A seta aponta para o lado alto. O que vem depois continua nessa altura até uma rampa de descida.</p>
                  </div>
                )}

                {showRoom && mode === "select" && selCell && selCell.shape !== "empty" && (
                  <div className="border-t border-base-300 pt-3">
                    <p className="mb-1.5 text-xs font-bold">Andares</p>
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
                    <p className="mb-1.5 text-xs font-bold">Marcações verdes</p>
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
                    {MARK_HINT[target.shape] && <p className="mt-1 text-xs leading-relaxed text-base-content/60">{MARK_HINT[target.shape]}</p>}
                  </div>
                )}

                {showRoom && mode === "select" && tileId && canBeCheckpoint(target) && (
                  <div>
                    <p className="mb-1.5 text-xs font-bold">Checkpoint</p>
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
                    <p className="mt-1 text-xs leading-relaxed text-base-content/60">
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
                    <p className="text-xs font-bold">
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
            <div className="p-4 text-sm leading-relaxed text-base-content/70">
              {mode === "trace" ? (
                <>
                  <p className="font-bold text-base-content">Traçar a linha</p>
                  <p className="mt-1">Comece na partida e arraste até a fita prata. Passar por cima de uma linha cria um cruzamento, e voltar pelo mesmo caminho desfaz.</p>
                </>
              ) : erasing ? (
                <p>Os ladrilhos apagados voltam a ser piso vazio. Dá para desfazer.</p>
              ) : (
                <>
                  <p className="font-bold text-base-content">Nenhum ladrilho escolhido</p>
                  <p className="mt-1">Toque em um no mapa para girar e pôr gap, rampa, obstáculo e marcação verde.</p>
                </>
              )}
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
  return (
    <text x="1.4" y="28.6" fontSize="2.8" fill="#7d7563" pointerEvents="none">
      {`${cm.toLocaleString("pt-BR")} cm`}
    </text>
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

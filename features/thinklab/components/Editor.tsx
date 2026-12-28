"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, Sticker, ChevronLeft, Download, Hand, Keyboard, Maximize, Minus, MoreHorizontal, MousePointer2, MoveUpRight, PenLine, PencilLine, Plug, Plus, Redo2, TextCursorInput, Trash2, Type, Undo2, X } from "lucide-react";
import { useReducedMotion } from "@robostage/stageui/core/Motion";
import { areShortcutsEnabled } from "@robostage/stageui/core/a11y-prefs";
import { IconButton, InlineAlert, Segmented, ToolButton, ToolDialog, ToolMenu, ToolScope, useToolConfirm } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { useToast } from "@/components/providers/ToastContext";
import { toolButton } from "@/components/kit";
import { connectResources } from "@/features/engrena/connections/actions";
import { getEmbedEngrenaBlock } from "@/features/engrena/integrations/actions";
import { RESOURCE_LABEL, resourceHref, isResourceKind, type ResourceRef } from "@/features/engrena/shared/resources";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { duplicateThinkLab, updateThinkLabDetails } from "../actions/thinklab";
import { useBoard, type SaveState } from "../hooks/useBoard";
import { useDrawTheme } from "../hooks/useDrawTheme";
import { cleanItem, growToText, newId, sizeText } from "../lib/board";
import { artPiece } from "../lib/art";
import { EMPTY_CHART, describeChart, parseTable } from "../lib/chart-core";
import { withKind, type Pen } from "../lib/draw";
import { cloneItems, finder, frameAround, moveItems, nextItem, pick, placeNew, removeItems, reorder, scaleItems, togglePick, withGroups, withLinks } from "../lib/edit";
import { shrinkImage } from "../lib/export";
import { boardBounds, itemBounds, unionBox } from "../lib/geometry";
import { iconEntry } from "../lib/icons";
import { arrange } from "../lib/layout";
import { line, outlineItems } from "../lib/outline";
import { TEMPLATES } from "../lib/templates";
import type { Board, Box, ChartItem, ChartSpec, Item, LeagueKey, OutlineMode, Point, ShapeKind, Side } from "../types";
import { ExportDialog } from "./ExportDialog";
import { BarDivider, ICON_MENU, Pop, toolbarKeys } from "./bits";
import { ArtPanel, DRAG_ITEMS } from "./panels/ArtPanel";
import { ChartPanel } from "./panels/ChartPanel";
import { EngrenaPanel } from "./panels/EngrenaPanel";
import { OutlinePanel } from "./panels/OutlinePanel";
import { PenBar } from "./PenBar";
import { SelectionBar } from "./SelectionBar";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { SHAPES, ShapeGlyph } from "./shapes";
import { TemplateGrid } from "./TemplateGrid";
import { Stage, fitView, focusSheet, newShape, shapeSize, zoomAt, type Tool, type View } from "./Stage";
import { UseMenu } from "./UseMenu";
import "../thinklab.css";

type Panel = { kind: "outline"; group: string; mode: OutlineMode; text: string } | { kind: "chart"; id: string } | { kind: "art" } | { kind: "engrena" };

const PANEL_TITLE: Record<Panel["kind"], string> = { outline: "Escrever um diagrama", chart: "Gráfico", art: "Adesivos e desenhos", engrena: "Do Engrena" };
const CLIP = "robostage/thinklab";

const typing = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};
const blocked = () => typing() || !!document.querySelector('[role="dialog"], [role="alertdialog"]');

export type EditorProps = {
  id: string;
  name: string;
  board: Board;
  /** `updatedAt` do que foi carregado, para notar quando outra pessoa salva antes. */
  version: string;
  canUseLabTest: boolean;
  /** Competições do perfil: escolhem os adesivos e os modelos que aparecem. */
  leagues: LeagueKey[];
};

/**
 * Editor do ThinkLab: a folha ocupa tudo. As ferramentas ficam numa barra só,
 * embaixo; as opções aparecem junto do que foi selecionado; e os painéis só
 * existem enquanto se escreve um diagrama, mexe num gráfico ou busca uma peça.
 */
export function Editor({ id, name: initialName, board: initial, version, canUseLabTest, leagues }: EditorProps) {
  const api = useBoard(id, initial, version);
  const { board, latest, commit, live, begin, end, undo, redo } = api;
  const router = useRouter();
  const theme = useDrawTheme();
  const mobile = useIsMobile();
  const { addToast } = useToast();
  const { confirm, dialog: confirmDialog } = useToolConfirm();

  const [tool, setToolState] = useState<Tool>("select");
  /** Aviso curto para leitor de tela: o que acabou de acontecer na folha. */
  const [note, say] = useState("");
  const [pen, setPen] = useState<Pen>({ kind: "pen", tone: "ink", weight: 2.5, tidy: false });
  const [selection, setSelection] = useState<string[]>([]);
  const setTool = useCallback((next: Tool) => {
    setToolState(next);
    // Com outra ferramenta na mão, a seleção só atrapalha a vista.
    if (next !== "select" && next !== "hand") setSelection([]);
    say(toolHint(next));
  }, []);
  /** Escolheu na barra: o foco vai para a folha, onde a ferramenta funciona. */
  const pickTool = (next: Tool) => {
    setTool(next);
    focusSheet();
  };
  const [editing, setEditingState] = useState<string | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const [sheet, setSheet] = useState({ w: 0, h: 0 });
  const [panel, setPanelState] = useState<Panel | null>(null);
  // No celular o painel cobre a parte de baixo da folha: o que aparece é só o que sobra em cima.
  const covered = mobile && !!panel;
  const size = useMemo(() => ({ w: sheet.w, h: covered ? Math.round(sheet.h * 0.42) : sheet.h }), [covered, sheet]);
  const [dialog, setDialog] = useState<"export" | "shortcuts" | null>(null);
  // Escolhendo na folha o que vai para o arquivo; guarda a seleção de antes, para o Cancelar.
  const [picking, setPicking] = useState<{ before: string[] } | null>(null);
  const still = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [linked, setLinked] = useState(0);
  const [name, setName] = useState(initialName);
  const file = useRef<HTMLInputElement>(null);

  const find = useMemo(() => finder(board.items), [board.items]);
  // O que foi apagado (ou desfeito) sai da seleção sozinho.
  const chosen = useMemo(() => selection.filter((i) => find(i)), [selection, find]);
  const items = useMemo(() => chosen.map((i) => find(i)!), [chosen, find]);

  /* ------------------------------------------------------------ edição de texto */

  const editingRef = useRef<string | null>(null);
  const setEditing = useCallback(
    (next: string | null) => {
      const open = editingRef.current;
      if (open === next) return;
      if (open) {
        // Texto solto que ficou vazio não fica perdido na folha.
        live((b) => {
          const left = b.items.find((i) => i.id === open);
          return left?.type === "text" && !left.text.trim() ? { ...b, items: b.items.filter((i) => i.id !== open) } : b;
        });
        end();
      }
      if (next) begin();
      editingRef.current = next;
      setEditingState(next);
    },
    [begin, end, live],
  );

  /* ------------------------------------------------------------ enquadrar */

  const fitted = useRef(false);
  const shown = useRef<{ box: Box; at: number } | null>(null);
  const onSize = useCallback((s: { w: number; h: number }) => {
    setSheet(s);
    // Um painel abriu junto com o item novo: a folha ficou menor, confere de novo.
    const last = shown.current;
    if (last && Date.now() - last.at < 500 && s.w) setView((v) => bringIn(v, last.box, s));
    if (fitted.current || !s.w) return;
    fitted.current = true;
    setView(fitView(boardBounds(latest().items), s));
  }, [latest]);
  const fit = useCallback(() => setView(fitView(boardBounds(latest().items), size)), [latest, size]);
  const center = useCallback((): Point => ({ x: (size.w / 2 - view.x) / view.zoom, y: (size.h / 2 - view.y) / view.zoom }), [size, view]);
  /** Se o que entrou ficou fora da tela, a folha anda até lá; só muda o zoom se não couber. */
  const reveal = useCallback(
    (added: Item[]) => {
      const f = finder([...latest().items, ...added]);
      const b = unionBox(added.map((i) => itemBounds(i, f)));
      if (!b || !size.w) return;
      shown.current = { box: b, at: Date.now() };
      setView((v) => bringIn(v, b, size));
    },
    [latest, size],
  );

  /* ------------------------------------------------------------ inserir */

  const insert = useCallback(
    (added: Item[], at?: Point) => {
      if (!added.length) return;
      const b = boardBounds(added)!;
      const placed = at ? moveItems(added, new Set(added.map((i) => i.id)), Math.round(at.x - b.x - b.w / 2), Math.round(at.y - b.y - b.h / 2)) : placeNew(latest().items, added, center());
      commit((x) => ({ ...x, items: [...x.items, ...placed] }));
      setTool("select");
      setSelection(placed.map((i) => i.id));
      if (!at) reveal(placed);
    },
    [center, commit, latest, reveal, setTool],
  );

  const writing = useRef(false);
  const setPanel = useCallback(
    (next: Panel | null) => {
      // Escrever um diagrama inteiro é um passo só no desfazer.
      if (writing.current) end();
      writing.current = false;
      setPanelState(next);
      if (!next) focusSheet();
    },
    [end],
  );
  /** Desfazer no meio da escrita volta o diagrama inteiro, e o painel fecha junto. */
  const travel = useCallback(
    (go: () => void) => {
      if (writing.current) setPanel(null);
      go();
      say("Quadro atualizado");
    },
    [setPanel],
  );

  const addChart = useCallback(
    (data?: Pick<ChartSpec, "labels" | "series">, at?: Point) => {
      const item: ChartItem = { id: newId(), type: "chart", x: 0, y: 0, w: 480, h: 300, chart: data ? { kind: "bar", title: "", values: true, ...data } : EMPTY_CHART };
      insert([item], at);
      setPanel({ kind: "chart", id: item.id });
    },
    [insert, setPanel],
  );

  const addImages = useCallback(
    async (files: File[], at?: Point) => {
      for (const f of files.slice(0, 6)) {
        try {
          const img = await shrinkImage(f);
          const k = Math.min(1, 420 / Math.max(img.w, img.h));
          insert([{ id: newId(), type: "image", x: 0, y: 0, w: Math.round(img.w * k), h: Math.round(img.h * k), src: img.src, alt: f.name.replace(/\.\w+$/, ""), round: true }], at);
        } catch (e) {
          addToast(e instanceof Error ? e.message : "Não foi possível usar esta imagem.", "error");
        }
      }
    },
    [addToast, insert],
  );

  const useTemplate = (templateId: string) => {
    const built = TEMPLATES.find((t) => t.id === templateId)!.build();
    const placed = placeNew(latest().items, built.items, center());
    commit((b) => ({ ...b, items: [...b.items, ...placed], ...(built.outlines ? { outlines: { ...b.outlines, ...built.outlines } } : {}) }));
    setSelection([]);
    setView(fitView(boardBounds(placed), size));
    const chart = placed.find((i) => i.type === "chart");
    if (chart) {
      setSelection([chart.id]);
      setPanel({ kind: "chart", id: chart.id });
    }
  };

  /* ------------------------------------------------------------ diagrama escrito */

  const openOutline = useCallback(
    (group?: string) => {
      const source = group ? latest().outlines?.[group] : undefined;
      setSelection([]);
      setPanel({ kind: "outline", group: group && source ? group : newId(), mode: source?.mode ?? "flow", text: source?.text ?? "" });
    },
    [latest, setPanel],
  );

  const writeOutline = (mode: OutlineMode, text: string) => {
    if (panel?.kind !== "outline") return;
    const { group } = panel;
    writing.current = true;
    begin();
    live((b) => {
      const old = b.items.filter((i) => i.group === group);
      const rest = b.items.filter((i) => i.group !== group);
      let fresh = outlineItems(text, mode, group);
      const box = boardBounds(fresh);
      const was = boardBounds(old);
      if (box) {
        if (was) {
          const dx = mode === "timeline" || mode === "stairs" || mode === "columns" ? was.x - box.x : was.x + was.w / 2 - box.x - box.w / 2;
          fresh = moveItems(fresh, new Set(fresh.map((i) => i.id)), Math.round(dx), Math.round(mode === "flow" || mode === "tree" || mode === "columns" ? was.y - box.y : mode === "stairs" ? was.y + was.h - box.y - box.h : was.y + was.h / 2 - box.y - box.h / 2));
        } else fresh = placeNew(rest, fresh, center());
      }
      // Quem continua com o mesmo texto guarda a cor e a forma que a pessoa escolheu.
      const styles = new Map(old.flatMap((i) => (i.type === "shape" ? [[i.text, i] as const] : [])));
      const kept = b.outlines?.[group]?.mode === mode;
      fresh = fresh.map((i) => {
        const s = kept && i.type === "shape" ? styles.get(i.text) : undefined;
        return s && i.type === "shape" ? { ...i, tone: s.tone, fill: s.fill, shape: s.shape, stamp: s.stamp, dash: s.dash } : i;
      });
      // Diagrama que foi escalado continua do tamanho em que a pessoa deixou.
      const ratios = new Set(kept ? fresh.flatMap((i) => (i.type === "shape" && i.text && styles.has(i.text) ? [styles.get(i.text)!.size / i.size] : [])) : []);
      const [k = 1] = ratios;
      if (ratios.size === 1 && k !== 1) {
        const at = boardBounds(fresh)!;
        fresh = scaleItems(fresh, new Set(fresh.map((i) => i.id)), { x: at.x + at.w / 2, y: at.y }, k, b.look);
      }
      const { [group]: _, ...others } = b.outlines ?? {};
      return { ...b, items: [...rest, ...fresh], outlines: fresh.length ? { ...others, [group]: { mode, text } } : others };
    });
    const now = latest().items.filter((i) => i.group === group);
    if (now.length) reveal(now);
  };

  /* ------------------------------------------------------------ Engrena */

  const addResource = async (ref: ResourceRef) => {
    const block = await getEmbedEngrenaBlock(`${ref.kind}:${ref.id}`).catch(() => null);
    insert([{ id: newId(), type: "resource", x: 0, y: 0, w: 230, h: 104, ref: { kind: ref.kind, id: ref.id }, title: ref.title, label: RESOURCE_LABEL[ref.kind], status: block?.status ?? ref.context ?? undefined, ...(block?.progress ? { done: block.progress.done, total: block.progress.total } : {}) }]);
    // Entrou no desenho, entrou na Trama.
    const r = await connectResources({ sourceKind: "thinklab", sourceId: id, targetKind: ref.kind, targetId: ref.id });
    if (r.ok) setLinked((n) => n + 1);
    else addToast(`Está na folha, mas não foi ligado na Trama: ${r.error}`, "warning");
  };

  // Ao abrir, os cartões do Engrena mostram o estado de agora.
  useEffect(() => {
    let alive = true;
    const refs = [...new Set(initial.items.flatMap((i) => (i.type === "resource" ? [`${i.ref.kind}:${i.ref.id}`] : [])))].slice(0, 30);
    void Promise.all(refs.map((k) => getEmbedEngrenaBlock(k).then((b) => [k, b] as const).catch(() => null))).then((list) => {
      const fresh = new Map(list.filter((x) => x !== null));
      if (!alive || !fresh.size) return;
      live((b) => {
        let changed = false;
        const next = b.items.map((i) => {
          const block = i.type === "resource" ? fresh.get(`${i.ref.kind}:${i.ref.id}`) : undefined;
          if (!block || i.type !== "resource") return i;
          const status = block.status ?? i.status;
          const [done, total] = [block.progress?.done, block.progress?.total];
          if (i.title === block.title && i.status === status && i.done === done && i.total === total) return i;
          changed = true;
          return { ...i, title: block.title, status, done, total };
        });
        return changed ? { ...b, items: next } : b;
      });
    });
    return () => {
      alive = false;
    };
  }, [initial, live]);

  const open = (item: Item) => {
    if (item.type === "chart") setPanel({ kind: "chart", id: item.id });
    if (item.type === "resource" && isResourceKind(item.ref.kind)) window.open(resourceHref(item.ref.kind, item.ref.id), "_blank", "noopener");
  };

  /* ------------------------------------------------------------ ações da seleção */

  const patch = (fn: (i: Item) => Item) => {
    const ids = new Set(chosen);
    commit((b) => ({
      ...b,
      items: b.items.map((i) => {
        if (!ids.has(i.id)) return i;
        const next = fn(i);
        if (next === i) return i;
        return next.type === "shape" ? growToText(next, b.look) : next.type === "text" ? sizeText(next, b.look) : next;
      }),
    }));
  };
  const transform = (fn: (all: Item[], ids: Set<string>) => Item[]) => commit((b) => ({ ...b, items: fn(b.items, new Set(chosen)) }));

  const remove = useCallback(() => {
    if (!chosen.length) return;
    commit((b) => ({ ...b, items: removeItems(b.items, new Set(chosen)) }));
    setSelection([]);
    say(chosen.length === 1 ? "Item excluído" : `${chosen.length} itens excluídos`);
    focusSheet();
  }, [chosen, commit]);

  const duplicate = useCallback(() => {
    if (!chosen.length) return;
    const all = latest().items;
    const copies = cloneItems(pick(all, withLinks(all, chosen)), 24, 24);
    commit((b) => ({ ...b, items: [...b.items, ...copies] }));
    setSelection(copies.map((i) => i.id));
    say(copies.length === 1 ? "Item duplicado" : `${copies.length} itens duplicados`);
    focusSheet();
  }, [chosen, commit, latest]);

  /** Dois itens escolhidos, uma seta: o caminho de quem não arrasta. */
  const pair = items.length === 2 && items.every((i) => i.type !== "line" && i.type !== "draw") ? chosen : null;
  const linkPair = () => {
    if (!pair) return;
    const l = line(pair[0], pair[1], { headB: true });
    commit((b) => ({ ...b, items: [...b.items, l] }));
    setSelection([l.id]);
    say("Itens ligados");
    focusSheet();
  };

  /** Enter com uma forma ou texto na mão: entra no centro da tela, já para escrever. */
  const placeTool = () => {
    if (tool !== "text" && !tool.startsWith("shape:")) return;
    const shape = tool.slice(6) as ShapeKind;
    const [w, h] = tool === "text" ? [160, 26] : shapeSize(shape);
    const fresh: Item = tool === "text" ? sizeText({ id: newId(), type: "text", x: 0, y: 0, w: 0, h: 0, text: "", tone: "ink", size: 20, align: "left" }, latest().look) : newShape(shape, { x: 0, y: 0, w, h });
    const [item] = placeNew(latest().items, [fresh], center());
    setTool("select");
    begin();
    live((b) => ({ ...b, items: shape === "frame" ? [item, ...b.items] : [...b.items, item] }));
    setSelection([item.id]);
    editingRef.current = item.id;
    setEditingState(item.id);
    reveal([item]);
  };

  const group = useCallback(() => {
    if (chosen.length < 2) return;
    const g = newId();
    commit((b) => ({ ...b, items: b.items.map((i) => (chosen.includes(i.id) ? { ...i, group: g } : i)) }));
    say(`${chosen.length} itens agrupados`);
  }, [chosen, commit]);

  const ungroup = useCallback(() => {
    commit((b) => {
      const groups = new Set(b.items.filter((i) => chosen.includes(i.id)).map((i) => i.group));
      return { ...b, items: b.items.map((i) => (i.group && groups.has(i.group) ? { ...i, group: undefined } : i)) };
    });
    say("Grupo desfeito");
  }, [chosen, commit]);

  const frameUp = useCallback(() => {
    if (chosen.length < 2) return;
    const made = frameAround(latest().items, new Set(chosen));
    if (!made) return;
    // Já abre para dar o nome.
    begin();
    live((b) => ({ ...b, items: made.items }));
    setSelection([made.id]);
    editingRef.current = made.id;
    setEditingState(made.id);
  }, [begin, chosen, latest, live]);

  const next = useCallback(
    (from: string, side: Side) => {
      const r = nextItem(latest().items, from, side);
      if (!r) return;
      begin();
      live((b) => ({ ...b, items: r.items }));
      setSelection([r.id]);
      editingRef.current = r.id;
      setEditingState(r.id);
      reveal(r.items.filter((i) => i.id === r.id));
    },
    [begin, latest, live, reveal],
  );

  const doArrange = (direction: "down" | "right", ids: Set<string> | null) => {
    commit((b) => ({ ...b, items: arrange(b.items, ids, direction) }));
    if (!ids) fit();
  };

  /* ------------------------------------------------------------ escolher para exportar */

  /** No teclado, o cursor anda pelos itens sem marcar; Espaço marca. */
  const [cursor, setCursor] = useState<string | null>(null);

  const startPicking = () => {
    setDialog(null);
    setPanel(null);
    setTool("select");
    setPicking({ before: chosen });
    setCursor(null);
    say("Escolha o que exportar: toque nos itens para marcar ou desmarcar. No teclado, N e Espaço. Enter continua, Esc cancela.");
    focusSheet();
  };
  const stopPicking = (go: boolean) => {
    if (!picking) return;
    if (!go) setSelection(picking.before);
    setPicking(null);
    if (go) setDialog("export");
    else focusSheet();
  };
  const picked = useMemo(() => withLinks(board.items, chosen), [board.items, chosen]);

  /* ------------------------------------------------------------ copiar e colar */

  useEffect(() => {
    const copy = (e: ClipboardEvent) => {
      if (picking || blocked() || !chosen.length) return;
      const ids = withLinks(latest().items, chosen);
      e.preventDefault();
      e.clipboardData?.setData("text/plain", JSON.stringify({ kind: CLIP, items: pick(latest().items, ids) }));
      if (e.type === "cut") remove();
    };
    const paste = (e: ClipboardEvent) => {
      if (picking || blocked() || !e.clipboardData) return;
      const files = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
      if (files.length) {
        e.preventDefault();
        void addImages(files);
        return;
      }
      const text = e.clipboardData.getData("text/plain");
      if (!text.trim()) return;
      e.preventDefault();
      if (text.startsWith(`{"kind":"${CLIP}"`)) {
        try {
          const raw = JSON.parse(text) as { items?: unknown[] };
          insert(cloneItems((raw.items ?? []).flatMap((i) => cleanItem(i) ?? [])));
          return;
        } catch {
          // Não era um pedaço de quadro: segue como texto.
        }
      }
      const table = parseTable(text);
      if (table) addChart(table);
      else insert([sizeText({ id: newId(), type: "text", x: 0, y: 0, w: text.length > 60 ? 360 : 0, h: 0, text: text.trim().slice(0, 8000), tone: "ink", size: 16, align: "left", wrap: text.length > 60 || undefined }, latest().look)]);
    };
    window.addEventListener("copy", copy);
    window.addEventListener("cut", copy);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("copy", copy);
      window.removeEventListener("cut", copy);
      window.removeEventListener("paste", paste);
    };
  }, [addChart, addImages, chosen, latest, insert, picking, remove]);

  /* ------------------------------------------------------------ teclado */

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "s") {
        e.preventDefault();
        void api.save();
        return;
      }
      if (blocked()) return;
      const run = (fn: () => void) => {
        e.preventDefault();
        fn();
      };
      const arrow = ({ arrowup: "top", arrowright: "right", arrowdown: "bottom", arrowleft: "left" } as Record<string, Side>)[k];
      if (picking) {
        // Aqui só se escolhe: nada que mude o desenho.
        if (k === "escape") return run(() => stopPicking(false));
        if (/^(BUTTON|A)$/.test(document.activeElement?.tagName ?? "")) return;
        if (k === "enter") return run(() => chosen.length && stopPicking(true));
        if (mod && k === "a") return run(() => setSelection(board.items.map((i) => i.id)));
        if (k === "n" && !mod && board.items.length) {
          return run(() => {
            const at = board.items.findIndex((x) => x.id === cursor);
            const to = board.items[(at + (e.shiftKey ? -1 : 1) + board.items.length) % board.items.length];
            setCursor(to.id);
            reveal([to]);
            say(`${describe(to, board.items)}. ${chosen.includes(to.id) ? "Marcado" : "Desmarcado"}`);
          });
        }
        if (e.code === "Space" && cursor) {
          return run(() => {
            const on = !chosen.includes(cursor);
            setSelection(togglePick(board.items, chosen, cursor));
            say(on ? "Marcado" : "Desmarcado");
          });
        }
        return;
      }
      if (mod) {
        if (k === "z") return run(() => travel(e.shiftKey ? redo : undo));
        if (k === "y") return run(() => travel(redo));
        if (k === "d") return run(duplicate);
        if (k === "g") return run(e.shiftKey ? ungroup : e.altKey ? frameUp : group);
        if (k === "a") return run(() => setSelection(board.items.map((i) => i.id)));
        if (k === "e") return run(() => board.items.length && setDialog("export"));
        if (arrow && chosen.length === 1) return run(() => next(chosen[0], arrow));
        return;
      }
      // Botão ou menu focado: as teclas são dele, menos Delete e Esc.
      const onControl = /^(BUTTON|A)$/.test(document.activeElement?.tagName ?? "");
      if (k === "delete" || k === "backspace") return chosen.length ? run(remove) : undefined;
      if (k === "escape") return run(() => (tool !== "select" ? setTool("select") : chosen.length ? setSelection([]) : setPanel(null)));
      if (onControl) return;
      if (arrow && chosen.length) {
        const step = e.shiftKey ? 10 : 1;
        const [dx, dy] = { top: [0, -step], right: [step, 0], bottom: [0, step], left: [-step, 0] }[arrow];
        return run(() => commit((b) => ({ ...b, items: moveItems(b.items, new Set(chosen), dx, dy) })));
      }
      if (k === "enter" && tool !== "select") return run(placeTool);
      if (arrow && !e.altKey) {
        // Nada escolhido: as setas andam pela folha.
        const [dx, dy] = { top: [0, 60], right: [-60, 0], bottom: [0, -60], left: [60, 0] }[arrow];
        return run(() => setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy })));
      }
      if (k === "enter" && items.length === 1) {
        const [item] = items;
        return run(() => (item.type === "shape" || item.type === "text" || item.type === "line" ? setEditing(item.id) : open(item)));
      }
      if (!areShortcutsEnabled()) return;
      if (e.altKey && e.code === "KeyN" && chosen.length) {
        return run(() => {
          const from = board.items.findIndex((x) => x.id === chosen[chosen.length - 1]);
          const to = [...board.items.slice(from + 1), ...board.items.slice(0, from)].find((x) => !chosen.includes(x.id));
          if (!to) return;
          setSelection([...chosen, to.id]);
          reveal([to]);
        });
      }
      if (e.altKey) return;
      if (k === "n" && board.items.length) {
        return run(() => {
          const i = board.items.findIndex((x) => x.id === chosen[0]);
          const to = board.items[(i + (e.shiftKey ? -1 : 1) + board.items.length) % board.items.length];
          setSelection([to.id]);
          reveal([to]);
        });
      }
      if (k === "[" || k === "]") return run(() => commit((b) => ({ ...b, items: reorder(b.items, new Set(chosen), k === "]" ? "front" : "back") })));
      if (k === "0") return run(fit);
      if (k === "+" || k === "=" || k === "-") return run(() => setView((v) => zoomAt(v, { x: size.w / 2, y: size.h / 2 }, v.zoom * (k === "-" ? 1 / 1.2 : 1.2))));
      if (e.key === "?") return run(() => setDialog("shortcuts"));
      const tools: Record<string, () => void> = {
        v: () => setTool("select"),
        h: () => setTool("hand"),
        f: () => setTool("shape:card"),
        s: () => setTool("line"),
        t: () => setTool("text"),
        p: () => (setPen((v) => withKind(v, "pen")), setTool("draw")),
        m: () => (setPen((v) => withKind(v, "marker")), setTool("draw")),
        b: () => (setPen((v) => withKind(v, "brush")), setTool("draw")),
        x: () => setTool("erase"),
        l: linkPair,
        e: () => openOutline(),
        g: () => addChart(),
        i: () => setPanel({ kind: "art" }),
      };
      if (tools[k]) run(tools[k]);
    };
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  /* ------------------------------------------------------------ nome, limpar, conflito */

  const [savedName, setSavedName] = useState(initialName);
  const rename = async () => {
    const clean = name.trim();
    if (!clean) return setName(savedName);
    if (clean === savedName) return;
    const r = await updateThinkLabDetails(id, { name: clean });
    if (r.ok) setSavedName(clean);
    else {
      setName(savedName);
      addToast(r.error, "error");
    }
  };

  const clear = async () => {
    if (await confirm({ title: "Limpar a folha?", message: "Tudo sai do quadro. Dá para voltar com Desfazer.", confirmLabel: "Limpar" })) {
      commit((b) => ({ version: 2, look: b.look, items: [] }));
      setSelection([]);
      setPanel(null);
    }
  };

  const keepCopy = async () => {
    const r = await duplicateThinkLab(id, latest());
    if (r.ok) router.push(`/dashboard/thinklab/${r.data.id}`);
    else addToast(r.error, "error");
  };

  /* ------------------------------------------------------------ tela */

  // Com o painel aberto, escolher outro gráfico na folha mostra os dados dele.
  const chart = panel?.kind === "chart" ? (items.length === 1 && items[0].type === "chart" ? items[0] : find(panel.id)) : undefined;
  const showPanel = panel && !(panel.kind === "chart" && chart?.type !== "chart");

  const outlineGroup = items.length && items[0].group && board.outlines?.[items[0].group] && items.every((i) => i.group === items[0].group) ? items[0].group : null;
  const empty = !board.items.length && !editing && !panel && tool === "select";

  return (
    <ToolScope className="thinklab flex h-dvh w-full flex-col overflow-hidden bg-base-100">
      <main id="conteudo" className="flex min-h-0 flex-1 flex-col">
        <header className="z-30 flex h-12 shrink-0 items-center gap-1.5 border-b border-base-300 bg-base-100 px-2">
          <Link href="/dashboard/thinklab" className={toolButton({ variant: "ghost", className: "gap-1 pl-1.5" })} aria-label="Voltar para os quadros do ThinkLab">
            <ChevronLeft /> <span className="max-sm:hidden">ThinkLab</span>
          </Link>
          <h1 className="sr-only">Quadro {savedName}</h1>
          <input
            aria-label="Nome do quadro"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => void rename()}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                setName(savedName);
                requestAnimationFrame(() => (document.activeElement as HTMLElement)?.blur());
              }
            }}
            className="h-8 w-full min-w-16 max-w-72 [field-sizing:content] sm:w-auto truncate rounded-md border border-transparent bg-transparent px-2 text-[14px] font-bold hover:border-base-300 focus:border-primary focus:bg-base-100 focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <SaveMark state={api.state} onRetry={() => void api.save()} />
          <span className="flex-1" />
          <IconButton label="Desfazer (Ctrl+Z)" icon={<Undo2 />} variant="ghost" disabled={!api.canUndo && !(panel?.kind === "outline" && panel.text.trim())} onClick={() => travel(undo)} className="max-sm:hidden" />
          <IconButton label="Refazer (Ctrl+Shift+Z)" icon={<Redo2 />} variant="ghost" disabled={!api.canRedo} onClick={() => travel(redo)} className="max-sm:hidden" />
          <ToolMenu
            label={<MoreHorizontal className="size-4" />}
            title="Opções do quadro"
            align="end"
            className={ICON_MENU}
            items={[
              ...(mobile ? [{ label: "Desfazer", icon: <Undo2 />, disabled: !api.canUndo, onSelect: () => travel(undo) }, { label: "Refazer", icon: <Redo2 />, disabled: !api.canRedo, onSelect: () => travel(redo) }, "divider" as const] : []),
              { label: "Arrumar de cima para baixo", onSelect: () => doArrange("down", null) },
              { label: "Arrumar da esquerda para a direita", onSelect: () => doArrange("right", null) },
              "divider",
              { label: "Atalhos do teclado", icon: <Keyboard />, hint: "?", onSelect: () => setDialog("shortcuts") },
              { label: "Limpar a folha", icon: <Trash2 />, danger: true, disabled: !board.items.length, onSelect: () => void clear() },
            ]}
          />
          <UseMenu boardId={id} name={name} board={board} save={() => api.save()} onLinked={() => setLinked((n) => n + 1)} />
          <ToolButton variant="primary" icon={<Download />} disabled={!board.items.length || !!picking} onClick={() => setDialog("export")}>
            <span className="max-sm:sr-only">Exportar</span>
          </ToolButton>
        </header>
        {api.state === "error" && api.error && (
          <InlineAlert type="error" className="rounded-none border-x-0" action={<ToolButton size="xs" onClick={() => void api.save()}>Tentar agora</ToolButton>}>
            {api.error}
          </InlineAlert>
        )}

        <div className="relative flex min-h-0 flex-1">
          <AnimatePresence initial={false}>
          {showPanel && (
            <motion.aside
              key="painel"
              initial={mobile ? { y: "100%" } : { width: 0 }}
              animate={mobile ? { y: 0 } : { width: 320 }}
              exit={mobile ? { y: "100%" } : { width: 0 }}
              transition={{ duration: still ? 0 : 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              aria-label={PANEL_TITLE[panel.kind]} onKeyDown={(e) => e.key === "Escape" && !e.defaultPrevented && (e.stopPropagation(), setPanel(null))} className={cn("z-20 overflow-hidden bg-base-100", mobile ? "absolute inset-x-0 bottom-0 h-[58%] rounded-t-xl border-t border-base-300 shadow-lg" : "shrink-0 border-r border-base-300")}>
              {/* Largura fixa por dentro: o conteúdo é revelado, e não espremido, enquanto o painel abre. */}
              <div className={cn("flex h-full flex-col", !mobile && "w-80")}>
              <div className="flex h-10 shrink-0 items-center justify-between pl-3 pr-1.5">
                <h2 className="text-[13px] font-bold">{PANEL_TITLE[panel.kind]}</h2>
                <IconButton label="Fechar painel" size="xs" variant="ghost" icon={<X />} onClick={() => setPanel(null)} />
              </div>
              <div key={panel.kind} className="thinklab-in min-h-0 flex-1 overflow-auto">
                {panel.kind === "outline" && <OutlinePanel key={panel.group} mode={panel.mode} text={panel.text} onChange={(mode, text) => (setPanelState({ ...panel, mode, text }), writeOutline(mode, text))} />}
                {panel.kind === "chart" && chart?.type === "chart" && <ChartPanel key={chart.id} item={chart} canUseLabTest={canUseLabTest} onChange={(c) => commit((b) => ({ ...b, items: b.items.map((i) => (i.id === chart.id && i.type === "chart" ? { ...i, chart: c } : i)) }))} />}
                {panel.kind === "art" && <ArtPanel leagues={leagues} onInsert={insert} onUpload={() => file.current?.click()} />}
                {panel.kind === "engrena" && <EngrenaPanel boardId={id} onInsert={addResource} linked={linked} />}
              </div>
              </div>
            </motion.aside>
          )}
          </AnimatePresence>

          <section aria-label="Folha" className="relative min-w-0 flex-1 overflow-hidden">
            <Stage
              api={api}
              theme={theme}
              tool={tool}
              onTool={setTool}
              pen={pen}
              selection={chosen}
              picking={picking ? picked : null}
              cursorId={picking ? cursor : null}
              onSelect={setSelection}
              view={view}
              onView={setView}
              onSize={onSize}
              editing={editing}
              onEdit={setEditing}
              onOpen={open}
              onNext={next}
              onBusy={setBusy}
              onDropData={(data, at) => {
                const raw = data.getData(DRAG_ITEMS);
                if (raw) {
                  try {
                    insert((JSON.parse(raw) as unknown[]).flatMap((i) => cleanItem(i) ?? []), at);
                  } catch {
                    // Arraste de outro lugar com o mesmo nome: ignora.
                  }
                  return;
                }
                void addImages([...data.files], at);
              }}
            />

            {empty && (
              <Start
                onWrite={() => openOutline()}
                onChart={() => addChart()}
                onArt={() => setPanel({ kind: "art" })}
                onTemplate={useTemplate}
                leagues={leagues}
              />
            )}

            {(tool === "draw" || tool === "erase") && !busy && (
              <div style={{ ["--from" as string]: "-8px" }} className={cn("thinklab-in pointer-events-none absolute inset-x-2 z-20 flex justify-center", mobile || size.w > 760 ? "top-2.5" : "top-13")}>
                <PenBar
                  pen={pen}
                  erasing={tool === "erase"}
                  onPen={(p) => {
                    setPen(p);
                    setTool("draw");
                  }}
                  onErase={() => setTool(tool === "erase" ? "draw" : "erase")}
                />
              </div>
            )}

            {items.length > 0 && !busy && !editing && !picking && tool === "select" && (
              <div style={{ ["--from" as string]: "-8px" }} className={cn("thinklab-in pointer-events-none absolute inset-x-2 z-20 flex justify-center", mobile || size.w > 760 ? "top-2.5" : "top-13")}>
                <SelectionBar
                  key={chosen.join()}
                  items={items}
                  look={board.look}
                  onPatch={patch}
                  onItems={transform}
                  onDuplicate={duplicate}
                  onDelete={remove}
                  onGroup={group}
                  onUngroup={ungroup}
                  onFrame={frameUp}
                  onLink={pair ? linkPair : undefined}
                  onExport={() => setDialog("export")}
                  onArrange={(d) => doArrange(d, new Set(withGroups(board.items, chosen)))}
                  onOpen={open}
                  onOutline={outlineGroup ? () => openOutline(outlineGroup) : undefined}
                />
              </div>
            )}

            {!(mobile && showPanel) && !picking && (
              <div className="pointer-events-none absolute inset-x-2 bottom-3 z-10 flex items-end justify-center gap-2">
                <div role="toolbar" aria-label="Ferramentas" onKeyDown={toolbarKeys} className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-xl border border-base-300 bg-base-100 p-1 shadow-lg max-sm:overflow-x-auto">
                  <IconButton size="md" variant="ghost" label="Selecionar (V)" icon={<MousePointer2 />} active={tool === "select"} onClick={() => pickTool("select")} />
                  <IconButton size="md" variant="ghost" label="Mover a folha (H)" icon={<Hand />} active={tool === "hand"} onClick={() => pickTool("hand")} className="max-sm:hidden" />
                    <Pop up label="Forma (F)" icon={<ShapeGlyph kind={tool.startsWith("shape:") ? (tool.slice(6) as (typeof SHAPES)[number]["id"]) : "card"} />}>
                      {(close) => (
                        <div className="grid grid-cols-4 gap-1">
                          {SHAPES.map((s) => (
                            <button key={s.id} type="button" aria-pressed={tool === `shape:${s.id}`} onClick={() => (close(), pickTool(`shape:${s.id}`))} className={cn("flex w-19 flex-col items-center gap-1 rounded-md px-1 py-2 text-[11px] leading-tight focus-visible:outline-2 focus-visible:outline-primary", tool === `shape:${s.id}` ? "bg-primary/10 text-primary" : "hover:bg-base-content/[0.06]")}>
                              <ShapeGlyph kind={s.id} />
                              {s.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </Pop>
                  <IconButton size="md" variant="ghost" label="Seta (S)" icon={<MoveUpRight />} active={tool === "line"} onClick={() => pickTool("line")} />
                  <IconButton size="md" variant="ghost" label="Texto (T)" icon={<Type />} active={tool === "text"} onClick={() => pickTool("text")} />
                  <IconButton size="md" variant="ghost" label="Desenhar (P)" icon={<PenLine />} active={tool === "draw" || tool === "erase"} onClick={() => pickTool("draw")} />
                  <BarDivider />
                  <DockButton label="Escrever" hint="E" icon={<TextCursorInput />} active={panel?.kind === "outline"} onClick={() => (panel?.kind === "outline" ? setPanel(null) : openOutline())} />
                  <DockButton label="Gráfico" hint="G" icon={<BarChart3 />} active={false} onClick={() => addChart()} />
                  <DockButton label="Adesivos" hint="I" icon={<Sticker />} active={panel?.kind === "art"} onClick={() => setPanel(panel?.kind === "art" ? null : { kind: "art" })} />
                  <DockButton label="Engrena" hint="trazer tarefas, testes e páginas" icon={<Plug />} active={panel?.kind === "engrena"} onClick={() => setPanel(panel?.kind === "engrena" ? null : { kind: "engrena" })} />
                </div>
              </div>
            )}

            {picking && (
              <div className="thinklab-in pointer-events-none absolute inset-x-2 bottom-3 z-20 flex justify-center">
                <div role="group" aria-label="Escolher o que exportar" className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-base-300 bg-base-100 p-2 pl-3 shadow-lg">
                  <p className="text-[13px]">{chosen.length ? <span className="font-semibold tabular-nums">{chosen.length === 1 ? "1 item escolhido" : `${chosen.length} itens escolhidos`}</span> : "Toque no que vai para o arquivo"}</p>
                  <ToolButton variant="ghost" onClick={() => setSelection(chosen.length === board.items.length ? [] : board.items.map((i) => i.id))}>
                    {chosen.length === board.items.length ? "Limpar" : "Tudo"}
                  </ToolButton>
                  <ToolButton onClick={() => stopPicking(false)}>Cancelar</ToolButton>
                  <ToolButton variant="primary" disabled={!chosen.length} onClick={() => stopPicking(true)}>
                    Continuar
                  </ToolButton>
                </div>
              </div>
            )}

            <div className="absolute right-3 top-3 z-10 flex items-center gap-0.5 rounded-lg border border-base-300 bg-base-100 p-0.5 max-sm:hidden">
              <IconButton size="xs" variant="ghost" label="Afastar (-)" icon={<Minus />} onClick={() => setView((v) => zoomAt(v, { x: size.w / 2, y: size.h / 2 }, v.zoom / 1.2))} />
              <button type="button" title="Voltar para 100%" onClick={() => setView((v) => zoomAt(v, { x: size.w / 2, y: size.h / 2 }, 1))} className="h-7 w-11 rounded text-xs tabular-nums hover:bg-base-content/[0.06] focus-visible:outline-2 focus-visible:outline-primary">
                {Math.round(view.zoom * 100)}%
              </button>
              <IconButton size="xs" variant="ghost" label="Aproximar (+)" icon={<Plus />} onClick={() => setView((v) => zoomAt(v, { x: size.w / 2, y: size.h / 2 }, v.zoom * 1.2))} />
              <IconButton size="xs" variant="ghost" label="Enquadrar tudo (0)" icon={<Maximize />} onClick={fit} />
            </div>
            <div className="absolute left-3 top-3 z-10 max-sm:hidden">
              <Segmented
                size="xs"
                label="Traço do quadro"
                options={[
                  { value: "stage", label: "Palco", title: "O traço do RoboStage: contorno firme e sombra dura" },
                  { value: "clean", label: "Limpo", title: "Traço limpo" },
                  { value: "hand", label: "À mão", title: "Traço à mão" },
                ]}
                value={board.look}
                onChange={(look) => commit((b) => ({ ...b, look, items: b.items.map((i) => (i.type === "shape" ? growToText(i, look) : i.type === "text" ? sizeText(i, look) : i)) }))}
              />
            </div>
          </section>
        </div>
      </main>

      <input
        ref={file}
        type="file"
        hidden
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          void addImages([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <p className="sr-only" role="status">
        {note}
      </p>
      <p className="sr-only" role="status">
        {items.length === 1 ? describe(items[0], board.items) : items.length > 1 ? `${items.length} itens selecionados` : ""}
      </p>
      {dialog === "export" && <ExportDialog board={board} name={name} picked={chosen.length ? pick(board.items, picked) : []} onPick={startPicking} onClose={() => setDialog(null)} />}
      {dialog === "shortcuts" && <ShortcutsDialog onClose={() => setDialog(null)} />}
      {api.state === "conflict" && (
        <ToolDialog
          open
          size="sm"
          title="Outra pessoa salvou este quadro"
          onClose={() => undefined}
          footer={
            <>
              <ToolButton onClick={() => window.location.reload()}>Abrir a versão dela</ToolButton>
              <ToolButton variant="primary" onClick={() => void keepCopy()}>
                Guardar a minha numa cópia
              </ToolButton>
            </>
          }
        >
          <p className="py-1 text-[13px] leading-relaxed">Alguém da equipe mudou o quadro enquanto você editava. Nada foi sobrescrito. Se abrir a versão dela, o que você fez desde o último salvamento se perde; numa cópia, as duas ficam.</p>
        </ToolDialog>
      )}
      {confirmDialog}
    </ToolScope>
  );
}

/** Traz a caixa para a área livre da folha (fora das barras de cima e de baixo). */
function bringIn(v: View, b: Box, size: { w: number; h: number }): View {
  const free = { l: 24, t: 64, r: size.w - 24, b: size.h - 80 };
  const [w, h] = [b.w * v.zoom, b.h * v.zoom];
  if (w > free.r - free.l || h > free.b - free.t) return fitView(b, size);
  const [x, y] = [b.x * v.zoom + v.x, b.y * v.zoom + v.y];
  const dx = x < free.l ? free.l - x : x + w > free.r ? free.r - x - w : 0;
  const dy = y < free.t ? free.t - y : y + h > free.b ? free.b - y - h : 0;
  return dx || dy ? { ...v, x: v.x + dx, y: v.y + dy } : v;
}

function DockButton({ label, hint, icon, active, onClick }: { label: string; hint: string; icon: React.ReactNode; active: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} title={`${label} (${hint})`} onClick={onClick} className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-primary [&_svg]:size-4", active ? "bg-primary/10 text-primary" : "text-base-content/85 hover:bg-base-content/[0.06]")}>
      {icon}
      <span className="max-lg:sr-only">{label}</span>
    </button>
  );
}

/** O que a ferramenta espera, para quem não vê o cursor mudar. */
function toolHint(t: Tool) {
  if (t === "text" || t.startsWith("shape:")) return `${t === "text" ? "Texto" : SHAPES.find((s) => `shape:${s.id}` === t)?.label}: clique na folha ou tecle Enter para pôr no centro`;
  if (t === "line") return "Seta: arraste de um item até outro, ou escolha dois itens e tecle L";
  if (t === "draw") return "Desenho livre: arraste na folha";
  if (t === "erase") return "Borracha: passe por cima dos traços";
  return t === "hand" ? "Mover a folha" : "";
}

function describe(i: Item, all: Item[]) {
  const name = (id?: string) => {
    const o = all.find((x) => x.id === id);
    return o && (o.type === "shape" || o.type === "text") && o.text ? `“${o.text.replace(/\s+/g, " ").slice(0, 60)}”` : "item sem texto";
  };
  const out = all.flatMap((l) => (l.type === "line" && l.a.item === i.id && l.b.item ? [`${name(l.b.item)}${l.label ? ` (${l.label})` : ""}`] : []));
  const links = out.length ? `. Vai para ${out.join(", ")}` : "";
  switch (i.type) {
    case "shape":
      return `${SHAPES.find((s) => s.id === i.shape)?.label}: ${i.text || "sem texto"}${links}`;
    case "text":
      return `Texto: ${i.text}${links}`;
    case "line":
      return `Seta${i.a.item ? ` de ${name(i.a.item)}` : ""}${i.b.item ? ` para ${name(i.b.item)}` : ""}${i.label ? `: ${i.label}` : ""}`;
    case "chart":
      return describeChart(i.chart);
    case "resource":
      return `${i.label}: ${i.title}${i.status ? `, ${i.status}` : ""}`;
    case "image":
      return `Imagem: ${i.alt || "sem descrição"}`;
    case "art":
      return `Desenho: ${artPiece(i.art)?.label ?? "peça"}${links}`;
    case "icon":
      return `Ícone: ${iconEntry(i.icon)?.label ?? ""}${links}`;
    case "draw":
      return "Traço à mão livre";
    default:
      return `Emoji ${i.emoji}`;
  }
}

const SAVE: Record<SaveState, { text: string; dot: string }> = {
  saved: { text: "Salvo", dot: "bg-success" },
  dirty: { text: "Salvando", dot: "bg-warning" },
  saving: { text: "Salvando", dot: "bg-warning" },
  error: { text: "Não salvo", dot: "bg-error" },
  conflict: { text: "Não salvo", dot: "bg-error" },
};

/** Só o erro é anunciado: "Salvando" e "Salvo" a cada mudança cansariam quem usa leitor de tela. */
function SaveMark({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const s = SAVE[state];
  const look = "flex shrink-0 items-center gap-1.5 px-1 text-xs text-base-content/70";
  const mark = (
    <>
      <span aria-hidden className={cn("size-2 rounded-full", s.dot)} />
      <span data-save={state} className="max-sm:sr-only">
        {s.text}
      </span>
    </>
  );
  if (state !== "error") return <span className={look}>{mark}</span>;
  return (
    <button type="button" onClick={onRetry} title="Tentar salvar agora" className={cn(look, "rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-primary")}>
      {mark}
    </button>
  );
}

/** Folha em branco: quatro jeitos de começar, e nada além disso. */
function Start({ onWrite, onChart, onArt, onTemplate, leagues }: { leagues: LeagueKey[]; onWrite: () => void; onChart: () => void; onArt: () => void; onTemplate: (id: string) => void }) {
  const [more, setMore] = useState(false);
  const start = (label: string, hint: string, icon: React.ReactNode, onClick: () => void) => (
    <button type="button" onClick={onClick} className="flex items-center gap-3 rounded-lg p-2.5 text-left hover:bg-base-content/[0.05] focus-visible:outline-2 focus-visible:outline-primary">
      <span className="grid size-9 shrink-0 place-items-center rounded-tl-lg rounded-br-lg rounded-tr-xs rounded-bl-xs border border-base-content/70 [&_svg]:size-4.5">{icon}</span>
      <span>
        <span className="block text-[14px] font-bold">{label}</span>
        <span className="block text-[13px] text-base-content/70">{hint}</span>
      </span>
    </button>
  );
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center overflow-auto p-4 pb-20">
      <div className={cn("pointer-events-auto w-full", more ? "max-w-2xl rounded-xl border border-base-300 bg-base-100 p-4" : "max-w-sm")}>
        {more ? (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-bold">Escolha um modelo</h2>
              <IconButton size="xs" variant="ghost" label="Voltar" icon={<X />} onClick={() => setMore(false)} />
            </div>
            <TemplateGrid leagues={leagues} onPick={onTemplate} />
          </>
        ) : (
          <div className="grid gap-0.5">
            {start("Escrever", "Um passo por linha vira um fluxograma", <TextCursorInput />, onWrite)}
            {start("Gráfico", "Digite, cole ou traga do LabTest", <BarChart3 />, onChart)}
            {start("Adesivos", "Da equipe, da competição e do dia a dia", <Sticker />, onArt)}
            {start("Modelos", "Causa e efeito, escada, SWOT e outros", <PencilLine />, () => setMore(true))}
          </div>
        )}
      </div>
    </div>
  );
}

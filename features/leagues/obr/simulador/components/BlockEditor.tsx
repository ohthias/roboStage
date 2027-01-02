"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import * as Blockly from "blockly/core";
import { LocateFixed, PanelLeftOpen, Trash2, X, ZoomIn, ZoomOut } from "lucide-react";
import { IconButton, ToolButton, ToolDialog, ToolInput, useToolConfirm } from "@robostage/stageui";
import type { WorkspaceJson } from "../lib/lang/blocks";
import { FUNCTIONS, functionItems, taskItems, TASKS, TOOLBOX, withZero } from "./block-defs";
import { asSlots, BlockFlyout, BlockToolbox, overlaid, plugins, theme } from "./block-setup";
import "./blocks.css";

export interface BlockEditorHandle {
  undo(): void;
  redo(): void;
  /** alinha os blocos em uma coluna */
  tidy(): void;
  /** leva até o bloco e o seleciona */
  goTo(id: string): void;
}

const nameOf = (b: Blockly.Block) => String(b.getFieldValue("NOME") ?? "");
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** blocos que dão nome a algo, e os que usam esse nome */
const NAMED: Record<string, string[]> = { obr_funcao: ["obr_chamar"], obr_tarefa: ["obr_tarefa_mandar", "obr_tarefa_rodando"] };

/** funções e tarefas têm nome único, e renomear uma muda quem a usa */
function followNames(w: Blockly.WorkspaceSvg, e: Blockly.Events.Abstract) {
  const others = (b: Blockly.Block) => w.getBlocksByType(b.type).filter((o) => o.id !== b.id);
  if (e instanceof Blockly.Events.BlockCreate) {
    for (const id of e.ids ?? []) {
      const b = w.getBlockById(id);
      if (!b || !(b.type in NAMED)) continue;
      const base = nameOf(b);
      let name = base;
      for (let n = 2; others(b).some((o) => same(nameOf(o), name)); n++) name = `${base} ${n}`;
      if (name !== base) b.setFieldValue(name, "NOME");
    }
  } else if (e instanceof Blockly.Events.BlockChange && e.element === "field" && e.name === "NOME") {
    const b = w.getBlockById(e.blockId ?? "");
    const old = String(e.oldValue ?? "");
    if (!b || !(b.type in NAMED) || others(b).some((o) => same(nameOf(o), old))) return;
    for (const type of NAMED[b.type]) for (const c of w.getBlocksByType(type)) if (same(nameOf(c), old)) c.setFieldValue(nameOf(b), "NOME");
  }
}

/** blocos do topo que se cobrem: acontece com programas feitos antes desta forma dos blocos */
function overlapping(w: Blockly.WorkspaceSvg) {
  const boxes = w.getTopBlocks(false).map((b) => b.getBoundingRectangle());
  return boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.intersects(b)));
}

/** começo do programa no canto de cima, ao lado da paleta */
function home(w: Blockly.WorkspaceSvg) {
  const { left, top } = w.getBlocksBoundingBox();
  w.scroll(24 - left * w.scale, 24 - top * w.scale);
}

interface Ask {
  title: string;
  value: string;
  answer: (v: string | null) => void;
}

export default function BlockEditor({
  ref,
  initial,
  onChange,
  running,
  wrong = null,
  readOnly = false,
  palette,
  onPalette,
  closeWhenDragging = false,
}: {
  ref?: Ref<BlockEditorHandle>;
  /** programa carregado ao abrir; troque a `key` para carregar outro */
  initial: WorkspaceJson;
  onChange: (w: WorkspaceJson) => void;
  /** blocos em execução: um por tarefa */
  running: readonly string[];
  /** bloco com erro */
  wrong?: string | null;
  /** só acompanha; vale na montagem: troque a `key` para mudar */
  readOnly?: boolean;
  /** blocos disponíveis à vista */
  palette: boolean;
  onPalette: (open: boolean) => void;
  /** tela estreita: a paleta cobre o programa e fecha quando um bloco é puxado dela */
  closeWhenDragging?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const ws = useRef<Blockly.WorkspaceSvg | null>(null);
  const change = useRef(onChange);
  const show = useRef({ palette, onPalette, closeWhenDragging });
  const was = useRef(palette);
  /** onde a paleta termina, para o botão de fechar ficar no canto dela */
  const [edge, setEdge] = useState(0);
  /** largura da área de excluir enquanto um bloco do programa é arrastado */
  const [bin, setBin] = useState(0);
  const [ask, setAsk] = useState<Ask | null>(null);
  const { confirm, dialog } = useToolConfirm();
  const sure = useRef(confirm);
  useEffect(() => {
    change.current = onChange;
    show.current = { palette, onPalette, closeWhenDragging };
    sure.current = confirm;
  });

  useEffect(() => {
    const el = host.current!;
    // perguntas do Blockly (nome de variável, excluir) nos diálogos do site
    Blockly.dialog.setPrompt((title, value, answer) => setAsk({ title, value, answer }));
    Blockly.dialog.setConfirm((title, answer) => void sure.current({ title, confirmLabel: "Excluir" }).then(answer));
    const w = Blockly.inject(el, {
      // a paleta se desenha já aqui, e a categoria das funções só depois de registrada
      toolbox: { ...TOOLBOX, contents: TOOLBOX.contents.filter((c) => !("custom" in c && (c.custom === FUNCTIONS || c.custom === TASKS))) },
      theme,
      renderer: "zelos",
      readOnly,
      plugins,
      sounds: false,
      trashcan: false,
      media: "/blockly/",
      grid: { spacing: 32, length: 2, colour: "color-mix(in oklab, var(--color-base-content) 20%, transparent)", snap: false },
      zoom: { controls: false, wheel: true, startScale: 0.75, minScale: 0.35, maxScale: 1.6 },
      move: { scrollbars: true, drag: true, wheel: true },
    });
    ws.current = w;
    if (show.current.closeWhenDragging) overlaid.add(w);
    const flyout = w.getFlyout();
    if (flyout instanceof BlockFlyout) {
      const variable = new Set(["obr_chamar", "obr_funcao", "obr_tarefa", "obr_tarefa_mandar", "obr_tarefa_rodando"]);
      flyout.setBlockIsRecyclable((b) => b.type.startsWith("obr_") && !variable.has(b.type) && !b.getChildren(false).length);
    }
    w.registerToolboxCategoryCallback(FUNCTIONS, () => functionItems(w.getBlocksByType("obr_funcao", true).map(nameOf).filter(Boolean)));
    w.registerToolboxCategoryCallback(TASKS, () => taskItems(w.getBlocksByType("obr_tarefa", true).map(nameOf).filter(Boolean)));
    w.registerToolboxCategoryCallback("VARIABLE", () => withZero(Blockly.Variables.flyoutCategory(w)));
    // sem edição não há paleta
    if (!readOnly) w.updateToolbox(TOOLBOX);

    // carregar não é uma edição: nada disso entra no desfazer nem avisa a tela
    Blockly.Events.disable();
    try {
      const blocks = initial.blocks?.blocks?.map(asSlots);
      Blockly.serialization.workspaces.load({ ...initial, blocks: { languageVersion: 0, ...initial.blocks, blocks } } as Record<string, unknown>, w);
      if (overlapping(w)) w.cleanUp();
    } catch {
      w.clear();
    } finally {
      Blockly.Events.enable();
    }
    w.refreshToolboxSelection();
    if (!show.current.palette) flyout?.hide();
    home(w);
    const measure = () => setEdge(flyout?.isVisible() ? (w.getToolbox()?.getWidth() ?? 0) + flyout.getWidth() : 0);
    measure();
    const toolbox = w.getToolbox();
    if (toolbox instanceof BlockToolbox) toolbox.onRedraw = measure;

    let fresh = "";
    w.addChangeListener(Blockly.Events.disableOrphans);
    w.addChangeListener((e) => {
      if (e instanceof Blockly.Events.BlockCreate) fresh = e.blockId ?? "";
      if (e instanceof Blockly.Events.BlockDrag) {
        const area = e.isStart && e.blockId !== fresh ? (w.getToolbox() as Blockly.Toolbox | null)?.getClientRect() : null;
        setBin(area ? Math.max(0, area.right - el.getBoundingClientRect().left) : 0);
        // em tela estreita a paleta cobre o programa: sai da frente assim que o bloco novo é puxado
        if (e.isStart && e.blockId === fresh && show.current.closeWhenDragging) show.current.onPalette(false);
        if (!e.isStart) fresh = "";
      }
      if (e.isUiEvent || w.isDragging()) return;
      followNames(w, e);
      change.current(Blockly.serialization.workspaces.save(w) as WorkspaceJson);
    });
    const ro = new ResizeObserver(() => {
      Blockly.svgResize(w);
      measure();
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      Blockly.dialog.setPrompt();
      Blockly.dialog.setConfirm();
      w.dispose();
      ws.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({
    undo: () => ws.current?.undo(false),
    redo: () => ws.current?.undo(true),
    tidy: () => {
      if (!ws.current) return;
      ws.current.cleanUp();
      home(ws.current);
    },
    goTo: (id) => {
      const b = ws.current?.getBlockById(id);
      if (!b) return;
      ws.current!.centerOnBlock(id);
      Blockly.common.setSelected(b);
    },
  }));

  useEffect(() => {
    const roots = running.flatMap((id) => ws.current?.getBlockById(id)?.getSvgRoot() ?? []);
    roots.forEach((r) => r.classList.add("rs-running"));
    return () => roots.forEach((r) => r.classList.remove("rs-running"));
  }, [running]);
  useEffect(() => {
    const root = wrong ? ws.current?.getBlockById(wrong)?.getSvgRoot() : null;
    root?.classList.add("rs-wrong");
    return () => root?.classList.remove("rs-wrong");
  }, [wrong]);

  useEffect(() => {
    const w = ws.current;
    const flyout = w?.getFlyout();
    if (!w || !flyout) return;
    if (was.current !== palette) {
      was.current = palette;
      // clicar numa categoria já abriu a paleta
      if (!palette) flyout.hide();
      else if (!flyout.isVisible()) (w.getToolbox() as Blockly.Toolbox).selectItemByPosition(0);
      Blockly.svgResize(w);
      // o programa ocupa o lugar que a paleta deixou, ou sai debaixo dela
      w.scroll(w.scrollX, w.scrollY);
    }
    setEdge(palette ? (w.getToolbox()?.getWidth() ?? 0) + flyout.getWidth() : 0);
  }, [palette]);
  // virar o aparelho ou mudar a janela troca entre dividir e cobrir
  useEffect(() => {
    const w = ws.current;
    if (!w) return;
    if (closeWhenDragging) overlaid.add(w);
    else overlaid.delete(w);
    Blockly.svgResize(w);
  }, [closeWhenDragging]);
  function reply(v: string | null) {
    ask?.answer(v?.trim() || null);
    setAsk(null);
  }

  return (
    <div className="rs-blocks relative h-full min-h-0 overflow-hidden">
      {dialog}
      <div
        ref={host}
        className="absolute inset-0 isolate"
        // clicar em uma categoria reabre a paleta
        onClick={(e) => {
          if (!palette && (e.target as Element).closest(".blocklyToolbox")) onPalette(true);
        }}
      />
      {!readOnly && palette && edge > 0 && !bin && (
        <IconButton size="xs" variant="outline" className="absolute top-2 z-10 shadow-sm" style={{ left: `calc(min(${edge}px, 100%) - 3rem)` }} label="Fechar os blocos disponíveis" icon={<X />} onClick={() => onPalette(false)} />
      )}
      {!readOnly && !palette && (
        <ToolButton size="xs" className="absolute bottom-3 left-[5.25rem] z-10 shadow-sm" icon={<PanelLeftOpen />} onClick={() => onPalette(true)}>
          Blocos disponíveis
        </ToolButton>
      )}
      {bin > 0 && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-10 grid place-items-center border-r-2 border-dashed border-error/60 bg-base-200/90 text-error" style={{ width: bin }}>
          <p className="flex flex-col items-center gap-2 text-center text-xs font-bold">
            <Trash2 className="size-8" strokeWidth={1.75} />
            Solte aqui para excluir
          </p>
        </div>
      )}
      <div className="absolute bottom-3 right-5 z-10 flex gap-1 rounded-md bg-base-100">
        <IconButton size="xs" variant="outline" label="Diminuir os blocos" icon={<ZoomOut />} onClick={() => ws.current?.zoomCenter(-1)} />
        <IconButton size="xs" variant="outline" label="Aumentar os blocos" icon={<ZoomIn />} onClick={() => ws.current?.zoomCenter(1)} />
        <IconButton size="xs" variant="outline" label="Ver o programa inteiro" icon={<LocateFixed />} onClick={() => ws.current?.zoomToFit()} />
      </div>
      <ToolDialog
        open={!!ask}
        onClose={() => reply(null)}
        size="sm"
        title={ask?.title ?? ""}
        footer={
          <>
            <ToolButton onClick={() => reply(null)}>Cancelar</ToolButton>
            <ToolButton variant="primary" type="submit" form="nome-do-bloco">
              Pronto
            </ToolButton>
          </>
        }
      >
        <form
          id="nome-do-bloco"
          onSubmit={(e) => {
            e.preventDefault();
            reply(String(new FormData(e.currentTarget).get("nome") ?? ""));
          }}
        >
          <ToolInput key={ask?.title} name="nome" aria-label="Nome" defaultValue={ask?.value} maxLength={40} autoFocus autoComplete="off" />
        </form>
      </ToolDialog>
    </div>
  );
}

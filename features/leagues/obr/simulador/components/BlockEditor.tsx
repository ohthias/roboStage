"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import * as Blockly from "blockly/core";
import { LocateFixed, PanelLeftClose, PanelLeftOpen, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { IconButton, ToolButton, ToolDialog, ToolInput, useToolConfirm } from "@robostage/stageui";
import type { WorkspaceJson } from "../lib/lang/blocks";
import { FUNCTIONS, functionItems, TOOLBOX, withZero } from "./block-defs";
import { asSlots, BlockFlyout, plugins, theme } from "./block-setup";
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
const isFunction = (b: Blockly.Block | null): b is Blockly.Block => b?.type === "obr_funcao";

/** funções têm nome único, e renomear uma muda quem a chama */
function followFunctions(w: Blockly.WorkspaceSvg, e: Blockly.Events.Abstract) {
  const others = (id: string | undefined) => w.getBlocksByType("obr_funcao").filter((b) => b.id !== id);
  if (e instanceof Blockly.Events.BlockCreate) {
    for (const id of e.ids ?? []) {
      const b = w.getBlockById(id);
      if (!isFunction(b)) continue;
      const base = nameOf(b);
      let name = base;
      for (let n = 2; others(id).some((o) => same(nameOf(o), name)); n++) name = `${base} ${n}`;
      if (name !== base) b.setFieldValue(name, "NOME");
    }
  } else if (e instanceof Blockly.Events.BlockChange && e.element === "field" && e.name === "NOME") {
    const b = w.getBlockById(e.blockId ?? "");
    const old = String(e.oldValue ?? "");
    if (!isFunction(b) || others(b.id).some((o) => same(nameOf(o), old))) return;
    for (const c of w.getBlocksByType("obr_chamar")) if (same(nameOf(c), old)) c.setFieldValue(nameOf(b), "NOME");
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
}: {
  ref?: Ref<BlockEditorHandle>;
  /** programa carregado ao abrir; troque a `key` para carregar outro */
  initial: WorkspaceJson;
  onChange: (w: WorkspaceJson) => void;
  /** bloco em execução */
  running: string | null;
  /** bloco com erro */
  wrong?: string | null;
  /** só acompanha; vale na montagem: troque a `key` para mudar */
  readOnly?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const ws = useRef<Blockly.WorkspaceSvg | null>(null);
  const change = useRef(onChange);
  const [palette, setPalette] = useState(true);
  /** largura da área de excluir enquanto um bloco do programa é arrastado */
  const [bin, setBin] = useState(0);
  const [ask, setAsk] = useState<Ask | null>(null);
  const { confirm, dialog } = useToolConfirm();
  const sure = useRef(confirm);
  useEffect(() => {
    change.current = onChange;
    sure.current = confirm;
  });

  useEffect(() => {
    const el = host.current!;
    // perguntas do Blockly (nome de variável, excluir) nos diálogos do site
    Blockly.dialog.setPrompt((title, value, answer) => setAsk({ title, value, answer }));
    Blockly.dialog.setConfirm((title, answer) => void sure.current({ title, confirmLabel: "Excluir" }).then(answer));
    const w = Blockly.inject(el, {
      // a paleta se desenha já aqui, e a categoria das funções só depois de registrada
      toolbox: { ...TOOLBOX, contents: TOOLBOX.contents.filter((c) => !("custom" in c && c.custom === FUNCTIONS)) },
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
    const flyout = w.getFlyout();
    if (flyout instanceof BlockFlyout) {
      const variable = new Set(["obr_chamar", "obr_funcao"]);
      flyout.setBlockIsRecyclable((b) => b.type.startsWith("obr_") && !variable.has(b.type) && !b.getChildren(false).length);
    }
    w.registerToolboxCategoryCallback(FUNCTIONS, () => functionItems(w.getBlocksByType("obr_funcao", true).map(nameOf).filter(Boolean)));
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
    home(w);

    let fresh = "";
    w.addChangeListener(Blockly.Events.disableOrphans);
    w.addChangeListener((e) => {
      if (e instanceof Blockly.Events.BlockCreate) fresh = e.blockId ?? "";
      if (e instanceof Blockly.Events.BlockDrag) {
        const area = e.isStart && e.blockId !== fresh ? (w.getToolbox() as Blockly.Toolbox | null)?.getClientRect() : null;
        setBin(area ? Math.max(0, area.right - el.getBoundingClientRect().left) : 0);
        if (!e.isStart) fresh = "";
      }
      if (e.isUiEvent || w.isDragging()) return;
      followFunctions(w, e);
      change.current(Blockly.serialization.workspaces.save(w) as WorkspaceJson);
    });
    const ro = new ResizeObserver(() => Blockly.svgResize(w));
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
    ws.current?.highlightBlock(running);
  }, [running]);
  useEffect(() => {
    const root = wrong ? ws.current?.getBlockById(wrong)?.getSvgRoot() : null;
    root?.classList.add("rs-wrong");
    return () => root?.classList.remove("rs-wrong");
  }, [wrong]);

  function togglePalette() {
    const w = ws.current;
    const flyout = w?.getFlyout();
    if (!w || !flyout) return;
    if (palette) flyout.hide();
    else (w.getToolbox() as Blockly.Toolbox).selectItemByPosition(0);
    setPalette(!palette);
    Blockly.svgResize(w);
  }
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
          if (!palette && (e.target as Element).closest(".blocklyToolbox")) setPalette(true);
        }}
      />
      {bin > 0 && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-10 grid place-items-center border-r-2 border-dashed border-error/60 bg-base-200/90 text-error" style={{ width: bin }}>
          <p className="flex flex-col items-center gap-2 text-center text-xs font-bold">
            <Trash2 className="size-8" strokeWidth={1.75} />
            Solte aqui para excluir
          </p>
        </div>
      )}
      <div className="absolute bottom-3 right-5 z-10 flex gap-1 rounded-md bg-base-100">
        {!readOnly && <IconButton size="xs" variant="outline" label={palette ? "Esconder a paleta" : "Mostrar a paleta"} icon={palette ? <PanelLeftClose /> : <PanelLeftOpen />} onClick={togglePalette} />}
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

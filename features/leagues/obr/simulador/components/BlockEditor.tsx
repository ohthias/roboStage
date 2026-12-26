"use client";

import { useEffect, useRef } from "react";
import * as Blockly from "blockly/core";
import * as libraryBlocks from "blockly/blocks";
import * as ptBr from "blockly/msg/pt-br";
import { ZoomIn, ZoomOut } from "lucide-react";
import { IconButton } from "@robostage/stageui/tool/Tool";
import type { WorkspaceJson } from "../lib/lang/blocks";
import { BLOCK_DEFS, TOOLBOX } from "./block-defs";

void libraryBlocks;
Blockly.setLocale(ptBr as unknown as Record<string, string>);
Blockly.common.defineBlocks(Blockly.common.createBlockDefinitionsFromJsonArray(BLOCK_DEFS));

const theme = Blockly.Theme.defineTheme("robostage", {
  name: "robostage",
  base: Blockly.Themes.Classic,
  fontStyle: { family: "inherit", size: 11 },
  componentStyles: {
    workspaceBackgroundColour: "var(--color-base-100)",
    toolboxBackgroundColour: "var(--color-base-200)",
    toolboxForegroundColour: "var(--color-base-content)",
    flyoutBackgroundColour: "var(--color-base-300)",
    flyoutForegroundColour: "var(--color-base-content)",
    flyoutOpacity: 0.97,
    scrollbarColour: "#94a3b8",
  },
});

export default function BlockEditor({
  initial,
  onChange,
  running,
  readOnly = false,
}: {
  /** programa carregado ao abrir; troque a `key` para carregar outro */
  initial: WorkspaceJson;
  onChange: (w: WorkspaceJson) => void;
  /** bloco em execução */
  running: string | null;
  readOnly?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const ws = useRef<Blockly.WorkspaceSvg | null>(null);
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  });

  useEffect(() => {
    const el = host.current!;
    const w = Blockly.inject(el, {
      toolbox: TOOLBOX,
      theme,
      renderer: "thrasos",
      sounds: false,
      trashcan: false,
      readOnly,
      media: "/blockly/",
      grid: { spacing: 24, length: 2, colour: "#94a3b866", snap: true },
      zoom: { controls: false, wheel: true, startScale: 0.9, minScale: 0.4, maxScale: 1.8 },
      move: { scrollbars: true, drag: true, wheel: true },
    });
    ws.current = w;
    try {
      Blockly.serialization.workspaces.load(initial as Record<string, unknown>, w);
    } catch {
      w.clear();
    }
    w.clearUndo();
    // blocos soltos não rodam: ficam apagados, para a pessoa perceber
    w.addChangeListener(Blockly.Events.disableOrphans);
    w.addChangeListener((e) => {
      if (e.isUiEvent || w.isDragging()) return;
      change.current(Blockly.serialization.workspaces.save(w) as WorkspaceJson);
    });
    const ro = new ResizeObserver(() => Blockly.svgResize(w));
    ro.observe(el);
    return () => {
      ro.disconnect();
      w.dispose();
      ws.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    ws.current?.highlightBlock(running);
  }, [running]);

  return (
    <div className="relative h-full min-h-0 [&_.blocklyToolbox]:font-sans [&_.blocklyToolboxCategoryLabel]:!text-[13px] [&_.blocklyToolboxCategoryLabel]:!font-[inherit]">
      <div ref={host} className="absolute inset-0" />
      <div className="absolute bottom-3 right-5 flex gap-1 rounded-md bg-base-100">
        <IconButton size="xs" variant="outline" label="Diminuir os blocos" icon={<ZoomOut />} onClick={() => ws.current?.zoomCenter(-1)} />
        <IconButton size="xs" variant="outline" label="Aumentar os blocos" icon={<ZoomIn />} onClick={() => ws.current?.zoomCenter(1)} />
      </div>
    </div>
  );
}

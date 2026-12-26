"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { $getSelection, $isRangeSelection, type LexicalEditor } from "lexical";
import { ArrowRight, Sparkles } from "lucide-react";
import { collectImageAssetIds, documentToMarkdown, type ExportMeta } from "../export-document";
import {
  BORA_INTENTS,
  BORA_REQUEST_VERSION,
  OPEN_BORA_EVENT,
  getBoraHandler,
  subscribeBora,
  type BoraIntent,
  type BoraRequest,
} from "./bora";
import { IconButton, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";

/**
 * Botão "Bora!" da barra do editor. Hoje mostra o que o Bora! vai fazer com a
 * página (em breve); quando o Bora! registrar um handler (`registerBoraHandler`),
 * as mesmas opções passam a montar o pedido e entregá-lo a ele.
 */
export function BoraButton({
  editorRef,
  documentId,
  meta,
}: {
  editorRef: { current: LexicalEditor | null };
  documentId: string;
  meta: () => ExportMeta;
}) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const live = useSyncExternalStore(subscribeBora, () => getBoraHandler() !== null, () => false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_BORA_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_BORA_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !rootRef.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      rootRef.current?.querySelector<HTMLElement>("button")?.focus();
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  function send(intent: BoraIntent) {
    const handler = getBoraHandler();
    const editor = editorRef.current;
    if (!handler || !editor) return;
    const state = editor.getEditorState().toJSON();
    const selection = editor.getEditorState().read(() => {
      const sel = $getSelection();
      const text = $isRangeSelection(sel) ? sel.getTextContent().trim() : "";
      return text || null;
    });
    const m = meta();
    const request: BoraRequest = {
      version: BORA_REQUEST_VERSION,
      intent,
      prompt: intent === "livre" ? prompt.trim() : undefined,
      source: {
        kind: "document",
        id: documentId,
        title: m.title,
        icon: m.icon ?? null,
        markdown: documentToMarkdown(state, m),
        state,
        selection,
        imageAssetIds: collectImageAssetIds(state),
      },
    };
    setOpen(false);
    void handler(request);
  }

  return (
    <div ref={rootRef} className="relative">
      <ToolButton
        type="button"
        variant="ghost" className="gap-1.5 px-2 text-base-content/60 hover:text-base-content"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Bora! — monte apresentações e relatórios a partir desta página"
      >
        <Sparkles size={16} className="text-primary" />
        <span className="hidden font-semibold md:inline">Bora!</span>
      </ToolButton>

      {open && (
        <div
          role="dialog"
          aria-label="Bora!"
          className="absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border border-base-300 bg-base-100 p-2 shadow-xl"
        >
          <div className="flex items-center gap-2 px-2 pb-2 pt-1">
            <Sparkles size={15} className="text-primary" />
            <p className="flex-1 text-sm font-semibold">Bora!</p>
            {!live && <span className="rounded-full bg-base-200 px-2 py-0.5 text-[10px] font-medium text-base-content/60">em breve</span>}
          </div>
          <p className="px-2 pb-2 text-xs text-base-content/55">
            {live
              ? "Escolha o que montar a partir desta página."
              : "O Bora! vai usar esta página (e o que estiver conectado a ela) para montar:"}
          </p>
          <ul className="space-y-0.5">
            {BORA_INTENTS.filter((i) => i.id !== "livre").map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  disabled={!live}
                  onClick={() => send(i.id)}
                  className="group flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left enabled:hover:bg-base-200/70 disabled:cursor-default"
                >
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[13px] font-medium ${live ? "" : "text-base-content/70"}`}>{i.title}</span>
                    <span className="block text-[11px] leading-snug text-base-content/45">{i.description}</span>
                  </span>
                  {live && <ArrowRight size={13} className="mt-1 shrink-0 text-base-content/30 group-hover:text-primary" />}
                </button>
              </li>
            ))}
          </ul>
          {live && (
            <form
              className="mt-1 flex gap-1.5 border-t border-base-200 px-1 pt-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (prompt.trim()) send("livre");
              }}
            >
              <ToolInput aria-label="Ou descreva o que você quer"
                className="w-full"
                placeholder="Ou descreva o que você quer…"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
              <IconButton label="Enviar ao Bora!" icon={<ArrowRight size={14} />} variant="primary" type="submit" disabled={!prompt.trim()} />
            </form>
          )}
        </div>
      )}
    </div>
  );
}

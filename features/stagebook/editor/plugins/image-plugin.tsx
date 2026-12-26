"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { DRAG_DROP_PASTE } from "@lexical/rich-text";
import {
  $createParagraphNode,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  COMMAND_PRIORITY_EDITOR,
  COMMAND_PRIORITY_LOW,
  type LexicalNode,
  type NodeKey,
} from "lexical";
import { ImagePlus, Link2, Loader2, Upload } from "lucide-react";
import { Modal } from "@/features/stagebook/components/modal";
import { useToast } from "@/components/providers/ToastContext";
import { $getTopLevelBlock } from "../block-utils";
import { $createImageNode, $isImageNode, OPEN_IMAGE_PICKER_COMMAND, type ImagePayload } from "../nodes/image-node";
import { IMAGE_ACCEPT, ImageUploadError, isSupportedImage, safeImageUrl, uploadImageToAcervo } from "../images/image-upload";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";

/**
 * Imagens no editor:
 *  - "/imagem" (ou o comando) abre o seletor: enviar do computador ou colar um link;
 *  - arrastar ou colar arquivos de imagem envia para o Acervo e insere o bloco;
 *  - "Trocar imagem" na barra do bloco reabre o seletor para aquele bloco.
 */
export function ImagePlugin() {
  const [editor] = useLexicalComposerContext();
  const { addToast } = useToast();
  const [picker, setPicker] = useState<{ anchorKey: NodeKey | null; replaceKey: NodeKey | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  /** Insere no lugar do parágrafo vazio ou logo abaixo do bloco âncora. */
  const insert = useCallback(
    (payloads: ImagePayload[], anchorKey: NodeKey | null) => {
      editor.update(() => {
        let anchor: LexicalNode | null = anchorKey ? $getNodeByKey(anchorKey) : null;
        if (!anchor?.isAttached()) {
          const sel = $getSelection();
          anchor = $isRangeSelection(sel) ? $getTopLevelBlock(sel.anchor.getNode()) : null;
        }
        let last: LexicalNode | null = null;
        payloads.forEach((payload, i) => {
          const node = $createImageNode(payload);
          if (i === 0 && anchor?.isAttached()) {
            const empty = anchor.getType() === "paragraph" && $isElementNode(anchor) && anchor.getTextContentSize() === 0;
            if (empty) anchor.replace(node);
            else anchor.insertAfter(node);
          } else if (last) {
            last.insertAfter(node);
          } else {
            $getRoot().append(node);
          }
          last = node;
        });
        if (last) {
          const lastNode = last as LexicalNode;
          let next = lastNode.getNextSibling();
          if (!next || !$isElementNode(next)) {
            next = $createParagraphNode();
            lastNode.insertAfter(next);
          }
          if ($isElementNode(next)) next.selectStart();
        }
      });
      editor.focus();
    },
    [editor],
  );

  const replace = useCallback(
    (key: NodeKey, payload: ImagePayload) =>
      editor.update(() => {
        const node = $getNodeByKey(key);
        if ($isImageNode(node)) node.setSource({ src: payload.src, assetId: payload.assetId, alt: payload.alt });
      }),
    [editor],
  );

  /** Envia vários arquivos (em sequência) e devolve os blocos prontos. */
  const uploadAll = useCallback(
    async (files: File[]) => {
      const images = files.filter(isSupportedImage);
      if (images.length < files.length) addToast("Alguns arquivos não são imagens e foram ignorados.", "warning");
      const out: ImagePayload[] = [];
      for (const file of images) {
        try {
          const { assetId, fileName } = await uploadImageToAcervo(file);
          out.push({ assetId, alt: fileName.replace(/\.[^.]+$/, "") });
        } catch (e) {
          addToast(e instanceof ImageUploadError ? e.message : "Não foi possível enviar a imagem.", "error");
        }
      }
      return out;
    },
    [addToast],
  );

  // Comando: abrir o seletor (guarda onde inserir antes do foco sair do editor).
  useEffect(
    () =>
      editor.registerCommand(
        OPEN_IMAGE_PICKER_COMMAND,
        (payload) => {
          let anchorKey: NodeKey | null = null;
          editor.getEditorState().read(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) anchorKey = $getTopLevelBlock(sel.anchor.getNode())?.getKey() ?? null;
          });
          setUrl("");
          setError(null);
          setPicker({ anchorKey, replaceKey: payload?.replaceKey ?? null });
          return true;
        },
        COMMAND_PRIORITY_EDITOR,
      ),
    [editor],
  );

  // Arrastar/colar arquivos no editor.
  useEffect(
    () =>
      editor.registerCommand(
        DRAG_DROP_PASTE,
        (files) => {
          const images = files.filter(isSupportedImage);
          if (!images.length) return false;
          let anchorKey: NodeKey | null = null;
          editor.getEditorState().read(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) anchorKey = $getTopLevelBlock(sel.anchor.getNode())?.getKey() ?? null;
          });
          addToast(images.length === 1 ? "Enviando imagem…" : `Enviando ${images.length} imagens…`, "info");
          void uploadAll(images).then((payloads) => payloads.length && insert(payloads, anchorKey));
          return true;
        },
        COMMAND_PRIORITY_LOW,
      ),
    [editor, addToast, insert, uploadAll],
  );

  const close = () => {
    if (busy) return;
    setPicker(null);
    setDragging(false);
  };

  async function pickFiles(files: File[]) {
    if (!picker || !files.length) return;
    setBusy(true);
    setError(null);
    const payloads = await uploadAll(picker.replaceKey ? files.slice(0, 1) : files);
    setBusy(false);
    if (!payloads.length) return setError("Nenhuma imagem foi enviada.");
    if (picker.replaceKey) replace(picker.replaceKey, payloads[0]);
    else insert(payloads, picker.anchorKey);
    setPicker(null);
  }

  function pickUrl() {
    if (!picker) return;
    const safe = safeImageUrl(url);
    if (!safe) return setError("Cole um link que comece com http:// ou https://.");
    if (picker.replaceKey) replace(picker.replaceKey, { src: safe });
    else insert([{ src: safe }], picker.anchorKey);
    setPicker(null);
  }

  return (
    <Modal
      open={picker !== null}
      onClose={close}
      title={picker?.replaceKey ? "Trocar imagem" : "Inserir imagem"}
      description="Imagens enviadas ficam guardadas no Acervo do espaço."
    >
      <div className="space-y-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => !busy && fileRef.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !busy && fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void pickFiles(Array.from(e.dataTransfer.files));
          }}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
            dragging ? "border-primary bg-primary/5" : "border-base-300 hover:border-primary/50 hover:bg-base-200/40"
          }`}
        >
          {busy ? <Loader2 size={22} className="animate-spin text-primary" /> : <Upload size={22} className="text-base-content/40" />}
          <span className="text-sm font-medium">{busy ? "Enviando…" : "Enviar do computador"}</span>
          <span className="text-xs text-base-content/50">Clique ou arraste aqui. PNG, JPG, WebP, GIF ou SVG, até 15 MB.</span>
          <input
            ref={fileRef}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple={!picker?.replaceKey}
            className="hidden"
            onChange={(e) => {
              void pickFiles(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </div>

        <form
          className="space-y-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            pickUrl();
          }}
        >
          <label htmlFor="image-url" className="flex items-center gap-1.5 text-xs font-medium text-base-content/60">
            <Link2 size={13} /> Ou cole o link de uma imagem
          </label>
          <div className="flex gap-2">
            <ToolInput
              id="image-url"
              type="url"
              inputMode="url"
              placeholder="https://…"
              className="w-full"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={busy}
            />
            <ToolButton type="submit" variant="primary" className="gap-1.5" disabled={busy || !url.trim()}>
              <ImagePlus size={14} /> Inserir
            </ToolButton>
          </div>
        </form>

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

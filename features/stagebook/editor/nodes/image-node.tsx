import { type JSX, useEffect, useState } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalNodeSelection } from "@lexical/react/useLexicalNodeSelection";
import { useLexicalEditable } from "@lexical/react/useLexicalEditable";
import {
  $applyNodeReplacement,
  $getNodeByKey,
  CLICK_COMMAND,
  COMMAND_PRIORITY_LOW,
  DecoratorNode,
  createCommand,
  type DOMConversionMap,
  type DOMConversionOutput,
  type DOMExportOutput,
  type EditorConfig,
  type LexicalCommand,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from "lexical";
import { AlignCenter, AlignLeft, AlignRight, ExternalLink, ImageOff, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { EmbedLayoutFrame } from "../embeds/embed-layout";
import { WIDTH_PRESETS, normalizeEmbedLayout } from "../embeds/embed-options";
import type { EmbedAlign, EmbedLayoutOptions } from "../embeds/embed-types";
import { safeImageUrl, useImageSource } from "../images/image-upload";

/**
 * Bloco de imagem dos documentos. Guarda OU uma URL externa (`src`) OU o id
 * de um arquivo do Acervo (`assetId`, enviado pelo próprio editor). A URL do
 * Acervo é temporária e resolvida na hora de mostrar.
 */
export type ImagePayload = {
  src?: string | null;
  assetId?: string | null;
  alt?: string;
  caption?: string;
  options?: EmbedLayoutOptions;
};

export type SerializedImageNode = Spread<
  { src: string | null; assetId: string | null; alt: string; caption: string; options: EmbedLayoutOptions },
  SerializedLexicalNode
>;

/** Abre o seletor de imagem. Com `replaceKey`, troca a imagem desse bloco. */
export const OPEN_IMAGE_PICKER_COMMAND: LexicalCommand<{ replaceKey?: NodeKey } | undefined> =
  createCommand("OPEN_IMAGE_PICKER_COMMAND");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ImageBlock({
  editor,
  nodeKey,
  src,
  assetId,
  alt,
  caption,
  options,
}: {
  editor: LexicalEditor;
  nodeKey: NodeKey;
  src: string | null;
  assetId: string | null;
  alt: string;
  caption: string;
  options: EmbedLayoutOptions;
}) {
  const [composer] = useLexicalComposerContext();
  const editable = useLexicalEditable();
  const [isSelected, setSelected, clearSelection] = useLexicalNodeSelection(nodeKey);
  const image = useImageSource(src, assetId);
  const [broken, setBroken] = useState(false);
  const [draftCaption, setDraftCaption] = useState(caption);
  const [lastCaption, setLastCaption] = useState(caption);
  if (caption !== lastCaption) {
    setLastCaption(caption);
    setDraftCaption(caption);
  }
  const { width, align } = normalizeEmbedLayout(options);

  // Clique na imagem seleciona o bloco (Delete/Backspace remove), como nos embeds.
  useEffect(
    () =>
      composer.registerCommand(
        CLICK_COMMAND,
        (event: MouseEvent) => {
          const root = composer.getElementByKey(nodeKey);
          const target = event.target as HTMLElement | null;
          if (!root || !target || !root.contains(target)) return false;
          if (target.closest("button, a, input, textarea, [role=separator]")) return false;
          if (!event.shiftKey) clearSelection();
          setSelected(true);
          return true;
        },
        COMMAND_PRIORITY_LOW,
      ),
    [clearSelection, composer, nodeKey, setSelected],
  );

  useEffect(() => {
    composer.getElementByKey(nodeKey)?.classList.toggle("editor-embed-selected", isSelected);
  }, [composer, isSelected, nodeKey]);

  const update = (fn: (node: ImageNode) => void) =>
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if ($isImageNode(node)) fn(node);
    });
  const setLayout = (next: EmbedLayoutOptions) => update((n) => n.setOptions(next));
  const commitCaption = () => {
    if (draftCaption.trim() !== caption) update((n) => n.setCaption(draftCaption.trim()));
  };

  const failed = broken || Boolean(image.error);
  const tool = "flex size-7 items-center justify-center rounded-md text-white/85 hover:bg-white/15 hover:text-white";

  return (
    <EmbedLayoutFrame layout={options} editable={editable} onChange={setLayout}>
      <figure className="editor-image m-0">
        <div className="group/img relative overflow-hidden rounded-lg bg-base-200/40">
          {image.loading ? (
            <div className="flex h-48 items-center justify-center text-base-content/35">
              <Loader2 size={20} className="animate-spin" />
            </div>
          ) : failed || !image.url ? (
            <div className="flex h-40 flex-col items-center justify-center gap-1.5 border border-dashed border-base-300 text-center text-sm text-base-content/50">
              <ImageOff size={20} />
              <span>{image.error ?? "Não foi possível carregar a imagem."}</span>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- URL externa ou pré-assinada (não passa pelo otimizador)
            <img
              src={image.url}
              alt={alt || caption || ""}
              loading="lazy"
              draggable={false}
              onError={() => setBroken(true)}
              className="block h-auto w-full select-none"
            />
          )}

          {editable && (
            <div
              contentEditable={false}
              className="no-print absolute right-2 top-2 flex items-center gap-0.5 rounded-lg bg-black/60 p-0.5 opacity-0 shadow-lg backdrop-blur transition-opacity focus-within:opacity-100 group-hover/img:opacity-100"
            >
              {WIDTH_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  title={p.title}
                  aria-pressed={width === p.value}
                  onClick={() => setLayout({ ...options, width: p.value })}
                  className={`h-7 min-w-7 rounded-md px-1.5 text-[11px] font-semibold ${width === p.value ? "bg-white/25 text-white" : "text-white/80 hover:bg-white/15"}`}
                >
                  {p.label}
                </button>
              ))}
              <span className="mx-0.5 h-4 w-px bg-white/25" />
              {(["left", "center", "right"] as EmbedAlign[]).map((a) => {
                const Icon = a === "left" ? AlignLeft : a === "right" ? AlignRight : AlignCenter;
                return (
                  <button
                    key={a}
                    type="button"
                    title={a === "left" ? "Alinhar à esquerda" : a === "right" ? "Alinhar à direita" : "Centralizar"}
                    aria-pressed={align === a}
                    onClick={() => setLayout({ ...options, align: a })}
                    className={`${tool} ${align === a ? "bg-white/25 text-white" : ""}`}
                  >
                    <Icon size={14} />
                  </button>
                );
              })}
              <span className="mx-0.5 h-4 w-px bg-white/25" />
              <button type="button" title="Trocar imagem" aria-label="Trocar imagem" className={tool} onClick={() => editor.dispatchCommand(OPEN_IMAGE_PICKER_COMMAND, { replaceKey: nodeKey })}>
                <RefreshCw size={14} />
              </button>
              {image.url && (
                <a href={image.url} target="_blank" rel="noopener noreferrer" title="Abrir original" aria-label="Abrir original" className={tool}>
                  <ExternalLink size={14} />
                </a>
              )}
              <button type="button" title="Excluir imagem" aria-label="Excluir imagem" className={`${tool} hover:!bg-red-500/80`} onClick={() => update((n) => n.remove())}>
                <Trash2 size={14} />
              </button>
            </div>
          )}
        </div>

        {editable ? (
          <input
            value={draftCaption}
            onChange={(e) => setDraftCaption(e.target.value)}
            onBlur={commitCaption}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
              }
            }}
            maxLength={300}
            placeholder="Escreva uma legenda…"
            aria-label="Legenda da imagem"
            className={`mt-1.5 w-full bg-transparent text-center text-[13px] text-base-content/60 outline-none placeholder:text-base-content/25 ${draftCaption ? "" : "no-print opacity-0 focus:opacity-100 group-hover/embed:opacity-100"}`}
          />
        ) : (
          caption && <figcaption className="mt-1.5 text-center text-[13px] text-base-content/60">{caption}</figcaption>
        )}
      </figure>
    </EmbedLayoutFrame>
  );
}

function convertImageElement(domNode: HTMLElement): DOMConversionOutput | null {
  const img = domNode as HTMLImageElement;
  const src = safeImageUrl(img.getAttribute("src") ?? "");
  const assetId = img.getAttribute("data-asset-id");
  if (!src && !(assetId && UUID.test(assetId))) return null;
  return {
    node: $createImageNode({
      src: assetId && UUID.test(assetId) ? null : src,
      assetId: assetId && UUID.test(assetId) ? assetId : null,
      alt: img.getAttribute("alt") ?? "",
    }),
  };
}

export class ImageNode extends DecoratorNode<JSX.Element> {
  __src: string | null;
  __assetId: string | null;
  __alt: string;
  __caption: string;
  __options: EmbedLayoutOptions;

  constructor(payload: ImagePayload = {}, key?: NodeKey) {
    super(key);
    this.__src = payload.src ?? null;
    this.__assetId = payload.assetId ?? null;
    this.__alt = payload.alt ?? "";
    this.__caption = payload.caption ?? "";
    this.__options = payload.options ?? {};
  }

  static getType(): string {
    return "stagebook-image";
  }

  static clone(node: ImageNode): ImageNode {
    return new ImageNode(
      { src: node.__src, assetId: node.__assetId, alt: node.__alt, caption: node.__caption, options: node.__options },
      node.__key,
    );
  }

  static importJSON(json: SerializedImageNode): ImageNode {
    return $createImageNode({
      src: json.src ? safeImageUrl(json.src) : null,
      assetId: json.assetId && UUID.test(json.assetId) ? json.assetId : null,
      alt: json.alt ?? "",
      caption: json.caption ?? "",
      options: json.options ?? {},
    });
  }

  exportJSON(): SerializedImageNode {
    return {
      type: "stagebook-image",
      version: 1,
      src: this.__src,
      assetId: this.__assetId,
      alt: this.__alt,
      caption: this.__caption,
      options: this.__options,
    };
  }

  static importDOM(): DOMConversionMap | null {
    return { img: () => ({ conversion: convertImageElement, priority: 1 }) };
  }

  exportDOM(): DOMExportOutput {
    const figure = document.createElement("figure");
    const img = document.createElement("img");
    if (this.__src) img.setAttribute("src", this.__src);
    if (this.__assetId) img.setAttribute("data-asset-id", this.__assetId);
    img.setAttribute("alt", this.__alt || this.__caption);
    figure.append(img);
    if (this.__caption) {
      const cap = document.createElement("figcaption");
      cap.textContent = this.__caption;
      figure.append(cap);
    }
    return { element: figure };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const el = document.createElement("div");
    el.className = "editor-embed";
    el.setAttribute("data-image-block", "true");
    return el;
  }

  updateDOM(): false {
    return false;
  }

  getTextContent(): string {
    return this.__caption ? `[Imagem: ${this.__caption}]` : "[Imagem]";
  }

  isInline(): false {
    return false;
  }

  getAssetId() {
    return this.getLatest().__assetId;
  }

  setSource(next: { src?: string | null; assetId?: string | null; alt?: string }): this {
    const w = this.getWritable();
    w.__src = next.src ?? null;
    w.__assetId = next.assetId ?? null;
    if (next.alt !== undefined) w.__alt = next.alt;
    return w;
  }

  setCaption(caption: string): this {
    const w = this.getWritable();
    w.__caption = caption.slice(0, 300);
    return w;
  }

  setOptions(options: EmbedLayoutOptions): this {
    const w = this.getWritable();
    w.__options = options;
    return w;
  }

  decorate(editor: LexicalEditor): JSX.Element {
    return (
      <ImageBlock
        editor={editor}
        nodeKey={this.__key}
        src={this.__src}
        assetId={this.__assetId}
        alt={this.__alt}
        caption={this.__caption}
        options={this.__options}
      />
    );
  }
}

export function $createImageNode(payload: ImagePayload = {}): ImageNode {
  return $applyNodeReplacement(new ImageNode(payload));
}

export function $isImageNode(node: LexicalNode | null | undefined): node is ImageNode {
  return node instanceof ImageNode;
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { saveAs } from "file-saver";
import { ChevronRight, Download, FileCode2, FileText, Folder, Loader2, Printer, Package } from "lucide-react";
import { Modal } from "@/features/stagebook/components/modal";
import { useToast } from "@/components/providers/ToastContext";
import { unwrapAction } from "@/lib/action-result";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import {
  collectImageAssetIds,
  documentToHtml,
  documentToMarkdown,
  documentsToHtmlBook,
  exportFileName,
  type ExportPage,
  type HtmlOptions,
  type ImagesResolved,
} from "@/features/stagebook/editor/export-document";
import { resolveDrawings } from "@/features/stagebook/editor/export-drawings";
import { collectImageFiles, resolveImagesForExport } from "@/features/stagebook/editor/images/image-export";
import { useDataGuard } from "@/features/trust/components/DataGuard";
import { textOf } from "@/features/trust/lib/data-guard";
import { lexicalToPlainText } from "@/features/stagebook/lib/lexical-text";
import { getDocumentsForExport } from "../actions/export";
import { getSyncedBlocksForExport } from "../actions/blocks";
import { useNotebook, type TreeNode } from "./notebook-context";
import { propertiesForExport } from "./doc-properties";
import { collectSyncIds } from "@/features/stagebook/lib/page-links";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox } from "@/components/kit";

/**
 * Exportação de várias páginas de uma vez.
 *
 * Abre de qualquer lugar de Documentos com `openExportPages(nodeId?)` — o
 * nó (pasta ou página) e tudo dentro dele já vêm marcados. Formatos:
 *  - Markdown (.zip): um .md por página, nas pastas da árvore, com as imagens;
 *  - HTML (.zip): um .html por página, imagens embutidas;
 *  - Um arquivo HTML: tudo junto, com sumário;
 *  - PDF: o mesmo arquivo único, mandado para a impressão (Salvar como PDF).
 */

const EVENT = "stagebook:export-pages";

/** Abre a janela de exportação, já com `nodeId` (e o que estiver dentro) marcado. */
export function openExportPages(nodeId?: string | null) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { nodeId: nodeId ?? null } }));
}

type Format = "md-zip" | "html-zip" | "html-book" | "pdf";

const FORMATS: { id: Format; label: string; hint: string; Icon: typeof FileText }[] = [
  { id: "md-zip", label: "Markdown", hint: "Um .zip com um arquivo por página, nas mesmas pastas", Icon: Package },
  { id: "html-zip", label: "HTML", hint: "Um .zip com uma página HTML por documento", Icon: FileCode2 },
  { id: "html-book", label: "HTML único", hint: "Todas as páginas num arquivo só, com sumário", Icon: FileText },
  { id: "pdf", label: "PDF", hint: "Abre a impressão: escolha “Salvar como PDF”", Icon: Printer },
];

type Flat = { id: string; title: string; icon: string | null; depth: number; dir: string[] };

/** Páginas da árvore em ordem, com a profundidade e a pasta de destino no .zip. */
function flattenDocs(nodes: TreeNode[], depth = 0, dir: string[] = [], out: Flat[] = []): Flat[] {
  for (const n of nodes) {
    if (n.type === "folder") {
      flattenDocs(n.children, depth, [...dir, slug(n.name)], out);
    } else {
      out.push({ id: n.id, title: n.title, icon: n.icon, depth, dir });
      // Subpáginas ficam numa pasta com o nome da página-pai.
      if (n.children.length) flattenDocs(n.children, depth + 1, [...dir, slug(n.title)], out);
    }
  }
  return out;
}

const slug = (name: string) => exportFileName(name || "sem-titulo", "x").slice(0, -2);

function descendantDocIds(node: TreeNode): string[] {
  const own = node.type === "document" ? [node.id] : [];
  return [...own, ...node.children.flatMap(descendantDocIds)];
}

function findNode(nodes: TreeNode[], id: string): TreeNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    const hit = findNode(n.children, id);
    if (hit) return hit;
  }
  return null;
}

export function ExportPagesDialogHost() {
  const { tree } = useNotebook();
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [format, setFormat] = useState<Format>("md-zip");
  const [busy, setBusy] = useState<string | null>(null);
  const { guard, dialog: guardDialog } = useDataGuard();

  const flat = useMemo(() => flattenDocs(tree), [tree]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const nodeId = (e as CustomEvent<{ nodeId: string | null }>).detail?.nodeId;
      const node = nodeId ? findNode(tree, nodeId) : null;
      setSelected(new Set(node ? descendantDocIds(node) : []));
      setBusy(null);
      setOpen(true);
    };
    window.addEventListener(EVENT, onOpen);
    return () => window.removeEventListener(EVENT, onOpen);
  }, [tree]);

  const toggle = (node: TreeNode) => {
    const ids = descendantDocIds(node);
    const all = ids.every((id) => selected.has(id));
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (all ? next.delete(id) : next.add(id)));
      return next;
    });
  };

  async function run() {
    const pages = flat.filter((f) => selected.has(f.id));
    if (!pages.length) return;
    setBusy("Buscando as páginas…");
    try {
      const docs = unwrapAction(await getDocumentsForExport(pages.map((p) => p.id)));
      const text = docs.map((d) => [d.title, d.description, textOf(d.properties), lexicalToPlainText(d.content, 200_000)]);
      if (!(await guard({ content: text, audience: "file", action: "Exportar" }))) return;
      const byId = new Map(docs.map((d) => [d.id, d]));
      const ordered = pages.filter((p) => byId.has(p.id)).map((p) => ({ ...p, doc: byId.get(p.id)! }));

      // Blocos sincronizados usados em qualquer página.
      const syncIds = [...new Set(ordered.flatMap((p) => collectSyncIds(p.doc.content)))];
      const synced = syncIds.length ? unwrapAction(await getSyncedBlocksForExport(syncIds)) : {};

      const meta = (p: (typeof ordered)[number]) => ({
        title: p.doc.title.trim() || "Sem título",
        icon: p.doc.icon,
        description: p.doc.description,
        properties: propertiesForExport(p.doc.properties),
      });

      const htmlOpts = async (): Promise<HtmlOptions> => {
        const hasMath = ordered.some((p) => JSON.stringify(p.doc.content ?? {}).includes('"type":"equation"'));
        const katex = hasMath ? (await import("katex")).default : null;
        const rootStyle = getComputedStyle(document.documentElement);
        return {
          synced,
          drawings: await resolveDrawings(ordered.map((p) => p.doc.content)),
          renderMath: katex
            ? (latex, displayMode) => katex.renderToString(latex, { displayMode, throwOnError: false, output: "htmlAndMathml", strict: "ignore" })
            : undefined,
          resolveColor: (value) => rootStyle.getPropertyValue(value.slice(4, -1)).trim() || value,
        };
      };

      const imageIds = [...new Set(ordered.flatMap((p) => collectImageAssetIds(p.doc.content)))];
      const stamp = new Date().toISOString().slice(0, 10);

      if (format === "html-book" || format === "pdf") {
        setBusy(imageIds.length ? "Preparando as imagens…" : "Montando o arquivo…");
        const images = imageIds.length ? await resolveImagesForExport(imageIds, true) : {};
        const book: ExportPage[] = ordered.map((p) => ({ state: p.doc.content, meta: meta(p), depth: p.depth }));
        const title = ordered.length === 1 ? meta(ordered[0]).title : `Documentos · ${stamp}`;
        const html = documentsToHtmlBook(book, title, { ...(await htmlOpts()), images });
        if (format === "pdf") printHtml(html);
        else saveAs(new Blob([html], { type: "text/html;charset=utf-8" }), exportFileName(title, "html"));
      } else {
        setBusy("Montando o .zip…");
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();
        const used = new Map<string, number>();
        const unique = (dir: string[], base: string, ext: string) => {
          const key = [...dir, base].join("/");
          const n = used.get(key) ?? 0;
          used.set(key, n + 1);
          return [...dir, `${base}${n ? `-${n + 1}` : ""}.${ext}`].join("/");
        };

        let images: ImagesResolved = {};
        if (imageIds.length) {
          setBusy("Baixando as imagens…");
          images =
            format === "md-zip"
              ? await collectImageFiles(imageIds, (path, blob) => zip.file(path, blob))
              : await resolveImagesForExport(imageIds, true);
        }
        const opts = format === "html-zip" ? await htmlOpts() : null;

        for (const p of ordered) {
          const base = slug(meta(p).title);
          if (format === "md-zip") {
            // Caminho das imagens relativo à pasta da página.
            const up = "../".repeat(p.dir.length);
            const rel = Object.fromEntries(Object.entries(images).map(([k, v]) => [k, v.startsWith("imagens/") ? `${up}${v}` : v]));
            zip.file(unique(p.dir, base, "md"), documentToMarkdown(p.doc.content, meta(p), synced, rel));
          } else {
            zip.file(unique(p.dir, base, "html"), documentToHtml(p.doc.content, meta(p), { ...opts!, images }));
          }
        }
        const blob = await zip.generateAsync({ type: "blob" });
        saveAs(blob, `documentos-${stamp}.zip`);
      }

      const missing = pages.length - ordered.length;
      addToast(
        missing
          ? `${ordered.length} páginas exportadas. ${missing} não estavam mais disponíveis.`
          : `${ordered.length} ${ordered.length === 1 ? "página exportada" : "páginas exportadas"}.`,
        missing ? "warning" : "success",
      );
      setOpen(false);
    } catch (error) {
      console.error(error);
      addToast(error instanceof Error ? error.message : "Não foi possível exportar.", "error");
    } finally {
      setBusy(null);
    }
  }

  const count = selected.size;
  const allIds = flat.map((f) => f.id);

  return (
    <>
    {guardDialog}
    <Modal
      open={open}
      onClose={() => !busy && setOpen(false)}
      title="Exportar páginas"
      description="Escolha as páginas e o formato. Pastas e subpáginas mantêm a organização."
      size="lg"
      footer={
        <>
          <span className="mr-auto text-xs text-base-content/50">
            {count} {count === 1 ? "página" : "páginas"} {count === 1 ? "selecionada" : "selecionadas"}
          </span>
          <ToolButton type="button" variant="ghost" onClick={() => setOpen(false)} disabled={busy !== null}>
            Cancelar
          </ToolButton>
          <ToolButton type="button" variant="primary" className="gap-1.5" onClick={run} disabled={!count || busy !== null}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            {busy ?? "Exportar"}
          </ToolButton>
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-base-content/60">Páginas</span>
            <span className="flex gap-2">
              <button type="button" className="text-base-content/55 hover:text-primary" onClick={() => setSelected(new Set(allIds))}>
                Todas
              </button>
              <button type="button" className="text-base-content/55 hover:text-primary" onClick={() => setSelected(new Set())}>
                Nenhuma
              </button>
            </span>
          </div>
          <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-base-300/80 p-1">
            {tree.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-base-content/50">Nenhuma página para exportar.</p>
            ) : (
              <ul>
                {tree.map((n) => (
                  <PickRow key={n.id} node={n} depth={0} selected={selected} onToggle={toggle} />
                ))}
              </ul>
            )}
          </div>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="mb-1.5 text-xs font-medium text-base-content/60">Formato</legend>
          {FORMATS.map(({ id, label, hint, Icon }) => (
            <label
              key={id}
              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors ${
                format === id ? "border-primary bg-primary/5" : "border-base-300/80 hover:bg-base-200/50"
              }`}
            >
              <input type="radio" name="export-format" className="sr-only" checked={format === id} onChange={() => setFormat(id)} />
              <Icon size={16} className={`mt-0.5 shrink-0 ${format === id ? "text-primary" : "text-base-content/45"}`} />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-[11px] leading-snug text-base-content/50">{hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>
    </Modal>
    </>
  );
}

function PickRow({
  node,
  depth,
  selected,
  onToggle,
}: {
  node: TreeNode;
  depth: number;
  selected: Set<string>;
  onToggle: (node: TreeNode) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 1);
  const ids = descendantDocIds(node);
  const on = ids.filter((id) => selected.has(id)).length;
  const checked = ids.length > 0 && on === ids.length;
  const partial = on > 0 && !checked;
  const label = node.type === "folder" ? node.name : node.title || "Sem título";

  return (
    <li>
      <div className="flex h-8 items-center gap-1.5 rounded-md pr-2 hover:bg-base-200/60" style={{ paddingLeft: 4 + depth * 16 }}>
        {node.children.length > 0 ? (
          <button
            type="button"
            aria-label={expanded ? `Recolher ${label}` : `Expandir ${label}`}
            className="flex size-5 items-center justify-center rounded text-base-content/45 hover:bg-base-content/10"
            onClick={() => setExpanded((v) => !v)}
          >
            <ChevronRight size={13} className={`transition-transform ${expanded ? "rotate-90" : ""}`} />
          </button>
        ) : (
          <span className="w-5" />
        )}
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
          <ToolCheckbox
            size="xs"
            checked={checked}
            disabled={ids.length === 0}
            ref={(el) => {
              if (el) el.indeterminate = partial;
            }}
            onChange={() => onToggle(node)}
          />
          <span className="flex size-5 shrink-0 items-center justify-center text-base-content/50">
            {node.icon ? (
              <DocIcon value={node.icon} size={16} fallback={null} />
            ) : node.type === "folder" ? (
              <Folder size={14} />
            ) : (
              <FileText size={14} />
            )}
          </span>
          <span className="truncate text-[13px]">{label}</span>
          {node.type === "folder" && <span className="ml-auto shrink-0 text-[11px] text-base-content/35">{ids.length}</span>}
        </label>
      </div>
      {expanded && node.children.length > 0 && (
        <ul>
          {node.children.map((c) => (
            <PickRow key={c.id} node={c} depth={depth + 1} selected={selected} onToggle={onToggle} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Imprime um HTML num iframe invisível (sem abrir janela nova). */
function printHtml(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.append(frame);
  const doc = frame.contentDocument;
  if (!doc) return frame.remove();
  doc.open();
  doc.write(html);
  doc.close();
  const go = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60_000);
  };
  // Espera imagens e fontes antes de imprimir.
  if (doc.readyState === "complete") setTimeout(go, 300);
  else frame.addEventListener("load", () => setTimeout(go, 300), { once: true });
}

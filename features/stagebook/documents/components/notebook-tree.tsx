"use client";

import { useCallback, useEffect, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronRight,
  Download,
  Folder,
  Home,
  Plus,
  FolderOpen,
  FileText,
  FolderPlus,
  FilePlus,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import {
  createFolder,
  createDocument,
  renameFolder,
  renameDocument,
  deleteFolder,
  deleteDocument,
  moveNotebookItem,
} from "../actions/documents";
import { useToast } from "@/components/providers/ToastContext";
import { useToolConfirm } from "@/components/stage";
import { nodeLabel, type TreeNode } from "./notebook-context";
import { IntentLink } from "./intent-link";
import { openExportPages } from "./export-pages-dialog";

import { unwrapAction } from "@/lib/action-result";
export type { TreeNode };

type DraggedItem = { type: "folder" | "document"; id: string };
type MoveTarget = { folderId?: string | null; parentPageId?: string | null };


const COLLAPSE_KEY = "notebook-tree:collapsed";

/** Achata a árvore (profundidade primeiro) para a versão compacta. */
function flattenTree(nodes: TreeNode[], out: TreeNode[] = []): TreeNode[] {
  for (const n of nodes) {
    out.push(n);
    flattenTree(n.children, out);
  }
  return out;
}

function NodeIcon({ node, expanded = false }: { node: TreeNode; expanded?: boolean }) {
  if (node.icon) return <DocIcon value={node.icon} size={18} fallback={null} />;
  if (node.type === "folder") {
    return expanded ? <FolderOpen size={16} strokeWidth={1.7} /> : <Folder size={16} strokeWidth={1.7} />;
  }
  return <FileText size={16} strokeWidth={1.7} />;
}

/**
 * Tooltip do daisyUI sem clipping: o aside rola (overflow), o que cortaria um
 * `.tooltip` comum. Renderizamos o mesmo componente (`tooltip tooltip-open`)
 * num portal, posicionado ao lado do item sob o cursor/foco.
 */
function useRailTooltip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);

  const show = useCallback((el: HTMLElement, text: string) => {
    const r = el.getBoundingClientRect();
    setTip({ text, x: r.right + 6, y: r.top + r.height / 2 });
  }, []);

  const bind = useCallback(
    (text: string) => ({
      onMouseEnter: (e: React.MouseEvent<HTMLElement>) => show(e.currentTarget, text),
      onFocus: (e: React.FocusEvent<HTMLElement>) => show(e.currentTarget, text),
      onMouseLeave: () => setTip(null),
      onBlur: () => setTip(null),
    }),
    [show]
  );

  const node: ReactNode =
    tip && typeof document !== "undefined"
      ? createPortal(
          <div className="pointer-events-none fixed z-[100]" style={{ left: tip.x, top: tip.y }}>
            <div className="tooltip tooltip-open tooltip-right" data-tip={tip.text}>
              <span className="block h-0 w-0" />
            </div>
          </div>,
          document.body
        )
      : null;

  return { bind, node, hide: () => setTip(null) };
}

export function NotebookTree({ tree, trashCount = 0 }: { tree: TreeNode[]; trashCount?: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const { addToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [draggedItem, setDraggedItem] = useState<DraggedItem | null>(null);
  const [dragOverRoot, setDragOverRoot] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  // Em telas pequenas a árvore vira uma gaveta, aberta pelo botão "Páginas".
  const [mobileOpen, setMobileOpen] = useState(false);
  const rail = useRailTooltip();

  // Preferência salva no navegador (lida num callback: não existe no servidor).
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        if (localStorage.getItem(COLLAPSE_KEY) === "1") setCollapsed(true);
      } catch {}
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Fecha a gaveta ao navegar (ajuste de estado durante a renderização,
  // padrão recomendado pelo React em vez de um efeito).
  const [lastPathname, setLastPathname] = useState(pathname);
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setMobileOpen(false);
  }

  const toggleCollapsed = useCallback(() => {
    rail.hide();
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        if (window.matchMedia("(min-width: 1024px)").matches) toggleCollapsed();
        else setMobileOpen((open) => !open);
      }
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapsed]);

  function moveItem(type: "folder" | "document", id: string, target: MoveTarget) {
    setDraggedItem(null);
    setDragOverRoot(false);
    startTransition(async () => {
      try {
        unwrapAction(await moveNotebookItem(type, id, target));
        addToast("Item movido com sucesso.", "success");
        router.refresh();
      } catch (error) {
        addToast(error instanceof Error ? error.message : "Não foi possível mover o item.", "error");
      }
    });
  }

  function handleNewFolder() {
    startTransition(async () => {
      try {
        unwrapAction(await createFolder(null));
        addToast("Pasta criada com sucesso.", "success");
        router.refresh();
      } catch (error) {
        addToast(error instanceof Error ? error.message : "Não foi possível criar a pasta.", "error");
      }
    });
  }

  function handleNewDocument() {
    startTransition(async () => {
      try {
        const created = unwrapAction(await createDocument(null, null));
        router.refresh();
        if (created) router.push(`/dashboard/documents/${created.id}`);
      } catch (error) {
        addToast(error instanceof Error ? error.message : "Não foi possível criar a página.", "error");
      }
    });
  }

  const trashActive = pathname === "/dashboard/documents/trash";
  const homeActive = pathname === "/dashboard/documents";

  const rail_aside = (
    <aside
      aria-label="Páginas (compacto)"
      className="sticky top-[var(--dash-nav-h,3.5rem)] hidden h-[calc(100dvh-var(--dash-nav-h,3.5rem))] w-14 flex-shrink-0 flex-col items-center gap-1 overflow-y-auto overflow-x-hidden border-r border-base-300/60 bg-base-200/40 px-1.5 py-3 lg:flex"
    >
      <RailButton label="Expandir menu (Ctrl+\)" onClick={toggleCollapsed} rail={rail}>
        <PanelLeftOpen size={17} strokeWidth={1.8} />
      </RailButton>
      <Link
        href="/dashboard/documents"
        aria-label="Início de Documentos"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
          homeActive ? "bg-base-content/[0.07] text-base-content" : "text-base-content/55 hover:bg-base-content/[0.05] hover:text-base-content"
        }`}
        {...rail.bind("Início")}
      >
        <Home size={16} strokeWidth={1.8} />
      </Link>
      <RailButton label="Nova página" onClick={handleNewDocument} disabled={isPending} rail={rail}>
        <FilePlus size={16} strokeWidth={1.8} />
      </RailButton>
      <RailButton label="Nova pasta" onClick={handleNewFolder} disabled={isPending} rail={rail}>
        <FolderPlus size={16} strokeWidth={1.8} />
      </RailButton>

      <div className="my-1 h-px w-6 shrink-0 bg-base-300" />

      <ul className="flex w-full flex-1 flex-col items-center gap-1">
        {flattenTree(tree).map((node) => (
          <RailItem key={node.id} node={node} rail={rail} onFolderClick={toggleCollapsed} />
        ))}
      </ul>

      <Link
        href="/dashboard/documents/trash"
        aria-label="Lixeira"
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
          trashActive
            ? "bg-base-300 text-base-content"
            : "text-base-content/55 hover:bg-base-300/60 hover:text-base-content"
        }`}
        {...rail.bind(trashCount ? `Lixeira (${trashCount})` : "Lixeira")}
      >
        <Trash2 size={16} strokeWidth={1.8} />
        {trashCount > 0 && (
          <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-base-content/40" />
        )}
      </Link>
    </aside>
  );

  const full_aside = (
    <aside
      aria-label="Páginas"
      className={[
        "flex flex-col border-r border-base-300/60 bg-base-100 lg:bg-base-200/40",
        // Celular/tablet: gaveta sobre o conteúdo.
        "fixed inset-y-0 left-0 z-40 w-[85vw] max-w-[300px] shadow-2xl transition-transform duration-200",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        // Desktop: coluna fixa ao lado do conteúdo.
        "lg:sticky lg:top-[var(--dash-nav-h,3.5rem)] lg:z-auto lg:h-[calc(100dvh-var(--dash-nav-h,3.5rem))] lg:w-[260px] lg:max-w-none lg:flex-shrink-0 lg:translate-x-0 lg:shadow-none",
      ].join(" ")}
    >
      {/* Topo: início e seção "Páginas" (soltar aqui leva o item para a raiz) */}
      <div className="flex items-center gap-0.5 px-2 pt-3">
        <Link
          href="/dashboard/documents"
          aria-current={homeActive ? "page" : undefined}
          className={`flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-[13px] transition-colors ${
            homeActive ? "bg-base-content/[0.07] font-medium text-base-content" : "text-base-content/65 hover:bg-base-content/[0.05] hover:text-base-content"
          }`}
        >
          <Home size={15} strokeWidth={1.8} className="shrink-0 opacity-70" />
          Início
        </Link>
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square hidden text-base-content/45 hover:text-base-content lg:inline-flex"
          title="Recolher menu (Ctrl+\)"
          aria-label="Recolher menu"
          onClick={toggleCollapsed}
        >
          <PanelLeftClose size={15} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square text-base-content/45 hover:text-base-content lg:hidden"
          aria-label="Fechar"
          onClick={() => setMobileOpen(false)}
        >
          <X size={15} strokeWidth={1.8} />
        </button>
      </div>

      <div
        className={`group/section mx-2 mt-3 flex h-7 items-center justify-between rounded-md pl-2 pr-0.5 transition-colors ${
          dragOverRoot ? "bg-primary/15" : ""
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOverRoot(true);
        }}
        onDragLeave={() => setDragOverRoot(false)}
        onDrop={(event) => {
          event.preventDefault();
          if (draggedItem) moveItem(draggedItem.type, draggedItem.id, { folderId: null, parentPageId: null });
        }}
      >
        <span className="text-xs font-medium text-base-content/45">Páginas</span>
        <div className="flex items-center gap-0.5 transition-opacity lg:opacity-0 lg:group-hover/section:opacity-100 lg:group-focus-within/section:opacity-100">
          <button
            type="button"
            className="tooltip tooltip-bottom btn btn-ghost btn-xs btn-square text-base-content/50 hover:text-base-content"
            data-tip="Nova pasta"
            aria-label="Nova pasta"
            onClick={handleNewFolder}
            disabled={isPending}
          >
            <FolderPlus size={14} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            className="tooltip tooltip-bottom btn btn-ghost btn-xs btn-square text-base-content/50 hover:text-base-content"
            data-tip="Nova página"
            aria-label="Nova página"
            onClick={handleNewDocument}
            disabled={isPending}
          >
            <Plus size={15} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 pb-3 pt-1">
        {tree.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <FileText size={22} className="mx-auto mb-2 text-base-content/20" />
            <p className="text-xs text-base-content/45">Nenhuma página por aqui ainda.</p>
            <button
              type="button"
              className="btn btn-ghost btn-xs mt-2 gap-1 text-base-content/70"
              onClick={handleNewDocument}
            >
              <Plus size={13} /> Criar a primeira página
            </button>
          </div>
        ) : (
          <>
            <ul className="w-full space-y-px">
              {tree.map((node) => (
                <TreeItem
                  key={node.id}
                  node={node}
                  depth={0}
                  draggedItem={draggedItem}
                  setDraggedItem={setDraggedItem}
                  moveItem={moveItem}
                />
              ))}
            </ul>
            <button
              type="button"
              onClick={handleNewDocument}
              disabled={isPending}
              className="mt-0.5 flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] text-base-content/45 transition-colors hover:bg-base-content/[0.05] hover:text-base-content"
            >
              <Plus size={15} strokeWidth={1.8} className="shrink-0" />
              Nova página
            </button>
          </>
        )}
      </div>

      <div className="border-t border-base-300/60 p-2">
        <Link
          href="/dashboard/documents/trash"
          className={`flex h-8 items-center gap-2 rounded-md px-2 text-[13px] transition-colors ${
            trashActive
              ? "bg-base-content/[0.07] font-medium text-base-content"
              : "text-base-content/60 hover:bg-base-content/[0.05] hover:text-base-content"
          }`}
        >
          <Trash2 size={15} strokeWidth={1.7} className="opacity-70" />
          <span className="flex-1">Lixeira</span>
          {trashCount > 0 && (
            <span className="rounded-full bg-base-300 px-1.5 text-[11px] font-medium text-base-content/60">
              {trashCount}
            </span>
          )}
        </Link>
      </div>
    </aside>
  );

  return (
    <>
      {/* Botão que abre a árvore em telas pequenas */}
      <button
        type="button"
        className="btn btn-sm fixed bottom-4 left-4 z-30 gap-1.5 rounded-full border-base-300 bg-base-100 shadow-lg lg:hidden no-print"
        onClick={() => setMobileOpen(true)}
        aria-label="Abrir lista de páginas"
      >
        <PanelLeftOpen size={15} />
        Páginas
      </button>

      {mobileOpen && (
        <button
          type="button"
          aria-label="Fechar lista de páginas"
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* No desktop, o modo compacto troca a coluna pela barra de ícones. */}
      {collapsed ? (
        <>
          {rail_aside}
          <div className="lg:hidden no-print">{full_aside}</div>
        </>
      ) : (
        <div className="no-print contents">{full_aside}</div>
      )}
      {rail.node}
    </>
  );
}

function RailButton({
  label,
  onClick,
  disabled,
  rail,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  rail: ReturnType<typeof useRailTooltip>;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="btn btn-ghost btn-sm btn-square shrink-0 text-base-content/60 hover:text-base-content"
      {...rail.bind(label)}
    >
      {children}
    </button>
  );
}

function RailItem({
  node,
  rail,
  onFolderClick,
}: {
  node: TreeNode;
  rail: ReturnType<typeof useRailTooltip>;
  onFolderClick: () => void;
}) {
  const pathname = usePathname();
  const label = nodeLabel(node);
  const isActive = node.type === "document" && pathname === `/dashboard/documents/${node.id}`;
  const cls = [
    "flex h-9 w-9 items-center justify-center rounded-lg transition-colors",
    isActive
      ? "bg-base-300 text-base-content ring-1 ring-primary/40"
      : "text-base-content/60 hover:bg-base-300/60 hover:text-base-content",
  ].join(" ");

  return (
    <li>
      {node.type === "document" ? (
        <IntentLink
          href={`/dashboard/documents/${node.id}`}
          aria-label={label}
          className={cls}
          {...rail.bind(label)}
        >
          <NodeIcon node={node} />
        </IntentLink>
      ) : (
        <button type="button" aria-label={`${label} (expandir menu)`} className={cls} onClick={onFolderClick} {...rail.bind(label)}>
          <NodeIcon node={node} />
        </button>
      )}
    </li>
  );
}

function TreeItem({
  node,
  depth,
  draggedItem,
  setDraggedItem,
  moveItem,
}: {
  node: TreeNode;
  depth: number;
  draggedItem: DraggedItem | null;
  setDraggedItem: (item: DraggedItem | null) => void;
  moveItem: (type: "folder" | "document", id: string, target: MoveTarget) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(
    node.type === "folder" ? node.name : node.title
  );
  const [, startTransition] = useTransition();
  const [dragOver, setDragOver] = useState(false);
  const { confirm, dialog: confirmDialog } = useToolConfirm();

  const isActive =
    node.type === "document" && pathname === `/dashboard/documents/${node.id}`;

  function currentLabel() {
    return node.type === "folder" ? node.name : node.title;
  }

  function commitRename() {
    setEditing(false);
    const value = draftName.trim();
    if (!value) {
      setDraftName(currentLabel());
      return;
    }
    startTransition(async () => {
      if (node.type === "folder") {
        unwrapAction(await renameFolder(node.id, value));
      } else {
        unwrapAction(await renameDocument(node.id, value));
      }
      router.refresh();
    });
  }

  async function handleDelete() {
    const ok = await confirm(
      node.type === "folder"
        ? {
            title: `Excluir a pasta “${node.name}”?`,
            message: "As páginas dentro dela voltam para a raiz. Isso não pode ser desfeito.",
            intent: "danger",
            confirmLabel: "Excluir pasta",
          }
        : {
            title: `Mover “${node.title || "Sem título"}” para a lixeira?`,
            message: "Ela fica na lixeira por 7 dias e pode ser restaurada. As subpáginas sobem um nível.",
            intent: "danger",
            confirmLabel: "Mover para a lixeira",
          },
    );
    if (!ok) return;
    startTransition(async () => {
      if (node.type === "folder") {
        unwrapAction(await deleteFolder(node.id));
      } else {
        unwrapAction(await deleteDocument(node.id));
      }
      if (isActive) router.push("/dashboard/documents");
      router.refresh();
    });
  }

  function handleNewSubfolder() {
    if (node.type !== "folder") return;
    setExpanded(true);
    startTransition(async () => {
      unwrapAction(await createFolder(node.id));
      router.refresh();
    });
  }

  function handleNewChildDocument() {
    setExpanded(true);
    startTransition(async () => {
      const created =
        node.type === "folder"
          ? unwrapAction(await createDocument(node.id, null))
          : unwrapAction(await createDocument(null, node.id));
      router.refresh();
      if (created) router.push(`/dashboard/documents/${created.id}`);
    });
  }

  return (
    <li className="w-full min-w-0 max-w-full">
      <div
        className={[
          "group relative flex h-7 w-full min-w-0 items-center rounded-md pr-1",
          "text-sm transition-colors",
          isActive
            ? "bg-base-content/[0.07] font-medium text-base-content"
            : "text-base-content/70 hover:bg-base-content/[0.05] hover:text-base-content",
        ].join(" ")}
        draggable
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", node.id);
          setDraggedItem({ type: node.type, id: node.id });
        }}
        onDragEnd={() => setDraggedItem(null)}
        onDragOver={(event) => {
          if (draggedItem?.id === node.id) return;
          // Pastas aceitam pastas e páginas; páginas só aceitam páginas (como subpágina).
          if (node.type === "document" && draggedItem?.type === "folder") return;
          event.preventDefault();
          event.stopPropagation();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setDragOver(false);
          if (!draggedItem) return;
          if (node.type === "folder") {
            moveItem(draggedItem.type, draggedItem.id, { folderId: node.id, parentPageId: null });
          } else if (draggedItem.type === "document") {
            moveItem("document", draggedItem.id, { parentPageId: node.id });
          }
        }}
        style={{
          paddingLeft: 4 + depth * 14,
          outline: dragOver ? "2px solid color-mix(in oklab, var(--color-primary) 45%, transparent)" : undefined,
        }}
      >
        {/* Ícone; com filhos, vira a seta de abrir/fechar ao passar o mouse (como no Notion). */}
        {node.children.length > 0 ? (
          <button
            type="button"
            aria-label={expanded ? `Recolher ${currentLabel()}` : `Expandir ${currentLabel()}`}
            aria-expanded={expanded}
            className="relative mr-1 flex size-6 shrink-0 items-center justify-center rounded text-base-content/50 hover:bg-base-content/10"
            onClick={() => setExpanded((v) => !v)}
          >
            <span className="flex items-center justify-center group-hover:invisible">
              <NodeIcon node={node} expanded={expanded} />
            </span>
            <ChevronRight
              size={14}
              strokeWidth={2}
              className={`invisible absolute transition-transform duration-150 group-hover:visible ${expanded ? "rotate-90" : ""}`}
            />
          </button>
        ) : (
          <span className="mr-1 flex size-6 shrink-0 items-center justify-center text-base-content/50">
            <NodeIcon node={node} expanded={expanded} />
          </span>
        )}

        {editing ? (
          <input aria-label="Novo nome"
            autoFocus
            className="input input-xs input-bordered h-6 min-h-0 flex-1 px-1.5 text-xs"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") {
                setEditing(false);
                setDraftName(currentLabel());
              }
            }}
          />
        ) : node.type === "document" ? (
          <IntentLink
            href={`/dashboard/documents/${node.id}`}
            className="min-w-0 flex-1 truncate py-1 text-[13px]"
            title={node.title}
          >
            {node.title}
          </IntentLink>
        ) : (
          <button
            type="button"
            className="min-w-0 flex-1 truncate py-1 text-left text-[13px]"
            title={node.name}
            onDoubleClick={() => setEditing(true)}
            onClick={() => setExpanded((v) => !v)}
          >
            {node.name}
          </button>
        )}

        <div className="ml-auto flex shrink-0 items-center opacity-100 transition-opacity focus-within:opacity-100 lg:opacity-0 lg:group-hover:opacity-100">
        <div
          className="dropdown dropdown-end"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            tabIndex={0}
            aria-label={`Ações para ${currentLabel()}`}
            className="btn btn-ghost btn-xs btn-square h-6 w-6 min-h-0 text-base-content/40 hover:bg-base-content/10 hover:text-base-content"
          >
            <MoreHorizontal size={14} />
          </button>

          <ul
            tabIndex={0}
            className="menu dropdown-content z-50 mt-1 w-48 rounded-lg border border-base-300 bg-base-100 p-1 shadow-xl"
          >
            <li>
              <button
                type="button"
                onClick={handleNewChildDocument}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <FilePlus size={14} />
                {node.type === "folder" ? "Nova página" : "Nova subpágina"}
              </button>
            </li>

            {node.type === "folder" && (
              <li>
                <button
                  type="button"
                  onClick={handleNewSubfolder}
                  onPointerDown={(event) => event.stopPropagation()}
                >
                  <FolderPlus size={14} />
                  Nova subpasta
                </button>
              </li>
            )}

            <li>
              <button
                type="button"
                onClick={() => openExportPages(node.id)}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <Download size={14} />
                Exportar…
              </button>
            </li>

            <div className="my-1 border-t border-base-300" />

            <li>
              <button
                type="button"
                onClick={() => setEditing(true)}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <Pencil size={14} />
                Renomear
              </button>
            </li>

            <li>
              <button
                type="button"
                className="text-error"
                onClick={handleDelete}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <Trash2 size={14} />
                {node.type === "folder" ? "Excluir" : "Mover para a lixeira"}
              </button>
            </li>
          </ul>
        </div>
        <button
          type="button"
          aria-label={node.type === "folder" ? `Nova página em ${currentLabel()}` : `Nova subpágina em ${currentLabel()}`}
          title={node.type === "folder" ? "Nova página aqui" : "Nova subpágina"}
          className="btn btn-ghost btn-xs btn-square h-6 w-6 min-h-0 text-base-content/40 hover:bg-base-content/10 hover:text-base-content"
          onClick={handleNewChildDocument}
        >
          <Plus size={14} />
        </button>
        </div>
      </div>
      {confirmDialog}

      {expanded && node.children.length > 0 && (
        // A indentação vem do paddingLeft da linha.
        <ul className="relative mt-px w-full min-w-0 space-y-px">
          {node.children.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              draggedItem={draggedItem}
              setDraggedItem={setDraggedItem}
              moveItem={moveItem}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

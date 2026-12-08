"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, FileText, Folder, FolderPlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import { folderColorStyles } from "@/features/stagebook/lib/folder-colors";
import { createFolder, deleteFolder, renameFolder } from "@/features/stagebook/documents/actions/documents";
import { IconButton, ToolButton, ToolEmpty, ToolInput, cn, kit, useToolConfirm } from "@/components/stage";
import { HeaderStat, PageHeader, PageShell } from "@/components/stage/platform/PageHeader";
import { FolderAppearanceMenu, type FolderAppearance } from "./folder-appearance-menu";

import type { FolderItem } from "@/features/stagebook/types/folders";

import { unwrapAction, type ActionResult } from "@/lib/action-result";

const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const appearanceTrigger = cn(kit.btn, kit.xs, kit.square, kit.ghost);

type RowHandlers = {
  editingId: string | null;
  draftName: string;
  setDraftName: (value: string) => void;
  onStartRename: (folder: FolderItem) => void;
  onSaveRename: (folder: FolderItem) => void;
  onCancelRename: () => void;
  onAdd: (parentId: string | null) => void;
  onDelete: (folder: FolderItem) => void;
  onAppearance: (id: string, next: FolderAppearance) => void;
  disabled: boolean;
};

export function FoldersView({ folders: serverFolders, headerAction }: { folders: FolderItem[]; headerAction?: ReactNode }) {
  const { addToast } = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { confirm, dialog: confirmDialog } = useToolConfirm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [query, setQuery] = useState("");
  // Personalizações aplicadas na hora (otimista) por cima dos dados do servidor.
  const [overrides, setOverrides] = useState<Record<string, FolderAppearance>>({});
  const folders = useMemo(
    () => serverFolders.map((f) => (overrides[f.id] ? { ...f, ...overrides[f.id] } : f)),
    [serverFolders, overrides],
  );

  const byParent = useMemo(() => {
    const map = new Map<string | null, FolderItem[]>();
    for (const folder of folders) {
      const list = map.get(folder.parentId) ?? [];
      list.push(folder);
      map.set(folder.parentId, list);
    }
    return map;
  }, [folders]);
  const childrenOf = (parentId: string | null) => byParent.get(parentId) ?? [];

  /** Páginas da pasta somadas às de todas as subpastas. */
  const totalDocs = (folder: FolderItem): number =>
    folder.documentCount + childrenOf(folder.id).reduce((sum, child) => sum + totalDocs(child), 0);

  const totalPages = folders.reduce((sum, f) => sum + f.documentCount, 0);
  const roots = childrenOf(null);

  const needle = norm(query.trim());
  const matches = needle ? folders.filter((f) => norm(f.name).includes(needle)) : [];
  const pathOf = (folder: FolderItem) => {
    const names: string[] = [];
    let parent = folders.find((f) => f.id === folder.parentId);
    while (parent) {
      names.unshift(parent.name);
      const next = parent.parentId;
      parent = folders.find((f) => f.id === next);
    }
    return names.join(" / ");
  };

  function changeAppearance(id: string, next: FolderAppearance) {
    setOverrides((prev) => ({ ...prev, [id]: next }));
  }

  function runFolderAction(action: () => Promise<ActionResult<unknown>>, success: string) {
    startTransition(async () => {
      try {
        unwrapAction(await action());
        addToast(success, "success");
        router.refresh();
      } catch (error) {
        addToast(error instanceof Error ? error.message : "Não foi possível atualizar a pasta.", "error");
      }
    });
  }

  function addFolder(parentId: string | null) {
    runFolderAction(() => createFolder(parentId), parentId ? "Subpasta criada." : "Pasta criada.");
  }

  function startRename(folder: FolderItem) {
    setEditingId(folder.id);
    setDraftName(folder.name);
  }

  function saveRename(folder: FolderItem) {
    const name = draftName.trim();
    setEditingId(null);
    if (!name || name === folder.name) return;
    runFolderAction(() => renameFolder(folder.id, name), "Pasta renomeada.");
  }

  async function removeFolder(folder: FolderItem) {
    const ok = await confirm({
      title: `Excluir a pasta “${folder.name}”?`,
      message:
        folder.documentCount > 0
          ? `As ${folder.documentCount} páginas dela voltam para a raiz do StageBook. Nada é apagado além da pasta.`
          : "As páginas que estiverem nela voltam para a raiz do StageBook.",
      intent: "danger",
      confirmLabel: "Excluir pasta",
    });
    if (!ok) return;
    runFolderAction(() => deleteFolder(folder.id), "Pasta excluída.");
  }

  const handlers: RowHandlers = {
    editingId,
    draftName,
    setDraftName,
    onStartRename: startRename,
    onSaveRename: saveRename,
    onCancelRename: () => setEditingId(null),
    onAdd: addFolder,
    onDelete: removeFolder,
    onAppearance: changeAppearance,
    disabled: isPending,
  };

  return (
    <PageShell width="xl">
      <PageHeader
        kicker="Organizar"
        title="Pastas"
        sticker="gear"
        description="Junte páginas do StageBook, testes do LabTest e diagramas do ThinkLab do mesmo assunto. Crie subpastas para cada etapa ou subsistema do robô."
        actions={
          <>
            {headerAction}
            <ToolButton variant="primary" size="md" icon={<Plus />} onClick={() => addFolder(null)} disabled={isPending}>
              Nova pasta
            </ToolButton>
          </>
        }
      >
        <div className="flex flex-wrap gap-3">
          <HeaderStat filled label={folders.length === 1 ? "pasta" : "pastas"} value={folders.length} />
          <HeaderStat label={roots.length === 1 ? "pasta na raiz" : "pastas na raiz"} value={roots.length} />
          <HeaderStat label={totalPages === 1 ? "página organizada" : "páginas organizadas"} value={totalPages} />
        </div>
      </PageHeader>

      {folders.length === 0 ? (
        <ToolEmpty
          icon={<Folder />}
          title="Nenhuma pasta criada"
          description="Comece por um assunto: “Robô”, “Projeto de inovação”, “Estratégia”…"
          action={
            <ToolButton variant="primary" icon={<FolderPlus />} onClick={() => addFolder(null)} disabled={isPending}>
              Criar a primeira pasta
            </ToolButton>
          }
          className="py-14"
        />
      ) : (
        <section className="space-y-4" aria-label="Pastas">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="stage-kicker text-base-content/45">
              / {needle ? `${matches.length} ${matches.length === 1 ? "resultado" : "resultados"}` : `${roots.length} na raiz`}
            </p>
            <ToolInput
              type="search"
              icon={<Search />}
              placeholder="Buscar pasta…"
              aria-label="Buscar pasta"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full sm:w-64"
            />
          </div>

          {needle ? (
            matches.length === 0 ? (
              <ToolEmpty icon={<Search />} title="Nenhuma pasta com esse nome" description="Tente outro termo." />
            ) : (
              <ul className="divide-y divide-base-300 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
                {matches.map((folder) => (
                  <li key={folder.id}>
                    <FolderLine folder={folder} path={pathOf(folder)} childrenCount={childrenOf(folder.id).length} {...handlers} />
                  </li>
                ))}
              </ul>
            )
          ) : (
            <ul className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
              {roots.map((folder) => (
                <FolderCard key={folder.id} folder={folder} childrenOf={childrenOf} totalDocs={totalDocs(folder)} {...handlers} />
              ))}
            </ul>
          )}
        </section>
      )}
      {confirmDialog}
    </PageShell>
  );
}

/* ------------------------------------------------------------------ */
/*  Card de pasta da raiz (com a árvore de subpastas)                   */
/* ------------------------------------------------------------------ */

function FolderCard({
  folder,
  childrenOf,
  totalDocs,
  ...h
}: RowHandlers & {
  folder: FolderItem;
  childrenOf: (parentId: string | null) => FolderItem[];
  totalDocs: number;
}) {
  const [expanded, setExpanded] = useState(true);
  const children = childrenOf(folder.id);
  const colored = folderColorStyles(folder.color);
  const editing = h.editingId === folder.id;

  return (
    <li className="group/card relative min-w-0 pt-2.5">
      {/* Aba da pasta */}
      <span
        aria-hidden
        className="absolute left-0 top-0 h-3 w-20 rounded-t-lg border border-b-0 border-base-300 bg-base-100 transition-colors group-hover/card:border-base-content/30"
        style={colored ? { ...colored.card, backgroundColor: colored.accent.backgroundColor } : undefined}
      />
      <div
        className="flex h-full flex-col rounded-tr-2xl rounded-br-2xl rounded-bl-2xl border border-base-300 bg-base-100 transition-all duration-200 group-hover/card:border-base-content/30 group-hover/card:shadow-[6px_6px_0_0_var(--stage-shadow)]"
        style={colored?.card}
      >
        <div className="flex items-start gap-3 p-4">
          <span
            className="stage-noise grid size-12 shrink-0 place-items-center rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm bg-primary/10 text-primary"
            style={colored?.tile}
          >
            {folder.icon ? <DocIcon value={folder.icon} size={24} /> : <Folder size={24} strokeWidth={1.7} />}
          </span>
          <div className="min-w-0 flex-1">
            {editing ? (
              <RenameInput folder={folder} {...h} />
            ) : (
              <Link
                href={`/dashboard/folders/${folder.id}`}
                className="block truncate text-base font-black leading-tight tracking-tight transition-colors hover:text-primary"
              >
                {folder.name}
              </Link>
            )}
            <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-base-content/55">
              <span className="inline-flex items-center gap-1">
                <FileText size={12} />
                {totalDocs} {totalDocs === 1 ? "página" : "páginas"}
              </span>
              {children.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Folder size={12} />
                  {children.length} {children.length === 1 ? "subpasta" : "subpastas"}
                </span>
              )}
            </p>
          </div>
          <FolderActions folder={folder} {...h} />
        </div>

        {children.length > 0 && (
          <div className="mt-auto border-t border-base-300 px-2 py-2">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
              className="flex w-full items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50 hover:bg-base-content/[0.05]"
            >
              <ChevronRight size={13} className={cn("transition-transform", expanded && "rotate-90")} />
              Subpastas
            </button>
            {expanded && (
              <ul className="mt-1 space-y-0.5">
                {children.map((child) => (
                  <SubfolderTree key={child.id} folder={child} depth={0} childrenOf={childrenOf} {...h} />
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function SubfolderTree({
  folder,
  depth,
  childrenOf,
  ...h
}: RowHandlers & { folder: FolderItem; depth: number; childrenOf: (parentId: string | null) => FolderItem[] }) {
  const children = childrenOf(folder.id);
  return (
    <li>
      <div style={{ paddingLeft: `${depth * 14}px` }}>
        <FolderLine folder={folder} childrenCount={children.length} compact {...h} />
      </div>
      {children.length > 0 && (
        <ul className="space-y-0.5">
          {children.map((child) => (
            <SubfolderTree key={child.id} folder={child} depth={depth + 1} childrenOf={childrenOf} {...h} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Linha de pasta: nas subpastas do card e nos resultados da busca. */
function FolderLine({
  folder,
  path,
  childrenCount,
  compact,
  ...h
}: RowHandlers & { folder: FolderItem; path?: string; childrenCount: number; compact?: boolean }) {
  const colored = folderColorStyles(folder.color);
  const editing = h.editingId === folder.id;
  return (
    <div className={cn("group/line flex items-center gap-2 rounded-md", compact ? "px-2 py-1 hover:bg-base-content/[0.04]" : "px-4 py-2.5 hover:bg-base-200/40")}>
      <span className="grid size-6 shrink-0 place-items-center rounded-md" style={colored?.tile}>
        {folder.icon ? (
          <DocIcon value={folder.icon} size={15} />
        ) : (
          <Folder size={15} strokeWidth={1.8} className="text-primary" style={colored ? { color: folder.color ?? undefined } : undefined} />
        )}
      </span>
      {editing ? (
        <RenameInput folder={folder} {...h} />
      ) : (
        <Link href={`/dashboard/folders/${folder.id}`} className="min-w-0 flex-1 truncate text-[13px] font-semibold transition-colors hover:text-primary">
          {path && <span className="font-normal text-base-content/45">{path} / </span>}
          {folder.name}
        </Link>
      )}
      {!editing && (
        <span
          className="shrink-0 font-mono text-[10px] text-base-content/45"
          title={`${folder.documentCount} ${folder.documentCount === 1 ? "página" : "páginas"}${childrenCount ? ` · ${childrenCount} ${childrenCount === 1 ? "subpasta" : "subpastas"}` : ""}`}
        >
          {folder.documentCount} pág.
        </span>
      )}
      <FolderActions folder={folder} hover {...h} />
    </div>
  );
}

function RenameInput({ folder, draftName, setDraftName, onSaveRename, onCancelRename }: RowHandlers & { folder: FolderItem }) {
  return (
    <ToolInput
      autoFocus
      value={draftName}
      maxLength={80}
      aria-label="Novo nome da pasta"
      onChange={(event) => setDraftName(event.target.value)}
      onBlur={() => onSaveRename(folder)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onSaveRename(folder);
        if (event.key === "Escape") onCancelRename();
      }}
      className="h-7 min-w-0 flex-1"
    />
  );
}

function FolderActions({
  folder,
  hover,
  onAdd,
  onStartRename,
  onDelete,
  onAppearance,
  disabled,
}: RowHandlers & { folder: FolderItem; hover?: boolean }) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-0.5 transition-opacity focus-within:opacity-100",
        hover ? "sm:opacity-0 sm:group-hover/line:opacity-100" : "sm:opacity-0 sm:group-hover/card:opacity-100",
      )}
    >
      <FolderAppearanceMenu
        folderId={folder.id}
        icon={folder.icon}
        color={folder.color}
        onChange={(next) => onAppearance(folder.id, next)}
        triggerClassName={appearanceTrigger}
      />
      <IconButton size="xs" label="Nova subpasta" icon={<FolderPlus />} onClick={() => onAdd(folder.id)} disabled={disabled} />
      <IconButton size="xs" label="Renomear pasta" icon={<Pencil />} onClick={() => onStartRename(folder)} disabled={disabled} />
      <IconButton size="xs" label={`Excluir ${folder.name}`} icon={<Trash2 />} className="hover:text-error" onClick={() => onDelete(folder)} disabled={disabled} />
    </div>
  );
}

"use client";

import { useAccountCapabilities } from "@/features/account/components/AccountAccess";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import {
  ArrowDownAZ,
  ArrowLeft,
  ArrowUpAZ,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  FilterX,
  CircleHelp,
  ClipboardCheck,
  FlaskConical,
  Folder,
  FolderPlus,
  LayoutGrid,
  List,
  Network,
  Plus,
  Search,
  Tag,
  X,
} from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import { TagChip } from "@/features/stagebook/components/labels/tag-chip";
import { folderColorStyles } from "@/features/stagebook/lib/folder-colors";
import type { TagDTO } from "@/features/stagebook/types/labels";
import { createDocument, createFolder } from "@/features/stagebook/documents/actions/documents";
import { IconButton, Segmented, ToolBadge, ToolButton, ToolEmpty, ToolInput, ToolMenu, cn, kit } from "@robostage/stageui";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { FolderAppearanceMenu, type FolderAppearance } from "./folder-appearance-menu";
import { ExplorerContentSkeleton } from "./explorer-skeleton";
import { PAGE_SIZE, type Crumb, type EntryKind, type ExplorerEntry } from "../lib/explorer-types";
import { useStoredView } from "../lib/use-stored-view";

import { unwrapAction } from "@/lib/action-result";
import { ToolCheckbox } from "@/components/kit";

type TypeFilter = "all" | Exclude<EntryKind, "folder">;
type SortKey = "name" | "updated";
type SortDir = "asc" | "desc";

const KIND_META: Record<EntryKind, { label: string; Icon: typeof Folder; tone: string }> = {
  folder: { label: "Pasta", Icon: Folder, tone: "bg-primary/10 text-primary" },
  document: { label: "Página", Icon: FileText, tone: "bg-base-200 text-base-content/65" },
  labtest: { label: "LabTest", Icon: FlaskConical, tone: "bg-info/10 text-info" },
  thinklab: { label: "ThinkLab", Icon: Network, tone: "bg-secondary/10 text-secondary" },
  exam: { label: "Prova", Icon: ClipboardCheck, tone: "bg-primary/10 text-primary" },
  question: { label: "Questão", Icon: CircleHelp, tone: "bg-secondary/10 text-secondary" },
};
const COUNT_LABEL: Record<EntryKind, [string, string]> = {
  folder: ["subpasta", "subpastas"],
  document: ["página", "páginas"],
  labtest: ["teste", "testes"],
  thinklab: ["diagrama", "diagramas"],
  exam: ["prova", "provas"],
  question: ["questão", "questões"],
};

/** Trigger do menu "Personalizar" no padrão do kit (o menu ainda é um dropdown daisyUI). */
const appearanceTrigger = {
  card: cn(kit.btn, kit.xs, kit.square, kit.ghost, "bg-base-100/80! backdrop-blur"),
  row: cn(kit.btn, kit.xs, kit.square, kit.ghost),
  header: cn(kit.btn, kit.sm),
};

function normalize(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

/** Janela compacta de páginas: 1 … 4 5 6 … 12 */
function pageWindow(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

export function FolderExplorer({
  folderId,
  folderName,
  folderIcon,
  folderColor,
  parentId,
  crumbs,
  entries: serverEntries,
  availableTags,
}: {
  folderId: string;
  folderName: string;
  folderIcon: string | null;
  folderColor: string | null;
  parentId: string | null;
  crumbs: Crumb[];
  entries: ExplorerEntry[];
  availableTags: TagDTO[];
}) {
  const caps = useAccountCapabilities();
  const router = useRouter();
  const { addToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [view, setView] = useStoredView();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<TypeFilter>("all");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const tagsRef = useRef<HTMLDetailsElement>(null);

  // Personalização otimista das subpastas (por cima dos dados do servidor).
  const [folderOverrides, setFolderOverrides] = useState<Record<string, FolderAppearance>>({});
  const entries = useMemo(
    () =>
      serverEntries.map((entry) =>
        entry.kind === "folder" && folderOverrides[entry.id] ? { ...entry, ...folderOverrides[entry.id] } : entry,
      ),
    [serverEntries, folderOverrides],
  );
  const changeSubfolder = (id: string, next: FolderAppearance) => setFolderOverrides((prev) => ({ ...prev, [id]: next }));

  // Aparência da pasta atual (otimista); volta a seguir o servidor quando ele reenvia.
  const [appearance, setAppearance] = useState({ icon: folderIcon, color: folderColor });
  const [serverAppearance, setServerAppearance] = useState({ icon: folderIcon, color: folderColor });
  if (serverAppearance.icon !== folderIcon || serverAppearance.color !== folderColor) {
    setServerAppearance({ icon: folderIcon, color: folderColor });
    setAppearance({ icon: folderIcon, color: folderColor });
  }
  const headerColor = folderColorStyles(appearance.color);

  const counts = useMemo(() => {
    const base = { all: entries.length, folder: 0, document: 0, labtest: 0, thinklab: 0, exam: 0, question: 0 };
    for (const entry of entries) base[entry.kind] += 1;
    return base;
  }, [entries]);

  const filtered = useMemo(() => {
    const needle = normalize(query.trim());
    const list = entries.filter((entry) => {
      if (type !== "all" && entry.kind !== type) return false;
      if (needle && !normalize(entry.name).includes(needle)) return false;
      if (selectedTags.length > 0) {
        // Pastas não têm tags: ficam de fora quando há filtro por tag.
        if (entry.kind === "folder") return false;
        const ids = new Set(entry.tags.map((t) => t.id));
        if (!selectedTags.some((id) => ids.has(id))) return false;
      }
      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      // Como em um explorador de arquivos: pastas sempre primeiro.
      if ((a.kind === "folder") !== (b.kind === "folder")) return a.kind === "folder" ? -1 : 1;
      if (sortKey === "updated") {
        const diff = new Date(a.updatedAt ?? 0).getTime() - new Date(b.updatedAt ?? 0).getTime();
        if (diff !== 0) return diff * dir;
      }
      return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }) * (sortKey === "name" ? dir : 1);
    });
  }, [entries, query, type, selectedTags, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const hasFilters = query !== "" || type !== "all" || selectedTags.length > 0;

  function clearFilters() {
    setQuery("");
    setType("all");
    setSelectedTags([]);
    setPage(1);
  }

  function toggleTag(tagId: string) {
    setSelectedTags((prev) => (prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]));
    setPage(1);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "updated" ? "desc" : "asc");
    }
    setPage(1);
  }

  function addSubfolder() {
    startTransition(async () => {
      try {
        unwrapAction(await createFolder(folderId));
        addToast("Subpasta criada.", "success");
        router.refresh();
      } catch (error) {
        addToast(error instanceof Error ? error.message : "Não foi possível criar a subpasta.", "error");
      }
    });
  }

  function addDocument() {
    startTransition(async () => {
      try {
        const created = unwrapAction(await createDocument(folderId));
        router.push(`/dashboard/documents/${created.id}`);
      } catch (error) {
        addToast(error instanceof Error ? error.message : "Não foi possível criar a página.", "error");
      }
    });
  }

  const SortIcon = sortDir === "asc" ? ArrowDownAZ : ArrowUpAZ;
  const backHref = parentId ? `/dashboard/folders/${parentId}` : "/dashboard/folders";
  const summary = (Object.keys(COUNT_LABEL) as EntryKind[])
    .filter((k) => counts[k] > 0)
    .map((k) => `${counts[k]} ${COUNT_LABEL[k][counts[k] === 1 ? 0 : 1]}`)
    .join(" · ");

  return (
    <PageShell width="xl" className="space-y-6">
      {/* Caminho: subir um nível + trilha */}
      <div className="flex items-center gap-2">
        <Link
          href={backHref}
          className={cn(kit.btn, kit.sm, kit.square)}
          title="Subir um nível"
          aria-label="Subir um nível"
        >
          <ArrowLeft size={16} />
        </Link>
        <nav aria-label="Caminho da pasta" className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
          <ol className="flex items-center gap-1 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.12em] text-base-content/50">
            <li>
              <Link href="/dashboard/folders" className="hover:text-primary">
                / Pastas
              </Link>
            </li>
            {crumbs.map((crumb) => (
              <li key={crumb.id} className="flex items-center gap-1">
                <ChevronRight size={12} className="opacity-50" />
                <Link href={`/dashboard/folders/${crumb.id}`} className="hover:text-primary">
                  {crumb.name}
                </Link>
              </li>
            ))}
            <li className="flex items-center gap-1">
              <ChevronRight size={12} className="opacity-50" />
              <span className="font-bold text-base-content" aria-current="page">
                {folderName}
              </span>
            </li>
          </ol>
        </nav>
      </div>

      {/* Cabeçalho da pasta: aba + ícone + nome + ações */}
      <header className="relative pt-2">
        <span
          aria-hidden
          className="absolute left-0 top-0 h-3 w-24 rounded-t-lg border border-b-0 border-base-300 bg-base-100"
          style={headerColor ? { ...headerColor.card, backgroundColor: headerColor.accent.backgroundColor } : undefined}
        />
        <div
          className="flex flex-col justify-between gap-4 rounded-tr-2xl rounded-br-2xl rounded-bl-2xl border border-base-300 bg-base-100 p-5 sm:flex-row sm:items-center"
          style={headerColor?.card}
        >
          <div className="flex min-w-0 items-center gap-4">
            <div
              className="stage-noise grid size-14 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-primary/10 text-primary"
              style={headerColor?.tile}
            >
              {appearance.icon ? <DocIcon value={appearance.icon} size={28} /> : <Folder size={28} strokeWidth={1.7} />}
            </div>
            <div className="min-w-0">
              <p className="stage-kicker text-base-content/45">/ Pasta</p>
              <h1 className="mt-1 break-words text-3xl font-black leading-[1.05] tracking-tight sm:text-4xl">{folderName}</h1>
              <p className="mt-1 text-sm text-base-content/55">{entries.length === 0 ? "Pasta vazia" : summary}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <FolderAppearanceMenu
              folderId={folderId}
              icon={appearance.icon}
              color={appearance.color}
              onChange={setAppearance}
              triggerClassName={appearanceTrigger.header}
              triggerLabel="Personalizar"
            />
            <ToolMenu
              align="end"
              icon={<Plus />}
              label="Novo"
              items={[
                { label: "Subpasta", icon: <FolderPlus />, onSelect: addSubfolder, disabled: isPending },
                { label: "Página", icon: <FileText />, onSelect: addDocument, disabled: isPending },
                "divider",
                ...(caps.labtest ? [{ label: "Teste do LabTest", icon: <FlaskConical />, onSelect: () => router.push(`/dashboard/labtest/new?folderId=${folderId}`) }] : []),
                { label: "Diagrama do ThinkLab", icon: <Network />, onSelect: () => router.push(`/dashboard/thinklab?folderId=${folderId}`) },
              ]}
            />
          </div>
        </div>
      </header>

      {/* Barra: busca, tipo, tags, ordenação, visualização */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <ToolInput
            type="search"
            icon={<Search />}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar nesta pasta…"
            aria-label="Buscar nesta pasta"
            className="w-full sm:w-64"
          />

          <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
            <Segmented<TypeFilter>
              label="Filtrar por tipo"
              className="whitespace-nowrap"
              value={type}
              onChange={(v) => {
                setType(v);
                setPage(1);
              }}
              options={[
                { value: "all", label: `Tudo · ${counts.all}` },
                { value: "document", label: `Páginas · ${counts.document}`, icon: <FileText /> },
                { value: "labtest", label: `LabTest · ${counts.labtest}`, icon: <FlaskConical /> },
                { value: "thinklab", label: `ThinkLab · ${counts.thinklab}`, icon: <Network /> },
                // Só aparecem na pasta que tem alguma.
                ...(counts.exam ? [{ value: "exam" as const, label: `Provas · ${counts.exam}`, icon: <ClipboardCheck /> }] : []),
                ...(counts.question ? [{ value: "question" as const, label: `Questões · ${counts.question}`, icon: <CircleHelp /> }] : []),
              ]}
            />
          </div>

          <details ref={tagsRef} className="relative">
            <summary
              className={cn(
                kit.btn,
                kit.sm,
                "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
                selectedTags.length > 0 && kit.soft,
                availableTags.length === 0 && "pointer-events-none opacity-40",
              )}
              aria-disabled={availableTags.length === 0}
              title={availableTags.length === 0 ? "Nenhuma tag em uso nesta pasta" : "Filtrar por tag"}
            >
              <Tag />
              Tags
              {selectedTags.length > 0 && <ToolBadge tone="primary">{selectedTags.length}</ToolBadge>}
              <ChevronDown className="size-3.5! opacity-60" />
            </summary>
            <div className="absolute left-0 top-full z-30 mt-1 max-h-72 w-64 overflow-y-auto rounded-lg border border-base-300 bg-base-100 p-2 shadow-xl">
              <p className="px-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
                Itens com qualquer uma destas tags
              </p>
              {availableTags.map((tag) => (
                <label key={tag.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 hover:bg-base-200/60">
                  <ToolCheckbox
                    size="xs"
                    checked={selectedTags.includes(tag.id)}
                    onChange={() => toggleTag(tag.id)}
                  />
                  <TagChip tag={tag} size="xs" />
                </label>
              ))}
            </div>
          </details>

          <div className="ml-auto flex items-center gap-2">
            <ToolMenu
              align="end"
              icon={<SortIcon />}
              label={sortKey === "name" ? (sortDir === "asc" ? "Nome A–Z" : "Nome Z–A") : sortDir === "desc" ? "Mais recentes" : "Mais antigos"}
              items={[
                { label: "Nome (A–Z / Z–A)", icon: <ArrowDownAZ />, onSelect: () => toggleSort("name") },
                { label: "Modificado (recentes / antigos)", icon: <Clock />, onSelect: () => toggleSort("updated") },
              ]}
            />
            <Segmented<"grid" | "list">
              label="Modo de visualização"
              value={view}
              onChange={setView}
              options={[
                { value: "grid", icon: <LayoutGrid />, title: "Grade" },
                { value: "list", icon: <List />, title: "Lista" },
              ]}
            />
          </div>
        </div>

        {selectedTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-base-content/50">Filtrando por:</span>
            {availableTags
              .filter((t) => selectedTags.includes(t.id))
              .map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  className="inline-flex items-center gap-1 rounded-full"
                  title="Remover filtro"
                  aria-label={`Remover filtro da tag ${tag.name}`}
                >
                  <TagChip tag={tag} size="xs" />
                  <X size={12} className="text-base-content/50" />
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Conteúdo */}
      {isPending ? (
        <ExplorerContentSkeleton view={view} count={Math.min(paginated.length || 6, PAGE_SIZE)} />
      ) : entries.length === 0 ? (
        <EmptyFolder folderId={folderId} onSubfolder={addSubfolder} onDocument={addDocument} />
      ) : filtered.length === 0 ? (
        <ToolEmpty
          icon={<Search />}
          title="Nada encontrado"
          description="Nenhum item corresponde à busca e aos filtros atuais."
          action={
            <ToolButton size="xs" icon={<FilterX />} onClick={clearFilters}>
              Limpar filtros
            </ToolButton>
          }
        />
      ) : view === "grid" ? (
        <GridView items={paginated} onAppearance={changeSubfolder} />
      ) : (
        <ListView items={paginated} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} onAppearance={changeSubfolder} />
      )}

      {/* Barra de status + paginação */}
      {entries.length > 0 && filtered.length > 0 && (
        <footer className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="stage-kicker text-base-content/45">
            /{" "}
            {filtered.length === entries.length
              ? `${filtered.length} ${filtered.length === 1 ? "item" : "itens"}`
              : `${filtered.length} de ${entries.length} itens`}
            {totalPages > 1 && ` · página ${currentPage} de ${totalPages}`}
            {hasFilters && (
              <button type="button" className="ml-2 normal-case tracking-normal text-primary hover:underline" onClick={clearFilters}>
                limpar filtros
              </button>
            )}
          </p>

          {filtered.length > PAGE_SIZE && (
            <nav className="flex items-center gap-1" aria-label="Paginação">
              <IconButton label="Página anterior" icon={<ChevronLeft />} onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1} />
              {pageWindow(currentPage, totalPages).map((p, i) =>
                p === "…" ? (
                  <span key={`gap-${i}`} className="px-1 text-xs text-base-content/40">
                    …
                  </span>
                ) : (
                  <ToolButton
                    key={p}
                    variant={p === currentPage ? "primary" : "ghost"}
                    className="min-w-8"
                    onClick={() => setPage(p)}
                    aria-current={p === currentPage ? "page" : undefined}
                  >
                    {p}
                  </ToolButton>
                ),
              )}
              <IconButton label="Próxima página" icon={<ChevronRight />} onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages} />
            </nav>
          )}
        </footer>
      )}
    </PageShell>
  );
}

function EntryIcon({ entry, size, box }: { entry: ExplorerEntry; size: number; box: string }) {
  const { Icon, tone } = KIND_META[entry.kind];
  const colored = entry.kind === "folder" ? folderColorStyles(entry.color) : null;
  return (
    <div className={cn("flex shrink-0 items-center justify-center", box, tone)} style={colored?.tile}>
      {entry.icon ? <DocIcon value={entry.icon} size={size} /> : <Icon size={size} strokeWidth={1.7} />}
    </div>
  );
}

function TagsInline({ tags, max = 3 }: { tags: TagDTO[]; max?: number }) {
  if (tags.length === 0) return null;
  const shown = tags.slice(0, max);
  const rest = tags.length - shown.length;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {shown.map((tag) => (
        <TagChip key={tag.id} tag={tag} size="xs" />
      ))}
      {rest > 0 && <span className="text-[10px] font-medium text-base-content/45">+{rest}</span>}
    </div>
  );
}

function SubfolderMenu({
  entry,
  onAppearance,
  triggerClassName,
}: {
  entry: ExplorerEntry;
  onAppearance: (id: string, next: FolderAppearance) => void;
  triggerClassName: string;
}) {
  return (
    <FolderAppearanceMenu
      folderId={entry.id}
      icon={entry.icon}
      color={entry.color ?? null}
      onChange={(next) => onAppearance(entry.id, next)}
      triggerClassName={triggerClassName}
    />
  );
}

function GridView({ items, onAppearance }: { items: ExplorerEntry[]; onAppearance: (id: string, next: FolderAppearance) => void }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {items.map((entry) => {
        const isFolder = entry.kind === "folder";
        const colored = isFolder ? folderColorStyles(entry.color) : null;
        return (
          <li key={`${entry.kind}-${entry.id}`} className={cn("group/item relative min-w-0", isFolder && "pt-2")}>
            {isFolder && (
              <span
                aria-hidden
                className="absolute left-0 top-0 h-2.5 w-14 rounded-t-md border border-b-0 border-base-300 bg-base-100 transition-colors group-hover/item:border-base-content/30"
                style={colored ? { ...colored.card, backgroundColor: colored.accent.backgroundColor } : undefined}
              />
            )}
            <Link
              href={entry.href}
              style={colored?.card}
              className={cn(
                "group relative flex h-full min-h-[96px] min-w-0 items-center gap-3 overflow-hidden border border-base-300 bg-base-100 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-base-content/30 hover:shadow-[5px_5px_0_0_var(--stage-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                isFolder ? "rounded-tr-xl rounded-br-xl rounded-bl-xl" : "rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm",
              )}
            >
              <EntryIcon entry={entry} size={entry.icon ? 22 : 23} box="size-12 rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <h2 className="truncate text-sm font-bold transition-colors group-hover:text-primary">{entry.name}</h2>
                <p className="flex items-center gap-1.5 text-xs text-base-content/50">
                  <span className="stage-label">{KIND_META[entry.kind].label}</span>
                  <span suppressHydrationWarning>· {formatDate(entry.updatedAt)}</span>
                </p>
                <TagsInline tags={entry.tags} max={2} />
              </div>
              <ChevronRight size={17} className="shrink-0 text-base-content/30 transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
            {isFolder && (
              // Fora do <Link> para não aninhar elementos interativos.
              <div className="absolute right-2 top-4 z-10 opacity-100 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-hover/item:opacity-100">
                <SubfolderMenu entry={entry} onAppearance={onAppearance} triggerClassName={appearanceTrigger.card} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function ListView({
  items,
  sortKey,
  sortDir,
  onSort,
  onAppearance,
}: {
  items: ExplorerEntry[];
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  onAppearance: (id: string, next: FolderAppearance) => void;
}) {
  const sortAttr = (key: SortKey) => (sortKey === key ? (sortDir === "asc" ? "ascending" : "descending") : "none");
  const arrow = (key: SortKey) => (sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : "");
  const th = "px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-base-content/55";

  return (
    // Sem overflow-hidden: o menu de personalizar abre para fora da tabela.
    <div className="rounded-tl-2xl rounded-br-2xl rounded-tr-md rounded-bl-md border border-base-300 bg-base-100">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-base-300 bg-base-200/40">
            <th className={cn(th, "rounded-tl-2xl")} aria-sort={sortAttr("name")}>
              <button type="button" className="font-semibold uppercase hover:text-base-content" onClick={() => onSort("name")}>
                Nome{arrow("name")}
              </button>
            </th>
            <th className={cn(th, "hidden md:table-cell")}>Tipo</th>
            <th className={cn(th, "hidden lg:table-cell")}>Tags</th>
            <th className={cn(th, "hidden sm:table-cell")} aria-sort={sortAttr("updated")}>
              <button type="button" className="font-semibold uppercase hover:text-base-content" onClick={() => onSort("updated")}>
                Modificado{arrow("updated")}
              </button>
            </th>
            <th className="w-20 rounded-tr-md" aria-hidden="true" />
          </tr>
        </thead>
        <tbody className="divide-y divide-base-300">
          {items.map((entry) => (
            <tr
              key={`${entry.kind}-${entry.id}`}
              className="group hover:bg-base-200/40"
              style={entry.kind === "folder" && entry.color ? { backgroundColor: folderColorStyles(entry.color)?.card.backgroundColor } : undefined}
            >
              <td className="w-full max-w-0 px-4 py-2 md:w-auto md:max-w-none">
                <Link
                  href={entry.href}
                  className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <EntryIcon entry={entry} size={entry.icon ? 16 : 17} box="size-8 rounded-tl-md rounded-br-md rounded-tr-sm rounded-bl-sm" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold transition-colors group-hover:text-primary">{entry.name}</span>
                    <span className="block text-[11px] text-base-content/45 md:hidden">{KIND_META[entry.kind].label}</span>
                  </span>
                </Link>
              </td>
              <td className="hidden px-4 py-2 md:table-cell">
                <ToolBadge>{KIND_META[entry.kind].label}</ToolBadge>
              </td>
              <td className="hidden px-4 py-2 lg:table-cell">
                <TagsInline tags={entry.tags} max={3} />
              </td>
              <td className="hidden whitespace-nowrap px-4 py-2 text-xs text-base-content/60 sm:table-cell" suppressHydrationWarning>
                {formatDate(entry.updatedAt)}
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-right">
                {entry.kind === "folder" && <SubfolderMenu entry={entry} onAppearance={onAppearance} triggerClassName={appearanceTrigger.row} />}
                <ChevronRight size={16} className="ml-1 inline text-base-content/30 transition-colors group-hover:text-primary" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmptyFolder({ folderId, onSubfolder, onDocument }: { folderId: string; onSubfolder: () => void; onDocument: () => void }) {
  const caps = useAccountCapabilities();
  const link = cn(kit.btn, kit.sm);
  return (
    <div className="flex min-h-64 flex-col items-center justify-center rounded-tl-[26px] rounded-br-[26px] border border-dashed border-base-300 px-6 py-12 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-tl-xl rounded-br-xl bg-base-200 text-base-content/45">
        <Folder size={27} strokeWidth={1.5} />
      </div>
      <h2 className="text-lg font-black tracking-tight">Nada por aqui ainda</h2>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-base-content/55">
        {`Uma pasta junta páginas${caps.labtest ? ", testes do LabTest" : ""} e diagramas do ThinkLab sobre o mesmo assunto.`}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <ToolButton variant="primary" icon={<FileText />} onClick={onDocument}>
          Nova página
        </ToolButton>
        <ToolButton icon={<FolderPlus />} onClick={onSubfolder}>
          Nova subpasta
        </ToolButton>
        {caps.labtest && (
          <Link href={`/dashboard/labtest/new?folderId=${folderId}`} className={link}>
            <FlaskConical /> Novo teste
          </Link>
        )}
        <Link href={`/dashboard/thinklab?folderId=${folderId}`} className={link}>
          <Network /> Novo diagrama
        </Link>
      </div>
    </div>
  );
}

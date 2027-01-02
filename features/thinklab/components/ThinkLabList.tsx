"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CopyPlus, Grid2X2, LayoutTemplate, List, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Field, Input, Textarea } from "@robostage/stageui/core/Form";
import { IconButton, InlineAlert, Segmented, ToolButton, ToolDialog, ToolInput, ToolMenu, useToolConfirm } from "@robostage/stageui/tool/Tool";
import { useToast } from "@/components/providers/ToastContext";
import { ToolSpinner } from "@/components/kit";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";
import { MilestoneChip } from "@/features/stagebook/components/labels/milestone-chip";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import { TagList } from "@/features/stagebook/components/labels/tag-chip";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import { deleteThinkLabAction, duplicateThinkLab, updateThinkLabDetails } from "../actions/thinklab";
import type { LeagueKey } from "../types";
import { TEMPLATES } from "../lib/templates";
import type { BoardPreviewData } from "../types";
import { BoardPreview } from "./BoardPreview";
import { TemplateGrid } from "./TemplateGrid";
import { ICON_MENU, Mini } from "./bits";
import "../thinklab.css";

export type ThinkLabListItem = {
  id: string;
  name: string;
  description: string | null;
  board: BoardPreviewData;
  updatedAt: string;
  tags: TagDTO[];
  milestone: MilestoneDTO | null;
};

type Sort = "recent" | "name";
type View = "grid" | "list";

const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" });
/** Os três mais usados ficam à mão; o resto abre em "Todos os modelos". */
const QUICK = ["fluxo", "grafico", "robo"];

/** Quadros do espaço: começar um novo em cima, os que já existem embaixo. */
export function ThinkLabList({ items, leagues, onCreate, openTemplates = false }: { items: ThinkLabListItem[]; leagues: LeagueKey[]; onCreate: (template: string | null) => Promise<void>; openTemplates?: boolean }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [view, setView] = useState<View>("grid");
  const [editing, setEditing] = useState<ThinkLabListItem | null>(null);
  const [templates, setTemplates] = useState(openTemplates);
  const [creating, startCreate] = useTransition();
  const [, startWork] = useTransition();
  const { confirm, dialog } = useToolConfirm();
  const search = useRef<HTMLInputElement>(null);
  const quick = useMemo(() => QUICK.map((id) => TEMPLATES.find((t) => t.id === id)!).map((t) => ({ ...t, items: t.build().items })), []);

  const create = (template: string | null) => !creating && startCreate(() => onCreate(template));
  useHotkey("/", () => search.current?.focus(), { enabled: items.length > 3 });
  useHotkey("n", () => create(null));

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((t) => !q || [t.name, t.description ?? "", ...t.tags.map((g) => g.name)].some((s) => s.toLowerCase().includes(q)));
    return list.sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name, "pt-BR") : b.updatedAt.localeCompare(a.updatedAt)));
  }, [items, query, sort]);

  const remove = async (t: ThinkLabListItem) => {
    if (!(await confirm({ title: `Excluir “${t.name}”?`, message: "O quadro some daqui, das páginas e dos projetos em que aparece. Não dá para desfazer.", confirmLabel: "Excluir quadro", intent: "danger" }))) return;
    startWork(async () => {
      const r = await deleteThinkLabAction(t.id);
      if (!r.ok) addToast(r.error, "error");
      else router.refresh();
    });
  };
  const copy = (t: ThinkLabListItem) =>
    startWork(async () => {
      const r = await duplicateThinkLab(t.id);
      if (!r.ok) addToast(r.error, "error");
      else router.refresh();
    });

  const menu = (t: ThinkLabListItem) => (
    <ToolMenu
      label={<MoreHorizontal className="size-4" />}
      title={`Opções de ${t.name}`}
      align="end"
      className={ICON_MENU}
      items={[
        { label: "Nome, tags e meta", icon: <Pencil />, onSelect: () => setEditing(t) },
        { label: "Duplicar", icon: <CopyPlus />, onSelect: () => copy(t) },
        "divider",
        { label: "Excluir", icon: <Trash2 />, danger: true, onSelect: () => void remove(t) },
      ]}
    />
  );

  const starter = "group flex min-w-0 flex-col overflow-hidden rounded-lg border border-base-300 bg-base-100 text-left hover:border-base-content/50 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60";

  return (
    <div className="thinklab space-y-8">
      <section aria-labelledby="thinklab-new">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2 id="thinklab-new" className="text-[15px] font-bold">
            Novo quadro
          </h2>
          <ToolButton variant="ghost" icon={<LayoutTemplate />} onClick={() => setTemplates(true)}>
            Todos os modelos
          </ToolButton>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <button type="button" disabled={creating} onClick={() => create(null)} className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-tl-2xl rounded-br-2xl rounded-tr-sm rounded-bl-sm bg-primary text-primary-content hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60">
            {creating ? <ToolSpinner size="md" /> : <Plus aria-hidden className="size-6" />}
            <span className="text-[14px] font-bold">Em branco</span>
          </button>
          {quick.map((t) => (
            <button key={t.id} type="button" disabled={creating} onClick={() => create(t.id)} className={starter}>
              <Mini crop items={t.items} padding={26} className="h-24 w-full p-1.5" />
              <span className="block w-full border-t border-base-300 px-3 py-2">
                <span className="block text-[13px] font-bold">{t.name}</span>
                <span className="block truncate text-xs text-base-content/70">{t.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {items.length > 0 && (
        <section aria-labelledby="thinklab-all" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="thinklab-all" className="mr-auto text-[15px] font-bold">
              Seus quadros <span className="font-normal tabular-nums text-base-content/70">{items.length}</span>
            </h2>
            {items.length > 3 && (
              <>
                <ToolInput
                  ref={search}
                  icon={<Search />}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar"
                  aria-label="Buscar quadros por nome, descrição ou tag"
                  className="w-full sm:w-56"
                  suffix={query && <IconButton size="xs" variant="ghost" label="Limpar busca" icon={<X />} onClick={() => setQuery("")} />}
                />
                <Segmented
                  label="Ordenar"
                  value={sort}
                  onChange={setSort}
                  options={[
                    { value: "recent", label: "Recentes" },
                    { value: "name", label: "A–Z" },
                  ]}
                />
              </>
            )}
            <Segmented
              label="Visualização"
              value={view}
              onChange={setView}
              options={[
                { value: "grid", icon: <Grid2X2 />, title: "Grade" },
                { value: "list", icon: <List />, title: "Lista" },
              ]}
            />
          </div>

          {!shown.length ? (
            <p role="status" className="py-10 text-center text-[13px] text-base-content/70">
              Nenhum quadro com “{query}”.{" "}
              <ToolButton size="xs" variant="ghost" onClick={() => setQuery("")}>
                Limpar busca
              </ToolButton>
            </p>
          ) : view === "grid" ? (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((t) => (
                <li key={t.id} className="flex flex-col rounded-lg border border-base-300 bg-base-100 focus-within:border-base-content/40 hover:border-base-content/40">
                  <Link href={`/dashboard/thinklab/${t.id}`} tabIndex={-1} aria-hidden className="block overflow-hidden rounded-t-lg border-b border-base-300">
                    <BoardPreview decorative board={t.board} name={t.name} className="aspect-video w-full" />
                  </Link>
                  <div className="flex flex-1 items-start gap-1 py-2 pl-3 pr-1.5">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[14px] font-bold">
                        <Link href={`/dashboard/thinklab/${t.id}`} className="rounded-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                          {t.name}
                        </Link>
                      </h3>
                      <p className="truncate text-xs text-base-content/70">{t.description || dateFmt.format(new Date(t.updatedAt))}</p>
                      {(t.milestone || t.tags.length > 0) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {t.milestone && <MilestoneChip milestone={t.milestone} size="xs" />}
                          <TagList tags={t.tags} />
                        </div>
                      )}
                    </div>
                    {menu(t)}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-base-300 rounded-lg border border-base-300 bg-base-100">
              {shown.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2 pl-3 pr-1.5">
                  <BoardPreview decorative board={t.board} name={t.name} className="h-11 w-18 shrink-0 rounded-md border border-base-300" />
                  <Link href={`/dashboard/thinklab/${t.id}`} className="min-w-0 flex-1 truncate text-[13px] font-semibold hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
                    {t.name}
                  </Link>
                  <span className="hidden items-center gap-1.5 md:flex">
                    {t.milestone && <MilestoneChip milestone={t.milestone} size="xs" />}
                    <TagList tags={t.tags} />
                  </span>
                  <span className="hidden text-xs tabular-nums text-base-content/70 sm:block">{dateFmt.format(new Date(t.updatedAt))}</span>
                  {menu(t)}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {templates && (
        <ToolDialog open size="xl" title="Modelos" onClose={() => setTemplates(false)}>
          <TemplateGrid leagues={leagues} className="py-1 lg:grid-cols-4" onPick={(id) => create(id)} />
        </ToolDialog>
      )}
      {editing && <EditDialog key={editing.id} item={editing} onClose={() => setEditing(null)} />}
      {dialog}
    </div>
  );
}

function EditDialog({ item, onClose }: { item: ThinkLabListItem; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const r = await updateThinkLabDetails(item.id, { name, description });
      if (!r.ok) return setError(r.error);
      onClose();
      router.refresh();
    });

  return (
    <ToolDialog
      open
      onClose={() => !pending && onClose()}
      size="md"
      title="Dados do quadro"
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose} disabled={pending}>
            Cancelar
          </ToolButton>
          <ToolButton variant="primary" onClick={save} disabled={pending || !name.trim()} icon={pending ? <ToolSpinner size="xs" /> : undefined}>
            Salvar
          </ToolButton>
        </>
      }
    >
      <form
        className="space-y-4 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && !pending) save();
        }}
      >
        <Field label="Nome">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required autoFocus autoComplete="off" />
        </Field>
        <Field label="Descrição (opcional)">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={3} placeholder="Para que serve este quadro" className="resize-y" />
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-base-content/80">Tags e meta</p>
          <ResourceLabels kind="thinklab" resourceId={item.id} initialTags={item.tags} initialMilestone={item.milestone} />
        </div>
        {error && <InlineAlert type="error">{error}</InlineAlert>}
        <button type="submit" hidden />
      </form>
    </ToolDialog>
  );
}

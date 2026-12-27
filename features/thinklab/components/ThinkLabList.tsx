"use client";

import { useMemo, useRef, useState, useTransition, type ComponentProps } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, FlaskConical, Grid2X2, List, MoreHorizontal, Pencil, Plus, Search, Shapes, Trash2, X } from "lucide-react";
import { Field, Input, Textarea } from "@robostage/stageui/core/Form";
import { Kbd } from "@robostage/stageui/core/Typography";
import {
  InlineAlert,
  PlainCard,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolDialog,
  ToolEmpty,
  ToolInput,
  ToolMenu,
  useToolConfirm,
} from "@robostage/stageui/tool/Tool";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import { TagList } from "@/features/stagebook/components/labels/tag-chip";
import { MilestoneChip } from "@/features/stagebook/components/labels/milestone-chip";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import { deleteThinkLabAction, updateThinkLabDetails } from "@/features/thinklab/actions/thinklab";
import { ThinkLabThumbnail } from "./ThinkLabThumbnail";
import { ToolSpinner } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { unwrapAction } from "@/lib/action-result";

type Elements = ComponentProps<typeof ThinkLabThumbnail>["elements"];

export type ThinkLabListItem = {
  id: string;
  name: string;
  description: string | null;
  elements: Elements;
  updatedAt: string | null;
  tags: TagDTO[];
  milestone: MilestoneDTO | null;
};

type Sort = "recent" | "name" | "size";
type View = "grid" | "list";

const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
const fmtDate = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : "—");
const rise = (i: number) => ({ animationDelay: `${Math.min(i * 40, 360)}ms` });

/** Lista de quadros do ThinkLab: busca, ordenação, grade/lista e edição rápida. */
export function ThinkLabList({ items, onCreate }: { items: ThinkLabListItem[]; onCreate: () => Promise<void> }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [view, setView] = useState<View>("grid");
  const [editing, setEditing] = useState<ThinkLabListItem | null>(null);
  const [creating, startCreate] = useTransition();
  const [, startDelete] = useTransition();
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const search = useRef<HTMLInputElement>(null);

  useHotkey("/", () => search.current?.focus(), { enabled: items.length > 0 });
  useHotkey("n", () => startCreate(onCreate), { enabled: !creating });

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter((t) =>
          [t.name, t.description ?? "", ...t.tags.map((g) => g.name)].some((s) => s.toLowerCase().includes(q)),
        )
      : [...items];
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    else if (sort === "size") list.sort((a, b) => b.elements.length - a.elements.length);
    else list.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
    return list;
  }, [items, query, sort]);

  const remove = async (t: ThinkLabListItem) => {
    const ok = await confirm({
      title: `Excluir “${t.name}”?`,
      message: "O quadro e todos os elementos serão apagados. Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir quadro",
      intent: "danger",
    });
    if (!ok) return;
    startDelete(async () => {
      const result = await deleteThinkLabAction(t.id);
      if (!result.ok) addToast(result.error, "error");
      router.refresh();
    });
  };

  const totalElements = items.reduce((n, t) => n + t.elements.length, 0);

  const createButton = (label: string) => (
    <ToolButton
      variant="primary"
      icon={creating ? <ToolSpinner size="xs" /> : <Plus />}
      disabled={creating}
      onClick={() => startCreate(onCreate)}
    >
      {label}
    </ToolButton>
  );

  if (items.length === 0) {
    return (
      <ToolEmpty
        className="min-h-72 justify-center motion-safe:animate-rise"
        icon={<FlaskConical />}
        title="Nenhum quadro criado"
        description="Crie seu primeiro quadro para organizar ideias, diagramas e evidências do seu projeto."
        action={createButton("Criar primeiro quadro")}
      />
    );
  }

  const actions = (t: ThinkLabListItem) => (
    <ToolMenu
      label={<><MoreHorizontal className="size-4" /><span className="sr-only">Mais ações</span></>}
      align="end"
      className="[&>button>svg:last-child]:hidden [&>button]:size-8 [&>button]:px-0"
      items={[
        { label: "Abrir quadro", icon: <ArrowUpRight />, onSelect: () => router.push(`/dashboard/thinklab/${t.id}`) },
        { label: "Editar dados", icon: <Pencil />, onSelect: () => setEditing(t) },
        "divider",
        { label: "Excluir", icon: <Trash2 />, danger: true, onSelect: () => void remove(t) },
      ]}
    />
  );

  return (
    <section className="space-y-4">
      {/* Barra de ferramentas */}
      <div className="flex flex-wrap items-center gap-2 motion-safe:animate-rise">
        <ToolInput
          ref={search}
          icon={<Search />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nome, descrição ou tag"
          aria-label="Buscar quadros"
          className="h-9 w-full sm:w-80"
          suffix={
            query ? (
              <button type="button" onClick={() => setQuery("")} aria-label="Limpar busca" className="grid place-items-center hover:text-base-content">
                <X className="size-3.5" />
              </button>
            ) : (
              <Kbd>/</Kbd>
            )
          }
        />
        <Segmented
          label="Ordenar"
          value={sort}
          onChange={setSort}
          options={[
            { value: "recent", label: "Recentes" },
            { value: "name", label: "Nome" },
            { value: "size", label: "Maiores" },
          ]}
        />
        <span className="hidden text-xs text-base-content/55 md:inline">
          {items.length} {items.length === 1 ? "quadro" : "quadros"} · {totalElements} elementos
        </span>
        <div className="ml-auto flex items-center gap-2">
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
      </div>

      {shown.length === 0 ? (
        <ToolEmpty
          icon={<Search />}
          title="Nada encontrado"
          description={`Nenhum quadro corresponde a “${query}”.`}
          action={
            <ToolButton size="xs" onClick={() => setQuery("")}>
              Limpar busca
            </ToolButton>
          }
        />
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((t, i) => (
            <div key={t.id} className="motion-safe:animate-rise" style={rise(i)}>
              <PlainCard
                className="h-full"
                media={
                  <Link href={`/dashboard/thinklab/${t.id}`} aria-label={`Abrir ${t.name}`} className="block aspect-video overflow-hidden bg-base-200/40">
                    <ThinkLabThumbnail elements={t.elements} name={t.name} className="h-full w-full" />
                  </Link>
                }
                title={
                  <Link href={`/dashboard/thinklab/${t.id}`} className="hover:text-primary">
                    {t.name}
                  </Link>
                }
                actions={actions(t)}
                description={t.description?.trim() || "Nenhuma descrição adicionada."}
                meta={
                  <span className="flex flex-wrap items-center gap-1.5">
                    <ToolBadge>
                      <Shapes className="size-3" /> {t.elements.length}
                    </ToolBadge>
                    {t.milestone && <MilestoneChip milestone={t.milestone} size="xs" />}
                    <TagList tags={t.tags} />
                    <span className="ml-auto text-[11px] text-base-content/50">{fmtDate(t.updatedAt)}</span>
                  </span>
                }
              />
            </div>
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-base-300 overflow-hidden rounded-lg border border-base-300 bg-base-100">
          {shown.map((t, i) => (
            <li key={t.id} className="flex items-center gap-3 px-3 py-2.5 motion-safe:animate-rise" style={rise(i)}>
              <Link
                href={`/dashboard/thinklab/${t.id}`}
                aria-label={`Abrir ${t.name}`}
                className="block h-12 w-20 shrink-0 overflow-hidden rounded-md border border-base-300 bg-base-200/40"
              >
                <ThinkLabThumbnail elements={t.elements} name={t.name} className="h-full w-full" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/dashboard/thinklab/${t.id}`} className="block truncate text-[13px] font-semibold hover:text-primary">
                  {t.name}
                </Link>
                <p className="truncate text-xs text-base-content/55">{t.description?.trim() || "Nenhuma descrição adicionada."}</p>
              </div>
              <div className="hidden items-center gap-1.5 md:flex">
                {t.milestone && <MilestoneChip milestone={t.milestone} size="xs" />}
                <TagList tags={t.tags} />
              </div>
              <ToolBadge>
                <Shapes className="size-3" /> {t.elements.length}
              </ToolBadge>
              <span className="hidden w-24 text-right text-xs text-base-content/50 sm:block">{fmtDate(t.updatedAt)}</span>
              {actions(t)}
            </li>
          ))}
        </ul>
      )}

      {editing && <EditDialog key={editing.id} item={editing} onClose={() => setEditing(null)} />}
      {dialog}
    </section>
  );
}

function EditDialog({ item, onClose }: { item: ThinkLabListItem; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () => {
    if (!name.trim()) return setError("O nome do quadro é obrigatório.");
    setError(null);
    const data = new FormData();
    data.set("name", name);
    data.set("description", description);
    start(async () => {
      try {
        unwrapAction(await updateThinkLabDetails(item.id, data));
        onClose();
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível salvar o quadro.");
      }
    });
  };

  return (
    <ToolDialog
      open
      onClose={() => !pending && onClose()}
      size="md"
      title="Editar quadro"
      description="Os diagramas e elementos do quadro são preservados."
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose} disabled={pending}>
            Cancelar
          </ToolButton>
          <ToolButton variant="primary" onClick={save} disabled={pending || !name.trim()} icon={pending ? <ToolSpinner size="xs" /> : undefined}>
            Salvar alterações
          </ToolButton>
        </>
      }
    >
      <form
        className="space-y-4 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field label="Nome do quadro" hint={`${name.length}/100`}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required autoFocus autoComplete="off" placeholder="Nome do quadro" />
        </Field>
        <Field label="Descrição (opcional)" hint={`${description.length}/1000`}>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="Descreva o objetivo deste quadro…"
            className="min-h-28 resize-y leading-relaxed"
          />
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-base-content/80">Tags e milestone</p>
          <ResourceLabels kind="thinklab" resourceId={item.id} initialTags={item.tags} initialMilestone={item.milestone} />
        </div>
        {error && <InlineAlert type="error">{error}</InlineAlert>}
        <button type="submit" hidden />
      </form>
    </ToolDialog>
  );
}


"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ArrowDownAZ, CalendarClock, Check, Copy, Flag, GitMerge, List as ListIcon, Pencil, Plus, RotateCcw, Search, Tags as TagsIcon, Trash2, TrendingUp, Waypoints } from "lucide-react";
import { IconButton, InlineAlert, Segmented, ToolButton, ToolInput, ToolSelect, ToolTabs, cn, useToolConfirm } from "@robostage/stageui";
import { ToolCheckbox } from "@/components/kit";
import { createTag, deleteTag, deleteTags, listTagsWithUsage, mergeTags, updateTag } from "@/features/stagebook/actions/tags";
import { createMilestone, deleteMilestone, listMilestonesWithUsage, setMilestoneCompleted, updateMilestone } from "@/features/stagebook/actions/milestones";
import { resolveLabelColor } from "@/features/stagebook/lib/label-colors";
import { similarTags, usageText, type MilestoneWithUsage, type TagWithUsage } from "@/features/stagebook/types/labels";
import { addDays, dayKey, dueDay } from "@/lib/day";
import { unwrapAction } from "@/lib/action-result";
import { DueBadge, GoalMeter } from "./goal-progress";
import { GoalTimeline } from "./goal-timeline";
import { EMPTY_LABEL, LabelForm, norm, type LabelDraft } from "./label-form";
import { TagChip } from "./tag-chip";

type Tab = "tags" | "milestones";

/**
 * Tags e metas do espaço. É a mesma lista de todas as ferramentas. Cada nome
 * abre a página com tudo o que leva aquela tag ou meta.
 */
export function LabelsManager({
  initialTags,
  initialMilestones,
  canDelete,
  initialTab = "tags",
  startCreating = false,
  embedded = false,
}: {
  initialTags: TagWithUsage[];
  initialMilestones: MilestoneWithUsage[];
  initialTab?: Tab;
  /** Abre com o formulário à vista ("Criar" → "Nova meta"). */
  startCreating?: boolean;
  /** Dentro de uma janela, em outra ferramenta. */
  embedded?: boolean;
  /** Em equipes, metas, exclusão e junção são de técnico e mentor. */
  canDelete: boolean;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [tags, setTags] = useState(initialTags);
  const [milestones, setMilestones] = useState(initialMilestones);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(startCreating);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { confirm, dialog } = useToolConfirm();
  const isTags = tab === "tags";
  const q = norm(search.trim());

  const run = (fn: () => Promise<void>) => {
    setError(null);
    startTransition(async () => {
      try {
        await fn();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Algo deu errado.");
      }
    });
  };
  const reloadTags = async () => setTags(await listTagsWithUsage());
  const reloadGoals = async () => setMilestones(await listMilestonesWithUsage());
  const names = useMemo(() => new Set((isTags ? tags : milestones).map((x) => norm(x.name.trim()))), [isTags, tags, milestones]);

  const create = (draft: LabelDraft, reset: () => void) =>
    run(async () => {
      if (isTags) {
        unwrapAction(await createTag(draft.name.trim(), draft.color));
        await reloadTags();
      } else {
        unwrapAction(await createMilestone(toInput(draft)));
        await reloadGoals();
        setCreating(false);
      }
      reset();
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <ToolTabs<Tab>
          className="min-w-56 flex-1"
          value={tab}
          onChange={(t) => {
            setTab(t);
            setCreating(false);
            setError(null);
          }}
          tabs={[
            { value: "tags", label: <><TagsIcon size={14} /> Tags</>, count: tags.length },
            { value: "milestones", label: <><Flag size={14} /> Metas</>, count: milestones.length },
          ]}
        />
        <ToolInput icon={<Search />} type="search" placeholder={isTags ? "Buscar tag" : "Buscar meta"} aria-label={isTags ? "Buscar tag" : "Buscar meta"} value={search} onChange={(e) => setSearch(e.target.value)} className="w-full sm:w-56" />
        {(isTags || canDelete) && (
          <ToolButton variant="primary" icon={<Plus />} aria-expanded={creating} onClick={() => setCreating((c) => !c)}>
            {isTags ? "Nova tag" : "Nova meta"}
          </ToolButton>
        )}
      </div>

      <p className="max-w-2xl text-sm text-base-content/80">
        {isTags
          ? "A tag diz do que o item trata. Um item pode ter várias."
          : canDelete
            ? "A meta diz para onde o item leva e até quando. Cada item aponta para uma só. O progresso soma os critérios e as tarefas."
            : "Só técnicos e mentores criam e editam metas. Você pode ligar itens a elas e marcar os critérios."}
      </p>

      {creating && (
        <section aria-label={isTags ? "Nova tag" : "Nova meta"} className="rounded-xl border border-base-300 p-4">
          <LabelForm key={tab} kind={tab} initial={EMPTY_LABEL} submitLabel={isTags ? "Criar tag" : "Criar meta"} existingNames={names} onSubmit={create} onCancel={() => setCreating(false)} />
        </section>
      )}
      {error && (
        <InlineAlert type="error" onClose={() => setError(null)}>
          {error}
        </InlineAlert>
      )}

      {isTags ? (
        <TagList {...{ tags, q, canDelete, pending, run, confirm, embedded }} names={names} reload={reloadTags} />
      ) : (
        <GoalList {...{ milestones, q, pending, run, confirm, embedded }} canManage={canDelete} names={names} reload={reloadGoals} />
      )}
      {dialog}
    </div>
  );
}

const toInput = (d: LabelDraft) => ({ name: d.name.trim(), color: d.color, dueAt: d.dueAt || null, description: d.description.trim() || null, criteria: d.criteria });

type ListProps = {
  q: string;
  pending: boolean;
  embedded: boolean;
  names: Set<string>;
  run: (fn: () => Promise<void>) => void;
  confirm: ReturnType<typeof useToolConfirm>["confirm"];
  reload: () => Promise<void>;
};

/* -------------------------------------------------------------------- tags */

function TagList({ tags, q, canDelete, pending, embedded, names, run, confirm, reload }: ListProps & { tags: TagWithUsage[]; canDelete: boolean }) {
  const [sort, setSort] = useState<"usage" | "name">("usage");
  const [editId, setEditId] = useState<string | null>(null);
  const [mergeId, setMergeId] = useState<string | null>(null);
  const [target, setTarget] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const shown = useMemo(
    () => tags.filter((t) => !q || norm(t.name).includes(q)).sort((a, b) => (sort === "usage" ? b.total - a.total : 0) || a.name.localeCompare(b.name, "pt-BR")),
    [tags, q, sort],
  );
  const twins = useMemo(() => similarTags(tags), [tags]);
  const unused = tags.filter((t) => t.total === 0);
  const chosen = tags.filter((t) => picked.includes(t.id));

  const merge = (from: TagWithUsage[], into: TagWithUsage) =>
    run(async () => {
      for (const t of from) unwrapAction(await mergeTags(t.id, into.id));
      setMergeId(null);
      setPicked([]);
      await reload();
    });
  const remove = async (list: TagWithUsage[]) => {
    const used = list.reduce((n, t) => n + t.total, 0);
    const ok = await confirm({
      title: list.length === 1 ? `Excluir a tag “${list[0].name}”?` : `Excluir ${list.length} tags?`,
      message: used ? `Sai de ${used} ${used === 1 ? "item" : "itens"} em todas as ferramentas. Os itens continuam.` : "Nenhum item usa.",
      intent: "danger",
      confirmLabel: "Excluir",
    });
    if (!ok) return;
    run(async () => {
      if (list.length === 1) unwrapAction(await deleteTag(list[0].id));
      else unwrapAction(await deleteTags(list.map((t) => t.id)));
      setPicked([]);
      await reload();
    });
  };

  if (!tags.length) return <p className="border-y border-base-300 py-8 text-sm text-base-content/80">Nenhuma tag ainda. Crie aqui ou direto num card, página, teste ou evento.</p>;

  return (
    <div className="space-y-4">
      {canDelete && twins.length > 0 && !q && (
        <section aria-labelledby="tags-parecidas" className="border-l-2 border-accent pl-4">
          <h2 id="tags-parecidas" className="text-sm font-bold">
            Parecem a mesma tag
          </h2>
          <ul className="mt-1.5 space-y-2">
            {twins.slice(0, 5).map(([into, ...from]) => (
              <li key={into.id} className="flex flex-wrap items-center gap-2 text-sm">
                {[...from, into].map((t) => (
                  <TagChip key={t.id} tag={t} />
                ))}
                <ToolButton size="xs" icon={<GitMerge />} disabled={pending} onClick={() => merge(from, into)}>
                  Juntar em “{into.name}”
                </ToolButton>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex min-h-9 flex-wrap items-center gap-2">
        {chosen.length > 0 ? (
          <>
            <p className="text-sm font-semibold" role="status">
              {chosen.length} {chosen.length === 1 ? "marcada" : "marcadas"}
            </p>
            {chosen.length > 1 && (
              <ToolButton size="sm" icon={<GitMerge />} disabled={pending} onClick={() => { const [into, ...from] = [...chosen].sort((a, b) => b.total - a.total); merge(from, into); }}>
                Juntar em “{[...chosen].sort((a, b) => b.total - a.total)[0].name}”
              </ToolButton>
            )}
            <ToolButton size="sm" icon={<Trash2 />} disabled={pending} onClick={() => remove(chosen)}>
              Excluir
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={() => setPicked([])}>
              Desmarcar
            </ToolButton>
          </>
        ) : (
          canDelete &&
          unused.length > 0 && (
            <ToolButton size="sm" variant="ghost" onClick={() => setPicked(unused.map((t) => t.id))}>
              Marcar {unused.length === 1 ? "a que ninguém usa" : `as ${unused.length} que ninguém usa`}
            </ToolButton>
          )
        )}
        <Segmented<"usage" | "name">
          size="xs"
          label="Ordenar tags"
          className="ml-auto"
          value={sort}
          onChange={setSort}
          options={[
            { value: "usage", label: "Mais usadas", icon: <TrendingUp /> },
            { value: "name", label: "A a Z", icon: <ArrowDownAZ /> },
          ]}
        />
      </div>

      {shown.length === 0 ? (
        <p className="border-y border-base-300 py-6 text-sm text-base-content/80">Nenhuma tag com esse nome.</p>
      ) : (
        <ul className="divide-y divide-base-300 border-y border-base-300">
          {shown.map((tag) => (
            <li key={tag.id} className="py-2.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {canDelete && <ToolCheckbox size="xs" aria-label={`Marcar ${tag.name}`} checked={picked.includes(tag.id)} onChange={() => setPicked((p) => (p.includes(tag.id) ? p.filter((x) => x !== tag.id) : [...p, tag.id]))} />}
                <Link href={`/dashboard/labels/tag/${tag.id}`} target={embedded ? "_blank" : undefined} className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" aria-label={`Ver os itens com a tag ${tag.name}`}>
                  <TagChip tag={tag} size="md" className="hover:brightness-95" />
                </Link>
                <span className="min-w-0 text-[13px] text-base-content/80">{tag.total ? usageText(tag.usage) : "Sem uso"}</span>
                <span className="ml-auto flex items-center gap-0.5">
                  <IconButton label={`Editar ${tag.name}`} icon={<Pencil />} active={editId === tag.id} onClick={() => { setEditId(editId === tag.id ? null : tag.id); setMergeId(null); }} />
                  {canDelete && (
                    <>
                      <IconButton label={`Juntar ${tag.name} com outra`} icon={<GitMerge />} active={mergeId === tag.id} disabled={tags.length < 2} onClick={() => { setMergeId(mergeId === tag.id ? null : tag.id); setTarget(""); setEditId(null); }} />
                      <IconButton label={`Excluir ${tag.name}`} icon={<Trash2 />} className="hover:text-error" onClick={() => remove([tag])} />
                    </>
                  )}
                </span>
              </div>
              {editId === tag.id && (
                <div className="mt-3 rounded-xl border border-base-300 p-4">
                  <LabelForm
                    kind="tags"
                    initial={{ ...EMPTY_LABEL, name: tag.name, color: tag.color }}
                    submitLabel="Salvar"
                    existingNames={names}
                    onCancel={() => setEditId(null)}
                    onSubmit={(d) =>
                      run(async () => {
                        unwrapAction(await updateTag(tag.id, { name: d.name.trim(), color: d.color }));
                        setEditId(null);
                        await reload();
                      })
                    }
                  />
                </div>
              )}
              {mergeId === tag.id && (
                <div className="mt-3 space-y-2 rounded-xl border border-base-300 p-4 text-sm">
                  <p>
                    Os itens de “{tag.name}” passam para a tag escolhida, e “{tag.name}” deixa de existir.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolSelect className="w-60" value={target} aria-label="Juntar em qual tag" onChange={(e) => setTarget(e.target.value)}>
                      <option value="">Escolha a tag</option>
                      {tags.filter((t) => t.id !== tag.id).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.total})
                        </option>
                      ))}
                    </ToolSelect>
                    <ToolButton variant="primary" disabled={!target || pending} onClick={() => merge([tag], tags.find((t) => t.id === target)!)}>
                      Juntar
                    </ToolButton>
                    <ToolButton onClick={() => setMergeId(null)}>Cancelar</ToolButton>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------- metas */

function GoalList({ milestones, q, canManage, pending, embedded, names, run, confirm, reload }: ListProps & { milestones: MilestoneWithUsage[]; canManage: boolean }) {
  const [filter, setFilter] = useState<"open" | "done" | "all">("open");
  const [view, setView] = useState<"list" | "timeline">("list");
  const [editId, setEditId] = useState<string | null>(null);
  const count = { open: milestones.filter((m) => !m.completedAt).length, done: milestones.filter((m) => m.completedAt).length };
  const shown = useMemo(() => {
    const due = (m: MilestoneWithUsage) => (m.dueAt ? dueDay(m.dueAt) : "9999");
    return milestones
      .filter((m) => (filter === "all" || (filter === "done") === !!m.completedAt) && (!q || norm(`${m.name} ${m.description ?? ""}`).includes(q)))
      .sort((a, b) => Number(!!a.completedAt) - Number(!!b.completedAt) || due(a).localeCompare(due(b)) || a.name.localeCompare(b.name, "pt-BR"));
  }, [milestones, q, filter]);

  const patch = (m: MilestoneWithUsage, input: Parameters<typeof updateMilestone>[1]) =>
    run(async () => {
      unwrapAction(await updateMilestone(m.id, input));
      await reload();
    });
  const complete = (m: MilestoneWithUsage, on: boolean) =>
    run(async () => {
      unwrapAction(await setMilestoneCompleted(m.id, on));
      await reload();
    });
  const duplicate = (m: MilestoneWithUsage) =>
    run(async () => {
      const base = `${m.name} (cópia)`.slice(0, 100);
      unwrapAction(await createMilestone({ name: base, color: m.color, description: m.description, dueAt: null, criteria: m.criteria.map((c) => ({ text: c.text })) }));
      setFilter("open");
      await reload();
    });
  const remove = async (m: MilestoneWithUsage) => {
    const ok = await confirm({
      title: `Excluir a meta “${m.name}”?`,
      message: m.total ? `${m.total === 1 ? "O item ligado fica" : `Os ${m.total} itens ligados ficam`} sem meta. Os critérios são apagados.` : "Nenhum item usa esta meta.",
      intent: "danger",
      confirmLabel: "Excluir",
    });
    if (ok)
      run(async () => {
        unwrapAction(await deleteMilestone(m.id));
        await reload();
      });
  };
  /** Uma semana a mais. Atrasada conta a partir de hoje: somar ao prazo vencido poderia continuar vencido. */
  const postpone = (m: MilestoneWithUsage) => {
    const today = dayKey(new Date());
    const due = dueDay(m.dueAt!);
    patch(m, { dueAt: addDays(due < today ? today : due, 7) });
  };

  if (!milestones.length) return <p className="border-y border-base-300 py-8 text-sm text-base-content/80">Nenhuma meta ainda. Uma meta junta tarefas, testes e páginas em torno de um objetivo com prazo.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented<typeof filter>
          size="xs"
          label="Filtrar metas"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "open", label: `Em andamento (${count.open})` },
            { value: "done", label: `Concluídas (${count.done})` },
            { value: "all", label: "Todas" },
          ]}
        />
        <Segmented<typeof view>
          size="xs"
          label="Ver metas como"
          value={view}
          onChange={setView}
          options={[
            { value: "list", label: "Lista", icon: <ListIcon /> },
            { value: "timeline", label: "Linha do tempo", icon: <Waypoints /> },
          ]}
        />
      </div>
      {view === "timeline" ? (
        <GoalTimeline goals={shown} />
      ) : shown.length === 0 ? (
        <p className="border-y border-base-300 py-6 text-sm text-base-content/80">{q ? "Nenhuma meta com esse nome." : filter === "done" ? "Nenhuma meta concluída ainda." : "Nenhuma meta em andamento."}</p>
      ) : (
        <ul className="divide-y divide-base-300 border-y border-base-300">
          {shown.map((m) => {
            const color = resolveLabelColor(m.color, m.name);
            const done = m.criteria.filter((c) => c.done).length + m.cards.done;
            const total = m.criteria.length + m.cards.total;
            return (
              <li key={m.id} className="py-3.5">
                <div className="grid items-start gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_13rem_auto]">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <Flag size={15} style={{ color }} fill={color} className="shrink-0" aria-hidden />
                      <Link href={`/dashboard/labels/meta/${m.id}`} target={embedded ? "_blank" : undefined} className={cn("font-semibold hover:text-primary focus-visible:outline-2 focus-visible:outline-primary", m.completedAt && "line-through")}>
                        {m.name}
                      </Link>
                      <DueBadge milestone={m} />
                    </p>
                    {m.description && <p className="mt-1 line-clamp-2 text-sm text-base-content/80">{m.description}</p>}
                    <p className="mt-0.5 text-[13px] text-base-content/80">{m.total ? usageText(m.usage) : "Nenhum item ligado"}</p>
                  </div>
                  <GoalMeter done={done} total={total} color={color} className="sm:pt-1" />
                  {canManage && (
                    <span className="flex items-center gap-0.5">
                      <IconButton label={m.completedAt ? `Reabrir ${m.name}` : `Concluir ${m.name}`} icon={m.completedAt ? <RotateCcw /> : <Check />} disabled={pending} onClick={() => complete(m, !m.completedAt)} />
                      {!m.completedAt && m.dueAt && <IconButton label={`Adiar ${m.name} uma semana`} icon={<CalendarClock />} disabled={pending} onClick={() => postpone(m)} />}
                      <IconButton label={`Editar ${m.name}`} icon={<Pencil />} active={editId === m.id} onClick={() => setEditId(editId === m.id ? null : m.id)} />
                      <IconButton label={`Duplicar ${m.name}`} icon={<Copy />} disabled={pending} onClick={() => duplicate(m)} />
                      <IconButton label={`Excluir ${m.name}`} icon={<Trash2 />} className="hover:text-error" onClick={() => remove(m)} />
                    </span>
                  )}
                </div>
                {editId === m.id && canManage && (
                  <div className="mt-3 rounded-xl border border-base-300 p-4">
                    <LabelForm
                      kind="milestones"
                      initial={{ name: m.name, color: m.color, dueAt: m.dueAt ? dueDay(m.dueAt) : "", description: m.description ?? "", criteria: m.criteria.map((c) => ({ id: c.id, text: c.text })) }}
                      submitLabel="Salvar"
                      existingNames={names}
                      onCancel={() => setEditId(null)}
                      onSubmit={(d) =>
                        run(async () => {
                          unwrapAction(await updateMilestone(m.id, toInput(d)));
                          setEditId(null);
                          await reload();
                        })
                      }
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

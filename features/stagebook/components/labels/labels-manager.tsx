"use client";

import { useId, useMemo, useState, useTransition, type ReactNode } from "react";
import {
  ArrowDownAZ,
  CalendarClock,
  Check,
  CircleCheck,
  Flag,
  GitMerge,
  Lightbulb,
  Pencil,
  Plus,
  Search,
  Tags as TagsIcon,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  createTag,
  deleteTag,
  listTagsWithUsage,
  mergeTags,
  updateTag,
} from "@/features/stagebook/actions/tags";
import {
  createMilestone,
  deleteMilestone,
  listMilestonesWithUsage,
  updateMilestone,
} from "@/features/stagebook/actions/milestones";
import {
  LABELABLE_KINDS,
  LABELABLE_LABELS,
  type LabelableKind,
  type MilestoneWithUsage,
  type TagWithUsage,
} from "@/features/stagebook/types/labels";
import { LabelColorPicker } from "./color-picker";
import { MilestoneChip, fmtMilestoneDate } from "./milestone-chip";
import { TagChip } from "./tag-chip";

import { unwrapAction } from "@/lib/action-result";
import {
  IconButton,
  InlineAlert,
  Panel,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolEmpty,
  ToolInput,
  ToolSelect,
  ToolTabs,
  cn,
  kit,
  useToolConfirm,
} from "@/components/stage";

/* ------------------------------------------------------------------ */
/*  Regras de texto e limites (os mesmos das actions)                  */
/* ------------------------------------------------------------------ */

const LIMITS = { tag: 40, milestone: 100, description: 1000 } as const;

const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Tab = "tags" | "milestones";
type TagSort = "usage" | "name";
type MilestoneSort = "due" | "name";
type MilestoneFilter = "open" | "done" | "all";

/* ------------------------------------------------------------------ */
/*  Prazo das metas                                                     */
/* ------------------------------------------------------------------ */

/** Dias até o prazo (0 = hoje, negativo = atrasada). O prazo é uma data (UTC). */
function daysUntil(dueAt: string) {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const due = Date.parse(dueAt.slice(0, 10));
  return Math.round((due - today) / 86_400_000);
}

function DueBadge({ milestone }: { milestone: MilestoneWithUsage }) {
  if (milestone.completedAt) {
    return (
      <ToolBadge tone="success">
        <CircleCheck size={11} /> Concluída
      </ToolBadge>
    );
  }
  if (!milestone.dueAt) return <ToolBadge>Sem prazo</ToolBadge>;
  const d = daysUntil(milestone.dueAt);
  if (d < 0) return <ToolBadge className="bg-error/10 text-error">Atrasada há {-d} {-d === 1 ? "dia" : "dias"}</ToolBadge>;
  if (d === 0) return <ToolBadge tone="warning">Vence hoje</ToolBadge>;
  if (d <= 7) return <ToolBadge tone="warning">Vence em {d} {d === 1 ? "dia" : "dias"}</ToolBadge>;
  return (
    <ToolBadge>
      <CalendarClock size={11} /> {fmtMilestoneDate(milestone.dueAt)}
    </ToolBadge>
  );
}

/* ------------------------------------------------------------------ */
/*  Peças pequenas                                                      */
/* ------------------------------------------------------------------ */

function UsageSummary({ usage, total }: { usage: Record<LabelableKind, number>; total: number }) {
  if (total === 0) return <span className="text-xs text-base-content/45">Ainda não usada em nenhum item</span>;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-base-content/55">
      {LABELABLE_KINDS.filter((k) => usage[k] > 0).map((k) => (
        <span key={k}>
          <strong className="font-semibold text-base-content/80">{usage[k]}</strong> {LABELABLE_LABELS[k].toLowerCase()}
        </span>
      ))}
    </span>
  );
}

/** Campo com rótulo em cima, dica embaixo e contador opcional. */
function Field({
  label,
  hint,
  optional,
  count,
  max,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  optional?: boolean;
  count?: number;
  max?: number;
  children: (id: string) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const near = count != null && max != null && count > max * 0.85;
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[12px] font-bold text-base-content/80">
          {label}
          {optional ? (
            <span className="ml-1 font-normal text-base-content/45">(opcional)</span>
          ) : (
            <span className="ml-0.5 text-error" aria-hidden>
              *
            </span>
          )}
        </label>
        {count != null && max != null && (
          <span className={cn("font-mono text-[10px] tabular-nums", near ? "text-warning" : "text-base-content/40")}>
            {count}/{max}
          </span>
        )}
      </div>
      {children(id)}
      {hint && <p className="text-[11px] leading-4 text-base-content/50">{hint}</p>}
    </div>
  );
}

/** Explica a diferença entre tag e meta, com exemplos e onde cada uma aparece. */
function UsageGuide({ compact }: { compact?: boolean }) {
  if (compact) {
    return (
      <InlineAlert type="info">
        <strong>Tag</strong> = assunto (várias por item, para filtrar). <strong>Meta</strong> = objetivo com prazo (uma por
        item, para medir progresso).
      </InlineAlert>
    );
  }
  return (
    <Panel title="Tag ou meta? Como escolher" icon={<Lightbulb />} collapsible>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-tl-xl rounded-br-xl border border-base-300 p-4">
          <p className="flex items-center gap-2 text-sm font-black tracking-tight">
            <TagsIcon size={15} className="text-primary" /> Tag é um assunto
          </p>
          <ul className="mt-2 space-y-1 text-[13px] leading-5 text-base-content/70">
            <li>Responde “do que se trata?”.</li>
            <li>Um item pode ter <strong>várias</strong> tags.</li>
            <li>Serve para filtrar e achar coisas parecidas em todas as ferramentas.</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {["autônomo", "garra", "pitch", "sensor de cor"].map((name) => (
              <TagChip key={name} tag={{ name, color: null }} />
            ))}
          </div>
        </div>
        <div className="rounded-tl-xl rounded-br-xl border border-base-300 p-4">
          <p className="flex items-center gap-2 text-sm font-black tracking-tight">
            <Flag size={15} className="text-primary" /> Meta é um objetivo
          </p>
          <ul className="mt-2 space-y-1 text-[13px] leading-5 text-base-content/70">
            <li>Responde “para quê e até quando?”.</li>
            <li>Um item aponta para <strong>uma</strong> meta só.</li>
            <li>Tem prazo e critérios de conclusão, e mostra o progresso dos itens ligados a ela.</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <MilestoneChip milestone={{ name: "Regional de março", color: null, dueAt: null }} />
            <MilestoneChip milestone={{ name: "Robô v2 pronto", color: null, dueAt: null }} />
          </div>
        </div>
      </div>
      <p className="mt-3 text-[12px] text-base-content/55">
        <span className="font-semibold text-base-content/75">Onde aparecem:</span>{" "}
        {LABELABLE_KINDS.map((k) => LABELABLE_LABELS[k]).join(" · ")}. Renomear ou trocar a cor aqui muda em todas.
      </p>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/*  Formulário (criar e editar)                                         */
/* ------------------------------------------------------------------ */

type Draft = { name: string; color: string | null; dueAt: string; description: string };
const EMPTY: Draft = { name: "", color: null, dueAt: "", description: "" };

function LabelForm({
  kind,
  initial,
  submitLabel,
  existingNames,
  onSubmit,
  onCancel,
}: {
  kind: Tab;
  initial: Draft;
  submitLabel: string;
  /** Nomes já usados (normalizados), para avisar sobre repetição. */
  existingNames: Set<string>;
  onSubmit: (draft: Draft) => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const isTag = kind === "tags";
  const max = isTag ? LIMITS.tag : LIMITS.milestone;
  const name = draft.name.trim();
  const duplicate = name !== "" && norm(name) !== norm(initial.name.trim()) && existingNames.has(norm(name));
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name || duplicate) return;
        onSubmit(draft);
        if (!onCancel) setDraft(EMPTY);
      }}
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_11rem]">
        <Field
          label="Nome"
          count={draft.name.length}
          max={max}
          hint={
            duplicate ? (
              <span className="text-error">Já existe {isTag ? "uma tag" : "uma meta"} com esse nome.</span>
            ) : isTag ? (
              "Curto e no singular: “garra”, “autônomo”, “pitch”."
            ) : (
              "Um resultado que dá para conferir: “Robô v2 pronto”, “Regional de março”."
            )
          }
        >
          {(id) => (
            <ToolInput
              id={id}
              value={draft.name}
              onChange={(e) => set({ name: e.target.value })}
              maxLength={max}
              placeholder={isTag ? "Ex.: sensor de cor" : "Ex.: Regional de março"}
              aria-invalid={duplicate}
              className={cn("h-9", duplicate && "border-error")}
              autoComplete="off"
            />
          )}
        </Field>
        {!isTag && (
          <Field label="Prazo" optional hint="Passou da data, a meta fica marcada como atrasada.">
            {(id) => <ToolInput id={id} type="date" value={draft.dueAt} onChange={(e) => set({ dueAt: e.target.value })} className="h-9" />}
          </Field>
        )}
      </div>

      {!isTag && (
        <Field
          label="Descrição"
          optional
          count={draft.description.length}
          max={LIMITS.description}
          hint="Para que serve a meta e como a equipe vai saber que terminou. Os critérios de conclusão ficam na aba Metas da equipe."
        >
          {(id) => (
            <textarea
              id={id}
              rows={2}
              value={draft.description}
              maxLength={LIMITS.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="Ex.: robô fazendo as 5 missões principais em menos de 2:00, três rounds seguidos."
              className={cn(kit.field, "w-full resize-y py-2 leading-5")}
            />
          )}
        </Field>
      )}

      <Field
        label="Cor"
        optional
        hint={draft.color ? "Cor escolhida por você." : "Sem escolha, a cor é gerada pelo nome e fica sempre a mesma."}
      >
        {() => (
          <LabelColorPicker
            compact
            value={draft.color}
            onChange={(hex) => set({ color: hex })}
            onReset={draft.color ? () => set({ color: null }) : undefined}
          />
        )}
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-300 pt-3">
        <div className="flex min-w-0 items-center gap-2 text-[12px] text-base-content/55">
          <span className="font-semibold">Prévia:</span>
          {name ? (
            isTag ? (
              <TagChip tag={{ name, color: draft.color }} />
            ) : (
              <MilestoneChip milestone={{ name, color: draft.color, dueAt: draft.dueAt || null }} />
            )
          ) : (
            <span className="italic text-base-content/40">digite um nome</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onCancel && <ToolButton onClick={onCancel}>Cancelar</ToolButton>}
          <ToolButton type="submit" variant="primary" icon={onCancel ? <Check /> : <Plus />} disabled={!name || duplicate}>
            {submitLabel}
          </ToolButton>
        </div>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/*  Gestor                                                              */
/* ------------------------------------------------------------------ */

/**
 * Gestão central das tags e metas do espaço atual, com a Stage UI. É a mesma
 * lista usada por todas as ferramentas, inclusive o Diário. O cabeçalho da
 * página fica na aba “Tags e metas” das configurações (`/dashboard/settings?tab=tags`); aqui ficam o guia, o formulário e as listas.
 */
export function LabelsManager({
  initialTags,
  initialMilestones,
  canDelete,
  initialTab = "tags",
  embedded = false,
}: {
  initialTags: TagWithUsage[];
  initialMilestones: MilestoneWithUsage[];
  initialTab?: Tab;
  /** Dentro de um modal: guia resumido e formulário recolhido. */
  embedded?: boolean;
  /** Excluir/mesclar exige owner/mentor em equipes. */
  canDelete: boolean;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [tags, setTags] = useState(initialTags);
  const [milestones, setMilestones] = useState(initialMilestones);
  const [search, setSearch] = useState("");
  const [tagSort, setTagSort] = useState<TagSort>("usage");
  const [msSort, setMsSort] = useState<MilestoneSort>("due");
  const [msFilter, setMsFilter] = useState<MilestoneFilter>("open");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { confirm, dialog: confirmDialog } = useToolConfirm();

  const [editId, setEditId] = useState<string | null>(null);
  const [mergeId, setMergeId] = useState<string | null>(null);
  // Formulário de criação: aberto na página, recolhido no modal.
  const [creating, setCreating] = useState(!embedded);

  function run(fn: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await fn();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Algo deu errado.");
      }
    });
  }

  const reloadTags = async () => setTags(await listTagsWithUsage());
  const reloadMilestones = async () => setMilestones(await listMilestonesWithUsage());

  const isTags = tab === "tags";
  const canCreateHere = isTags || canDelete;
  const q = norm(search.trim());

  const tagNames = useMemo(() => new Set(tags.map((t) => norm(t.name.trim()))), [tags]);
  const milestoneNames = useMemo(() => new Set(milestones.map((m) => norm(m.name.trim()))), [milestones]);

  const shownTags = useMemo(() => {
    const list = tags.filter((t) => !q || norm(t.name).includes(q));
    return [...list].sort((a, b) => (tagSort === "usage" ? b.total - a.total : 0) || a.name.localeCompare(b.name, "pt-BR"));
  }, [tags, q, tagSort]);

  const msCounts = useMemo(
    () => ({
      open: milestones.filter((m) => !m.completedAt).length,
      done: milestones.filter((m) => m.completedAt).length,
      all: milestones.length,
    }),
    [milestones],
  );

  const shownMilestones = useMemo(() => {
    const list = milestones.filter((m) => {
      if (msFilter === "open" && m.completedAt) return false;
      if (msFilter === "done" && !m.completedAt) return false;
      return !q || norm(`${m.name} ${m.description ?? ""}`).includes(q);
    });
    const dueKey = (m: MilestoneWithUsage) => (m.dueAt ? Date.parse(m.dueAt) : Number.POSITIVE_INFINITY);
    return [...list].sort((a, b) =>
      msSort === "due" ? dueKey(a) - dueKey(b) || a.name.localeCompare(b.name, "pt-BR") : a.name.localeCompare(b.name, "pt-BR"),
    );
  }, [milestones, q, msFilter, msSort]);

  function create(draft: Draft) {
    run(async () => {
      if (tab === "tags") {
        unwrapAction(await createTag(draft.name.trim(), draft.color));
        await reloadTags();
      } else {
        unwrapAction(
          await createMilestone({
            name: draft.name.trim(),
            color: draft.color,
            dueAt: draft.dueAt || null,
            description: draft.description.trim() || null,
          }),
        );
        await reloadMilestones();
      }
      if (embedded) setCreating(false);
    });
  }

  async function removeTag(tag: TagWithUsage) {
    const ok = await confirm({
      title: `Excluir a tag “${tag.name}”?`,
      message: tag.total ? `Ela sai de ${tag.total} ${tag.total === 1 ? "item" : "itens"} em todas as ferramentas.` : "Ela não está em uso.",
      intent: "danger",
      confirmLabel: "Excluir",
    });
    if (!ok) return;
    run(async () => {
      unwrapAction(await deleteTag(tag.id));
      await reloadTags();
    });
  }

  async function removeMilestone(m: MilestoneWithUsage) {
    const ok = await confirm({
      title: `Excluir a meta “${m.name}”?`,
      message: m.total ? `Os ${m.total} itens vinculados ficam sem meta. Os critérios da meta também são apagados.` : "Nenhum item usa esta meta.",
      intent: "danger",
      confirmLabel: "Excluir",
    });
    if (!ok) return;
    run(async () => {
      unwrapAction(await deleteMilestone(m.id));
      await reloadMilestones();
    });
  }

  function switchTab(next: Tab) {
    setTab(next);
    setEditId(null);
    setMergeId(null);
  }

  return (
    <div className="w-full space-y-5">
      <UsageGuide compact={embedded} />

      <div className="flex flex-wrap items-end gap-3">
        <ToolTabs<Tab>
          className="min-w-56 flex-1"
          value={tab}
          onChange={switchTab}
          tabs={[
            { value: "tags", label: <><TagsIcon size={14} /> Tags</>, count: tags.length },
            { value: "milestones", label: <><Flag size={14} /> Metas</>, count: milestones.length },
          ]}
        />
        <ToolInput
          icon={<Search />}
          placeholder={isTags ? "Buscar tag…" : "Buscar meta…"}
          aria-label={isTags ? "Buscar tag" : "Buscar meta"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mb-1 w-full sm:w-60"
        />
      </div>

      {/* Em equipes, metas são dos técnicos/mentores (`canDelete` = equipe técnica ou espaço pessoal). */}
      {!isTags && !canDelete && (
        <InlineAlert type="info" title="Metas da equipe">
          Só técnicos e mentores criam, editam e excluem as metas. Você pode ligar qualquer item a uma meta e marcar os critérios
          na aba Metas da equipe.
        </InlineAlert>
      )}

      {canCreateHere &&
        (creating ? (
          <Panel
            title={isTags ? "Nova tag" : "Nova meta"}
            icon={<Plus />}
            actions={embedded ? <IconButton size="xs" label="Fechar formulário" icon={<X />} onClick={() => setCreating(false)} /> : undefined}
          >
            <LabelForm
              key={tab}
              kind={tab}
              initial={EMPTY}
              submitLabel={isTags ? "Criar tag" : "Criar meta"}
              existingNames={isTags ? tagNames : milestoneNames}
              onSubmit={create}
            />
          </Panel>
        ) : (
          <ToolButton variant="primary" icon={<Plus />} onClick={() => setCreating(true)}>
            {isTags ? "Nova tag" : "Nova meta"}
          </ToolButton>
        ))}

      {error && (
        <InlineAlert type="error" onClose={() => setError(null)}>
          {error}
        </InlineAlert>
      )}

      {/* Ordem e filtro */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="stage-kicker text-base-content/45">
          / {isTags ? `${shownTags.length} ${shownTags.length === 1 ? "tag" : "tags"}` : `${shownMilestones.length} ${shownMilestones.length === 1 ? "meta" : "metas"}`}
          {pending && " · salvando…"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {!isTags && (
            <Segmented<MilestoneFilter>
              size="xs"
              label="Filtrar metas"
              value={msFilter}
              onChange={setMsFilter}
              options={[
                { value: "open", label: `Em andamento · ${msCounts.open}` },
                { value: "done", label: `Concluídas · ${msCounts.done}` },
                { value: "all", label: `Todas · ${msCounts.all}` },
              ]}
            />
          )}
          {isTags ? (
            <Segmented<TagSort>
              size="xs"
              label="Ordenar tags"
              value={tagSort}
              onChange={setTagSort}
              options={[
                { value: "usage", label: "Mais usadas", icon: <TrendingUp /> },
                { value: "name", label: "A–Z", icon: <ArrowDownAZ /> },
              ]}
            />
          ) : (
            <Segmented<MilestoneSort>
              size="xs"
              label="Ordenar metas"
              value={msSort}
              onChange={setMsSort}
              options={[
                { value: "due", label: "Prazo", icon: <CalendarClock /> },
                { value: "name", label: "A–Z", icon: <ArrowDownAZ /> },
              ]}
            />
          )}
        </div>
      </div>

      {isTags ? (
        shownTags.length === 0 ? (
          <ToolEmpty
            icon={<TagsIcon />}
            title={tags.length === 0 ? "Nenhuma tag criada ainda" : "Nenhuma tag encontrada"}
            description={tags.length === 0 ? "Crie a primeira acima ou direto em qualquer item (card, página, teste…)." : "Tente outro termo na busca."}
          />
        ) : (
          <ul className="space-y-2">
            {shownTags.map((tag) => {
              const editing = editId === tag.id;
              return (
                <li
                  key={tag.id}
                  className={cn(
                    "rounded-tl-xl rounded-br-xl border bg-base-100 p-3 transition-colors",
                    editing || mergeId === tag.id ? "border-primary/40" : "border-base-300 hover:border-base-content/20",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <TagChip tag={tag} size="md" />
                    <UsageSummary usage={tag.usage} total={tag.total} />
                    <div className="ml-auto flex items-center gap-1">
                      <ToolButton
                        size="xs"
                        variant="ghost"
                        icon={<Pencil />}
                        active={editing}
                        onClick={() => {
                          setEditId(editing ? null : tag.id);
                          setMergeId(null);
                        }}
                      >
                        Editar
                      </ToolButton>
                      {canDelete && (
                        <>
                          <ToolButton
                            size="xs"
                            variant="ghost"
                            icon={<GitMerge />}
                            active={mergeId === tag.id}
                            disabled={tags.length < 2}
                            title="Junta duas tags parecidas: os itens passam para a de destino e esta é apagada."
                            onClick={() => {
                              setMergeId(mergeId === tag.id ? null : tag.id);
                              setEditId(null);
                            }}
                          >
                            Mesclar
                          </ToolButton>
                          <IconButton size="xs" label={`Excluir a tag ${tag.name}`} icon={<Trash2 />} className="hover:text-error" onClick={() => removeTag(tag)} />
                        </>
                      )}
                    </div>
                  </div>

                  {editing && (
                    <div className="mt-3 border-t border-base-300 pt-3">
                      <LabelForm
                        kind="tags"
                        initial={{ ...EMPTY, name: tag.name, color: tag.color }}
                        submitLabel="Salvar"
                        existingNames={tagNames}
                        onCancel={() => setEditId(null)}
                        onSubmit={(d) =>
                          run(async () => {
                            unwrapAction(await updateTag(tag.id, { name: d.name.trim(), color: d.color }));
                            setEditId(null);
                            await reloadTags();
                          })
                        }
                      />
                    </div>
                  )}

                  {mergeId === tag.id && (
                    <div className="mt-3 space-y-2 border-t border-base-300 pt-3 text-[13px]">
                      <p className="text-base-content/65">
                        Os itens com <strong>“{tag.name}”</strong> passam para a tag escolhida, e “{tag.name}” é apagada. Use para juntar
                        nomes repetidos, como “autonomo” e “autônomo”.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <ToolSelect
                          className="w-60"
                          defaultValue=""
                          aria-label="Tag de destino"
                          onChange={(e) => {
                            const target = e.target.value;
                            if (!target) return;
                            run(async () => {
                              unwrapAction(await mergeTags(tag.id, target));
                              setMergeId(null);
                              await reloadTags();
                            });
                          }}
                        >
                          <option value="">Juntar em…</option>
                          {tags
                            .filter((t) => t.id !== tag.id)
                            .map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.total})
                              </option>
                            ))}
                        </ToolSelect>
                        <ToolButton size="xs" onClick={() => setMergeId(null)}>
                          Cancelar
                        </ToolButton>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )
      ) : shownMilestones.length === 0 ? (
        <ToolEmpty
          icon={<Flag />}
          title={milestones.length === 0 ? "Nenhuma meta criada ainda" : msFilter === "done" && !q ? "Nenhuma meta concluída" : "Nenhuma meta encontrada"}
          description={
            milestones.length === 0
              ? "Uma meta junta cards, testes e páginas em torno de um objetivo com prazo."
              : "Troque o filtro ou o termo da busca."
          }
        />
      ) : (
        <ul className="space-y-2">
          {shownMilestones.map((m) => {
            const editing = editId === m.id;
            const crDone = m.criteria.filter((c) => c.done).length;
            const crTotal = m.criteria.length;
            return (
              <li
                key={m.id}
                className={cn(
                  "rounded-tl-xl rounded-br-xl border bg-base-100 p-3 transition-colors",
                  editing ? "border-primary/40" : "border-base-300 hover:border-base-content/20",
                  m.completedAt && !editing && "opacity-75",
                )}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <MilestoneChip milestone={m} size="sm" showDate={false} />
                  <DueBadge milestone={m} />
                  {canDelete && (
                    <div className="ml-auto flex items-center gap-1">
                      <ToolButton size="xs" variant="ghost" icon={<Pencil />} active={editing} onClick={() => setEditId(editing ? null : m.id)}>
                        Editar
                      </ToolButton>
                      <IconButton size="xs" label={`Excluir ${m.name}`} icon={<Trash2 />} className="hover:text-error" onClick={() => removeMilestone(m)} />
                    </div>
                  )}
                </div>

                {m.description && !editing && <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-base-content/65">{m.description}</p>}

                <div className="mt-2.5 grid gap-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-center">
                  {crTotal > 0 ? (
                    <div className="flex items-center gap-2">
                      <div
                        role="meter"
                        aria-label={`Critérios: ${crDone} de ${crTotal}`}
                        aria-valuemin={0}
                        aria-valuemax={crTotal}
                        aria-valuenow={crDone}
                        className="h-1.5 flex-1 overflow-hidden rounded-full bg-base-200"
                      >
                        <div className={cn("h-full", crDone === crTotal ? "bg-success" : "bg-primary")} style={{ width: `${(crDone / crTotal) * 100}%` }} />
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-base-content/55">
                        {crDone}/{crTotal} critérios
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-base-content/45">Sem critérios de conclusão</span>
                  )}
                  <UsageSummary usage={m.usage} total={m.total} />
                </div>

                {editing && canDelete && (
                  <div className="mt-3 border-t border-base-300 pt-3">
                    <LabelForm
                      kind="milestones"
                      initial={{
                        name: m.name,
                        color: m.color,
                        dueAt: m.dueAt ? m.dueAt.slice(0, 10) : "",
                        description: m.description ?? "",
                      }}
                      submitLabel="Salvar"
                      existingNames={milestoneNames}
                      onCancel={() => setEditId(null)}
                      onSubmit={(d) =>
                        run(async () => {
                          unwrapAction(
                            await updateMilestone(m.id, {
                              name: d.name.trim(),
                              color: d.color,
                              dueAt: d.dueAt || null,
                              description: d.description.trim() || null,
                            }),
                          );
                          setEditId(null);
                          await reloadMilestones();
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

      {confirmDialog}
    </div>
  );
}

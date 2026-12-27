"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleCheck,
  Folder,
  FolderOpen,
  FolderTree,
  GitBranch,
  History,
  IdCard,
  Loader2,
  Lock,
  Play,
  Search,
  Tags,
  Target,
  Trash2,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import {
  InlineAlert,
  Panel,
  ToolBadge,
  ToolButton,
  ToolDialog,
  ToolInput,
} from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { Highlight, Kbd } from "@robostage/stageui/core/Typography";
import { useHotkey, useModKey } from "@/features/labtest/hooks/useHotkey";

import { useToast } from "@/components/providers/ToastContext";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import { folderColorStyles } from "@/features/stagebook/lib/folder-colors";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import { updateTestDetails, updateTestPlan } from "@/features/labtest/actions/labtest";
import { deleteTest } from "@/features/labtest/actions/create";
import type { FolderOption as EditFolderOption } from "@/features/stagebook/types/folders";
import { CharCount, FieldLabel } from "../new/FormBits";
import { normalizeStatus } from "@/features/labtest/lib/catalog";
import {
  planChanges,
  planDraftError,
  type ConfigFact,
  type EditablePlan,
  type PlanDraft,
} from "@/features/labtest/lib/edit-plan";
import { initialPlanDraft, PlanSection } from "./PlanSection";
import { StatusSection } from "./StatusSection";

import { unwrapAction } from "@/lib/action-result";

export type EditableTest = {
  id: string;
  name: string;
  description: string | null;
  folderId: string | null;
  season: string | null;
  status: string;
  completedAt: string | null;
  reopenedAt: string | null;
  createdAt: string;
  modeLabel: string;
  configSummary: string;
};

export type EditStats = {
  executions: number;
  lastExecutionAt: string | null;
  versions: number;
};

const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

/** Bloco numerado do formulário — Panel do kit com dica abaixo do título. */
function Section({
  id,
  n,
  icon,
  title,
  hint,
  changed,
  aside,
  children,
}: {
  id: string;
  n: number;
  icon: React.ReactNode;
  title: string;
  hint?: React.ReactNode;
  changed?: boolean;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-24 motion-safe:animate-rise" style={{ animationDelay: `${(n - 1) * 60}ms` }}>
      <Panel
        icon={icon}
        title={
          <span className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-base-content/40">{String(n).padStart(2, "0")}</span>
            {title}
          </span>
        }
        actions={
          changed ? (
            <ToolBadge tone="warning" dot>
              Alterado
            </ToolBadge>
          ) : (
            aside
          )
        }
      >
        {hint && <p className="-mt-1 mb-3 text-xs text-base-content/55">{hint}</p>}
        {children}
      </Panel>
    </div>
  );
}

const fieldClass =
  "w-full rounded-md border border-base-300 bg-base-100 px-2.5 text-[13px] transition-colors placeholder:text-base-content/40 hover:border-base-content/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

/** Ícone da pasta igual ao da tela de Pastas: ícone escolhido ou a pasta na cor dela. */
function FolderGlyph({ icon, color }: { icon: string | null; color: string | null }) {
  const colored = folderColorStyles(color);
  if (icon) {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md" style={colored?.tile}>
        <DocIcon value={icon} size={17} />
      </span>
    );
  }
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center">
      <Folder
        size={19}
        strokeWidth={1.8}
        className="text-primary"
        style={colored ? { color: color ?? undefined } : undefined}
      />
    </span>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function EditTestForm({
  test,
  folders,
  initialTags,
  initialMilestone,
  stats = { executions: 0, lastExecutionAt: null, versions: 0 },
  otherNames = [],
  plan = null,
  lockedFacts = [],
}: {
  test: EditableTest;
  folders: EditFolderOption[];
  initialTags: TagDTO[];
  initialMilestone: MilestoneDTO | null;
  stats?: EditStats;
  otherNames?: string[];
  plan?: EditablePlan;
  lockedFacts?: ConfigFact[];
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [name, setName] = useState(test.name);
  const [description, setDescription] = useState(test.description ?? "");
  const [folderId, setFolderId] = useState<string | null>(test.folderId);
  const [folderQuery, setFolderQuery] = useState("");
  const [tagCount, setTagCount] = useState(initialTags.length);
  const [status, setStatus] = useState(test.status);
  const [planDraft, setPlanDraft] = useState<PlanDraft>(() => initialPlanDraft(plan));

  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteName, setDeleteName] = useState("");
  const [deleting, startDeleting] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const modKey = useModKey();

  const isCancelled = normalizeStatus(status) === "cancelado";
  const currentFolder = folders.find((f) => f.id === folderId) ?? null;
  const originalFolder = folders.find((f) => f.id === test.folderId) ?? null;
  // Pasta apagada ou de outro espaço: mostra como "sem pasta".
  const folderMissing = Boolean(folderId) && !currentFolder;

  const nameChanged = name.trim() !== test.name;
  const descriptionChanged = description.trim() !== (test.description ?? "");
  const folderChanged = folderId !== test.folderId;
  const planChanged = useMemo(() => planChanges(plan, planDraft), [plan, planDraft]);
  const planProblem = planDraftError(plan, planDraft);

  const changes: { key: string; label: string; detail?: string; undo: () => void }[] = [
    ...(nameChanged
      ? [{ key: "name", label: "Nome", detail: `${test.name} → ${name.trim() || "—"}`, undo: () => setName(test.name) }]
      : []),
    ...(descriptionChanged
      ? [{ key: "description", label: "Descrição", undo: () => setDescription(test.description ?? "") }]
      : []),
    ...(folderChanged
      ? [
          {
            key: "folder",
            label: "Pasta",
            detail: `${originalFolder?.label ?? "Sem pasta"} → ${currentFolder?.label ?? "Sem pasta"}`,
            undo: () => setFolderId(test.folderId),
          },
        ]
      : []),
    ...(planChanged.length
      ? [
          {
            key: "plan",
            label: plan?.kind === "protocol" ? "Metas e plano" : "Metas",
            detail: planChanged.join(", "),
            undo: () => setPlanDraft(initialPlanDraft(plan)),
          },
        ]
      : []),
  ];
  const dirty = changes.length > 0;

  const nameError = !name.trim() ? "Informe um nome para o teste." : null;
  const duplicateName = useMemo(() => {
    const n = name.trim().toLocaleLowerCase("pt-BR");
    return n && n !== test.name.toLocaleLowerCase("pt-BR")
      ? otherNames.some((o) => o.trim().toLocaleLowerCase("pt-BR") === n)
      : false;
  }, [name, otherNames, test.name]);

  const filteredFolders = useMemo(() => {
    const q = folderQuery.trim().toLowerCase();
    return q ? folders.filter((f) => f.label.toLowerCase().includes(q)) : folders;
  }, [folders, folderQuery]);

  const backHref = `/dashboard/labtest/${test.id}`;

  // Sair da página com alterações pendentes pede confirmação do navegador.
  useEffect(() => {
    if (!dirty || saving) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  const leave = () => (dirty ? setConfirmDiscard(true) : router.push(backHref));

  const handleSave = () => {
    setError(null);
    if (nameError) {
      setError(nameError);
      document.getElementById("test-name")?.focus();
      return;
    }
    if (planChanged.length && planProblem) {
      setError(planProblem);
      document.getElementById("plano")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    startSaving(async () => {
      try {
        // Metas primeiro: é onde a validação mais pode recusar. As duas
        // gravações são idempotentes, então tentar de novo é seguro.
        if (planChanged.length) unwrapAction(await updateTestPlan(test.id, planDraft));
        if (nameChanged || descriptionChanged || folderChanged) {
          unwrapAction(
            await updateTestDetails(test.id, {
              name,
              description,
              folderId: folderMissing ? null : folderId,
            }),
          );
        }
        addToast("Teste atualizado.", "success");
        router.push(backHref);
        router.refresh();
      } catch (err) {
        const raw = err instanceof Error ? err.message : "";
        setError(!raw || /failed to fetch|network/i.test(raw) ? "Sem conexão com o servidor. Tente de novo." : raw);
      }
    });
  };

  const handleDelete = () => {
    setDeleteError(null);
    startDeleting(async () => {
      try {
        unwrapAction(await deleteTest(test.id));
        addToast("Teste excluído.", "success");
        router.push("/dashboard/labtest");
        router.refresh();
      } catch (err) {
        setDeleteError(err instanceof Error ? err.message : "Não foi possível excluir o teste.");
      }
    });
  };

  // ⌘/Ctrl + Enter salva de qualquer campo.
  useHotkey("Enter", () => dirty && !saving && handleSave(), { mod: true });

  const saveButton = (className = "") => (
    <ToolButton
      variant="primary"
      size="md"
      onClick={handleSave}
      disabled={saving || !dirty}
      className={className}
      icon={saving ? <Loader2 className="animate-spin" /> : <Check />}
      aria-keyshortcuts="Control+Enter Meta+Enter"
    >
      {saving ? "Salvando…" : dirty ? `Salvar ${plural(changes.length, "alteração", "alterações")}` : "Salvar alterações"}
    </ToolButton>
  );

  const folderRow = (
    id: string | null,
    label: string,
    opts: { color?: string | null; icon?: string | null } = {},
  ) => {
    const active = folderId === id;
    const original = test.folderId === id;
    return (
      <div key={id ?? "none"}>
        <button
          type="button"
          role="radio"
          aria-checked={active}
          onClick={() => setFolderId(id)}
          className={`flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-[13px] transition-colors duration-[var(--duration-fast)] focus-visible:bg-base-200 focus-visible:outline-none ${
            active ? "bg-primary/10 font-semibold" : "hover:bg-base-content/[0.04]"
          }`}
        >
          {id === null ? (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center">
              <FolderOpen size={19} strokeWidth={1.8} className="text-base-content/40" />
            </span>
          ) : (
            <FolderGlyph icon={opts.icon ?? null} color={opts.color ?? null} />
          )}
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {original && !active && <span className="text-[11px] font-normal text-base-content/40">atual</span>}
          {active && <Check className="size-4 shrink-0 text-primary motion-safe:animate-pop" />}
        </button>
      </div>
    );
  };

  const sections = [
    { id: "identificacao", label: "Identificação", changed: nameChanged || descriptionChanged },
    { id: "pasta", label: "Pasta", changed: folderChanged },
    ...(plan ? [{ id: "plano", label: plan.kind === "protocol" ? "Metas e plano" : "Metas", changed: planChanged.length > 0 }] : []),
    { id: "tags", label: "Tags e marco", changed: false },
    { id: "estado", label: "Estado", changed: false },
    { id: "configuracao", label: "Configuração", changed: false },
    { id: "excluir", label: "Excluir", changed: false },
  ];
  let n = 0;
  const next = () => ++n;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 md:px-8 lg:pb-12">
      <button type="button" onClick={leave} className={`${kit.btn} ${kit.xs} ${kit.ghost} max-w-full text-base-content/60`}>
        <ArrowLeft />
        <span className="truncate">{test.name}</span>
      </button>

      <header className="mb-8 mt-4 motion-safe:animate-rise">
        <div className="flex flex-wrap items-center gap-1">
          <ToolBadge tone="secondary">{test.modeLabel}</ToolBadge>
          {test.season && <ToolBadge className="font-mono uppercase">{test.season}</ToolBadge>}
          {dirty ? (
            <ToolBadge tone="warning" dot>
              {plural(changes.length, "alteração não salva", "alterações não salvas")}
            </ToolBadge>
          ) : (
            <ToolBadge tone="success" dot>
              Tudo salvo
            </ToolBadge>
          )}
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          Editar{" "}
          <Highlight variant="block" tone="accent">
            teste
          </Highlight>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-base-content/60">
          Ajuste nome, pasta{plan ? ", metas" : ""}, tags e estado. A{" "}
          <Highlight variant="marker">configuração continua igual</Highlight>, para não mudar as execuções já
          registradas.
        </p>
        <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-base-content/60">
          <div className="flex items-center gap-1.5">
            <Play className="size-3.5 text-base-content/40" />
            <dt className="sr-only">Execuções</dt>
            <dd>{stats.executions === 0 ? "Nenhuma execução" : plural(stats.executions, "execução", "execuções")}</dd>
          </div>
          {stats.lastExecutionAt && (
            <div className="flex items-center gap-1.5">
              <History className="size-3.5 text-base-content/40" />
              <dt>Última</dt>
              <dd>{dateFmt.format(new Date(stats.lastExecutionAt))}</dd>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <GitBranch className="size-3.5 text-base-content/40" />
            <dt className="sr-only">Versões</dt>
            <dd>{stats.versions === 0 ? "Sem versões" : plural(stats.versions, "versão", "versões")}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt>Criado em</dt>
            <dd>{dateFmt.format(new Date(test.createdAt))}</dd>
          </div>
        </dl>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Identificação */}
          <Section id="identificacao" n={next()} icon={<IdCard />} title="Identificação" changed={nameChanged || descriptionChanged}>
            <div className="flex flex-col gap-5">
              <div>
                <FieldLabel htmlFor="test-name" aside={<CharCount value={name} max={100} />}>
                  Nome
                </FieldLabel>
                <input
                  id="test-name"
                  type="text"
                  aria-invalid={Boolean(error && nameError)}
                  aria-describedby={duplicateName ? "test-name-duplicate" : undefined}
                  className={`${fieldClass} h-9 ${error && nameError ? "border-error focus:border-error focus:ring-error/20" : ""}`}
                  value={name}
                  maxLength={100}
                  required
                  autoComplete="off"
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                />
                {duplicateName && (
                  <p id="test-name-duplicate" className="mt-1.5 flex items-center gap-1.5 text-xs text-warning">
                    <TriangleAlert className="size-3.5" />
                    Já existe outro teste com esse nome. Dá para salvar, mas fica difícil achar depois.
                  </p>
                )}
              </div>
              <div>
                <FieldLabel htmlFor="test-description" aside={<CharCount value={description} max={200} />}>
                  Descrição <span className="font-normal text-base-content/45">(opcional)</span>
                </FieldLabel>
                <textarea
                  id="test-description"
                  rows={3}
                  className={`${fieldClass} resize-none py-2`}
                  placeholder="ex: Testes antes da regional"
                  value={description}
                  maxLength={200}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
          </Section>

          {/* Pasta */}
          <Section
            id="pasta"
            n={next()}
            icon={<FolderTree />}
            title="Pasta"
            hint="Guarde o teste junto com as páginas e quadros do mesmo assunto."
            changed={folderChanged}
          >
            {folderMissing && (
              <InlineAlert type="warning" className="mb-3">
                A pasta atual não existe mais neste espaço. Escolha outra ou deixe sem pasta.
              </InlineAlert>
            )}

            {folders.length > 6 && (
              <ToolInput
                type="search"
                aria-label="Buscar pasta"
                icon={<Search />}
                className="mb-2 w-full"
                placeholder="Buscar pasta"
                value={folderQuery}
                onChange={(e) => setFolderQuery(e.target.value)}
              />
            )}

            <div
              role="radiogroup"
              aria-label="Pasta do teste"
              className="max-h-72 divide-y divide-base-300 overflow-y-auto rounded-md border border-base-300"
            >
              {!folderQuery && folderRow(null, "Sem pasta")}
              {filteredFolders.map((f) => folderRow(f.id, f.label, { color: f.color, icon: f.icon }))}
              {folders.length > 0 && filteredFolders.length === 0 && (
                <p className="px-3 py-5 text-center text-xs text-base-content/45">Nenhuma pasta encontrada.</p>
              )}
            </div>

            {folders.length === 0 && (
              <p className="mt-2 text-xs text-base-content/55">
                Você ainda não tem pastas.{" "}
                <Link href="/dashboard/folders" className="font-semibold text-primary hover:underline">
                  Criar uma pasta
                </Link>
              </p>
            )}
          </Section>

          {/* Metas e plano */}
          {plan && (
            <Section
              id="plano"
              n={next()}
              icon={<Target />}
              title={plan.kind === "protocol" ? "Metas e plano" : "Metas"}
              changed={planChanged.length > 0}
              hint={
                plan.kind === "protocol"
                  ? "Para que serve o teste e onde a equipe quer chegar. Mudar uma meta não altera as execuções, só a comparação no painel."
                  : "O alvo de cada medição. Mudar uma meta não altera as execuções, só a comparação no painel."
              }
            >
              {isCancelled && (
                <InlineAlert type="warning" className="mb-3">
                  Teste cancelado: as metas ficam como estão.
                </InlineAlert>
              )}
              <PlanSection
                plan={plan}
                draft={planDraft}
                onChange={(d) => {
                  setPlanDraft(d);
                  setError(null);
                }}
                disabled={isCancelled || saving}
                changed={planChanged}
              />
              {planChanged.length > 0 && planProblem && (
                <InlineAlert type="error" className="mt-3">
                  {planProblem}
                </InlineAlert>
              )}
            </Section>
          )}

          {/* Tags */}
          <Section
            id="tags"
            n={next()}
            icon={<Tags />}
            title="Tags e marco"
            hint="As mesmas tags do Kanban, das páginas e do ThinkLab."
            aside={<ToolBadge tone="neutral">Salva na hora</ToolBadge>}
          >
            <ResourceLabels
              kind="labtest"
              resourceId={test.id}
              initialTags={initialTags}
              initialMilestone={initialMilestone}
              onChange={({ tags }) => setTagCount(tags.length)}
            />
          </Section>

          {/* Estado */}
          <Section
            id="estado"
            n={next()}
            icon={<CircleCheck />}
            title="Estado do teste"
            hint="Concluir ou cancelar bloqueia novos lançamentos."
            aside={<ToolBadge tone="neutral">Salva na hora</ToolBadge>}
          >
            <StatusSection
              testId={test.id}
              testName={test.name}
              createdAt={test.createdAt}
              lastExecutionAt={stats.lastExecutionAt}
              initial={{ status: test.status, completedAt: test.completedAt, reopenedAt: test.reopenedAt }}
              onStatusChange={setStatus}
            />
          </Section>

          {/* Configuração travada */}
          <Section
            id="configuracao"
            n={next()}
            icon={<Lock />}
            title="Configuração"
            aside={<ToolBadge tone="neutral">Somente leitura</ToolBadge>}
            hint={
              stats.executions > 0
                ? `Travada porque ${plural(stats.executions, "execução já usa", "execuções já usam")} esta configuração.`
                : "Travada para que todas as execuções sejam comparáveis entre si."
            }
          >
            <dl className="divide-y divide-base-300 overflow-hidden rounded-md border border-base-300">
              {(lockedFacts.length ? lockedFacts : [{ label: "Configuração", value: test.configSummary }]).map((fact) => (
                <div key={fact.label} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:gap-4">
                  <dt className="w-36 shrink-0 text-xs text-base-content/55">{fact.label}</dt>
                  <dd className="min-w-0 break-words text-[13px]">{fact.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex flex-col gap-2 rounded-md bg-base-200/50 px-3 py-2.5 sm:flex-row sm:items-center">
              <GitBranch className="size-4 shrink-0 text-base-content/50" />
              <p className="min-w-0 flex-1 text-xs text-base-content/65">
                Mudou o robô, a garra ou a estratégia? Registre uma <strong>versão</strong> na aba Versões do teste. As
                próximas execuções ficam ligadas a ela e as antigas não mudam.
              </p>
              <Link href={backHref} className={`${kit.btn} ${kit.xs} ${kit.ghost} shrink-0`}>
                Abrir teste <ArrowUpRight />
              </Link>
            </div>
          </Section>

          {/* Zona de risco */}
          <div id="excluir" className="scroll-mt-24 motion-safe:animate-rise">
            <section className="rounded-lg border border-error/30 bg-error/[0.03] p-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <h2 className="flex items-center gap-2 text-[13px] font-bold text-error">
                    <Trash2 className="size-4" /> Excluir teste
                  </h2>
                  <p className="mt-0.5 text-xs text-base-content/60">
                    Apaga o teste
                    {stats.executions > 0 ? ` e ${plural(stats.executions, "execução", "execuções")}` : ""}, as versões e
                    as conclusões. Não dá para desfazer.
                  </p>
                </div>
                <ToolButton
                  variant="danger"
                  size="sm"
                  icon={<Trash2 />}
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteName("");
                    setConfirmDelete(true);
                  }}
                >
                  Excluir teste
                </ToolButton>
              </div>
            </section>
          </div>
        </div>

        {/* Resumo */}
        <aside
          className="hidden flex-col gap-4 motion-safe:animate-rise lg:sticky lg:top-24 lg:flex"
          style={{ animationDelay: "120ms" }}
        >
          <Panel
            title="Alterações"
            actions={
              dirty ? (
                <ToolBadge tone="warning" dot>
                  {changes.length}
                </ToolBadge>
              ) : (
                <ToolBadge tone="success" dot>
                  Salvo
                </ToolBadge>
              )
            }
            footer={
              <div className="flex w-full flex-col gap-1.5">
                {saveButton("w-full")}
                <ToolButton
                  variant="ghost"
                  size="xs"
                  icon={dirty ? <Undo2 /> : <ArrowLeft />}
                  className="w-full text-base-content/55"
                  onClick={leave}
                >
                  {dirty ? "Descartar tudo" : "Voltar ao teste"}
                </ToolButton>
                <p className="text-center text-[11px] text-base-content/45">
                  <Kbd>{modKey}</Kbd> + <Kbd>Enter</Kbd> salva
                </p>
              </div>
            }
          >
            {dirty ? (
              <ul className="flex flex-col gap-2" aria-live="polite">
                {changes.map((c) => (
                  <li key={c.key} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-warning" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold">{c.label}</p>
                      {c.detail && <p className="line-clamp-2 break-words text-[11px] text-base-content/55">{c.detail}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={c.undo}
                      className="shrink-0 rounded px-1 text-[11px] font-semibold text-base-content/50 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      Desfazer
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-base-content/55" aria-live="polite">
                Nada para salvar. Tags e estado salvam na hora.
              </p>
            )}
            <dl className="mt-3 flex flex-col gap-1.5 border-t border-base-300 pt-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-base-content/55">Pasta</dt>
                <dd className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  {currentFolder && <FolderGlyph icon={currentFolder.icon} color={currentFolder.color} />}
                  <span className="truncate">{currentFolder?.label ?? "Sem pasta"}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-base-content/55">Tags</dt>
                <dd>{tagCount === 0 ? "Nenhuma" : plural(tagCount, "tag", "tags")}</dd>
              </div>
            </dl>
            {error && (
              <InlineAlert type="error" className="mt-3" onClose={() => setError(null)}>
                {error}
              </InlineAlert>
            )}
          </Panel>

          <nav aria-label="Seções da edição" className="px-1">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-base-content/40">Nesta página</p>
            <ul className="flex flex-col">
              {sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="flex items-center gap-2 rounded px-2 py-1 text-xs text-base-content/60 hover:bg-base-content/[0.04] hover:text-base-content"
                  >
                    <span className="flex-1">{s.label}</span>
                    {s.changed && <span className="size-1.5 rounded-full bg-warning" aria-label="alterado" />}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>

      {/* Barra fixa (celular / tablet) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-base-300 bg-base-100/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="min-w-0 flex-1" aria-live="polite">
            <p className={`truncate text-sm ${error ? "text-error" : "text-base-content/70"}`}>
              {error ?? (dirty ? plural(changes.length, "alteração não salva", "alterações não salvas") : "Tudo salvo")}
            </p>
            {!error && dirty && (
              <p className="truncate text-[11px] text-base-content/45">{changes.map((c) => c.label).join(" · ")}</p>
            )}
          </div>
          {dirty && (
            <ToolButton variant="ghost" size="sm" icon={<Undo2 />} onClick={() => setConfirmDiscard(true)} aria-label="Descartar alterações" />
          )}
          {saveButton("shrink-0")}
        </div>
      </div>

      <ToolDialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Descartar as alterações?"
        description={`${changes.map((c) => c.label).join(", ")} ${changes.length === 1 ? "volta" : "voltam"} ao que estava. Tags, marco e estado já foram salvos.`}
        footer={
          <>
            <ToolButton onClick={() => setConfirmDiscard(false)}>Continuar editando</ToolButton>
            <ToolButton variant="danger" icon={<Undo2 />} onClick={() => router.push(backHref)}>
              Descartar e sair
            </ToolButton>
          </>
        }
      />

      <ToolDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Excluir o teste?"
        description={`Apaga “${test.name}”${stats.executions > 0 ? `, ${plural(stats.executions, "execução", "execuções")}` : ""}, as versões e as conclusões. Não dá para desfazer.`}
        footer={
          <>
            <ToolButton onClick={() => setConfirmDelete(false)}>Manter teste</ToolButton>
            <ToolButton
              variant="danger"
              icon={deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
              disabled={deleting || deleteName.trim() !== test.name}
              onClick={handleDelete}
            >
              Excluir de vez
            </ToolButton>
          </>
        }
      >
        <div className="flex flex-col gap-2 pb-2">
          {deleteError && <InlineAlert type="error">{deleteError}</InlineAlert>}
          <FieldLabel htmlFor="confirm-delete-test-name">
            Digite <span className="font-mono">{test.name}</span> para confirmar
          </FieldLabel>
          <input
            id="confirm-delete-test-name"
            type="text"
            autoComplete="off"
            className={`${fieldClass} h-9`}
            value={deleteName}
            onChange={(e) => {
              setDeleteName(e.target.value);
              setDeleteError(null);
            }}
          />
        </div>
      </ToolDialog>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Folder,
  FolderOpen,
  FolderTree,
  IdCard,
  Loader2,
  RotateCcw,
  Search,
  Tags,
  Undo2,
} from "lucide-react";
import {
  InlineAlert,
  Panel,
  ToolBadge,
  ToolButton,
  ToolDialog,
  ToolInput,
} from "@/components/stage/tool/Tool";
import { kit } from "@/components/stage/tool/kit-classes";
import { FactList, Highlight, Kbd } from "@/components/stage/core/Typography";
import { useHotkey, useModKey } from "@/features/labtest/hooks/useHotkey";

import { useToast } from "@/components/providers/ToastContext";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import { folderColorStyles } from "@/features/stagebook/lib/folder-colors";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import {
  updateTestCompletion,
  updateTestDetails,
} from "@/features/labtest/actions/labtest";
import { updateTestStatus } from "@/features/labtest/actions/create";
import type { FolderOption as EditFolderOption } from "@/features/stagebook/types/folders";
import { CharCount, FieldLabel } from "../new/FormBits";
import {
  normalizeStatus,
  TEST_REOPEN_DELAY_MS,
} from "@/features/labtest/lib/catalog";
import { statusBadge } from "@/features/labtest/components/shared";

import { unwrapAction } from "@/lib/action-result";
type EditableTest = {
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

const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Bloco numerado do formulário — Panel do kit com dica abaixo do título. */
function Section({
  n,
  icon,
  title,
  hint,
  children,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="motion-safe:animate-rise" style={{ animationDelay: `${(n - 1) * 60}ms` }}>
      <Panel
        icon={icon}
        title={
          <span className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-base-content/40">{String(n).padStart(2, "0")}</span>
            {title}
          </span>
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
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
        style={colored?.tile}
      >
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

export function EditTestForm({
  test,
  folders,
  initialTags,
  initialMilestone,
}: {
  test: EditableTest;
  folders: EditFolderOption[];
  initialTags: TagDTO[];
  initialMilestone: MilestoneDTO | null;
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [name, setName] = useState(test.name);
  const [description, setDescription] = useState(test.description ?? "");
  const [folderId, setFolderId] = useState<string | null>(test.folderId);
  const [folderQuery, setFolderQuery] = useState("");
  const [tagCount, setTagCount] = useState(initialTags.length);
  const [status, setStatus] = useState(test.status);
  const [completedAt, setCompletedAt] = useState(test.completedAt);
  const [reopenedAt, setReopenedAt] = useState(test.reopenedAt);
  const [now, setNow] = useState(() => Date.now());
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmationName, setConfirmationName] = useState("");
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [statusSaving, startStatusSaving] = useTransition();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const modKey = useModKey();

  const dirty =
    name.trim() !== test.name ||
    description.trim() !== (test.description ?? "") ||
    folderId !== test.folderId;

  const nameError = !name.trim() ? "Informe um nome para o teste." : null;
  const currentFolder = folders.find((f) => f.id === folderId) ?? null;
  // Pasta apagada ou de outro espaço: mostra como "sem pasta".
  const folderMissing = Boolean(folderId) && !currentFolder;

  const filteredFolders = useMemo(() => {
    const q = folderQuery.trim().toLowerCase();
    return q ? folders.filter((f) => f.label.toLowerCase().includes(q)) : folders;
  }, [folders, folderQuery]);

  const backHref = `/dashboard/labtest/${test.id}`;
  const isCompleted = normalizeStatus(status) === "concluido";
  const isCancelled = normalizeStatus(status) === "cancelado";
  const completedOn = completedAt ? new Date(completedAt) : null;
  const reopenAvailableAt = completedOn
    ? new Date(completedOn.getTime() + TEST_REOPEN_DELAY_MS)
    : null;
  const canReopen = Boolean(reopenAvailableAt && now >= reopenAvailableAt.getTime());

  useEffect(() => {
    if (!isCompleted) return;
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [isCompleted]);

  const changeLifecycle = (action: "complete" | "reopen") => {
    setLifecycleError(null);
    startStatusSaving(async () => {
      try {
        const updated = unwrapAction(
          await updateTestCompletion(
            test.id,
            action,
            action === "reopen" ? confirmationName : undefined,
          ),
        );
        setStatus(updated.status);
        setCompletedAt(updated.completedAt?.toISOString() ?? null);
        setReopenedAt(updated.reopenedAt?.toISOString() ?? null);
        setConfirmReopen(false);
        setConfirmationName("");
        addToast(
          action === "complete" ? "Teste concluído. Novos lançamentos bloqueados." : "Teste reaberto.",
          "success",
        );
        router.refresh();
      } catch (err) {
        setLifecycleError(
          err instanceof Error ? err.message : "Não foi possível atualizar o estado do teste.",
        );
      }
    });
  };

  const changeStatus = (nextStatus: string) => {
    setLifecycleError(null);
    startStatusSaving(async () => {
      try {
        const updated = unwrapAction(await updateTestStatus(test.id, nextStatus));
        setStatus(updated.status);
        setCompletedAt(updated.completedAt?.toISOString() ?? null);
        setReopenedAt(updated.reopenedAt?.toISOString() ?? null);
        setConfirmCancel(false);
        addToast(
          nextStatus === "cancelado"
            ? "Teste cancelado. O estado foi bloqueado."
            : `Estado atualizado: ${statusBadge(updated.status).label}.`,
          "success",
        );
        router.refresh();
      } catch (err) {
        setLifecycleError(
          err instanceof Error ? err.message : "Não foi possível atualizar o estado do teste.",
        );
      }
    });
  };

  const selectStatus = (nextStatus: string) => {
    if (nextStatus === "cancelado") {
      setLifecycleError(null);
      setConfirmCancel(true);
      return;
    }
    changeStatus(nextStatus);
  };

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
    startSaving(async () => {
      try {
        unwrapAction(await updateTestDetails(test.id, {
          name,
          description,
          folderId: folderMissing ? null : folderId,
        }));
        addToast("Teste atualizado.", "success");
        router.push(backHref);
        router.refresh();
      } catch (err) {
        const raw = err instanceof Error ? err.message : "";
        setError(
          !raw || /failed to fetch|network/i.test(raw)
            ? "Sem conexão com o servidor. Tente de novo."
            : raw,
        );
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
      {saving ? "Salvando…" : "Salvar alterações"}
    </ToolButton>
  );

  const folderRow = (
    id: string | null,
    label: string,
    opts: { color?: string | null; icon?: string | null; depth?: number } = {},
  ) => {
    const active = folderId === id;
    return (
      <li key={id ?? "none"}>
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
          {active && <Check className="size-4 shrink-0 text-primary motion-safe:animate-pop" />}
        </button>
      </li>
    );
  };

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
              Alterações não salvas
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
        <p className="mt-2 max-w-xl text-sm text-base-content/60">
          Mude os dados do teste, as tags e o estado. A{" "}
          <Highlight variant="marker">configuração continua igual</Highlight>, para não afetar as execuções já
          registradas.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex flex-col gap-6">
          {/* Identificação */}
          <Section n={1} icon={<IdCard />} title="Identificação">
            <div className="flex flex-col gap-5">
              <div>
                <FieldLabel htmlFor="test-name" aside={<CharCount value={name} max={100} />}>
                  Nome
                </FieldLabel>
                <input
                  id="test-name"
                  type="text"
                  aria-invalid={Boolean(error && nameError)}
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
              </div>
              <div>
                <FieldLabel
                  htmlFor="test-description"
                  aside={<CharCount value={description} max={200} />}
                >
                  Descrição{" "}
                  <span className="font-normal text-base-content/45">(opcional)</span>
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
            n={2}
            icon={<FolderTree />}
            title="Pasta"
            hint="Guarde o teste junto com as páginas e quadros do mesmo assunto."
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

            <ul
              role="radiogroup"
              aria-label="Pasta do teste"
              className="max-h-72 divide-y divide-base-300 overflow-y-auto rounded-md border border-base-300"
            >
              {!folderQuery && folderRow(null, "Sem pasta")}
              {filteredFolders.map((f) =>
                folderRow(f.id, f.label, { color: f.color, icon: f.icon }),
              )}
              {folders.length > 0 && filteredFolders.length === 0 && (
                <li className="px-3 py-5 text-center text-xs text-base-content/45">
                  Nenhuma pasta encontrada.
                </li>
              )}
            </ul>

            {folders.length === 0 && (
              <p className="mt-2 text-xs text-base-content/55">
                Você ainda não tem pastas.{" "}
                <Link href="/dashboard/folders" className="font-semibold text-primary hover:underline">
                  Criar uma pasta
                </Link>
              </p>
            )}
          </Section>

          {/* Tags */}
          <Section
            n={3}
            icon={<Tags />}
            title="Tags e marco"
            hint="As tags são as mesmas do Kanban, das páginas e do ThinkLab. Mudanças aqui salvam na hora."
          >
            <ResourceLabels
              kind="labtest"
              resourceId={test.id}
              initialTags={initialTags}
              initialMilestone={initialMilestone}
              onChange={({ tags }) => setTagCount(tags.length)}
            />
          </Section>

          <Section
            n={4}
            icon={<Check />}
            title="Estado do teste"
            hint="Escolha o estado do teste. Concluir ou cancelar bloqueia lançamentos; reabrir um teste concluído só fica disponível após 2 dias e exige confirmar o nome."
          >
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-base-content/55">Estado atual:</span>
                <ToolBadge tone={statusBadge(status).tone} dot>
                  {statusBadge(status).label}
                </ToolBadge>
              </div>
              {reopenedAt && (
                <InlineAlert type="info">
                  Este teste foi reaberto após ser concluído em {dateTimeFmt.format(new Date(reopenedAt))}.
                </InlineAlert>
              )}

              {isCompleted ? (
                <div className="flex flex-col gap-3">
                  <InlineAlert type="warning">
                    Novos lançamentos estão bloqueados.
                    {reopenAvailableAt ? (
                      <> A reabertura estará disponível em {dateTimeFmt.format(reopenAvailableAt)}.</>
                    ) : (
                      <> Não há data de conclusão registrada para calcular quando a reabertura estará disponível.</>
                    )}
                  </InlineAlert>
                  <ToolButton
                    variant="primary"
                    size="sm"
                    icon={<RotateCcw />}
                    disabled={statusSaving || !canReopen}
                    onClick={() => setConfirmReopen(true)}
                  >
                    {statusSaving ? "Atualizando…" : "Reabrir teste"}
                  </ToolButton>
                </div>
              ) : isCancelled ? (
                <div className="flex flex-col gap-3">
                  <InlineAlert type="warning">
                    Este teste foi cancelado. O estado não pode ser alterado e novos lançamentos estão bloqueados.
                    Nome, descrição e pasta ainda podem ser editados.
                  </InlineAlert>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <FieldLabel htmlFor="test-status">Estado</FieldLabel>
                  <select
                    id="test-status"
                    className={`${fieldClass} h-9`}
                    value={normalizeStatus(status) ?? status}
                    disabled={statusSaving}
                    onChange={(event) => selectStatus(event.target.value)}
                  >
                    {!normalizeStatus(status) && (
                      <option value={status}>{statusBadge(status).label}</option>
                    )}
                    {normalizeStatus(status) === "reaberto" && (
                      <option value="reaberto">Reaberto após conclusão</option>
                    )}
                    <option value="planejamento">Planejamento</option>
                    <option value="em_andamento">Em andamento</option>
                    <option value="concluido">Concluído</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </div>
              )}

              {lifecycleError && (
                <InlineAlert type="error" onClose={() => setLifecycleError(null)}>
                  {lifecycleError}
                </InlineAlert>
              )}
            </div>
          </Section>
        </div>

        {/* Resumo */}
        <aside className="hidden motion-safe:animate-rise lg:sticky lg:top-24 lg:block" style={{ animationDelay: "120ms" }}>
          <Panel
            title="Resumo"
            actions={
              dirty ? (
                <ToolBadge tone="warning" dot>
                  Pendente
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
                <ToolButton variant="ghost" size="xs" icon={dirty ? <Undo2 /> : <ArrowLeft />} className="w-full text-base-content/55" onClick={leave}>
                  {dirty ? "Descartar" : "Voltar"}
                </ToolButton>
                <p className="text-center text-[11px] text-base-content/45">
                  <Kbd>{modKey}</Kbd> + <Kbd>Enter</Kbd> salva
                </p>
              </div>
            }
          >
            <FactList
              className="[&>div]:py-2 [&_dd]:max-w-[62%] [&_dd]:break-words [&_dd]:text-right [&_dd]:text-[13px]"
              items={[
                { label: "Nome", value: name.trim() || <span className="font-normal text-base-content/35">—</span> },
                {
                  label: "Pasta",
                  value: (
                    <span className="inline-flex items-center gap-1.5">
                      {currentFolder && <FolderGlyph icon={currentFolder.icon} color={currentFolder.color} />}
                      {currentFolder?.label ?? "Sem pasta"}
                    </span>
                  ),
                },
                { label: "Tags", value: tagCount === 0 ? "Nenhuma" : `${tagCount} ${tagCount === 1 ? "tag" : "tags"}` },
                { label: "Config.", value: <span className="font-normal text-base-content/70">{test.configSummary}</span> },
                {
                  label: "Criado em",
                  value: (
                    <span className="font-normal text-base-content/70">
                      {dateFmt.format(new Date(test.createdAt))}
                      {test.season ? ` · ${test.season.toUpperCase()}` : ""}
                    </span>
                  ),
                },
              ]}
            />
            {error && (
              <InlineAlert type="error" className="mt-3" onClose={() => setError(null)}>
                {error}
              </InlineAlert>
            )}
          </Panel>
        </aside>
      </div>

      {/* Barra fixa (celular / tablet) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-base-300 bg-base-100/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <p
            className={`min-w-0 flex-1 truncate text-sm ${error ? "text-error" : "text-base-content/60"}`}
            aria-live="polite"
          >
            {error ?? (dirty ? "Alterações não salvas" : "Tudo salvo")}
          </p>
          {saveButton("shrink-0")}
        </div>
      </div>

      <ToolDialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Descartar as alterações?"
        description="O nome, a descrição e a pasta voltam ao que estavam. Tags e marco já foram salvos na hora."
        footer={
          <>
            <ToolButton onClick={() => setConfirmDiscard(false)}>Continuar editando</ToolButton>
            <ToolButton variant="danger" icon={<Undo2 />} onClick={() => router.push(backHref)}>
              Descartar
            </ToolButton>
          </>
        }
      />

      <ToolDialog
        open={confirmReopen}
        onClose={() => {
          setConfirmReopen(false);
          setConfirmationName("");
        }}
        title="Confirmar reabertura do teste"
        description="A reabertura libera novos lançamentos. Digite o nome exato do teste para confirmar."
        footer={
          <>
            <ToolButton
              onClick={() => {
                setConfirmReopen(false);
                setConfirmationName("");
              }}
            >
              Cancelar
            </ToolButton>
            <ToolButton
              variant="primary"
              icon={statusSaving ? <Loader2 className="animate-spin" /> : <RotateCcw />}
              disabled={statusSaving || confirmationName.trim() !== test.name}
              onClick={() => changeLifecycle("reopen")}
            >
              Reabrir teste
            </ToolButton>
          </>
        }
      >
        <div className="pb-2">
          {lifecycleError && (
            <InlineAlert type="error" className="mb-3" onClose={() => setLifecycleError(null)}>
              {lifecycleError}
            </InlineAlert>
          )}
          <FieldLabel htmlFor="confirm-reopen-test-name">Nome do teste</FieldLabel>
          <input
            id="confirm-reopen-test-name"
            type="text"
            autoComplete="off"
            required
            aria-invalid={Boolean(lifecycleError)}
            className={`${fieldClass} h-9`}
            value={confirmationName}
            onChange={(event) => {
              setConfirmationName(event.target.value);
              setLifecycleError(null);
            }}
          />
        </div>
      </ToolDialog>

      <ToolDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Cancelar teste?"
        description="Este estado é irreversível: o teste não poderá receber lançamentos nem ter o estado alterado."
        footer={
          <>
            <ToolButton onClick={() => setConfirmCancel(false)}>Manter teste</ToolButton>
            <ToolButton
              variant="danger"
              icon={statusSaving ? <Loader2 className="animate-spin" /> : <Check />}
              disabled={statusSaving}
              onClick={() => changeStatus("cancelado")}
            >
              Confirmar cancelamento
            </ToolButton>
          </>
        }
      >
        {lifecycleError && (
          <InlineAlert type="error" className="mb-3" onClose={() => setLifecycleError(null)}>
            {lifecycleError}
          </InlineAlert>
        )}
      </ToolDialog>
    </div>
  );
}

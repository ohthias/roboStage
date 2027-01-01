"use client";

import { ToolHeader } from "@/components/kit/ToolPage";
import { createElement, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowUpRight, KanbanSquare, LayoutDashboard, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { createBoard, deleteBoard, renameBoard } from "../actions/boards";
import { BoardTemplateButton } from "./board-template-button";
import { BOARD_ICON_MAP, BOARD_ICON_PRESET } from "../lib/board-icons";
import { BoardIconPicker } from "./board-icon-picker";
import { unwrapAction } from "@/lib/action-result";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { ChunkyProgress } from "@robostage/stageui/core/Data";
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
import { ToolSpinner } from "@/components/kit";

type Board = {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  total: number;
  done: number;
  overdue: number;
};

type Sort = "manual" | "name" | "progress";

const NAME_MAX = 120;
const DESCRIPTION_MAX = 4000;
const rise = (i: number) => ({ animationDelay: `${Math.min(i * 40, 360)}ms` });

function BoardIcon({ name }: { name: string | null }) {
  return createElement((name && BOARD_ICON_MAP.get(name)) || LayoutDashboard, { size: 18, strokeWidth: 1.8 });
}

export function BoardList({ boards }: { boards: Board[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dialog, setDialog] = useState<null | { mode: "create" } | { mode: "edit"; board: Board }>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("manual");
  const { confirm, dialog: confirmDialog } = useToolConfirm();

  useHotkey("n", () => setDialog({ mode: "create" }));

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? boards.filter((b) => `${b.name} ${b.description ?? ""}`.toLowerCase().includes(q)) : [...boards];
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    if (sort === "progress") list.sort((a, b) => (b.total ? b.done / b.total : -1) - (a.total ? a.done / a.total : -1));
    return list;
  }, [boards, query, sort]);

  const totals = boards.reduce((acc, b) => ({ total: acc.total + b.total, done: acc.done + b.done, overdue: acc.overdue + b.overdue }), { total: 0, done: 0, overdue: 0 });

  async function remove(board: Board) {
    const ok = await confirm({
      title: `Excluir “${board.name}”?`,
      message: "Todas as colunas e cards deste board serão apagados.",
      confirmLabel: "Excluir board",
      intent: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      unwrapAction(await deleteBoard(board.id));
      router.refresh();
    });
  }

  const newButton = (label = "Novo board") => (
    <ToolButton variant="primary" icon={<Plus />} onClick={() => setDialog({ mode: "create" })}>
      {label}
      <span className="ml-1 hidden opacity-80 sm:inline [&_kbd]:border-white/40 [&_kbd]:bg-white/15 [&_kbd]:text-current">
        <Kbd>N</Kbd>
      </span>
    </ToolButton>
  );

  return (
    <PageShell>
      <ToolHeader
        title="Kanban"
        description="Separe suas tarefas em colunas e acompanhe o progresso dos seus projetos com os boards."
        actions={
          <>
            <BoardTemplateButton />
            {newButton()}
          </>
        }
      />

      {boards.length === 0 ? (
        <ToolEmpty
          className="mt-8 min-h-72 justify-center motion-safe:animate-rise"
          icon={<KanbanSquare />}
          title="Seu espaço de trabalho começa aqui"
          description="Crie seu primeiro board para organizar tarefas, acompanhar projetos e colaborar com sua equipe."
          action={newButton("Criar primeiro board")}
        />
      ) : (
        <section className="mt-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2 motion-safe:animate-rise">
            <ToolInput
              icon={<Search />}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar boards"
              aria-label="Buscar boards"
              className="h-9 w-full sm:w-72"
              suffix={
                query ? (
                  <button type="button" onClick={() => setQuery("")} aria-label="Limpar busca" className="grid place-items-center hover:text-base-content">
                    <X className="size-3.5" />
                  </button>
                ) : undefined
              }
            />
            <Segmented
              label="Ordenar"
              value={sort}
              onChange={setSort}
              options={[
                { value: "manual", label: "Padrão" },
                { value: "name", label: "Nome" },
                { value: "progress", label: "Progresso" },
              ]}
            />
            <div className="ml-auto flex flex-wrap items-center gap-1.5 text-xs text-base-content/55">
              <ToolBadge>{boards.length} boards</ToolBadge>
              <ToolBadge>
                {totals.done}/{totals.total} cards concluídos
              </ToolBadge>
              {totals.overdue > 0 && (
                <ToolBadge tone="warning">
                  <AlertTriangle className="size-3" /> {totals.overdue} atrasados
                </ToolBadge>
              )}
            </div>
          </div>

          {shown.length === 0 ? (
            <ToolEmpty
              icon={<Search />}
              title="Nada encontrado"
              description={`Nenhum board corresponde a “${query}”.`}
              action={
                <ToolButton size="xs" onClick={() => setQuery("")}>
                  Limpar busca
                </ToolButton>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((board, i) => {
                const pct = board.total ? Math.round((board.done / board.total) * 100) : 0;
                return (
                  <div key={board.id} className="motion-safe:animate-rise" style={rise(i)}>
                    <PlainCard
                      className="h-full"
                      title={
                        <Link href={`/dashboard/kanban/${board.id}`} className="flex items-center gap-2.5 hover:text-primary">
                          <span className="grid size-9 shrink-0 place-items-center rounded-md border border-base-300 bg-base-200/60 text-base-content/70">
                            <BoardIcon name={board.icon} />
                          </span>
                          <span className="truncate text-[14px]">{board.name}</span>
                        </Link>
                      }
                      actions={
                        <ToolMenu
                          label={
                            <>
                              <MoreHorizontal className="size-4" />
                              <span className="sr-only">Ações do board {board.name}</span>
                            </>
                          }
                          align="end"
                          className="[&>button>svg:last-child]:hidden [&>button]:size-8 [&>button]:px-0"
                          items={[
                            { label: "Abrir board", icon: <ArrowUpRight />, onSelect: () => router.push(`/dashboard/kanban/${board.id}`) },
                            { label: "Editar board", icon: <Pencil />, onSelect: () => setDialog({ mode: "edit", board }) },
                            "divider",
                            { label: "Excluir board", icon: <Trash2 />, danger: true, onSelect: () => void remove(board) },
                          ]}
                        />
                      }
                      description={board.description || "Adicione uma descrição ao seu board."}
                    >
                      <div className="mt-2 space-y-2">
                        <ChunkyProgress
                          value={board.done}
                          max={Math.max(board.total, 1)}
                          tone={board.total > 0 && board.done === board.total ? "success" : "primary"}
                          label={board.total ? `${board.done} de ${board.total} cards` : "Sem cards ainda"}
                          showValue={board.total > 0}
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          {board.total > 0 && pct === 100 && <ToolBadge tone="success">Tudo concluído</ToolBadge>}
                          {board.overdue > 0 && (
                            <ToolBadge tone="warning">
                              <AlertTriangle className="size-3" /> {board.overdue} atrasado{board.overdue === 1 ? "" : "s"}
                            </ToolBadge>
                          )}
                          <Link href={`/dashboard/kanban/${board.id}`} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-base-content/55 hover:text-primary">
                            Abrir <ArrowUpRight className="size-3.5" />
                          </Link>
                        </div>
                      </div>
                    </PlainCard>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => setDialog({ mode: "create" })}
                className="group flex min-h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-base-300 text-center transition-colors duration-[var(--duration-fast)] hover:border-primary/45 hover:bg-primary/[0.02] motion-safe:animate-rise"
                style={rise(shown.length)}
              >
                <span className="grid size-10 place-items-center rounded-full bg-base-200 text-base-content/50 group-hover:text-primary">
                  <Plus className="size-5" />
                </span>
                <span className="text-sm font-bold text-base-content/70 group-hover:text-base-content">Novo board</span>
                <span className="text-xs text-base-content/45">Comece a organizar seu trabalho</span>
              </button>
            </div>
          )}
        </section>
      )}

      {dialog && (
        <BoardDialog
          key={dialog.mode === "edit" ? dialog.board.id : "new"}
          board={dialog.mode === "edit" ? dialog.board : null}
          busy={isPending}
          onClose={() => setDialog(null)}
          onSubmit={(values) =>
            new Promise<string | null>((resolve) =>
              startTransition(async () => {
                if (dialog.mode === "create") {
                  const res = await createBoard(values.name);
                  if (!res.ok) return resolve(res.error);
                  const id = res.data?.id;
                  if (id && (values.description || values.icon !== BOARD_ICON_PRESET[0].name)) {
                    await renameBoard(id, values.name, values.description, values.icon);
                  }
                  resolve(null);
                  if (id) router.push(`/dashboard/kanban/${id}`);
                } else {
                  const res = await renameBoard(dialog.board.id, values.name, values.description, values.icon);
                  if (!res.ok) return resolve(res.error);
                  resolve(null);
                  setDialog(null);
                  router.refresh();
                }
              }),
            )
          }
        />
      )}
      {confirmDialog}
    </PageShell>
  );
}

function BoardDialog({
  board,
  busy,
  onClose,
  onSubmit,
}: {
  board: Board | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (values: { name: string; description: string; icon: string }) => Promise<string | null>;
}) {
  const [name, setName] = useState(board?.name ?? "");
  const [description, setDescription] = useState(board?.description ?? "");
  const [icon, setIcon] = useState(board?.icon && BOARD_ICON_MAP.has(board.icon) ? board.icon : BOARD_ICON_PRESET[0].name);
  const [error, setError] = useState<string | null>(null);

  const unchanged = board && name.trim() === board.name && description.trim() === (board.description ?? "") && icon === board.icon;
  const submit = async () => {
    if (!name.trim() || unchanged) return;
    setError(await onSubmit({ name: name.trim(), description: description.trim(), icon }));
  };

  return (
    <ToolDialog
      open
      onClose={() => !busy && onClose()}
      size="md"
      icon={board ? <Pencil /> : <Plus />}
      title={board ? "Editar board" : "Novo board"}
      description={board ? "Atualize o nome, o ícone e a descrição." : "Ele já começa com as colunas A fazer, Em andamento e Concluído."}
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </ToolButton>
          <ToolButton
            variant="primary"
            onClick={() => void submit()}
            disabled={busy || !name.trim() || Boolean(unchanged)}
            icon={busy ? <ToolSpinner size="xs" /> : undefined}
          >
            {board ? "Salvar" : "Criar board"}
          </ToolButton>
        </>
      }
    >
      <form
        className="space-y-4 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Field label="Nome do board" hint={`${name.length}/${NAME_MAX}`}>
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="Ex.: Robô 2026" disabled={busy} />
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-base-content/80">Ícone</p>
          <BoardIconPicker value={icon} onChange={setIcon} disabled={busy} />
        </div>
        <Field label="Descrição (opcional)" hint={`${description.length}/${DESCRIPTION_MAX}`}>
          <Textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={DESCRIPTION_MAX}
            placeholder="Para que serve este board?"
            disabled={busy}
            className="resize-y"
          />
        </Field>
        {error && <InlineAlert type="error">{error}</InlineAlert>}
        <button type="submit" hidden />
      </form>
    </ToolDialog>
  );
}

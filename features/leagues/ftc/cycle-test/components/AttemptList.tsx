"use client";

import { useId, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, MessageSquareText, Plus, Trash2 } from "lucide-react";

import { IconButton, Segmented, ToolButton, ToolInput, ToolSelect, cn, useReducedMotion } from "@robostage/stageui";

import type { Attempt, AttemptStatus } from "../types";
import type { AttemptPatch } from "../lib/session";
import { FAILURE_CATEGORIES, formatDelta, formatDuration, reasonLabel } from "../lib/presets";
import { attemptDeltas, isGoalMet } from "../lib/stats";
import { BestMark, GoalMark, STATUS_META } from "./ui";

const NEW_REASON = "__new__";

export type AttemptListProps = {
  attempts: readonly Attempt[];
  targetMs: number | null;
  bestId: string | null;
  customReasons: readonly string[];
  onEdit: (id: string, patch: AttemptPatch) => void;
  onDelete: (id: string) => void;
  onAddReason: (label: string) => string | null;
  /** Mostra só as últimas N (mais recentes primeiro), com botão para ver todas. */
  limit?: number;
  /** Mais recentes primeiro (padrão) ou na ordem em que aconteceram. */
  order?: "newest" | "oldest";
  emptyText?: string;
  className?: string;
};

/**
 * Histórico de tentativas: número, duração, status, diferença para o último
 * sucesso, recorde e meta. Cada linha abre um editor para corrigir o status,
 * informar o motivo da falha, anotar ou excluir — sem interromper o teste.
 */
export function AttemptList({
  attempts,
  targetMs,
  bestId,
  customReasons,
  onEdit,
  onDelete,
  onAddReason,
  limit,
  order = "newest",
  emptyText = "Os ciclos registrados aparecem aqui.",
  className,
}: AttemptListProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const reduced = useReducedMotion();
  const deltas = useMemo(() => attemptDeltas(attempts), [attempts]);

  const numbered = useMemo(() => attempts.map((a, i) => ({ a, n: i + 1 })), [attempts]);
  const ordered = order === "newest" ? [...numbered].reverse() : numbered;
  const visible = limit && !showAll ? ordered.slice(0, limit) : ordered;
  const hidden = ordered.length - visible.length;

  if (!attempts.length) {
    return <p className={cn("rounded-lg border border-dashed border-base-300 px-4 py-6 text-center text-sm text-base-content/50", className)}>{emptyText}</p>;
  }

  return (
    <div className={className}>
      <ul className="divide-y divide-base-300 overflow-hidden rounded-lg border border-base-300 bg-base-100">
        <AnimatePresence initial={false}>
          {visible.map(({ a, n }) => (
            <motion.li
              key={a.id}
              layout={reduced ? false : "position"}
              initial={reduced ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <AttemptRow
                attempt={a}
                n={n}
                delta={deltas.get(a.id)?.delta ?? null}
                best={a.id === bestId}
                goal={isGoalMet(a, targetMs)}
                open={openId === a.id}
                onToggle={() => setOpenId((id) => (id === a.id ? null : a.id))}
                customReasons={customReasons}
                onEdit={(patch) => onEdit(a.id, patch)}
                onDelete={() => {
                  setOpenId(null);
                  onDelete(a.id);
                }}
                onAddReason={onAddReason}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {limit != null && ordered.length > limit && (
        <div className="mt-2 flex justify-center">
          <ToolButton variant="ghost" size="xs" onClick={() => setShowAll((v) => !v)}>
            {showAll ? "Mostrar só as últimas" : `Ver todas (+${hidden})`}
          </ToolButton>
        </div>
      )}
    </div>
  );
}

function AttemptRow({
  attempt,
  n,
  delta,
  best,
  goal,
  open,
  onToggle,
  customReasons,
  onEdit,
  onDelete,
  onAddReason,
}: {
  attempt: Attempt;
  n: number;
  delta: number | null;
  best: boolean;
  goal: boolean;
  open: boolean;
  onToggle: () => void;
  customReasons: readonly string[];
  onEdit: (patch: AttemptPatch) => void;
  onDelete: () => void;
  onAddReason: (label: string) => string | null;
}) {
  const panelId = useId();
  const meta = STATUS_META[attempt.status];
  const reason = reasonLabel(attempt.reason);

  return (
    <div className={cn("transition-colors", open && "bg-base-200/40")}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-base-content/[0.04] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <span className="w-9 shrink-0 font-mono text-xs font-bold tabular-nums text-base-content/45">#{n}</span>
        <span className={cn("size-2 shrink-0 rounded-full", meta.dot)} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className={cn("font-mono text-base font-bold tabular-nums", attempt.status !== "success" && "text-base-content/60")}>{formatDuration(attempt.durationMs)}</span>
            <span className={cn("text-[11px] font-bold", meta.cls)}>{meta.label}</span>
            {best && <BestMark />}
            {goal && <GoalMark />}
          </span>
          {(reason || attempt.note) && (
            <span className="mt-0.5 block truncate text-[11px] text-base-content/55">
              {reason}
              {reason && attempt.note ? " · " : ""}
              {attempt.note}
            </span>
          )}
        </span>
        {delta != null && (
          <span
            className={cn("shrink-0 font-mono text-xs font-bold tabular-nums", delta < 0 ? "text-success" : delta > 0 ? "text-error" : "text-base-content/45")}
            title="Diferença para o último ciclo bem-sucedido"
          >
            {formatDelta(delta)}
          </span>
        )}
        {attempt.status === "failure" && !attempt.reason && (
          <span className="hidden shrink-0 rounded bg-base-200 px-1.5 py-0.5 text-[10px] font-semibold text-base-content/55 sm:inline">+ motivo</span>
        )}
        <ChevronDown className={cn("size-4 shrink-0 text-base-content/40 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <AttemptEditor
          id={panelId}
          attempt={attempt}
          customReasons={customReasons}
          onEdit={onEdit}
          onDelete={onDelete}
          onAddReason={onAddReason}
        />
      )}
    </div>
  );
}

function AttemptEditor({
  id,
  attempt,
  customReasons,
  onEdit,
  onDelete,
  onAddReason,
}: {
  id: string;
  attempt: Attempt;
  customReasons: readonly string[];
  onEdit: (patch: AttemptPatch) => void;
  onDelete: () => void;
  onAddReason: (label: string) => string | null;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState(attempt.note ?? "");
  const reasonId = useId();
  const noteId = useId();
  const newId = useId();

  const known = new Set([...FAILURE_CATEGORIES.map((c) => c.id), ...customReasons]);
  const orphan = attempt.reason && !known.has(attempt.reason) ? attempt.reason : null;

  const saveNew = () => {
    const label = onAddReason(draft);
    if (label) onEdit({ reason: label });
    setDraft("");
    setAdding(false);
  };

  return (
    <div id={id} className="space-y-3 border-t border-base-300 px-3 pb-3 pt-3 sm:pl-[3.75rem]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Status</span>
        <Segmented<AttemptStatus>
          label="Status da tentativa"
          value={attempt.status}
          onChange={(status) => onEdit({ status })}
          options={(["success", "failure", "incomplete"] as const).map((s) => ({ value: s, label: STATUS_META[s].label }))}
        />
      </div>

      {attempt.status !== "success" && (
        <div className="grid gap-1">
          <label htmlFor={reasonId} className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
            Motivo {attempt.status === "failure" ? "da falha" : ""} <span className="font-normal normal-case tracking-normal">(opcional)</span>
          </label>
          {adding ? (
            <div className="flex gap-1.5">
              <label htmlFor={newId} className="sr-only">
                Novo motivo
              </label>
              <ToolInput
                id={newId}
                autoFocus
                maxLength={60}
                value={draft}
                placeholder="Ex.: correia escapou"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    saveNew();
                  } else if (e.key === "Escape") {
                    e.stopPropagation();
                    setAdding(false);
                  }
                }}
                className="h-9 flex-1"
              />
              <ToolButton size="md" variant="primary" icon={<Plus />} onClick={saveNew} disabled={!draft.trim()}>
                Criar
              </ToolButton>
              <ToolButton size="md" onClick={() => setAdding(false)}>
                Cancelar
              </ToolButton>
            </div>
          ) : (
            <ToolSelect
              id={reasonId}
              className="h-9 max-w-sm"
              value={attempt.reason ?? ""}
              onChange={(e) => {
                if (e.target.value === NEW_REASON) setAdding(true);
                else onEdit({ reason: e.target.value });
              }}
            >
              <option value="">Sem motivo</option>
              <optgroup label="Categorias">
                {FAILURE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
              {(customReasons.length > 0 || orphan) && (
                <optgroup label="Da equipe">
                  {customReasons.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                  {orphan && <option value={orphan}>{orphan}</option>}
                </optgroup>
              )}
              <option value={NEW_REASON}>+ Criar motivo…</option>
            </ToolSelect>
          )}
        </div>
      )}

      <div className="grid gap-1">
        <label htmlFor={noteId} className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
          <MessageSquareText className="size-3.5" /> Observação
        </label>
        <ToolInput
          id={noteId}
          value={note}
          maxLength={300}
          placeholder="Ex.: bateu na parede da arena"
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => note !== (attempt.note ?? "") && onEdit({ note: note.trim() })}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className="h-9"
        />
      </div>

      <div className="flex justify-end">
        <IconButton label="Excluir tentativa" icon={<Trash2 />} variant="danger" onClick={onDelete} />
      </div>
    </div>
  );
}

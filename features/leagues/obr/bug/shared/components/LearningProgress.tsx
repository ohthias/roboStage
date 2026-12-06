"use client";

import { useEffect, useState } from "react";
import { PartyPopper, Trash2 } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { ConfirmModal } from "@/components/stage/core/Modals";
import { cn } from "@/components/stage/lib";
import { browserStorage, clearProgress, loadProgress, saveProgress, toggleId } from "../lib/progress";

import type { ProgressItem } from "../lib/types";
export type { ProgressItem };

/** Checklist de desafios de uma jornada .BUG, salvo só neste dispositivo. */
export function LearningProgress({
  items,
  storageKey,
  doneMessage,
  reviewLabel = "Revisar capítulo",
}: {
  items: readonly ProgressItem[];
  storageKey: string;
  doneMessage: string;
  reviewLabel?: string;
}) {
  const ids = items.map((i) => i.id);
  const [done, setDone] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [persisted, setPersisted] = useState(true);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o storage só no cliente, depois da hidratação
    setDone(loadProgress(browserStorage(), items.map((i) => i.id), storageKey));
    setReady(true);
  }, [items, storageKey]);

  const update = (next: string[]) => {
    setDone(next);
    setPersisted(saveProgress(browserStorage(), next, storageKey));
  };

  const total = items.length;
  const count = done.length;

  return (
    <div className="not-prose my-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold" aria-live="polite">
            {count} de {total} desafios concluídos
          </p>
          <progress className="progress progress-primary mt-2 h-2 w-full max-w-sm" value={count} max={total} aria-label="Progresso nos desafios" />
        </div>
        <Button tone="ghost" size="sm" iconLeft={<Trash2 size={14} />} disabled={!count} onClick={() => setConfirm(true)}>
          {total > 8 ? "Reiniciar progresso" : "Limpar progresso"}
        </Button>
      </div>
      {!persisted && <p className="mb-3 text-xs font-semibold text-warning">Não foi possível salvar neste navegador. O progresso vale só até fechar a página.</p>}
      <ol className="grid gap-3 sm:grid-cols-2">
        {items.map((c) => {
          const on = done.includes(c.id);
          return (
            <li key={c.id} className={cn("flex h-full flex-col rounded-tl-2xl rounded-br-2xl border p-4 transition-colors", on ? "border-success bg-success/10" : "border-base-300 bg-base-100")}>
              <label className="flex cursor-pointer items-start gap-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm checkbox-success mt-1"
                  checked={on}
                  disabled={!ready}
                  onChange={() => update(toggleId(done, c.id, ids))}
                  aria-describedby={`crit-${c.id}`}
                />
                <span className="min-w-0">
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-base-content/55">Nível {c.level}</span>
                  <span className="block font-black">{c.title}</span>
                  <span id={`crit-${c.id}`} className="mt-1 block text-sm leading-6 text-base-content/70">{c.criterion}</span>
                  <span className="sr-only">{on ? "Marcado como concluído" : "Marcar desafio concluído"}</span>
                </span>
              </label>
              {c.href && (
                <a href={c.href} className="ml-8 mt-2 text-xs font-bold text-primary hover:underline">
                  {reviewLabel}
                </a>
              )}
            </li>
          );
        })}
      </ol>
      {count === total && (
        <p className="mt-5 flex items-center gap-2 rounded-tl-xl rounded-br-xl bg-success/15 p-4 font-semibold text-base-content" role="status">
          <PartyPopper size={18} aria-hidden /> {doneMessage}
        </p>
      )}
      <ConfirmModal
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          clearProgress(browserStorage(), storageKey);
          setDone([]);
        }}
        title="Deseja limpar seu progresso neste dispositivo?"
        confirmLabel="Limpar progresso"
        cancelLabel="Cancelar"
      />
    </div>
  );
}

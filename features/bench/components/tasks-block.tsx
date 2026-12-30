"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { ToolCheckbox, toolButton } from "@/components/kit";
import { setCardCompleted } from "@/features/stagebook/kanban/actions/board";
import { ToolInput } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { quickTask } from "../actions";
import type { BenchTask } from "../lib/blocks.server";
import { DUE_LABEL, DUE_ORDER, dayLabel, dueOf } from "../lib/time";

const PRIORITY: Record<string, string> = { urgente: "Urgente", alta: "Prioridade alta" };

/** Tarefas por prazo. Concluir, reabrir e anotar acontecem aqui mesmo. */
export function TasksBlock({ items, now }: { items: BenchTask[]; now: string }) {
  const router = useRouter();
  const { addToast } = useToast();
  // O servidor já devolve a lista sem a concluída. Ela fica aqui até a pessoa sair
  // da página, para quem marcou sem querer poder desmarcar.
  const [done, setDone] = useState<BenchTask[]>([]);
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();
  const today = new Date(now);

  const shown = [...items, ...done.filter((d) => !items.some((t) => t.id === d.id))];

  const toggle = async (task: BenchTask, checked: boolean) => {
    const flip = (on: boolean) => setDone((d) => (on ? [...d, task] : d.filter((t) => t.id !== task.id)));
    flip(checked);
    const result = await setCardCompleted(task.boardId, task.id, checked);
    if (!result.ok) {
      flip(!checked);
      addToast(result.error, "error");
    }
  };

  return (
    <div>
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          start(async () => {
            const result = await quickTask(title);
            if (!result.ok) return void addToast(result.error, "error");
            setTitle("");
            addToast(`Tarefa anotada no quadro “${result.data.board}”.`, "success");
            router.refresh();
          });
        }}
      >
        <div className="min-w-0 flex-1">
          <ToolInput aria-label="Nova tarefa" placeholder="Anotar uma tarefa" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <button type="submit" disabled={pending || !title.trim()} className={toolButton()}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />} Anotar
        </button>
      </form>
      {shown.length === 0 && <p className="text-sm leading-relaxed text-base-content/75">Nada com você agora. O que for atribuído a você em qualquer quadro aparece aqui.</p>}
      {DUE_ORDER.map((due) => {
        const list = shown.filter((t) => dueOf(t.dueAt, today) === due).sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? ""));
        if (!list.length) return null;
        return (
          <div key={due} className="mb-4 last:mb-0">
            <h3 className={cn("mb-1 text-[13px] font-semibold", due === "atrasadas" ? "text-error" : "text-base-content/70")}>{DUE_LABEL[due]}</h3>
            <ul className="divide-y divide-base-300 border-y border-base-300">
              {list.map((task) => {
                const finished = done.some((t) => t.id === task.id);
                return (
                  <li key={task.id} className="flex items-start gap-1">
                    <label className="flex cursor-pointer p-3 pl-1">
                      <ToolCheckbox tone="success" checked={finished} onChange={(e) => void toggle(task, e.target.checked)} aria-label={finished ? `Reabrir: ${task.title}` : `Concluir: ${task.title}`} />
                    </label>
                    <div className="min-w-0 flex-1 py-2.5">
                      <Link href={task.href} className={cn("block text-[15px] font-medium leading-snug hover:text-primary", finished && "text-base-content/60 line-through")}>
                        {task.title}
                      </Link>
                      <p className="mt-0.5 text-[13px] text-base-content/70">
                        {task.board}
                        {PRIORITY[task.priority] && <span className="font-semibold text-base-content">, {PRIORITY[task.priority].toLowerCase()}</span>}
                      </p>
                    </div>
                    {task.dueAt && due !== "hoje" && <span className={cn("shrink-0 py-2.5 text-[13px] tabular-nums", due === "atrasadas" ? "font-semibold text-error" : "text-base-content/70")}>{dayLabel(task.dueAt, today)}</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

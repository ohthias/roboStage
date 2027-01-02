"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2 } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { ToolTextarea, toolButton } from "@/components/kit";
import { NewTabNote } from "@/components/kit/TextLink";
import { createTestConclusion } from "@/features/labtest/actions/versions";
import type { ActionResult } from "@/lib/action-result";
import { eventToBoard, eventToPage, examToReview, notebookToPage, projectToBoard, testToPage, testToTask } from "../actions";
import type { StepAction } from "../lib/thread";

type Made = { href: string; title: string };

/** Cada ação leva o que já existe para a ferramenta seguinte. */
function runner(action: StepAction): { run: () => Promise<ActionResult<Made>>; open: boolean; done: string } | null {
  switch (action.kind) {
    case "tarefa":
      return { run: () => testToTask(action.testId), open: false, done: "Tarefa criada no Kanban e ligada ao teste." };
    case "revisao":
      return { run: () => examToReview(action.examId), open: false, done: "Tarefa de revisão criada no Kanban." };
    case "pagina":
      return { run: () => testToPage(action.testId), open: true, done: "Página criada com o resultado do teste." };
    case "quadro":
      return { run: () => eventToBoard(action.eventId), open: true, done: "Quadro criado e ligado ao evento." };
    case "roteiro":
      return { run: () => eventToPage(action.eventId), open: true, done: "Roteiro criado e ligado ao evento." };
    case "quadro-projeto":
      return { run: () => projectToBoard(action.projectId), open: true, done: "Quadro criado dentro do projeto." };
    case "pagina-caderno":
      return { run: () => notebookToPage(action.notebookId), open: true, done: "Página criada com as versões do robô." };
    default:
      return null;
  }
}

export function StepButton({ action, strong = false, onMat = false }: { action: StepAction; strong?: boolean; onMat?: boolean }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [pending, start] = useTransition();
  const [writing, setWriting] = useState(false);
  const look = toolButton({
    variant: strong ? "primary" : "outline",
    size: "sm",
    className: onMat ? "border-current! bg-transparent! text-inherit! hover:bg-white/10! focus-visible:outline-current" : undefined,
  });

  if (action.kind === "link") {
    return action.external ? (
      <a href={action.href} target="_blank" rel="noopener noreferrer" className={look}>
        {action.label} <ExternalLink aria-hidden="true" />
        <NewTabNote />
      </a>
    ) : (
      <Link href={action.href} className={look}>
        {action.label}
      </Link>
    );
  }

  if (action.kind === "conclusao") {
    return writing ? (
      <ConclusionForm testId={action.testId} versionId={action.versionId} onClose={() => setWriting(false)} />
    ) : (
      <button type="button" className={look} onClick={() => setWriting(true)}>
        {action.label}
      </button>
    );
  }

  const job = runner(action)!;
  return (
    <button
      type="button"
      className={look}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await job.run();
          if (!result.ok) return void addToast(result.error, "error");
          addToast(job.done, "success");
          if (job.open) router.push(result.data.href);
          else router.refresh();
        })
      }
    >
      {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
      {action.label}
    </button>
  );
}

function ConclusionForm({ testId, versionId, onClose }: { testId: string; versionId: string | null; onClose: () => void }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await createTestConclusion(testId, { kind: "descoberta", body, versionId });
          if (!result.ok) return void addToast(result.error, "error");
          addToast("Conclusão salva no teste.", "success");
          onClose();
          router.refresh();
        });
      }}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <label className="sr-only" htmlFor={`conclusao-${testId}`}>
        Conclusão do teste
      </label>
      <ToolTextarea ref={field} id={`conclusao-${testId}`} rows={3} maxLength={1000} required value={body} onChange={(e) => setBody(e.target.value)} placeholder="O que mudou no resultado?" />
      <div className="mt-2 flex gap-1.5">
        <button type="submit" disabled={pending || !body.trim()} className={toolButton({ variant: "primary" })}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />} Salvar
        </button>
        <button type="button" onClick={onClose} className={toolButton({ variant: "ghost" })}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

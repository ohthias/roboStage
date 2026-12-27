"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ClipboardCheck, ListChecks, Plus } from "lucide-react";
import { Segmented, ToolButton, ToolDialog, ToolEmpty } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import type { ExamKind } from "@/db/schema";
import { createExam } from "../actions/exams";
import { showCode } from "../lib/exam-core";
import { MAX_ITEMS } from "../lib/exam-core";
import ImportDialog from "./ImportDialog";
import type { ExamListItem } from "../lib/exams.server";
import { PhaseTag, when } from "./ui";

type Model = { id: string; title: string; description: string };
type Mock = { id: string; title: string; level: number; questions: number };

function Choice({ title, text, busy, onPick }: { title: string; text: string; busy: boolean; onPick: () => void }) {
  return (
    <button type="button" disabled={busy} onClick={onPick} className="w-full rounded-tl-xl rounded-br-xl border border-base-300 p-4 text-left hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60">
      <span className="block font-semibold">{title}</span>
      <span className="mt-0.5 block text-sm text-base-content/70">{text}</span>
    </button>
  );
}

export default function ExamList({ kind, exams, canCreate, startOpen, mocks, models }: { kind: ExamKind; exams: ExamListItem[]; canCreate: boolean; startOpen: boolean; mocks: Mock[]; models: Model[] }) {
  const [creating, setCreating] = useState(startOpen && canCreate);
  const [importing, setImporting] = useState(false);
  const [filter, setFilter] = useState<"todas" | "rascunho" | "aberta" | "encerrada">("todas");
  const [busy, run] = useTransition();
  const { addToast } = useToast();
  const router = useRouter();
  const mock = kind === "simulado";
  const noun = mock ? "simulado" : "prova";
  const shown = exams.filter((e) => filter === "todas" || e.phase === filter || (filter === "aberta" && e.phase === "agendada"));

  const make = (input: Parameters<typeof createExam>[0]) =>
    run(async () => {
      const r = await createExam({ kind, ...input }).catch(() => null);
      if (r?.ok) router.push(`/dashboard/ensino/provas/${r.data.id}`);
      else addToast(r?.error ?? "Sem conexão.", "error");
    });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Situação"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "todas", label: "Todas" },
            { value: "aberta", label: "Abertas" },
            { value: "rascunho", label: "Rascunhos" },
            { value: "encerrada", label: "Encerradas" },
          ]}
        />
        {canCreate && (
          <ToolButton variant="primary" icon={<Plus />} onClick={() => setCreating(true)}>
            {mock ? "Novo simulado" : "Nova prova"}
          </ToolButton>
        )}
      </div>
      {!shown.length ? (
        <ToolEmpty
          icon={mock ? <ListChecks /> : <ClipboardCheck />}
          title={exams.length ? "Nada nesta situação" : mock ? "Nenhum simulado ainda" : "Nenhuma prova ainda"}
          description={exams.length ? undefined : mock ? "Comece por um simulado pronto da OBR Teórica ou monte o seu." : "Monte com o banco da OBR Teórica, com as suas questões ou com um modelo rápido."}
          action={!exams.length && canCreate ? <ToolButton variant="primary" onClick={() => setCreating(true)}>Criar {noun}</ToolButton> : undefined}
        />
      ) : (
        <ul className="divide-y divide-base-300 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
          {shown.map((e) => (
            <li key={e.id}>
              <Link href={`/dashboard/ensino/provas/${e.id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4 hover:bg-base-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
                <span className="min-w-0 flex-1 basis-60">
                  <span className="block truncate font-semibold">{e.title}</span>
                  <span className="block text-sm text-base-content/65">
                    {e.questions} {e.questions === 1 ? "questão" : "questões"}
                    {e.closesAt && e.phase !== "encerrada" ? `, encerra ${when(e.closesAt)}` : ""}
                  </span>
                </span>
                {e.code && <span className="font-mono font-bold tracking-wider">{showCode(e.code)}</span>}
                <span className="text-sm tabular-nums">
                  {e.answered} {e.answered === 1 ? "entrega" : "entregas"}
                  {e.running ? `, ${e.running} respondendo` : ""}
                </span>
                <PhaseTag phase={e.phase} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {importing && (
        <ImportDialog
          open
          what="questions"
          busy={busy}
          max={MAX_ITEMS}
          onClose={() => setImporting(false)}
          submitLabel={(n) => `Criar ${noun} com ${n === 1 ? "1 questão" : `${n} questões`}`}
          onImport={(questions, title) => make({ questions, title })}
        />
      )}
      <ToolDialog open={creating} onClose={() => setCreating(false)} title={mock ? "Novo simulado" : "Nova prova"} description="Tudo pode ser mudado antes de abrir." size="lg" bodyClassName="max-h-[70vh]">
        <div className="space-y-5">
          <Choice busy={busy} title="Em branco" text="Escolha do banco, sorteie ou escreva as questões." onPick={() => make({})} />
          <Choice
            busy={busy}
            title="A partir de um arquivo"
            text="PDF, Markdown, Excel ou CSV. Você confere as questões antes."
            onPick={() => {
              setCreating(false);
              setImporting(true);
            }}
          />
          <section className="space-y-2">
            <h3 className="text-sm font-bold">Modelos rápidos</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {models.map((m) => (
                <Choice busy={busy} key={m.id} title={m.title} text={m.description} onPick={() => make({ model: m.id })} />
              ))}
            </div>
          </section>
          {mock && (
            <section className="space-y-2">
              <h3 className="text-sm font-bold">Simulados prontos da OBR Teórica</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {mocks.map((m) => (
                  <Choice busy={busy} key={m.id} title={m.title} text={`Nível ${m.level}, ${m.questions} questões`} onPick={() => make({ mock: m.id })} />
                ))}
              </div>
            </section>
          )}
        </div>
      </ToolDialog>
    </div>
  );
}

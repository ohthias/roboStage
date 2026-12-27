"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FileUp, Library, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { IconButton, ToolButton, ToolDialog, ToolEmpty, ToolInput, useToolConfirm } from "@robostage/stageui";
import { ToolSelectBox, ToolTag } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { ConnectionsPanel } from "@/features/engrena/connections/components/connections-panel";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import { PinToggle } from "@/features/stagebook/components/pin-toggle";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import { deleteQuestion, importQuestions, saveQuestion } from "../actions/exams";
import { MAX_IMPORT, type QuestionInput } from "../lib/exam-core";
import ImportDialog from "./ImportDialog";
import QuestionForm, { EMPTY_QUESTION, LEVELS } from "./QuestionForm";
import { Labeled } from "./ui";

export type OwnQuestion = QuestionInput & { id: string; folderId: string | null; tags: TagDTO[]; milestone: MilestoneDTO | null };

export default function QuestionBank({ questions, folders, canCreate, openId, startNew }: { questions: OwnQuestion[]; folders: { id: string; name: string }[]; canCreate: boolean; openId: string | null; startNew: boolean }) {
  const [open, setOpen] = useState<string | "nova" | null>(startNew && canCreate ? "nova" : openId);
  const [importing, setImporting] = useState(false);
  const [q, setQ] = useState("");
  const [theme, setTheme] = useState("");
  const current = questions.find((x) => x.id === open) ?? null;
  const [folder, setFolder] = useState(current?.folderId ?? "");
  const [busy, run] = useTransition();
  const { confirm, dialog } = useToolConfirm();
  const { addToast } = useToast();
  const router = useRouter();
  const themes = [...new Set(questions.map((x) => x.theme))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const shown = questions.filter((x) => (!theme || x.theme === theme) && x.statement.toLowerCase().includes(q.trim().toLowerCase()));
  const show = (id: string | null) => {
    setOpen(id);
    setFolder(questions.find((x) => x.id === id)?.folderId ?? "");
  };
  const save = (value: QuestionInput) =>
    run(async () => {
      const r = await saveQuestion(current?.id ?? null, value, folder || null).catch(() => null);
      if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
      addToast("Questão salva.", "success");
      show(null);
      router.refresh();
    });

  return (
    <div className="space-y-4">
      {dialog}
      <div className="flex flex-wrap items-center gap-2">
        <ToolInput type="search" icon={<Search />} aria-label="Buscar no enunciado" placeholder="Buscar no enunciado" className="min-w-40 flex-1 sm:max-w-sm" value={q} onChange={(e) => setQ(e.target.value)} />
        <ToolSelectBox className="w-auto max-w-56" aria-label="Tema" value={theme} onChange={(e) => setTheme(e.target.value)}>
          <option value="">Todos os temas</option>
          {themes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </ToolSelectBox>
        {canCreate && (
          <div className="ml-auto flex gap-2">
            <ToolButton icon={<FileUp />} onClick={() => setImporting(true)}>
              Importar
            </ToolButton>
            <ToolButton variant="primary" icon={<Plus />} onClick={() => show("nova")}>
              Nova questão
            </ToolButton>
          </div>
        )}
      </div>
      {!shown.length ? (
        <ToolEmpty icon={<Library />} title={questions.length ? "Nada com esses filtros" : "Nenhuma questão sua ainda"} description={questions.length ? undefined : "Escreva ou importe de um arquivo para usar em várias provas. As questões do banco da RoboStage aparecem ao montar a prova."} />
      ) : (
        <ul className="divide-y divide-base-300 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
          {shown.map((x) => (
            <li key={x.id} className="flex items-start gap-3 p-4">
              <button type="button" onClick={() => show(x.id)} className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <span className="line-clamp-2 break-words font-medium">{x.statement}</span>
                <span className="mt-1.5 flex flex-wrap gap-1.5">
                  <ToolTag tone="paper">{x.theme}</ToolTag>
                  <ToolTag tone="outline">{LEVELS.find((l) => l.id === x.difficulty)?.label}</ToolTag>
                  {x.tags.map((t) => (
                    <ToolTag key={t.id} tone="outline">
                      {t.name}
                    </ToolTag>
                  ))}
                </span>
              </button>
              <IconButton variant="ghost" size="xs" label="Abrir questão" icon={<Pencil />} onClick={() => show(x.id)} />
              <IconButton
                variant="ghost"
                size="xs"
                label="Excluir questão"
                icon={<Trash2 />}
                onClick={async () => {
                  if (!(await confirm({ title: "Excluir esta questão?", message: "As provas que já usam continuam com ela.", confirmLabel: "Excluir" }))) return;
                  run(async () => {
                    const r = await deleteQuestion(x.id).catch(() => null);
                    if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
                    router.refresh();
                  });
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {importing && (
        <ImportDialog
          open
          what="questions"
          busy={busy}
          max={MAX_IMPORT}
          onClose={() => setImporting(false)}
          submitLabel={(n) => (n === 1 ? "Importar 1 questão" : `Importar ${n} questões`)}
          onImport={(list) =>
            run(async () => {
              const r = await importQuestions(list).catch(() => null);
              if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
              addToast(r.data.added === 1 ? "1 questão importada." : `${r.data.added} questões importadas.`, "success");
              setImporting(false);
              router.refresh();
            })
          }
        />
      )}
      {open && (current || open === "nova") && (
        <ToolDialog open onClose={() => show(null)} title={current ? "Questão" : "Nova questão"} size="lg" bodyClassName="max-h-[75vh]">
          <div className="space-y-6">
            {canCreate ? (
              <QuestionForm
                key={open}
                initial={current ?? EMPTY_QUESTION}
                busy={busy}
                onCancel={() => show(null)}
                onSave={save}
                extra={
                  <Labeled label="Pasta">
                    <ToolSelectBox className="w-full" value={folder} onChange={(e) => setFolder(e.target.value)}>
                      <option value="">Sem pasta</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </ToolSelectBox>
                  </Labeled>
                }
              />
            ) : (
              current && <p className="whitespace-pre-line">{current.statement}</p>
            )}
            {current && (
              <div className="space-y-4 border-t border-base-300 pt-4">
                <PinToggle kind="question" resourceId={current.id} />
                <ResourceLabels kind="question" resourceId={current.id} initialTags={current.tags} initialMilestone={current.milestone} onChange={() => router.refresh()} />
                <ConnectionsPanel kind="question" id={current.id} />
              </div>
            )}
          </div>
        </ToolDialog>
      )}
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, FileUp, Library, Pencil, Plus, Save, Send, Trash2 } from "lucide-react";
import { IconButton, InlineAlert, Panel, ToolButton, ToolDialog, ToolEmpty, ToolInput, ToolSwitch } from "@robostage/stageui";
import { ToolCheckbox, ToolSelectBox, ToolTag, ToolTextarea } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import type { ExamItem, ExamKind } from "@/db/schema";
import { useDataGuard } from "@/features/trust/components/DataGuard";
import { importQuestions, publishExam, saveExam, saveQuestion, type ExamSettings } from "../actions/exams";
import { MAX_ITEMS, REVEALS, publishProblems, questionProblem, type QuestionInput } from "../lib/exam-core";
import QuestionForm, { EMPTY_QUESTION, LEVELS } from "./QuestionForm";
import ImportDialog from "./ImportDialog";
import QuestionPicker from "./QuestionPicker";
import { Labeled } from "./ui";

/** ISO ↔ campo datetime-local, no fuso do aparelho. */
const toField = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromField = (v: string) => (v ? new Date(v).toISOString() : null);

/** Configurações e questões. Em prova já aberta (`live`), só as configurações mudam. */
export default function ExamEditor({ id, kind, team, live, initial, folders }: { id: string; kind: ExamKind; team: boolean; live: boolean; initial: ExamSettings & { items: ExamItem[] }; folders: { id: string; name: string }[] }) {
  const { items: firstItems, ...firstSettings } = initial;
  const [s, setS] = useState<ExamSettings>(firstSettings);
  const [items, setItems] = useState(firstItems);
  const [dirty, setDirty] = useState(false);
  const [picking, setPicking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState<{ index: number | null; q: QuestionInput } | null>(null);
  const [keep, setKeep] = useState(true);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, run] = useTransition();
  const { guard, dialog: guardDialog } = useDataGuard();
  const { addToast } = useToast();
  const router = useRouter();
  const noun = kind === "simulado" ? "simulado" : "prova";

  const set = (p: Partial<ExamSettings>) => {
    setS((c) => ({ ...c, ...p }));
    setDirty(true);
  };
  const change = (next: ExamItem[]) => {
    setItems(next.slice(0, MAX_ITEMS));
    setDirty(true);
  };
  const move = (i: number, by: number) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    change(next);
  };
  const save = async () => {
    const r = await saveExam(id, { settings: s, items: live ? undefined : items }).catch(() => null);
    if (!r?.ok) {
      addToast(r?.error ?? "Sem conexão. Nada foi perdido; tente de novo.", "error");
      return false;
    }
    setDirty(false);
    return true;
  };
  const submitSave = () =>
    run(async () => {
      if (await save()) {
        addToast("Salvo.", "success");
        router.refresh();
      }
    });
  const open = () =>
    run(async () => {
      const found = publishProblems({ title: s.title, items, opensAt: s.opensAt ? new Date(s.opensAt) : null, closesAt: s.closesAt ? new Date(s.closesAt) : null }, new Date());
      setProblems(found);
      if (found.length || !(await save())) return;
      if (!(await guard({ content: [s.title, items], audience: team ? "team" : "public", action: "Abrir a prova" }))) return;
      const r = await publishExam(id).catch(() => null);
      if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
      addToast(team ? "Aberta. A equipe foi avisada." : "Aberta. Passe o código para a turma.", "success");
      router.refresh();
    });

  const saveItem = (q: QuestionInput) =>
    run(async () => {
      const index = editing!.index;
      const old = index === null ? null : items[index];
      let question = old?.question;
      if (keep && index === null) {
        const r = await saveQuestion(null, q).catch(() => null);
        if (r?.ok) question = r.data.id;
        else addToast(r?.error ?? "A questão entrou na prova, mas não foi para o seu banco.", "error");
      }
      const item: ExamItem = { ...q, id: old?.id ?? crypto.randomUUID().replace(/-/g, "").slice(0, 10), ...(question ? { question } : {}) };
      change(index === null ? [...items, item] : items.map((x, i) => (i === index ? item : x)));
      setEditing(null);
    });

  const addImported = (list: QuestionInput[]) =>
    run(async () => {
      if (keep) {
        const r = await importQuestions(list).catch(() => null);
        if (!r?.ok) addToast(r?.error ?? "As questões entraram na prova, mas não foram para o seu banco.", "error");
      }
      change([...items, ...list.map((q): ExamItem => ({ ...q, id: crypto.randomUUID().replace(/-/g, "").slice(0, 10) }))]);
      setImporting(false);
      addToast(`${list.length === 1 ? "1 questão adicionada" : `${list.length} questões adicionadas`}. Salve para guardar.`, "success");
    });
  const keepBox = (
    <label className="flex items-center gap-2 text-sm">
      <ToolCheckbox checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Guardar também no meu banco de questões
    </label>
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      {guardDialog}
      <div className="space-y-4">
        <Labeled label="Título">
          <ToolInput className="h-11 w-full text-base font-semibold" maxLength={160} value={s.title} onChange={(e) => set({ title: e.target.value })} />
        </Labeled>
        <Labeled label="Instruções para quem responde (opcional)">
          <ToolTextarea className="w-full" rows={2} maxLength={2000} value={s.description} onChange={(e) => set({ description: e.target.value })} />
        </Labeled>

        {!live && (
          <section aria-label="Questões" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">
                Questões <span className="font-mono text-sm font-normal text-base-content/60">{items.length}</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                <ToolButton icon={<FileUp />} disabled={items.length >= MAX_ITEMS} onClick={() => setImporting(true)}>
                  Importar arquivo
                </ToolButton>
                <ToolButton icon={<Library />} onClick={() => setPicking(true)}>
                  Escolher do banco
                </ToolButton>
                <ToolButton icon={<Plus />} disabled={items.length >= MAX_ITEMS} onClick={() => setEditing({ index: null, q: EMPTY_QUESTION })}>
                  Escrever
                </ToolButton>
              </div>
            </div>
            {!items.length && <ToolEmpty icon={<Library />} title="Nenhuma questão ainda" description="Importe um arquivo, escolha do banco, sorteie por nível e tema ou escreva as suas." />}
            <ol className="space-y-2">
              {items.map((q, i) => {
                const problem = questionProblem(q);
                return (
                  <li key={q.id} className="flex items-start gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
                    <span className="w-6 pt-0.5 text-right font-mono text-sm font-bold">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 break-words text-sm">{q.statement || "Sem enunciado"}</p>
                      <p className="mt-1.5 flex flex-wrap gap-1.5">
                        <ToolTag tone="paper">{q.theme}</ToolTag>
                        <ToolTag tone="outline">{LEVELS.find((l) => l.id === q.difficulty)?.label}</ToolTag>
                        {problem && <ToolTag tone="warning">{problem}</ToolTag>}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-0.5">
                      <IconButton size="xs" variant="ghost" label={`Subir questão ${i + 1}`} icon={<ArrowUp />} disabled={i === 0} onClick={() => move(i, -1)} />
                      <IconButton size="xs" variant="ghost" label={`Descer questão ${i + 1}`} icon={<ArrowDown />} disabled={i === items.length - 1} onClick={() => move(i, 1)} />
                      {!q.bank && <IconButton size="xs" variant="ghost" label={`Editar questão ${i + 1}`} icon={<Pencil />} onClick={() => setEditing({ index: i, q })} />}
                      <IconButton size="xs" variant="ghost" label={`Remover questão ${i + 1}`} icon={<Trash2 />} onClick={() => change(items.filter((x) => x.id !== q.id))} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </div>

      <div className="space-y-4 lg:sticky lg:top-4">
        <Panel title="Como vai ser aplicada">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Labeled label="Tempo (min)" hint="Vazio: sem limite">
                <ToolInput type="number" min={1} max={480} className="w-full" value={s.durationMinutes ?? ""} onChange={(e) => set({ durationMinutes: e.target.value === "" ? null : Math.round(Number(e.target.value)) })} />
              </Labeled>
              <Labeled label="Tentativas">
                <ToolInput type="number" min={1} max={20} className="w-full" value={s.maxAttempts} onChange={(e) => set({ maxAttempts: Math.max(1, Math.round(Number(e.target.value)) || 1) })} />
              </Labeled>
            </div>
            <Labeled label="Abre em" hint="Vazio: assim que você abrir">
              <ToolInput type="datetime-local" className="w-full" value={toField(s.opensAt)} onChange={(e) => set({ opensAt: fromField(e.target.value) })} />
            </Labeled>
            <Labeled label="Encerra em" hint="Vazio: quando você encerrar">
              <ToolInput type="datetime-local" className="w-full" value={toField(s.closesAt)} onChange={(e) => set({ closesAt: fromField(e.target.value) })} />
            </Labeled>
            <Labeled label="Quando mostrar nota e gabarito" hint={REVEALS.find((r) => r.id === s.reveal)?.hint}>
              <ToolSelectBox className="w-full" value={s.reveal} onChange={(e) => set({ reveal: e.target.value as ExamSettings["reveal"] })}>
                {REVEALS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </ToolSelectBox>
            </Labeled>
            <ToolSwitch label="Embaralhar questões" checked={s.shuffleQuestions} onChange={(shuffleQuestions) => set({ shuffleQuestions })} />
            <ToolSwitch label="Embaralhar alternativas" checked={s.shuffleOptions} onChange={(shuffleOptions) => set({ shuffleOptions })} />
            {team ? (
              <p className="text-xs text-base-content/65">Prova de equipe é sempre com login e aparece para todos os membros, sem código.</p>
            ) : (
              <div>
                <ToolSwitch label="Pedir login" checked={s.requireLogin} onChange={(requireLogin) => set({ requireLogin })} />
                <p className="mt-1 text-xs text-base-content/65">{s.requireLogin ? "Só responde quem tem conta. O limite de tentativas vale para a conta." : "O aluno digita só o nome. O limite de tentativas vale por aparelho."}</p>
              </div>
            )}
            <Labeled label="Pasta">
              <ToolSelectBox className="w-full" value={s.folderId ?? ""} onChange={(e) => set({ folderId: e.target.value || null })}>
                <option value="">Sem pasta</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </ToolSelectBox>
            </Labeled>
          </div>
        </Panel>
        {problems.length > 0 && (
          <InlineAlert type="warning" title="Falta pouco para abrir">
            <ul className="list-disc pl-4">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </InlineAlert>
        )}
        <div className="flex flex-wrap gap-2">
          <ToolButton icon={<Save />} disabled={busy || !dirty} onClick={submitSave}>
            {dirty ? "Salvar" : "Salvo"}
          </ToolButton>
          {!live && (
            <ToolButton variant="primary" icon={<Send />} disabled={busy} onClick={open}>
              Abrir {noun}
            </ToolButton>
          )}
        </div>
      </div>

      {picking && <QuestionPicker open onClose={() => setPicking(false)} items={items} room={MAX_ITEMS - items.length} onAdd={(more) => change([...items, ...more])} />}
      {importing && <ImportDialog open what="questions" busy={busy} max={MAX_ITEMS - items.length} onClose={() => setImporting(false)} extra={keepBox} submitLabel={(n) => (n === 1 ? "Adicionar 1 questão" : `Adicionar ${n} questões`)} onImport={addImported} />}
      {editing && (
        <ToolDialog open onClose={() => setEditing(null)} title={editing.index === null ? "Nova questão" : `Questão ${editing.index + 1}`} size="lg">
          <QuestionForm
            initial={editing.q}
            busy={busy}
            saveLabel={editing.index === null ? "Adicionar à prova" : "Atualizar"}
            onCancel={() => setEditing(null)}
            onSave={saveItem}
            extra={
              editing.index === null ? keepBox : null
            }
          />
        </ToolDialog>
      )}
    </div>
  );
}

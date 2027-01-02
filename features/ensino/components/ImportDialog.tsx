"use client";

import { useRef, useState } from "react";
import { Check, Download, FileUp, Pencil, TriangleAlert } from "lucide-react";
import { InlineAlert, ToolButton, ToolDialog, cn } from "@robostage/stageui";
import { ToolCheckbox, ToolRadio, ToolSpinner, ToolTag } from "@/components/kit";
import { missing, type ParsedQuestion } from "../import/parse-questions";
import type { Activity } from "../import/parse-activities";
import type { QuestionInput } from "../lib/exam-core";
import QuestionForm from "./QuestionForm";
import { CodeBox, LETTERS } from "./ui";

type Common = { open: boolean; onClose: () => void; busy?: boolean };
type Props =
  | (Common & { what: "questions"; max: number; submitLabel: (n: number) => string; onImport: (items: QuestionInput[], fileName: string) => void; extra?: React.ReactNode })
  | (Common & { what: "activities"; onImport: (items: Activity[], fileName: string) => void });

function save(data: BlobPart, name: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
const baseName = (n: string) => n.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();

/** Escolher arquivo → conferir → importar. Nada é salvo antes de a pessoa conferir. */
export default function ImportDialog(props: Props) {
  const { what, open, onClose, busy } = props;
  const [file, setFile] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [questions, setQuestions] = useState<ParsedQuestion[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());
  const [editing, setEditing] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const isQ = what === "questions";

  const back = () => {
    setFile(null);
    setQuestions([]);
    setActivities([]);
    setWarnings([]);
    setOff(new Set());
    setError(null);
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    back();
    setReading(true);
    try {
      const lib = await import("../import/read-file");
      const content = await lib.readFile(f);
      if (isQ) {
        const r = await lib.questionsFrom(content);
        if (!r.questions.length) throw new Error("Não achamos questões neste arquivo. Elas precisam ser numeradas, com alternativas a), b), c). Baixe um modelo para comparar.");
        setQuestions(r.questions);
        setWarnings(r.warnings);
      } else {
        const list = await lib.activitiesFrom(content, f.name);
        if (!list.length) throw new Error("Não achamos atividades neste arquivo. Baixe um modelo para comparar.");
        setActivities(list);
      }
      setFile(f.name);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Não conseguimos ler este arquivo.");
    } finally {
      setReading(false);
      if (input.current) input.current.value = "";
    }
  };
  const model = async (kind: "md" | "xlsx") => {
    const m = await import("../import/models");
    const name = isQ ? "modelo-questoes" : "modelo-atividades";
    if (kind === "md") save(isQ ? m.QUESTIONS_MD : m.ACTIVITIES_MD, `${name}.md`, "text/markdown;charset=utf-8");
    else save((await m.modelXlsx(what)) as BlobPart, `${name}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  };
  const toggle = (i: number) =>
    setOff((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  const chosen = questions.filter((_, i) => !off.has(i));
  const pending = chosen.filter(missing).length;
  const count = isQ ? chosen.length : activities.length - off.size;
  const tooMany = props.what === "questions" && count > props.max;
  const submit = () => {
    if (props.what === "questions") props.onImport(chosen.map(({ notes: _, correct, ...q }) => ({ ...q, correct: correct! })), baseName(file!));
    else props.onImport(activities.filter((_, i) => !off.has(i)), baseName(file!));
  };

  if (editing !== null && questions[editing]) {
    const { notes: _, correct, ...q } = questions[editing];
    return (
      <ToolDialog open onClose={() => setEditing(null)} title={`Corrigir questão ${editing + 1}`} size="lg" bodyClassName="max-h-[75vh]">
        <QuestionForm
          initial={{ ...q, options: q.options.length >= 2 ? q.options : [...q.options, "", ""].slice(0, 2), correct: correct ?? -1 }}
          saveLabel="Usar esta versão"
          onCancel={() => setEditing(null)}
          onSave={(v) => {
            setQuestions((list) => list.map((x, i) => (i === editing ? { ...v, notes: [] } : x)));
            setEditing(null);
          }}
        />
      </ToolDialog>
    );
  }

  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      title={isQ ? "Importar questões" : "Importar atividades"}
      description={file ?? (isQ ? "PDF, Markdown, Excel ou CSV" : "Atividades para o simulador da OBR, em PDF, Markdown, Excel ou CSV")}
      size={file ? "xl" : "md"}
      bodyClassName="max-h-[70vh]"
      footer={
        file ? (
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            {(pending > 0 || tooMany) && (
              <p className="mr-auto text-sm" role="status">
                {tooMany && props.what === "questions" ? `Cabem mais ${props.max}. Desmarque ${count - props.max}.` : pending === 1 ? "Falta resolver 1 questão ou desmarcá-la." : `Falta resolver ${pending} questões ou desmarcá-las.`}
              </p>
            )}
            <ToolButton variant="ghost" onClick={back}>
              Outro arquivo
            </ToolButton>
            <ToolButton variant="primary" disabled={!count || pending > 0 || tooMany || busy} onClick={submit}>
              {props.what === "questions" ? props.submitLabel(count) : count === 1 ? "Criar 1 aula" : `Criar ${count} aulas`}
            </ToolButton>
          </div>
        ) : undefined
      }
    >
      {!file ? (
        <div className="space-y-5">
          <button
            type="button"
            disabled={reading}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              void pick(e.dataTransfer.files[0]);
            }}
            className={cn("flex w-full flex-col items-center gap-2 rounded-tl-2xl rounded-br-2xl border-2 border-dashed px-4 py-10 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", over ? "border-primary bg-primary/10" : "border-base-300 hover:border-primary")}
          >
            {reading ? <ToolSpinner size="md" aria-hidden /> : <FileUp size={28} aria-hidden />}
            <span className="font-semibold">{reading ? "Lendo o arquivo" : "Escolher arquivo"}</span>
            <span className="text-sm text-base-content/70">ou solte aqui. Até 10 MB: .pdf, .md, .xlsx ou .csv</span>
          </button>
          <input ref={input} type="file" accept=".md,.markdown,.txt,.pdf,.xlsx,.csv" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void pick(e.target.files?.[0])} />
          {error && <InlineAlert type="error">{error}</InlineAlert>}
          <div className="space-y-2 text-sm">
            <p className="font-semibold">Comece por um modelo</p>
            <div className="flex flex-wrap gap-2">
              <ToolButton icon={<Download />} onClick={() => void model("xlsx")}>
                Excel
              </ToolButton>
              <ToolButton icon={<Download />} onClick={() => void model("md")}>
                Markdown
              </ToolButton>
            </div>
            <p className="text-base-content/70">
              {isQ
                ? "No PDF e no Markdown, numere as questões, use a), b), c) e escreva “Resposta: B”. O gabarito também pode ficar no fim."
                : "Cada título vira uma atividade. Escreva “Desafio: Primeira pista” para ligar à arena do simulador."}{" "}
              Figuras não são importadas. O arquivo é lido no seu navegador e não é guardado.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {warnings.map((w) => (
            <InlineAlert key={w}>{w}</InlineAlert>
          ))}
          {props.what === "questions" && props.extra}
          <ol className="space-y-3">
            {isQ
              ? questions.map((q, i) => {
                  const problem = missing(q);
                  const on = !off.has(i);
                  return (
                    <li key={i} className={cn("rounded-xl border p-4", on && problem ? "border-warning" : "border-base-300", !on && "opacity-60")}>
                      <div className="flex items-start gap-3">
                        <ToolCheckbox checked={on} onChange={() => toggle(i)} aria-label={`Importar questão ${i + 1}`} className="mt-1" />
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-sm font-bold">{i + 1}</span>
                            <ToolTag tone="paper">{q.theme}</ToolTag>
                            {on && problem && <ToolTag tone="warning">{problem}</ToolTag>}
                            {on && q.notes.map((n) => <ToolTag key={n} tone="outline">{n}</ToolTag>)}
                          </p>
                          <p className="mt-1.5 whitespace-pre-line break-words text-sm">{q.statement || "Sem enunciado"}</p>
                          {q.code && <CodeBox>{q.code}</CodeBox>}
                          <div role="radiogroup" aria-label={`Alternativa certa da questão ${i + 1}`} className="mt-2 space-y-1">
                            {q.options.map((o, j) => (
                              <label key={j} className={cn("flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1 text-sm hover:bg-base-200", q.correct === j && "bg-success/15")}>
                                <ToolRadio name={`import-${i}`} className="mt-0.5" checked={q.correct === j} onChange={() => setQuestions((l) => l.map((x, k) => (k === i ? { ...x, correct: j } : x)))} />
                                <span className="font-mono font-semibold">{LETTERS[j]}</span>
                                <span className="min-w-0 flex-1 break-words">{o || "(em branco)"}</span>
                                {q.correct === j && <Check size={15} className="mt-0.5 shrink-0" aria-hidden />}
                              </label>
                            ))}
                          </div>
                        </div>
                        <ToolButton size="xs" variant="ghost" icon={<Pencil />} onClick={() => setEditing(i)} aria-label={`Corrigir questão ${i + 1}`}>
                          Corrigir
                        </ToolButton>
                      </div>
                    </li>
                  );
                })
              : activities.map((a, i) => (
                  <li key={i} className={cn("rounded-xl border border-base-300 p-4", off.has(i) && "opacity-60")}>
                    <div className="flex items-start gap-3">
                      <ToolCheckbox checked={!off.has(i)} onChange={() => toggle(i)} aria-label={`Importar ${a.title}`} className="mt-1" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{a.title}</p>
                        <p className="mt-1 flex flex-wrap gap-1.5">
                          {a.challenges.map((c) => (
                            <ToolTag key={c.id} tone="success">
                              Desafio: {c.label}
                            </ToolTag>
                          ))}
                          {!a.challenges.length && <ToolTag tone="outline">Sem desafio do simulador</ToolTag>}
                        </p>
                        {a.unknown.length > 0 && (
                          <p className="mt-2 flex items-start gap-1.5 text-sm">
                            <TriangleAlert size={15} aria-hidden className="mt-0.5 shrink-0" />
                            Não conhecemos o desafio “{a.unknown.join("”, “")}”. Dá para ligar outro na página, com “/”.
                          </p>
                        )}
                        <p className="mt-2 line-clamp-4 whitespace-pre-line break-words text-sm text-base-content/70">{a.markdown.replace(/^#+\s*/gm, "")}</p>
                      </div>
                    </div>
                  </li>
                ))}
          </ol>
        </div>
      )}
    </ToolDialog>
  );
}

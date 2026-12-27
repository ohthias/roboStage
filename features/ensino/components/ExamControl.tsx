"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarPlus, Copy, Download, FileQuestion, KanbanSquare, Lock, MoreHorizontal, RefreshCw, Trash2, Undo2 } from "lucide-react";
import { InfoTile, InlineAlert, Panel, ToolButton, ToolDialog, ToolEmpty, ToolMenu, useToolConfirm } from "@robostage/stageui";
import { ToolSelectBox, ToolTable, toolButton } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import type { ExamItem, ExamKind } from "@/db/schema";
import { closeExam, createReviewTask, deleteAttempt, deleteExam, duplicateExam, exportResults, rotateCode, scheduleExam, unpublishExam } from "../actions/exams";
import { pct, showCode, type ExamPhase } from "../lib/exam-core";
import type { ExamResults } from "../lib/exams.server";
import { LETTERS, ThemeBars, when } from "./ui";
import type { ActionResult } from "@/lib/action-result";
import { textLink } from "@/components/kit/TextLink";

function useAct() {
  const [busy, run] = useTransition();
  const { addToast } = useToast();
  const router = useRouter();
  const act = <T,>(fn: () => Promise<ActionResult<T>>, done: string | ((data: T) => void)) =>
    run(async () => {
      const r = await fn().catch(() => null);
      if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
      if (typeof done === "string") addToast(done, "success");
      else done(r.data);
      router.refresh();
    });
  return { busy, act, addToast, router };
}

type Option = { id: string; label: string };
type Info = { id: string; kind: ExamKind; title: string; phase: ExamPhase; code: string | null; team: boolean; sessionId: string | null; canCreate: boolean };

/** Código, encerrar, duplicar e marcar. Tudo o que não é editar questão. */
export function ExamActions({ exam, answered, sessions, events }: { exam: Info; answered: number; sessions: Option[]; events: Option[] }) {
  const { busy, act, addToast, router } = useAct();
  const { confirm, dialog } = useToolConfirm();
  const [scheduling, setScheduling] = useState(false);
  const [target, setTarget] = useState(exam.sessionId ? `s:${exam.sessionId}` : "");
  const open = exam.phase === "aberta" || exam.phase === "agendada";
  const url = exam.code ? `${typeof window === "undefined" ? "" : window.location.origin}/prova/${showCode(exam.code)}` : "";
  const copy = (text: string, ok: string) => navigator.clipboard.writeText(text).then(() => addToast(ok, "success"), () => addToast("Não deu para copiar.", "error"));

  return (
    <>
      {dialog}
      {exam.code && (
        <section aria-label="Código de acesso" className="flex flex-wrap items-center justify-between gap-4 rounded-tl-2xl rounded-br-2xl bg-primary p-5 text-primary-content">
          <div>
            <p className="text-sm">Código para a turma, em robostage.com.br/prova</p>
            <p className="font-mono text-4xl font-bold tracking-widest sm:text-5xl">{showCode(exam.code)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ToolButton className="text-base-content" icon={<Copy />} onClick={() => copy(url, "Link copiado.")}>
              Copiar link
            </ToolButton>
            <ToolButton
              className="text-base-content"
              icon={<RefreshCw />}
              disabled={busy}
              onClick={async () => {
                if (await confirm({ title: "Trocar o código?", message: "O código atual para de funcionar. Quem já entrou continua respondendo.", confirmLabel: "Trocar", intent: "default" })) act(() => rotateCode(exam.id), "Código trocado.");
              }}
            >
              Trocar
            </ToolButton>
          </div>
        </section>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {open && (
          <ToolButton
            icon={<Lock />}
            disabled={busy}
            onClick={async () => {
              if (await confirm({ title: "Encerrar agora?", message: "Ninguém mais entra. Quem está respondendo entrega com o que já marcou.", confirmLabel: "Encerrar" })) act(() => closeExam(exam.id), "Encerrada.");
            }}
          >
            Encerrar
          </ToolButton>
        )}
        {exam.canCreate && (sessions.length > 0 || events.length > 0) && (
          <ToolButton icon={<CalendarPlus />} onClick={() => setScheduling(true)}>
            Marcar em treino ou evento
          </ToolButton>
        )}
        <ToolMenu
          label="Mais"
          icon={<MoreHorizontal />}
          items={[
            ...(exam.canCreate ? [{ label: "Duplicar", icon: <Copy size={14} />, onSelect: () => act(() => duplicateExam(exam.id), (d) => router.push(`/dashboard/ensino/provas/${d.id}`)) }] : []),
            ...(open && !answered && exam.canCreate ? [{ label: "Voltar para rascunho", icon: <Undo2 size={14} />, onSelect: () => act(() => unpublishExam(exam.id), "De volta para rascunho.") }] : []),
            {
              label: "Excluir",
              icon: <Trash2 size={14} />,
              danger: true,
              onSelect: async () => {
                if (await confirm({ title: `Excluir “${exam.title}”?`, message: answered ? `As respostas de ${answered === 1 ? "1 pessoa" : `${answered} pessoas`} são apagadas junto. Exporte antes, se precisar.` : "Não dá para desfazer.", confirmLabel: "Excluir" }))
                  act(() => deleteExam(exam.id), () => router.push(`/dashboard/ensino/${exam.kind === "simulado" ? "simulados" : "provas"}`));
              },
            },
          ]}
        />
      </div>
      <ToolDialog
        open={scheduling}
        onClose={() => setScheduling(false)}
        title="Marcar em treino ou evento"
        size="sm"
        footer={
          <ToolButton
            variant="primary"
            disabled={busy}
            onClick={() =>
              act(
                () => scheduleExam(exam.id, target.startsWith("e:") ? { eventId: target.slice(2) } : { sessionId: target.slice(2) || null }),
                () => {
                  setScheduling(false);
                  addToast("Marcado.", "success");
                },
              )
            }
          >
            Salvar
          </ToolButton>
        }
      >
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">Quando vai acontecer</span>
          <ToolSelectBox className="w-full" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Nenhum treino</option>
            {sessions.length > 0 && (
              <optgroup label="Treinos da equipe">
                {sessions.map((s) => (
                  <option key={s.id} value={`s:${s.id}`}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            )}
            {events.length > 0 && (
              <optgroup label="Eventos do calendário">
                {events.map((s) => (
                  <option key={s.id} value={`e:${s.id}`}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            )}
          </ToolSelectBox>
        </label>
        <p className="mt-2 text-xs text-base-content/65">No evento, a prova aparece em “Conexões”. No treino, na página dele.</p>
      </ToolDialog>
    </>
  );
}

/** Resultado por aluno, por questão e por tema. */
export function ExamResultsView({ exam, items, results: r, boards }: { exam: Info; items: ExamItem[]; results: ExamResults; boards: Option[] }) {
  const { busy, act, addToast } = useAct();
  const { confirm, dialog } = useToolConfirm();
  const [board, setBoard] = useState(boards[0]?.id ?? "");

  const download = () =>
    act(
      () => exportResults(exam.id),
      ({ csv }) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
        a.download = `${exam.title.normalize("NFD").replace(/[^\w ]/g, "").trim().replace(/ +/g, "-").toLowerCase() || "prova"}-resultados.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
      },
    );
  const order = items.map((item, i) => ({ item, i, s: r.questions[i] })).sort((a, b) => a.s.correct - b.s.correct);

  return (
    <div className="space-y-6">
      {dialog}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <InfoTile label="Entregaram" value={r.people.length} />
        <InfoTile label="Respondendo agora" value={r.running} />
        <InfoTile label="Média" value={r.average === null ? "Sem dados" : `${r.average}%`} />
        <InfoTile label={exam.team ? "Faltam" : "Questões"} value={exam.team ? r.missing.length : items.length} />
      </div>
      {!r.people.length ? (
        <ToolEmpty icon={<FileQuestion />} title="Ninguém entregou ainda" description="Os resultados aparecem aqui conforme as entregas chegam." />
      ) : (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Panel title="Por tema">
              <ThemeBars themes={r.themes} />
            </Panel>
            <Panel title="O que revisar">
              {r.weak.length ? (
                <div className="space-y-3">
                  <ul className="space-y-2">
                    {r.weak.map((t) => (
                      <li key={t.theme} className="flex items-center justify-between gap-3 text-sm">
                        <span>
                          <strong>{t.theme}</strong>, {pct(t.correct, t.total)}% de acerto
                        </span>
                        {board && (
                          <ToolButton size="xs" icon={<KanbanSquare />} disabled={busy} onClick={() => act(() => createReviewTask(exam.id, t.theme, board), "Tarefa criada no Kanban.")}>
                            Criar tarefa
                          </ToolButton>
                        )}
                      </li>
                    ))}
                  </ul>
                  {boards.length > 1 && (
                    <label className="block text-xs">
                      Quadro das tarefas
                      <ToolSelectBox className="mt-1 w-full" value={board} onChange={(e) => setBoard(e.target.value)}>
                        {boards.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label}
                          </option>
                        ))}
                      </ToolSelectBox>
                    </label>
                  )}
                  {!boards.length && (
                    <Link href="/dashboard/kanban" className={textLink("inline", "text-sm")}>
                      Crie um quadro no Kanban para virar tarefa
                    </Link>
                  )}
                </div>
              ) : (
                <p className="text-sm text-base-content/75">Todos os temas passaram de 60% de acerto.</p>
              )}
            </Panel>
          </div>

          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Por aluno</h2>
              <ToolButton icon={<Download />} disabled={busy} onClick={download}>
                Baixar CSV
              </ToolButton>
            </div>
            <div className="relative overflow-x-auto rounded-xl border border-base-300 bg-base-100">
              <ToolTable>
                <thead>
                  <tr>
                    <th scope="col">Nome</th>
                    <th scope="col">Nota</th>
                    <th scope="col">Certas</th>
                    <th scope="col">Tentativas</th>
                    <th scope="col">Tempo</th>
                    <th scope="col">Entregue</th>
                    <th scope="col">
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {r.people.map((p) => (
                    <tr key={p.key}>
                      <th scope="row" className="font-semibold">
                        {p.name}
                      </th>
                      <td className="tabular-nums">{p.pct}%</td>
                      <td className="tabular-nums">
                        {p.correct}/{p.total}
                      </td>
                      <td className="tabular-nums">{p.attempts}</td>
                      <td className="tabular-nums">{p.minutes} min</td>
                      <td className="whitespace-nowrap">{when(p.submittedAt)}</td>
                      <td>
                        <ToolButton
                          size="xs"
                          variant="ghost"
                          icon={<Trash2 />}
                          aria-label={`Apagar entrega de ${p.name}`}
                          onClick={async () => {
                            if (await confirm({ title: `Apagar a entrega de ${p.name}?`, message: "A tentativa mostrada nesta linha é apagada e a pessoa pode responder de novo, se a prova estiver aberta.", confirmLabel: "Apagar" })) act(() => deleteAttempt(exam.id, p.attemptId), "Entrega apagada.");
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </ToolTable>
            </div>
            {r.people.some((p) => p.attempts > 1) && <p className="text-xs text-base-content/65">Quem fez mais de uma tentativa aparece com a melhor.</p>}
            {r.missing.length > 0 && <InlineAlert title="Ainda não entregaram">{r.missing.join(", ")}</InlineAlert>}
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold">Por questão, das mais erradas para as mais certas</h2>
            <ul className="space-y-2">
              {order.map(({ item, i, s }) => (
                <li key={item.id} className="rounded-xl border border-base-300 bg-base-100 p-4">
                  <details>
                    <summary className="flex cursor-pointer items-start gap-3 text-sm">
                      <span className="font-mono font-bold">{i + 1}</span>
                      <span className="line-clamp-2 min-w-0 flex-1">{item.statement}</span>
                      <span className="shrink-0 font-semibold tabular-nums">{pct(s.correct, s.answered)}% certas</span>
                    </summary>
                    <ul className="mt-3 space-y-1 text-sm">
                      {item.options.map((o, j) => (
                        <li key={j} className="flex items-baseline gap-2">
                          <span className="font-mono font-semibold">{LETTERS[j]}</span>
                          <span className={`min-w-0 flex-1 ${j === item.correct ? "font-semibold" : ""}`}>
                            {o}
                            {j === item.correct && " (certa)"}
                          </span>
                          <span className="tabular-nums">{s.picks[j]}</span>
                        </li>
                      ))}
                      {s.blank > 0 && <li className="text-base-content/65">Em branco: {s.blank}</li>}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {!exam.canCreate && (
        <p className="text-sm text-base-content/70">
          Sua conta não cria provas agora, mas esta continua sua: dá para encerrar, ver resultados e exportar.{" "}
          <Link href="/dashboard/settings?tab=preferencias" className={toolButton({ variant: "ghost", size: "xs" })}>
            Ver configurações
          </Link>
        </p>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Clock, CloudOff, Play, Send, X } from "lucide-react";
import { InlineAlert, ToolButton, ToolInput, cn, useToolConfirm } from "@robostage/stageui";
import { ToolProgress, ToolTag, toolButton } from "@/components/kit";
import type { ActionResult } from "@/lib/action-result";
import { beginExam, finishExam, openExam, saveAnswers } from "../actions/answer";
import type { ExamRef, StudentState } from "../lib/answer.server";
import { CodeBox, LETTERS, Labeled, when } from "./ui";
import { textLink } from "@/components/kit/TextLink";

const clock = (s: number) => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
type Answers = Record<string, number | null>;

/** Respostas que ainda não chegaram ao servidor sobrevivem a fechar a aba. */
const backup = {
  key: (id: string) => `rs-prova:${id}`,
  read(id: string): Answers {
    try {
      const v = JSON.parse(localStorage.getItem(this.key(id)) ?? "{}");
      return v && typeof v === "object" ? v : {};
    } catch {
      return {};
    }
  },
  write(id: string, v: Answers) {
    try {
      if (Object.keys(v).length) localStorage.setItem(this.key(id), JSON.stringify(v));
      else localStorage.removeItem(this.key(id));
    } catch {
      /* navegador sem armazenamento: segue só com o servidor */
    }
  },
};

/**
 * Prova do ponto de vista do aluno: entrada, questões e resultado. O tempo e a
 * nota vêm do servidor; aqui só há a tela.
 */
export default function ExamRunner({ initial, entry, code, guide }: { initial: StudentState; entry: ExamRef; code?: string; guide?: string }) {
  const [state, setState] = useState(initial);
  const [ref, setRef] = useState<ExamRef>(entry);
  const apply = (s: StudentState) => {
    setState(s);
    // Depois de entrar, o endereço passa a ser o da tentativa: abre mesmo se o código mudar.
    if ("code" in ref && (s.running || s.done.length)) {
      setRef({ id: s.exam.id });
      window.history.replaceState(null, "", `/prova/r/${s.exam.id}`);
    }
  };
  return (
    <div className="mx-auto w-full max-w-3xl">
      {state.running ? <Sitting inPanel={!!guide} key={state.running.id} state={state} running={state.running} entry={ref} onState={apply} /> : <Lobby state={state} entry={ref} code={code} guide={guide} onState={apply} />}
    </div>
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs text-base-content/60">{label}</dt>
    <dd className="font-semibold">{value}</dd>
  </div>
);

function Lobby({ state, entry, code, guide, onState }: { state: StudentState; entry: ExamRef; code?: string; guide?: string; onState: (s: StudentState) => void }) {
  const { exam, me, done } = state;
  const [name, setName] = useState("");
  const [other, setOther] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const asksName = !exam.requireLogin && (!me || other);
  const noun = exam.kind === "simulado" ? "simulado" : "prova";

  const start = async () => {
    setBusy(true);
    setError(null);
    const r = await beginExam(entry, asksName ? name : null, other).catch(() => null);
    setBusy(false);
    if (r?.ok) onState(r.data);
    else setError(r?.error ?? "Sem conexão. Tente de novo.");
  };
  const review = done.find((d) => d.id === open)?.review;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm text-base-content/65">
          {exam.kind === "simulado" ? "Simulado" : "Prova"} de {exam.by}
        </p>
        <h1 className="stage-display break-words text-3xl sm:text-4xl">{exam.title}</h1>
        {exam.description && <p className="max-w-prose whitespace-pre-line text-base-content/75">{exam.description}</p>}
      </header>

      <dl className="grid grid-cols-2 gap-4 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5 sm:grid-cols-4">
        <Fact label="Questões" value={String(exam.questions)} />
        <Fact label="Tempo" value={exam.durationMinutes ? `${exam.durationMinutes} min` : "Sem limite"} />
        <Fact label="Tentativas" value={`${done.length} de ${exam.maxAttempts}`} />
        <Fact label={exam.phase === "agendada" ? "Abre" : exam.phase === "encerrada" ? "Encerrou" : "Encerra"} value={when(exam.phase === "agendada" ? exam.opensAt : exam.closesAt) ?? "Quando o autor fechar"} />
      </dl>

      {exam.phase === "agendada" && <InlineAlert title="Ainda não abriu">Volte em {when(exam.opensAt)}, horário de Brasília.</InlineAlert>}
      {exam.phase === "encerrada" && !done.length && <InlineAlert title="Encerrada">Não dá mais para responder.</InlineAlert>}

      {state.needsLogin && exam.phase === "aberta" && (
        <InlineAlert
          title="Esta prova pede login"
          action={
            <Link href={`/sign-in?redirect_url=${encodeURIComponent(code ? `/prova/${code}` : `/prova/r/${exam.id}`)}`} className={toolButton({ variant: "primary" })}>
              Entrar
            </Link>
          }
        >
          Entre na sua conta e você volta para cá.
        </InlineAlert>
      )}

      {(state.canStart || (other && exam.phase === "aberta")) && (
        <form
          className="space-y-4 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void start();
          }}
        >
          {asksName ? (
            <Labeled label="Seu nome" hint="Só quem aplicou a prova vê. Use o nome combinado com a turma; não precisa de e-mail nem conta.">
              <ToolInput className="h-11 w-full" required minLength={2} maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
            </Labeled>
          ) : (
            me && (
              <p className="text-sm">
                Respondendo como <strong>{me.name}</strong>. {exam.team ? "Técnicos e mentores da equipe veem" : "Quem aplicou a prova vê"} seu nome, suas respostas e sua nota.
              </p>
            )
          )}
          {exam.durationMinutes && <p className="text-sm text-base-content/70">O tempo começa quando você apertar o botão e não pausa se a página fechar.</p>}
          <div className="flex flex-wrap items-center gap-3">
            <ToolButton type="submit" variant="primary" icon={<Play />} disabled={busy} className="h-11 px-5">
              {done.length && !other ? "Tentar de novo" : `Começar ${noun}`}
            </ToolButton>
            {guide && (
              <Link href={guide} className={textLink("inline", "text-sm")}>
                Voltar
              </Link>
            )}
          </div>
        </form>
      )}
      {error && <InlineAlert type="error">{error}</InlineAlert>}

      {done.length > 0 && (
        <section className="space-y-3" aria-label="Suas entregas">
          <h2 className="text-lg font-bold">Entregue{me && !me.account ? ` por ${me.name}` : ""}</h2>
          <ul className="divide-y divide-base-300 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
            {done.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold">
                    {exam.maxAttempts > 1 ? `Tentativa ${d.number}` : "Sua prova"} · {when(d.submittedAt)}
                  </p>
                  <p className="text-sm text-base-content/70">
                    {d.score ? `${d.score.correct} de ${d.score.total} certas (${d.score.pct}%)` : exam.reveal === "nunca" ? "O resultado fica com quem aplicou." : "O resultado aparece aqui quando a prova encerrar."}
                  </p>
                  {d.score && d.score.weak.length > 0 && <p className="mt-1 text-sm">Vale revisar: {d.score.weak.join(", ")}.</p>}
                </div>
                {d.review && (
                  <ToolButton aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? null : d.id)}>
                    {open === d.id ? "Fechar correção" : "Ver correção"}
                  </ToolButton>
                )}
              </li>
            ))}
          </ul>
          {entry && !me?.account && <p className="text-sm text-base-content/65">Para ver o resultado depois, abra este mesmo endereço neste aparelho.</p>}
          {!me?.account && me && !other && exam.phase === "aberta" && !exam.requireLogin && (
            <ToolButton variant="ghost" onClick={() => setOther(true)}>
              Outra pessoa vai responder neste aparelho
            </ToolButton>
          )}
        </section>
      )}

      {review && (
        <ol className="space-y-4">
          {review.map((q, i) => (
            <li key={i} className="rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-bold">Questão {i + 1}</span>
                <ToolTag tone="paper">{q.theme}</ToolTag>
                <ToolTag tone={q.picked === q.correct ? "success" : "error"}>{q.picked === null ? "Em branco" : q.picked === q.correct ? "Certa" : "Errada"}</ToolTag>
              </div>
              <p className="mt-2 whitespace-pre-line">{q.statement}</p>
              {q.code && <CodeBox>{q.code}</CodeBox>}
              <ul className="mt-3 space-y-1.5 text-sm">
                {q.options.map((o, j) => (
                  <li key={j} className={cn("flex gap-2 rounded-lg px-2 py-1.5", j === q.correct ? "bg-success/15" : j === q.picked ? "bg-error/12" : "")}>
                    <span className="font-mono font-semibold">{LETTERS[j]}</span>
                    <span className="min-w-0 flex-1 break-words">{o}</span>
                    {j === q.correct ? <Check size={16} aria-label="Resposta certa" className="mt-0.5 shrink-0" /> : j === q.picked ? <X size={16} aria-label="Sua resposta" className="mt-0.5 shrink-0" /> : null}
                  </li>
                ))}
              </ul>
              {q.explanation && <p className="mt-3 border-t border-base-300 pt-3 text-sm text-base-content/75">{q.explanation}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Sitting({ inPanel, state, running, entry, onState }: { inPanel: boolean; state: StudentState; running: NonNullable<StudentState["running"]>; entry: ExamRef; onState: (s: StudentState) => void }) {
  const { items } = running;
  const [answers, setAnswers] = useState<Answers>(running.answers);
  const [at, setAt] = useState(() => Math.max(0, items.findIndex((q) => running.answers[q.id] === undefined)));
  const [link, setLink] = useState<"ok" | "saving" | "offline">("ok");
  const [left, setLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const { confirm, dialog } = useToolConfirm();
  const pending = useRef<Answers>({});
  const flushing = useRef(false);
  const finished = useRef(false);
  const latest = useRef(answers);
  const heading = useRef<HTMLParagraphElement>(null);
  const skew = useMemo(() => new Date(running.now).getTime(), [running.now]);

  const reload = useCallback(async () => {
    const r = await openExam(entry).catch(() => null);
    if (r?.ok) onState(r.data);
  }, [entry, onState]);

  /** Envia o que falta. Uma chamada por vez; se falhar, o que não foi continua na fila. */
  const flush = useCallback(async () => {
    if (flushing.current || finished.current || !Object.keys(pending.current).length) return;
    flushing.current = true;
    setLink(navigator.onLine ? "saving" : "offline");
    let next: "ok" | "offline" | "over" = "ok";
    while (next === "ok" && Object.keys(pending.current).length) {
      const batch = pending.current;
      pending.current = {};
      const r = await saveAnswers(entry, running.id, batch).catch(() => null);
      if (r?.ok) {
        backup.write(running.id, pending.current);
        if (r.data.over) next = "over";
      } else {
        pending.current = { ...batch, ...pending.current };
        if (r) setError(r.error);
        next = "offline";
      }
    }
    flushing.current = false;
    if (next === "over") void reload();
    else setLink(next);
  }, [entry, running.id, reload]);

  // Retoma o que ficou só neste aparelho e insiste enquanto houver fila.
  useEffect(() => {
    const lost = backup.read(running.id);
    const known = Object.fromEntries(Object.entries(lost).filter(([id]) => items.some((q) => q.id === id)));
    if (Object.keys(known).length) {
      pending.current = known;
      const merged = { ...latest.current, ...known };
      latest.current = merged;
      queueMicrotask(() => setAnswers(merged));
      void flush();
    }
    const id = setInterval(() => void flush(), 4000);
    const online = () => void flush();
    const offline = () => setLink("offline");
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, [flush, items, running.id]);

  const finish = useCallback(
    async (auto = false) => {
      if (finished.current) return;
      finished.current = true;
      setSending(true);
      setError(null);
      const r: ActionResult<StudentState> | null = await finishExam(entry, running.id, latest.current).catch(() => null);
      setSending(false);
      if (r?.ok) {
        backup.write(running.id, {});
        onState(r.data);
      } else {
        finished.current = false;
        setError(auto ? "O tempo acabou e estamos sem conexão. O que já estava salvo vale; tentaremos entregar de novo." : (r?.error ?? "Sem conexão. Suas respostas continuam aqui; tente entregar de novo."));
      }
    },
    [entry, onState, running.id],
  );

  // Relógio: diferença para a hora do servidor, então mexer na hora do aparelho não muda nada.
  useEffect(() => {
    if (!running.deadline) return;
    const mounted = performance.now();
    const end = new Date(running.deadline).getTime();
    let lastTry = 0;
    const tick = () => {
      const now = skew + (performance.now() - mounted);
      const s = Math.max(0, Math.ceil((end - now) / 1000));
      setLeft(s);
      if (s === 0 && performance.now() - lastTry > 5000) {
        lastTry = performance.now();
        void finish(true);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [finish, running.deadline, skew]);

  const pick = (id: string, value: number | null) => {
    const next = { ...latest.current, [id]: value };
    latest.current = next;
    setAnswers(next);
    pending.current = { ...pending.current, [id]: value };
    backup.write(running.id, pending.current);
    void flush();
  };
  const go = (i: number) => {
    setAt(i);
    requestAnimationFrame(() => heading.current?.focus());
  };

  const q = items[at];
  const count = items.filter((x) => typeof answers[x.id] === "number").length;
  const ask = async () => {
    const blank = items.length - count;
    if (await confirm({ title: "Entregar agora?", message: blank ? `${blank === 1 ? "Há 1 questão em branco" : `Há ${blank} questões em branco`}. Depois de entregar, não dá para mudar.` : "Depois de entregar, não dá para mudar.", confirmLabel: "Entregar", cancelLabel: "Continuar respondendo", intent: "default" })) void finish();
  };

  return (
    <div className="space-y-5">
      {dialog}
      <header className={cn("sticky z-20 -mx-4 space-y-2 border-b border-base-300 bg-base-100 px-4 py-3 sm:mx-0 sm:rounded-b-xl sm:border-x", inPanel ? "top-12" : "top-16")}>
        <div className="flex items-center justify-between gap-3">
          <h1 className="min-w-0 truncate font-bold">{state.exam.title}</h1>
          <div className="flex shrink-0 items-center gap-3 text-sm">
            <span role="status" className="flex items-center gap-1 text-base-content/70">
              {link === "offline" ? (
                <>
                  <CloudOff size={14} aria-hidden /> Sem conexão
                </>
              ) : link === "saving" ? (
                "Salvando"
              ) : (
                "Salvo"
              )}
            </span>
            {left !== null && (
              <span className={cn("flex items-center gap-1 font-mono text-base font-bold tabular-nums", left < 60 && "text-error")}>
                <Clock size={15} aria-hidden />
                <span className="sr-only">Tempo restante </span>
                {clock(left)}
              </span>
            )}
          </div>
        </div>
        <ToolProgress className="h-1.5" value={count} max={items.length} aria-label={`${count} de ${items.length} respondidas`} />
        <p className="sr-only" aria-live="polite">
          {left !== null && left <= 300 && left > 295 ? "Faltam 5 minutos." : left !== null && left <= 60 && left > 55 ? "Falta 1 minuto." : ""}
        </p>
      </header>

      {error && <InlineAlert type="error">{error}</InlineAlert>}

      <fieldset className="rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5 sm:p-7">
        <legend className="sr-only">{q.statement}</legend>
        <p ref={heading} tabIndex={-1} className="text-sm font-semibold text-base-content/65 outline-none">
          Questão {at + 1} de {items.length}
        </p>
        <p className="mt-2 whitespace-pre-line break-words text-lg leading-relaxed">{q.statement}</p>
        {q.code && <CodeBox>{q.code}</CodeBox>}
        <div className="mt-5 space-y-2">
          {q.options.map((o, i) => (
            <label
              key={i}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary motion-reduce:transition-none",
                answers[q.id] === i ? "border-primary bg-primary/10" : "border-base-300 hover:bg-base-200",
              )}
            >
              <input type="radio" name={q.id} className="sr-only" checked={answers[q.id] === i} onChange={() => pick(q.id, i)} disabled={sending} />
              <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-tl-lg rounded-br-lg font-mono text-sm font-bold", answers[q.id] === i ? "bg-primary text-primary-content" : "bg-base-200")}>
                {LETTERS[i]}
              </span>
              <span className="min-w-0 break-words">{o}</span>
            </label>
          ))}
        </div>
        {typeof answers[q.id] === "number" && (
          <ToolButton variant="ghost" size="xs" className="mt-3" onClick={() => pick(q.id, null)}>
            Limpar resposta
          </ToolButton>
        )}
      </fieldset>

      <div className="flex items-center justify-between gap-3">
        <ToolButton icon={<ArrowLeft />} disabled={at === 0} onClick={() => go(at - 1)} className="h-11">
          Anterior
        </ToolButton>
        {at < items.length - 1 ? (
          <ToolButton variant="primary" iconRight={<ArrowRight />} onClick={() => go(at + 1)} className="h-11">
            Próxima
          </ToolButton>
        ) : (
          <ToolButton variant="primary" icon={<Send />} disabled={sending} onClick={() => void ask()} className="h-11">
            Entregar
          </ToolButton>
        )}
      </div>

      <nav aria-label="Questões" className="flex flex-wrap gap-1.5">
        {items.map((x, i) => {
          const ok = typeof answers[x.id] === "number";
          return (
            <button
              key={x.id}
              type="button"
              onClick={() => go(i)}
              aria-current={i === at ? "step" : undefined}
              aria-label={`Questão ${i + 1}, ${ok ? "respondida" : "em branco"}`}
              className={cn("grid size-10 place-items-center rounded-lg border font-mono text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", ok ? "border-primary/40 bg-primary/12 font-bold" : "border-base-300", i === at && "ring-2 ring-base-content/50")}
            >
              {i + 1}
            </button>
          );
        })}
      </nav>
      {at < items.length - 1 && (
        <ToolButton variant="ghost" icon={<Send />} disabled={sending} onClick={() => void ask()}>
          Entregar agora
        </ToolButton>
      )}
    </div>
  );
}

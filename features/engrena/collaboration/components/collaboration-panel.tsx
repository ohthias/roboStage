"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AtSign, Check, ChevronDown, Flag, Loader2, MessageSquare, Send, Trash2, UserCheck, X } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { answerReview, askReview, getCollaboration, postComment, removeComment, type CollaborationData } from "../actions";
import type { ResourceKind } from "../../shared/resources";
import { IconButton, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolTextarea, ToolTag, toolButton } from "@/components/kit";
import { reportHref } from "@/features/trust/lib/catalog";
import { cn } from "@robostage/stageui/lib";

const REVIEW_LABEL = {
  pendente: { label: "Aguardando", tone: "warning" },
  aprovado: { label: "Aprovado", tone: "success" },
  alteracoes: { label: "Pediu alterações", tone: "error" },
  cancelado: { label: "Cancelado", tone: "paper" },
} as const;

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

/** Realça as menções (@Nome) no texto do comentário. */
function CommentBody({ body, names }: { body: string; names: string[] }) {
  if (!names.length) return <>{body}</>;
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = body.split(new RegExp(`(@(?:${escaped.join("|")}))`, "g"));
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("@") && names.includes(p.slice(1)) ? (
          <span key={i} className="rounded bg-primary/10 px-0.5 font-medium text-primary">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/**
 * Comentários com menções e pedidos de revisão de qualquer recurso. Atualiza
 * sozinho quando a aba volta a ficar visível (sem conexão permanente).
 */
/**
 * Comentários e revisões de um recurso. Com `collapsible` (documentos), começa
 * recolhido mostrando só a contagem; abre sozinho quando há um pedido de
 * revisão esperando por quem está vendo.
 */
export function CollaborationPanel({
  kind,
  id,
  className = "",
  collapsible = false,
}: {
  kind: ResourceKind;
  id: string;
  className?: string;
  collapsible?: boolean;
}) {
  const [expanded, setExpanded] = useState<boolean | null>(null);
  const { addToast } = useToast();
  const [data, setData] = useState<CollaborationData | null>(null);
  const [text, setText] = useState("");
  const [mentions, setMentions] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [reviewer, setReviewer] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");
  const [answer, setAnswer] = useState("");
  const [pending, start] = useTransition();
  const area = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(() => {
    getCollaboration(kind, id).then((r) => r.ok && setData(r.data));
  }, [kind, id]);

  useEffect(() => {
    load();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [load]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) {
        addToast(r.error ?? "Não foi possível concluir.", "error");
        return;
      }
      done?.();
      load();
    });

  if (!data) return null;
  const awaitingMe = data.reviews.some((r) => r.status === "pendente" && r.reviewer.id === data.me);
  const isOpen = !collapsible || (expanded ?? awaitingMe);
  const others = data.people.filter((p) => p.id !== data.me);
  const nameOf = (uid: string) => data.people.find((p) => p.id === uid)?.name ?? "Alguém";
  const mentionNames = data.people.map((p) => p.name).filter((n): n is string => !!n);

  const mention = (uid: string) => {
    const name = nameOf(uid);
    setMentions((m) => (m.includes(uid) ? m : [...m, uid]));
    setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}@${name} `);
    setPicking(false);
    area.current?.focus();
  };

  return (
    <section aria-label="Comentários e revisões" className={`no-print space-y-4 rounded-xl border border-base-300 px-4 py-3 ${className}`}>
      <div className="flex items-center gap-2">
        <MessageSquare size={15} className="text-[#D96936]" />
        <h2 className="flex-1 text-sm font-semibold text-base-content/70">
          {collapsible ? (
            <button
              type="button"
              className="flex w-full items-center gap-2 text-left hover:text-base-content"
              aria-expanded={isOpen}
              onClick={() => setExpanded(!isOpen)}
            >
              {data.comments.length ? `${data.comments.length} ${data.comments.length === 1 ? "comentário" : "comentários"}` : "Comentários"}
              {data.reviews.some((r) => r.status === "pendente") && (
                <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-base-content/70">revisão pendente</span>
              )}
              <ChevronDown size={14} className={`ml-auto text-base-content/40 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>
          ) : data.comments.length ? (
            `${data.comments.length} ${data.comments.length === 1 ? "comentário" : "comentários"}`
          ) : (
            "Comentários"
          )}
        </h2>
      </div>
      {isOpen && (
      <>

      {data.comments.length > 0 && (
        <ul className="space-y-3">
          {data.comments.map((c) => (
            <li key={c.id} className="group flex gap-2.5 text-sm">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-base-200 text-xs font-semibold" aria-hidden="true">
                {(c.author.name ?? "?").slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-base-content/50">
                  <b className="text-base-content/80">{c.author.name ?? "Alguém"}</b> · {when(c.createdAt)}
                </p>
                <p className="mt-0.5 whitespace-pre-line break-words">
                  <CommentBody body={c.body} names={mentionNames} />
                </p>
              </div>
              {c.author.id !== data.me && (
                <Link href={reportHref({ comment: c.id })} title="Denunciar comentário" className={toolButton({ variant: "ghost", size: "xs", square: true, className: "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100" })}>
                  <Flag size={12} aria-hidden />
                  <span className="sr-only">Denunciar comentário</span>
                </Link>
              )}
              {c.canDelete && (
                <IconButton label="Apagar comentário" icon={<Trash2 size={12} />} size="xs" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100" type="button" onClick={() => run(() => removeComment(c.id))} />
              )}
            </li>
          ))}
        </ul>
      )}

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          const used = mentions.filter((uid) => text.includes(`@${nameOf(uid)}`));
          run(() => postComment(kind, id, text, used), () => {
            setText("");
            setMentions([]);
          });
        }}
      >
        <ToolTextarea
          ref={area}
          className="w-full"
          rows={2}
          maxLength={4000}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value.endsWith("@") && others.length) setPicking(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
          }}
          placeholder={others.length ? "Comente… use @ para citar alguém da equipe" : "Comente…"}
          aria-label="Novo comentário"
        />
        <div className="flex items-center gap-2">
          {others.length > 0 && (
            <div className="relative">
              <ToolButton type="button" variant="ghost" size="xs" className="gap-1" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
                <AtSign size={12} /> Citar
              </ToolButton>
              {picking && (
                <ul className="absolute bottom-full left-0 z-20 mb-1 max-h-48 w-56 overflow-y-auto rounded-xl border border-base-300 bg-base-100 p-1 shadow-lg" role="listbox">
                  {others.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-base-200"
                        onClick={() => {
                          setText((t) => (t.endsWith("@") ? t.slice(0, -1) : t));
                          mention(p.id);
                        }}
                      >
                        {p.name ?? "Sem nome"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <span className="flex-1 text-[11px] text-base-content/40">Ctrl + Enter envia</span>
          <ToolButton type="submit" variant="primary" size="xs" className="gap-1" disabled={pending || !text.trim()}>
            {pending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} Comentar
          </ToolButton>
        </div>
      </form>

      {data.team && (
        <div className="border-t border-base-300 pt-3">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-base-content/45">
            <UserCheck size={12} /> Revisões
          </h3>
          {data.reviews.length > 0 && (
            <ul className="mb-3 space-y-2">
              {data.reviews.map((r) => (
                <li key={r.id} className="rounded-lg bg-base-200/50 px-3 py-2 text-sm">
                  <p className="flex flex-wrap items-center gap-2">
                    <span>
                      <b>{r.requestedBy.name ?? "Alguém"}</b> pediu para <b>{r.reviewer.name ?? "Alguém"}</b>
                    </span>
                    <ToolTag tone={REVIEW_LABEL[r.status].tone} className="h-4 px-1 text-[10px]">{REVIEW_LABEL[r.status].label}</ToolTag>
                  </p>
                  {r.message && <p className="mt-1 text-xs text-base-content/65">“{r.message}”</p>}
                  {r.response && <p className="mt-1 text-xs text-base-content/65">Resposta: {r.response}</p>}
                  {r.status === "pendente" && r.reviewer.id === data.me && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <ToolInput className="h-7 text-xs min-w-40 flex-1" value={answer} maxLength={2000} onChange={(e) => setAnswer(e.target.value)} placeholder="Comentário da revisão (opcional)" aria-label="Comentário da revisão" />
                      <ToolButton type="button" size="xs" className="border-success/40 text-success hover:border-success hover:bg-success hover:text-success-content gap-1" disabled={pending} onClick={() => run(() => answerReview(r.id, "aprovado", answer), () => setAnswer(""))}>
                        <Check size={12} /> Aprovar
                      </ToolButton>
                      <ToolButton type="button" size="xs" className="border-warning/60 bg-warning/15 hover:border-warning hover:bg-warning/25" disabled={pending} onClick={() => run(() => answerReview(r.id, "alteracoes", answer), () => setAnswer(""))}>
                        Pedir alterações
                      </ToolButton>
                    </div>
                  )}
                  {r.status === "pendente" && r.requestedBy.id === data.me && (
                    <ToolButton type="button" variant="ghost" size="xs" className="mt-1 gap-1" disabled={pending} onClick={() => run(() => answerReview(r.id, "cancelado", ""))}>
                      <X size={12} /> Cancelar pedido
                    </ToolButton>
                  )}
                </li>
              ))}
            </ul>
          )}
          {others.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <ToolSelectBox className="h-7 text-xs w-44" value={reviewer} onChange={(e) => setReviewer(e.target.value)} aria-label="Revisor">
                <option value="">Pedir revisão a…</option>
                {others.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name ?? "Sem nome"}
                  </option>
                ))}
              </ToolSelectBox>
              <ToolInput className="h-7 text-xs min-w-40 flex-1" value={reviewMsg} maxLength={1000} onChange={(e) => setReviewMsg(e.target.value)} placeholder="O que revisar? (opcional)" aria-label="Mensagem para o revisor" />
              <ToolButton
                type="button"
                variant="secondary" size="xs"
                disabled={!reviewer || pending}
                onClick={() =>
                  run(() => askReview(kind, id, reviewer, reviewMsg), () => {
                    setReviewer("");
                    setReviewMsg("");
                    addToast("Pedido de revisão enviado.", "success");
                  })
                }
              >
                Pedir
              </ToolButton>
            </div>
          ) : (
            <p className="text-xs text-base-content/45">Convide mais pessoas para a equipe para pedir revisões.</p>
          )}
        </div>
      )}
    </>
      )}
    </section>
  );
}

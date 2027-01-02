"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { InlineAlert, KeyValue, ToolBadge, ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolTextarea } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { answerAlert } from "../actions/cases";
import { ALERT_CATEGORY_LABEL, ALERT_STATUS_LABEL, ANSWER_LABEL, CASE_TEXT_MAX, DECISION_LABEL, type AlertCategory, type AnswerReason } from "../lib/catalog";
import { formatMoment } from "../lib/dates";
import { EVIDENCE_LABEL, RULE_TEXT } from "../lib/integrity-rules";
import { AppealButton } from "./AppealButton";

export type AlertView = {
  id: string;
  category: string;
  rule: string;
  product: string;
  label: string | null;
  evidence: Record<string, string | number | null>;
  status: string;
  createdAt: string;
  log: { id: string; mine: boolean; title: string; body: string; at: string }[];
};

/** O que disparou o alerta, em rótulo e valor. Também usado na revisão. */
export function AlertEvidence({ evidence }: { evidence: AlertView["evidence"] }) {
  return <KeyValue items={Object.entries(evidence).map(([k, v]) => ({ label: EVIDENCE_LABEL[k] ?? k, value: v === null ? "Sem dado" : typeof v === "number" ? v.toLocaleString("pt-BR") : v }))} />;
}

/** Um pedido de esclarecimento, com a conversa e a resposta. */
export function AlertCard({ alert: a }: { alert: AlertView }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [reason, setReason] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ended = a.status === "closed" || a.status === "confirmed";
  const id = `alert-${a.id}`;

  return (
    <article className="space-y-4 py-5" aria-labelledby={id}>
      <header className="space-y-1">
        <h3 id={id} className="flex flex-wrap items-center gap-2 font-bold">
          {a.product}{a.label && `: ${a.label}`}
          <ToolBadge tone={a.status === "waiting" ? "warning" : a.status === "closed" ? "success" : "paper"}>{ALERT_STATUS_LABEL[a.status]}</ToolBadge>
        </h3>
        <p className="text-sm leading-6">{RULE_TEXT[a.rule] ?? ALERT_CATEGORY_LABEL[a.category as AlertCategory]}</p>
        <p className="text-xs text-base-content/75">{formatMoment(a.createdAt)}</p>
      </header>
      <AlertEvidence evidence={a.evidence} />
      {a.log.length > 0 && (
        <ol className="space-y-2">
          {a.log.map((l) => (
            <li key={l.id} className="rounded-md border border-base-300 p-3 text-sm leading-6">
              <p className="font-bold">{l.mine ? `Você: ${ANSWER_LABEL[l.title as AnswerReason] ?? l.title}` : `Revisão: ${DECISION_LABEL[l.title] ?? l.title}`}</p>
              <p className="whitespace-pre-line">{l.body}</p>
              <p className="text-xs text-base-content/75">{formatMoment(l.at)}</p>
            </li>
          ))}
        </ol>
      )}
      {a.status === "confirmed" && <AppealButton about="alert" id={a.id} />}
      {!ended && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              setError(null);
              const r = await answerAlert({ id: a.id, reason: reason as AnswerReason, body }).catch(() => null);
              if (!r?.ok) return setError(r?.error ?? "Sem conexão. Tente de novo.");
              setBody("");
              setReason("");
              addToast("Explicação enviada. Obrigado!", "success");
              router.refresh();
            });
          }}
        >
          <div>
            <label htmlFor={`${id}-reason`} className="mb-1.5 block text-sm font-bold">O que aconteceu?</label>
            <ToolSelectBox id={`${id}-reason`} required value={reason} onChange={(e) => setReason(e.target.value)} className="h-10 max-w-md">
              <option value="" disabled>Escolha uma opção</option>
              {Object.entries(ANSWER_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </ToolSelectBox>
          </div>
          <div>
            <label htmlFor={`${id}-body`} className="mb-1.5 block text-sm font-bold">Conte com suas palavras</label>
            <ToolTextarea id={`${id}-body`} required rows={3} maxLength={CASE_TEXT_MAX} value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          {error && <InlineAlert type="error">{error}</InlineAlert>}
          <ToolButton type="submit" variant="primary" size="md" disabled={pending}>{pending ? "Enviando…" : "Enviar explicação"}</ToolButton>
        </form>
      )}
    </article>
  );
}

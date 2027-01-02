"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { InlineAlert, Panel, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolSelectBox, ToolTextarea } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import type { ActionResult } from "@/lib/action-result";
import { applyMeasure, closeCase, decideAlert, revokeMeasure, setCaseSubject, startCase } from "../actions/review";
import { DECISION_LABEL, MEASURE_DAYS, MEASURE_LABEL, MEASURE_RULES, OUTCOME_LABEL, OUTCOMES_FOR, SCOPE_LABEL, type CaseKind, type MeasureKind, type MeasureRule, type MeasureScope, type Outcome } from "../lib/catalog";

/** Formulários da equipe de revisão. O servidor confere tudo de novo. */

function useSend() {
  const router = useRouter();
  const { addToast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = (call: () => Promise<ActionResult>, message: string, after?: () => void) =>
    start(async () => {
      setError(null);
      const r = await call().catch(() => null);
      if (!r?.ok) return setError(r?.error ?? "Sem conexão. Tente de novo.");
      addToast(message, "success");
      after?.();
      router.refresh();
    });
  return { send, pending, failure: error && <InlineAlert type="error">{error}</InlineAlert> };
}
function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-bold">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs leading-5 text-base-content/75">{hint}</p>}
    </div>
  );
}

export function CaseForms({ id, kind, status, hasSubject }: { id: string; kind: CaseKind; status: string; hasSubject: boolean }) {
  const { send, pending, failure } = useSend();
  const [email, setEmail] = useState("");
  const [outcome, setOutcome] = useState("");
  const [response, setResponse] = useState("");
  const [note, setNote] = useState("");
  if (status === "closed") return null;
  return (
    <div className="space-y-4">
      {failure}
      {status === "open" && <ToolButton variant="primary" size="md" disabled={pending} onClick={() => send(() => startCase(id), "Caso em análise.")}>Começar a análise</ToolButton>}
      {!hasSubject && (kind === "report" || kind === "security") && (
        <Panel title="Conta envolvida">
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(() => setCaseSubject(id, email), "Conta ligada ao caso."); }}>
            <div className="min-w-0 flex-1"><Field id="subject-email" label="E-mail exato da conta"><ToolInput id="subject-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full" /></Field></div>
            <ToolButton type="submit" disabled={pending}>Ligar</ToolButton>
          </form>
        </Panel>
      )}
      <Panel title="Encerrar o caso">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); send(() => closeCase({ id, outcome: outcome as Outcome, response, note }), "Caso encerrado e resposta enviada."); }}>
          <Field id="case-outcome" label="Resultado">
            <ToolSelectBox id="case-outcome" required value={outcome} onChange={(e) => setOutcome(e.target.value)}>
              <option value="" disabled>Escolha</option>
              {OUTCOMES_FOR[kind].map((o) => <option key={o} value={o}>{OUTCOME_LABEL[o]}</option>)}
            </ToolSelectBox>
          </Field>
          <Field id="case-response" label="Resposta para quem enviou" hint="Não conte detalhes que exponham outras pessoas ou atrapalhem uma investigação.">
            <ToolTextarea id="case-response" required rows={4} value={response} onChange={(e) => setResponse(e.target.value)} />
          </Field>
          <Field id="case-note" label="Nota interna (opcional)"><ToolTextarea id="case-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <ToolButton type="submit" variant="primary" disabled={pending}>Encerrar e responder</ToolButton>
        </form>
      </Panel>
    </div>
  );
}

export function AlertForms({ id, status }: { id: string; status: string }) {
  const { send, pending, failure } = useSend();
  const [decision, setDecision] = useState("");
  const [message, setMessage] = useState("");
  if (status === "closed" || status === "confirmed") return null;
  return (
    <Panel title="Decidir">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); send(() => decideAlert({ id, decision: decision as "closed", message }), "Decisão registrada.", () => { setMessage(""); setDecision(""); }); }}>
        {failure}
        <Field id="alert-decision" label="Decisão">
          <ToolSelectBox id="alert-decision" required value={decision} onChange={(e) => setDecision(e.target.value)}>
            <option value="" disabled>Escolha</option>
            {Object.entries(DECISION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </ToolSelectBox>
        </Field>
        <Field id="alert-message" label="Mensagem para a pessoa"><ToolTextarea id="alert-message" required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
        <ToolButton type="submit" variant="primary" disabled={pending}>Registrar</ToolButton>
      </form>
    </Panel>
  );
}

export function MeasureForm({ userId, source, fromAlert }: { userId: string; source: string; fromAlert: boolean }) {
  const { send, pending, failure } = useSend();
  const [kind, setKind] = useState<MeasureKind>("warning");
  const [scopes, setScopes] = useState<MeasureScope[]>([]);
  const [rule, setRule] = useState("");
  const [days, setDays] = useState("7");
  const [reason, setReason] = useState("");
  const [risk, setRisk] = useState("");
  return (
    <Panel title="Aplicar uma medida" collapsible defaultOpen={false}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); send(() => applyMeasure({ userId, kind, scopes, rule: rule as MeasureRule, reason, days: days === "" ? null : Number(days), source, immediateRisk: risk || undefined }), "Medida aplicada e pessoa avisada.", () => setReason("")); }}>
        {failure}
        <Field id="measure-kind" label="Medida">
          <ToolSelectBox id="measure-kind" value={kind} onChange={(e) => setKind(e.target.value as MeasureKind)}>
            {Object.entries(MEASURE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </ToolSelectBox>
        </Field>
        {kind === "restriction" && (
          <fieldset className="space-y-1.5">
            <legend className="mb-1 text-xs font-bold">O que fica restrito</legend>
            {(Object.entries(SCOPE_LABEL) as [MeasureScope, string][]).map(([k, v]) => (
              <label key={k} className="flex cursor-pointer items-center gap-2 text-sm">
                <ToolCheckbox checked={scopes.includes(k)} onChange={(e) => setScopes((s) => (e.target.checked ? [...s, k] : s.filter((x) => x !== k)))} /> {v}
              </label>
            ))}
          </fieldset>
        )}
        {kind !== "warning" && (
          <Field id="measure-days" label="Prazo">
            <ToolSelectBox id="measure-days" value={days} onChange={(e) => setDays(e.target.value)}>
              {MEASURE_DAYS.map((d) => <option key={String(d)} value={d ?? ""}>{d ? `${d} dias` : "Até ser revista"}</option>)}
            </ToolSelectBox>
          </Field>
        )}
        <Field id="measure-rule" label="Regra">
          <ToolSelectBox id="measure-rule" required value={rule} onChange={(e) => setRule(e.target.value)}>
            <option value="" disabled>Escolha</option>
            {Object.entries(MEASURE_RULES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </ToolSelectBox>
        </Field>
        <Field id="measure-reason" label="Motivo (a pessoa lê)" hint="Não diga que houve denúncia nem quem denunciou."><ToolTextarea id="measure-reason" required rows={4} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        {fromAlert && kind !== "warning" && <Field id="measure-risk" label="Risco imediato (opcional)" hint="Só para agir antes da explicação da pessoa. Fica no registro."><ToolInput id="measure-risk" value={risk} onChange={(e) => setRisk(e.target.value)} className="w-full" /></Field>}
        <ToolButton type="submit" variant={kind === "warning" ? "primary" : "danger"} disabled={pending}>Aplicar</ToolButton>
      </form>
    </Panel>
  );
}

export function RevokeMeasure({ id }: { id: string }) {
  const { send, pending, failure } = useSend();
  const [note, setNote] = useState("");
  return (
    <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); send(() => revokeMeasure(id, note), "Medida retirada."); }}>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1"><Field id={`revoke-${id}`} label="Por que retirar"><ToolInput id={`revoke-${id}`} required value={note} onChange={(e) => setNote(e.target.value)} className="w-full" /></Field></div>
        <ToolButton type="submit" disabled={pending}>Retirar</ToolButton>
      </div>
      {failure}
    </form>
  );
}

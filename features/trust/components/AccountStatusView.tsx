"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SignOutButton } from "@clerk/nextjs";
import { Download, Mail } from "lucide-react";
import { Button } from "@robostage/stageui";
import { InlineAlert, ToolButton, ToolDialog, ToolInput } from "@robostage/stageui/tool/Tool";
import { toolButton } from "@/components/kit";
import { deleteMyAccount } from "@/features/stagebook/actions/account";
import { askGuardian } from "../actions/guardian";
import { MEASURE_RULES, type MeasureRule } from "../lib/catalog";
import { formatDay } from "../lib/dates";
import { AppealButton } from "./AppealButton";

export type SuspensionInfo = { id: string; reason: string; rule: string; endsAt: string | null; createdAt: string };
export type GuardianInfo = { name: string; email: string; decision: string | null; expired: boolean; createdAt: string } | null;

const label = "mb-1.5 block text-sm font-bold";

/** Conta suspensa: motivo, regra, prazo e como contestar. */
export function SuspendedView({ measures, appeals }: { measures: SuspensionInfo[]; appeals: { code: string; status: string; response: string | null }[] }) {
  return (
    <div className="space-y-6">
      {measures.map((m) => (
        <section key={m.id} className="space-y-4 rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-6">
          <p className="leading-7">{m.reason}</p>
          <dl className="grid gap-4 border-t border-base-300 pt-4 text-sm sm:grid-cols-3">
            <div><dt className="text-base-content/70">Regra</dt><dd className="mt-1 font-bold">{MEASURE_RULES[m.rule as MeasureRule] ?? m.rule}</dd></div>
            <div><dt className="text-base-content/70">Desde</dt><dd className="mt-1 font-bold">{formatDay(m.createdAt)}</dd></div>
            <div><dt className="text-base-content/70">Até</dt><dd className="mt-1 font-bold">{m.endsAt ? formatDay(m.endsAt) : "Uma pessoa rever"}</dd></div>
          </dl>
          <AppealButton about="measure" id={m.id} />
        </section>
      ))}
      {appeals.map((a) => (
        <InlineAlert key={a.code} type="info" title={`Contestação ${a.code}: ${a.status === "closed" ? "respondida" : "em análise"}`}>{a.response ?? "Você recebe a resposta aqui."}</InlineAlert>
      ))}
      <OwnData />
    </div>
  );
}

/** Conta de menor de 12 anos: pedir a autorização do responsável. */
export function GuardianRequestView({ request }: { request: GuardianInfo }) {
  const router = useRouter();
  const waiting = request && !request.decision && !request.expired;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [again, setAgain] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(null);
      const r = await askGuardian({ name, email }).catch(() => null);
      if (!r?.ok) return setError(r?.error ?? "Sem conexão. Tente de novo.");
      setAgain(false);
      router.refresh();
    });

  return (
    <div className="space-y-6">
      {waiting && !again ? (
        <section className="space-y-4 rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-6">
          <p className="flex items-center gap-2 text-xl font-black"><Mail aria-hidden /> O pedido foi enviado</p>
          <p className="leading-7">Mandamos um e-mail para <strong>{request.name}</strong> ({request.email}) em {formatDay(request.createdAt)}. Peça para abrir o link e responder. Depois, volte aqui.</p>
          <div className="flex flex-wrap gap-2">
            <ToolButton variant="primary" size="md" onClick={() => router.refresh()}>Já autorizou, conferir</ToolButton>
            <ToolButton size="md" onClick={() => setAgain(true)}>O e-mail está errado</ToolButton>
          </div>
        </section>
      ) : (
        <form
          className="space-y-5 rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-6"
          onSubmit={(e) => { e.preventDefault(); send(); }}
        >
          {request?.decision === "declined" && <InlineAlert type="warning">Seu responsável não autorizou a conta. Conversem antes de pedir de novo.</InlineAlert>}
          {request?.decision === "revoked" && <InlineAlert type="warning">Seu responsável retirou a autorização. Nada seu foi apagado.</InlineAlert>}
          {request && !request.decision && request.expired && <InlineAlert type="info">O último pedido venceu. Você pode enviar outro.</InlineAlert>}
          <p className="leading-7">Peça ajuda a um adulto para preencher. Ele recebe um e-mail, lê e responde.</p>
          <div>
            <label htmlFor="guardian-name" className={label}>Nome do seu pai, mãe ou responsável</label>
            <ToolInput id="guardian-name" required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className="h-11 w-full text-base" />
          </div>
          <div>
            <label htmlFor="guardian-email" className={label}>E-mail dele ou dela</label>
            <ToolInput id="guardian-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 w-full text-base" />
          </div>
          {error && <div role="alert"><InlineAlert type="error">{error}</InlineAlert></div>}
          <Button type="submit" tone="primary" disabled={pending}>{pending ? "Enviando…" : "Enviar pedido"}</Button>
        </form>
      )}
      <OwnData />
    </div>
  );
}

/** Direitos que não dependem de a conta estar liberada (LGPD, art. 18). */
function OwnData() {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const erase = () =>
    start(async () => {
      const r = await deleteMyAccount(word).catch(() => null);
      if (!r?.ok) return setError(r?.error ?? "Sem conexão. Tente de novo.");
      window.location.assign("/");
    });
  return (
    <section aria-label="Seus dados" className="flex flex-wrap items-center gap-2 border-t border-base-300 pt-5">
      <a href="/api/conta/dados" download className={toolButton({ size: "md" })}><Download size={14} aria-hidden /> Baixar meus dados</a>
      <ToolButton size="md" variant="ghost" className="text-error" onClick={() => setOpen(true)}>Excluir a conta</ToolButton>
      <SignOutButton><button type="button" className={toolButton({ variant: "ghost", size: "md" })}>Sair</button></SignOutButton>
      <ToolDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Excluir a conta"
        description="Não dá para desfazer. O que você criou em equipes fica com elas, sem o seu nome."
        footer={<><ToolButton variant="ghost" onClick={() => setOpen(false)}>Cancelar</ToolButton><ToolButton variant="danger" disabled={pending || word.trim().toLowerCase() !== "excluir"} onClick={erase}>Excluir de vez</ToolButton></>}
      >
        <label htmlFor="erase-word" className={label}>Digite “excluir” para confirmar</label>
        <ToolInput id="erase-word" autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} className="w-full" />
        {error && <InlineAlert type="error" className="mt-3">{error}</InlineAlert>}
      </ToolDialog>
    </section>
  );
}

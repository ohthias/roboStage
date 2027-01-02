"use client";

import { useState, useTransition } from "react";
import Link from "@robostage/stageui/core/StageLink";
import { Check } from "lucide-react";
import { Button } from "@robostage/stageui";
import { ToolCheckbox } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";
import { answerAccountGuardian, requestChildErasure } from "../actions/guardian";
import type { AccountGuardianDecision, AccountGuardianView } from "../lib/account-guardian.server";

const DONE: Record<AccountGuardianDecision | "erase", { title: string; text: string }> = {
  approve: { title: "Conta autorizada", text: "A criança já pode usar o painel. Guarde o e-mail: pelo mesmo link você pode voltar atrás quando quiser." },
  decline: { title: "Conta não autorizada", text: "O painel continua fechado. Para apagar o cadastro, escreva para robostage.dev@gmail.com." },
  revoke: { title: "Autorização retirada", text: "O painel foi fechado. Nada foi apagado. Para apagar os dados, escreva para robostage.dev@gmail.com." },
  erase: { title: "Pedido de exclusão enviado", text: "Uma pessoa da equipe vai conferir e responder no seu e-mail em até 15 dias." },
};

const KEPT = [
  "Nome, e-mail e foto da conta, e a faixa de idade.",
  "O que a criança cria: testes de robô, documentos, quadros e arquivos.",
  "Em uma equipe, os colegas veem o nome, a foto e o que ela cria ali. Técnicos e mentores veem também o e-mail.",
];
const PROTECTED = ["Sem mensagens privadas entre pessoas.", "Sem página pública com dados da criança.", "Sem anúncios e sem e-mails de divulgação.", "Convites para equipes começam desligados."];

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-14">
      <p className="stage-kicker text-sm text-base-content/70">/ Autorização do responsável</p>
      <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">{title}</h1>
      <div className="mt-6 space-y-8 text-lg leading-8">{children}</div>
    </div>
  );
}

/** O responsável lê o que é guardado e responde. Não exige conta. */
export function GuardianAccountView({ token, view }: { token: string; view: AccountGuardianView | null }) {
  const [done, setDone] = useState<keyof typeof DONE | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = (what: keyof typeof DONE) => {
    if (what === "approve" && !confirmed) return setError("Marque a confirmação de que você é responsável legal.");
    setError(null);
    start(async () => {
      const r = await (what === "erase" ? requestChildErasure(token) : answerAccountGuardian(token, what)).catch(() => null);
      if (!r?.ok) return setError(r?.error ?? "Sem conexão. Tente de novo.");
      setDone(what);
      window.scrollTo({ top: 0 });
    });
  };

  if (done) return <Shell title={DONE[done].title}><p role="status">{DONE[done].text}</p></Shell>;
  if (!view) return <Shell title="Este link não vale mais"><p>Ele pode ter vencido, já ter sido respondido ou ter sido trocado por um mais novo. Peça para a criança enviar outro pedido.</p></Shell>;

  const approved = view.state === "approved";
  return (
    <Shell title={approved ? "Conta autorizada por você" : "Uma criança quer usar o RoboStage"}>
      <p>
        Olá, {view.guardianName}! {approved ? "Você autorizou a conta de" : "O RoboStage é uma plataforma gratuita para equipes de robótica. Quem pediu a sua autorização foi"} <strong>{view.childName}</strong> ({view.childEmail}).
        {!approved && " A conta só funciona se você autorizar."}
      </p>
      <div className="grid gap-6 text-base leading-7 sm:grid-cols-2">
        <section>
          <h2 className="font-black">O que fica guardado</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">{KEPT.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
        <section>
          <h2 className="font-black">Como protegemos</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">{PROTECTED.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      </div>
      {!approved && (
        <label className="flex cursor-pointer items-start gap-3 rounded-tl-xl rounded-br-xl border border-base-300 p-4 text-base leading-7">
          <ToolCheckbox className="mt-1" checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); setError(null); }} />
          <span>Sou mãe, pai ou responsável legal por esta criança, li o que é guardado, autorizo a conta e vou acompanhar o uso. Sei que posso voltar atrás por este mesmo link.</span>
        </label>
      )}
      {error && <p role="alert" className="text-base font-semibold text-error">{error}</p>}
      <div className="flex flex-wrap gap-3">
        {approved ? (
          <>
            <Button type="button" tone="outline" disabled={pending} onClick={() => send("revoke")}>Retirar autorização</Button>
            <Button type="button" tone="ghost" disabled={pending} onClick={() => send("erase")}>Pedir exclusão da conta e dos dados</Button>
          </>
        ) : (
          <>
            <Button type="button" tone="primary" disabled={pending} iconLeft={<Check size={16} aria-hidden />} onClick={() => send("approve")}>Autorizar a conta</Button>
            <Button type="button" tone="outline" disabled={pending} onClick={() => send("decline")}>Não autorizo</Button>
          </>
        )}
      </div>
      <p className="text-base leading-7 text-base-content/75">
        Seu nome e e-mail servem só para esta autorização. Leia a <Link href="/legal/privacy" className={textLink()}>Política de Privacidade</Link> e a <Link href="/legal/protecao-infantojuvenil" className={textLink()}>Proteção de Crianças e Adolescentes</Link>.
      </p>
    </Shell>
  );
}

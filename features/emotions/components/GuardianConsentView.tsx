"use client";

import { useState, useTransition } from "react";
import { Check, ShieldCheck } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { Button } from "@robostage/stageui";
import { ToolCheckbox } from "@/components/kit";
import { answerGuardianRequest } from "../actions/guardian";
import type { GuardianDecision, GuardianView } from "../lib/guardian.server";
import { PageIntro } from "./PageIntro";
import { StoryBody } from "./StoryBody";
import { textLink } from "@/components/kit/TextLink";

const DONE: Record<GuardianDecision, { title: string; text: string }> = {
  approve: {
    title: "Autorização registrada",
    text: "A equipe RoboStage ainda vai ler o relato antes de publicar. Guarde o e-mail: pelo mesmo link você pode voltar atrás.",
  },
  decline: { title: "Relato não autorizado", text: "Ele não será publicado e voltou para os rascunhos de quem escreveu." },
  revoke: { title: "Autorização retirada", text: "O relato saiu do site. A equipe RoboStage vai apagar o texto e a imagem." },
};

/** Página do responsável: lê o relato inteiro e responde. Não exige conta. */
export function GuardianConsentView({ token, view }: { token: string; view: GuardianView | null }) {
  const [answer, setAnswer] = useState<GuardianDecision | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send(decision: GuardianDecision) {
    if (decision === "approve" && !confirmed) {
      setError("Confirme que você é responsável legal por quem escreveu.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await answerGuardianRequest(token, decision);
      if (!result.ok) return setError(result.error);
      setAnswer(decision);
      window.scrollTo({ top: 0 });
    });
  }

  if (answer) {
    return <PageIntro label="Autorização do responsável" title={DONE[answer].title} lead={<p role="status">{DONE[answer].text}</p>} />;
  }
  if (!view) {
    return (
      <PageIntro
        label="Autorização do responsável"
        title="Este link não vale mais"
        lead="Ele pode ter vencido, já ter sido respondido ou ter sido trocado por um mais novo. Peça para a pessoa enviar o relato outra vez."
      />
    );
  }

  const approved = view.state === "approved";
  return (
    <>
      <PageIntro
        label="Autorização do responsável"
        title={approved ? "Relato autorizado por você" : "Leia antes de autorizar"}
        lead={
          approved
            ? "Você autorizou esta publicação. Se mudou de ideia, retire a autorização: o relato sai do site na hora."
            : `Olá, ${view.guardianName}! Este relato foi escrito por uma pessoa menor de 18 anos que indicou você como responsável. Sem a sua autorização, nada é publicado.`
        }
      />
      <section aria-label="Relato" className="px-6 py-14">
        <div className="mx-auto max-w-3xl">
          <dl className="grid gap-4 rounded-tl-2xl rounded-br-2xl border border-base-300 p-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-base-content/60">Aparece no site como</dt>
              <dd className="mt-1 font-bold">{view.author}</dd>
            </div>
            <div>
              <dt className="text-base-content/60">Equipe</dt>
              <dd className="mt-1 font-bold">{view.team ?? "Não aparece"}</dd>
            </div>
            <div>
              <dt className="text-base-content/60">Imagem</dt>
              <dd className="mt-1 font-bold">{view.hasCover ? `Sim: ${view.coverAlt ?? "sem descrição"}` : "Não tem"}</dd>
            </div>
          </dl>

          <article className="mt-10">
            <h2 className="text-3xl font-black tracking-tight">{view.title}</h2>
            <StoryBody body={view.body} className="mt-6" dropCap={false} />
          </article>

          <div className="mt-12 space-y-5 border-t border-base-300 pt-8">
            {!approved && (
              <label className="flex cursor-pointer gap-3 rounded-tl-xl rounded-br-xl border border-base-300 p-4 text-sm leading-6">
                <ToolCheckbox
                  className="mt-0.5"
                  checked={confirmed}
                  onChange={(e) => {
                    setConfirmed(e.target.checked);
                    setError(null);
                  }}
                />
                <span>
                  Sou mãe, pai ou responsável legal por quem escreveu, li o relato inteiro e autorizo a publicação no Faz Parte, inclusive do
                  que ele conta sobre emoções e saúde. Sei que posso retirar esta autorização por este mesmo link.
                </span>
              </label>
            )}
            {error && (
              <p role="alert" className="text-sm font-semibold text-error">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              {approved ? (
                <Button type="button" tone="outline" disabled={pending} onClick={() => send("revoke")}>
                  Retirar autorização
                </Button>
              ) : (
                <>
                  <Button type="button" tone="primary" disabled={pending} iconLeft={<Check size={16} aria-hidden />} onClick={() => send("approve")}>
                    Autorizar publicação
                  </Button>
                  <Button type="button" tone="outline" disabled={pending} onClick={() => send("decline")}>
                    Não autorizo
                  </Button>
                </>
              )}
            </div>
            <p className="flex items-start gap-2 text-sm leading-6 text-base-content/60">
              <ShieldCheck size={16} aria-hidden className="mt-1 shrink-0" />
              <span>
                Usamos seu nome e e-mail só para este pedido. Eles nunca aparecem no site. Saiba mais na{" "}
                <Link href="/legal/privacy" className={textLink()}>
                  Política de Privacidade
                </Link>
                .
              </span>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

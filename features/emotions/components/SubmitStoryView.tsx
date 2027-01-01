import { ArrowRight, LogIn } from "lucide-react";
import { ButtonLink } from "@robostage/stageui";
import { SUBMIT_INTRO, eetHref } from "../lib/content";
import { AUTHOR_CAN, STATUS_META } from "../lib/story-rules";
import type { StoryEditDTO } from "../types";
import { StoryForm } from "./forms/StoryForm";
import { PageIntro } from "./PageIntro";
import { signInHref, signUpHref } from "./signin";

const GUIDANCE = [
  { title: "No seu tempo", text: "O rascunho é salvo enquanto você escreve e fica visível só para você até o envio." },
  { title: "Fale de você", text: "Outras pessoas podem aparecer na história, mas prefira apelidos e evite detalhes que as identifiquem." },
  { title: "Do seu jeito", text: "Pode ser curto, pode não ter final, pode ser sobre algo que ainda está acontecendo." },
  { title: "Com cuidado", text: "Nada é publicado automaticamente. A equipe RoboStage lê antes e avisa se algo precisar mudar." },
];

/** D. Envie seu relato. */
export function SubmitStoryView({ signedIn, story, accountMinor = false }: { signedIn: boolean; story: StoryEditDTO | null; accountMinor?: boolean }) {
  const locked = story && !AUTHOR_CAN.edit(story.status);

  return (
    <>
      <PageIntro
        title={SUBMIT_INTRO.title}
        lead={SUBMIT_INTRO.text}
        aside={
          <ul className="max-w-md border-b border-base-content/25">
            {GUIDANCE.map((g) => (
              <li key={g.title} className="border-t border-base-content/25 py-3.5">
                <p className="text-lg font-black">{g.title}</p>
                <p className="leading-6">{g.text}</p>
              </li>
            ))}
          </ul>
        }
      />

      <section aria-label="Formulário do relato" className="px-6 py-14 sm:py-20">
        <div className="mx-auto max-w-5xl">
          {!signedIn ? (
            <div className="stage-paper rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 p-8 sm:p-10">
              <p className="text-2xl font-black tracking-tight">Entre para escrever sua história</p>
              <p className="mt-3 max-w-2xl leading-7 text-base-content/85">
                Pedimos uma conta para que só você consiga editar o rascunho, acompanhar a análise e pedir correção ou remoção depois. Seu
                e-mail nunca aparece no site, e você pode publicar como anônimo.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <ButtonLink href={signInHref(eetHref.submit)} tone="primary" iconLeft={<LogIn size={16} aria-hidden />}>
                  Entrar
                </ButtonLink>
                <ButtonLink href={signUpHref(eetHref.submit)} tone="outline">
                  Criar conta
                </ButtonLink>
              </div>
            </div>
          ) : locked ? (
            <div className="stage-paper rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 p-8 sm:p-10">
              <p className="font-bold">{STATUS_META[story.status].label}</p>
              <p className="mt-3 text-2xl font-black tracking-tight">“{story.input.title || "Sem título"}” já está com a moderação.</p>
              <p className="mt-3 max-w-2xl leading-7 text-base-content/85">
                {STATUS_META[story.status].author} Para mudar algo, peça uma correção em Meus relatos.
              </p>
              <ButtonLink href={eetHref.myStories} tone="primary" className="mt-6" iconRight={<ArrowRight size={16} aria-hidden />}>
                Meus relatos
              </ButtonLink>
            </div>
          ) : (
            <StoryForm
              initial={
                story
                  ? { id: story.id, status: story.status, input: story.input, coverUrl: story.coverUrl, rejectionReason: story.rejectionReason }
                  : null
              }
            />
          )}
        </div>
      </section>
    </>
  );
}

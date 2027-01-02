import type { Metadata } from "next";
import { Check, Minus, Presentation, UserPlus, X } from "lucide-react";
import { ButtonLink, DisplayHeading, Section } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { CAPABILITIES, CAPABILITY_LABEL, isOptionalFor, personasWith } from "@/features/account/lib/capabilities";
import ClassEntry from "@/features/ensino/components/ClassEntry";
import { LessonActions, LessonDemo } from "@/features/guide/components/LessonDemo";
import { ResourceGuide } from "@/features/guide/components/ResourceGuide";
import { DEMO_MISSIONS } from "@/features/guide/lib/demo-missions";
import { PERSONA_META, PERSONA_TYPES } from "@/features/stagebook/lib/persona";

const description =
  "Veja na prática como usar o RoboStage: publique uma aula de teste, pontue uma rodada, responda uma questão e rode um robô no simulador.";
export const metadata: Metadata = { title: "Recursos e como usar", description, alternates: { canonical: "/recursos" } };

const GOES = ["Texto, títulos, listas e tabelas", "Imagens, código e fórmulas", "Links, inclusive os desafios do simulador"];
const STAYS = ["Provas, simulados e questões: envie o código à parte", "Tarefas, testes do LabTest e projetos", "Links para outras páginas suas: fica só o nome"];

const TITLE = "stage-display text-3xl sm:text-5xl";
const LEAD = "mt-4 max-w-2xl text-base leading-7 text-base-content/80 sm:text-lg";

export default function ResourcesPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100">
        <header className="px-6 pb-14 pt-12 sm:pt-20">
          <div className="mx-auto grid max-w-6xl items-end gap-x-14 gap-y-8 lg:grid-cols-[1.1fr_1fr] [&>*]:min-w-0">
          <div>
            <DisplayHeading as="h1" size="lg" highlight="mexendo.">
              Aprenda a usar
            </DisplayHeading>
            <p className={LEAD}>
              Siga os passos e teste os recursos aqui mesmo, antes de criar conta. O que você fizer nas demonstrações não é salvo.
            </p>
          </div>
          <div className="rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-200/60 p-5">
            <h2 className="mb-3 text-lg font-black">Recebeu uma aula?</h2>
            <ClassEntry />
          </div>
          </div>
        </header>

        <Section id="aulas" tone="muted" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl">
            <h2 className={TITLE}>Publique uma aula agora</h2>
            <p className={LEAD}>Você prepara, a turma lê. Siga os passos e compare os dois lados.</p>
            <div className="mt-10">
              <LessonDemo steps />
            </div>
            <div className="mt-10 grid gap-8 border-t border-base-300 pt-8 md:grid-cols-2">
              <div>
                <h3 className="text-lg font-black">Vai para a turma</h3>
                <ul className="mt-3 space-y-2">
                  {GOES.map((t) => (
                    <li key={t} className="flex gap-2.5 leading-6">
                      <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-success" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-lg font-black">Não vai para a turma</h3>
                <ul className="mt-3 space-y-2">
                  {STAYS.map((t) => (
                    <li key={t} className="flex gap-2.5 leading-6">
                      <X size={18} aria-hidden className="mt-0.5 shrink-0 text-primary" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mt-8 max-w-2xl leading-7 text-base-content/80">
              O <strong>plano de aula</strong> é outra página, com objetivo, tempo, materiais e etapas. Ele ajuda você a conduzir a aula e nunca é publicado.
            </p>
            <div className="mt-8">
              <LessonActions />
            </div>
          </div>
        </Section>

        <Section id="recursos" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl">
            <h2 className={TITLE}>O que você precisa resolver?</h2>
            <p className={LEAD}>Diga quem você é para ver só o que serve para você.</p>
            <div className="mt-8">
              <ResourceGuide missions={DEMO_MISSIONS} />
            </div>
          </div>
        </Section>

        <Section id="contas" tone="muted" className="scroll-mt-16 [&>div]:border-b-0">
          <div className="mx-auto max-w-6xl">
            <h2 className={TITLE}>O que cada conta usa no painel</h2>
            <p className={LEAD}>
              Aluno não precisa de conta para ler uma aula. As outras cinco são grátis, e as ferramentas abertas do site funcionam para todo mundo.
            </p>
            <div tabIndex={0} role="region" aria-label="Recursos por tipo de conta" className="mt-8 overflow-x-auto rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
              <table className="w-full min-w-[46rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-base-300 text-left">
                    <th scope="col" className="px-4 py-3">
                      Recurso
                    </th>
                    {PERSONA_TYPES.map((p) => (
                      <th key={p} scope="col" className="px-3 py-3 text-center">
                        {PERSONA_META[p].label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CAPABILITIES.map((c) => (
                    <tr key={c} className="border-b border-base-300 last:border-0">
                      <th scope="row" className="px-4 py-3 text-left font-semibold">
                        {CAPABILITY_LABEL[c]}
                      </th>
                      {PERSONA_TYPES.map((p) => (
                        <td key={p} className="px-3 py-3 text-center">
                          {isOptionalFor(p, c) ? (
                            "Liga nas Configurações"
                          ) : personasWith(c).includes(p) ? (
                            <Check size={18} role="img" aria-label="Usa" className="mx-auto text-success" />
                          ) : (
                            <Minus size={18} role="img" aria-label="Não usa" className="mx-auto text-base-content/60" />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <ButtonLink href="/sign-up" size="lg" iconLeft={<UserPlus size={19} aria-hidden />}>
                Criar conta grátis
              </ButtonLink>
              <ButtonLink href="/aula" tone="secondary" size="lg" iconLeft={<Presentation size={19} aria-hidden />}>
                Entrar em uma aula
              </ButtonLink>
            </div>
          </div>
        </Section>
      </main>
      <Footer />
    </>
  );
}

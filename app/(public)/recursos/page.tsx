import type { Metadata } from "next";
import { Check, Minus, X } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { CAPABILITIES, CAPABILITY_LABEL, isOptionalFor, personasWith } from "@/features/account/lib/capabilities";
import ClassEntry from "@/features/ensino/components/ClassEntry";
import { QuickFind } from "@/features/home/components/QuickFind";
import { Bloco, Fecho, Topo } from "@/features/institutional/components/site/Blocos";
import { Galeria } from "@/features/institutional/components/site/Galeria";
import { Moldura, type Base } from "@/features/institutional/components/site/Moldura";
import type { TelaId } from "@/features/institutional/lib/telas";
import { LessonActions, LessonDemo } from "@/features/guide/components/LessonDemo";
import { ResourceGuide } from "@/features/guide/components/ResourceGuide";
import { DEMO_MISSIONS } from "@/features/guide/lib/demo-missions";
import { PERSONA_META, PERSONA_TYPES } from "@/features/stagebook/lib/persona";

const description =
  "Veja na prática como usar o RoboStage: publique uma aula de teste, pontue uma rodada, responda uma questão e rode um robô no simulador.";
export const metadata: Metadata = { title: "Recursos e como usar", description, alternates: { canonical: "/recursos" } };

const SCREENS: { id: TelaId; base: Base; text: string }[] = [
  { id: "pontuador", base: "brasa", text: "Marque o estado do tapete. A soma sai missão por missão." },
  { id: "estrategia", base: "azura", text: "Meça cada trecho da rota em centímetros, sobre o tapete oficial." },
  { id: "robos", base: "sol", text: "Monte com peças reais, veja se fica em pé e leve para o simulador." },
  { id: "simulador", base: "noite", text: "Programe em blocos ou C++ e rode na pista da OBR." },
  { id: "arenas", base: "areia", text: "Encaixe as placas, confira as regras e imprima a folha de montagem." },
  { id: "alianca", base: "brasa", text: "Combine com o parceiro quem faz o quê em cada fase da partida da FTC." },
  { id: "recall", base: "azura", text: "Responda como se o juiz estivesse na sua frente, com o tempo correndo." },
  { id: "rubrica", base: "sol", text: "Avalie a própria equipe e exporte a ficha em PDF." },
];

/** O que a conta acrescenta. Cada tela leva à página que explica a ferramenta. */
const WITH_ACCOUNT: { id: TelaId; base: Base; title: string; text: string }[] = [
  { id: "labLeitura", base: "azura", title: "LabTest", text: "Registre tentativas e descubra qual versão do robô acerta mais." },
  { id: "escala", base: "brasa", title: "Equipe", text: "Presença, escala por rodada, metas e tarefas do treino." },
  { id: "documento", base: "sol", title: "Engrena", text: "Páginas, diagramas, Kanban e agenda ligados entre si." },
  { id: "anatix", base: "noite", title: "Anatix", text: "Os sensores do robô em gráfico, ao vivo ou gravados." },
  { id: "telaoObr", base: "areia", title: "ShowLive", text: "Mesas, salas de avaliação e telão para o seu evento." },
  { id: "bancada", base: "azura", title: "Bancada", text: "A primeira tela do painel: o teste em andamento, o que espera por você e os próximos dias." },
];

const GOES = ["Texto, títulos, listas e tabelas", "Imagens, código e fórmulas", "Links, inclusive os desafios do simulador"];
const STAYS = ["Provas, simulados e questões: envie o código à parte", "Tarefas, testes do LabTest e projetos", "Links para outras páginas suas: fica só o nome"];

const TITLE = "stage-display text-balance text-4xl sm:text-5xl";
const LEAD = "mt-4 max-w-2xl text-base leading-7 text-base-content/80 sm:text-lg";

export default function ResourcesPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100">
        <Topo
          title="Aprenda a usar mexendo"
          lead="Oito recursos com três passos cada e uma demonstração que funciona. O que você fizer aqui não é salvo."
          aside={
            <div className="space-y-9">
              <QuickFind label="Já sabe o que procura?" />
              <div className="border-t border-base-content/25 pt-7">
                <h2 className="mb-3 text-xl font-black">Recebeu uma aula?</h2>
                <ClassEntry />
              </div>
            </div>
          }
          caminhos={[
            { label: "Ver as telas", href: "#telas" },
            { label: "Escolher um recurso", href: "#recursos" },
            { label: "Publicar uma aula", href: "#aulas" },
            { label: "O que a conta abre", href: "#com-conta" },
          ]}
        />

        <section id="telas" className="scroll-mt-16">
          <Galeria title={<h2 className={TITLE}>Oito telas que abrem sem conta</h2>} label="Telas das ferramentas">
            {SCREENS.map(({ id, base, text }, i) => (
              <li key={id}>
                <Moldura id={id} base={base} inclina={i % 2 ? 1.2 : -1.2} parada sizes="(min-width: 1024px) 44rem, 86vw" />
                <p className="mt-4 max-w-lg text-lg leading-7">{text}</p>
              </li>
            ))}
          </Galeria>
        </section>

        <Bloco id="recursos">
          <div>
            <h2 className={TITLE}>O que você precisa resolver?</h2>
            <p className={LEAD}>Diga quem você é para ver só o que serve para você.</p>
            <div className="mt-8">
              <ResourceGuide missions={DEMO_MISSIONS} />
            </div>
          </div>
        </Bloco>

        <Bloco id="aulas" tom="muted">
          <div>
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
        </Bloco>

        <Bloco id="com-conta" tom="areia" bordaTopo="torn">
          <h2 className={TITLE}>E com a conta grátis</h2>
          <p className="mt-4 max-w-2xl text-lg leading-8">Seis telas do painel e do ShowLive, com uma equipe de exemplo. Abra uma para ver como usar na sua competição.</p>
          <ul className="mt-12 grid gap-x-10 gap-y-14 md:grid-cols-2">
            {WITH_ACCOUNT.map(({ id, base, title, text }, i) => (
              <li key={id}>
                <Moldura id={id} base={base} inclina={i % 2 ? 1.2 : -1.2} sizes="(min-width: 768px) 46vw, 100vw" />
                <h3 className="mt-5 text-2xl font-black">{title}</h3>
                <p className="mt-1 max-w-md text-lg leading-7">{text}</p>
              </li>
            ))}
          </ul>
        </Bloco>

        <Bloco id="contas">
          <div>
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
          </div>
        </Bloco>
        <Fecho
          borda="studs"
          title="Escolheu? Então abra."
          text="O tipo de conta pode mudar depois. O que você criou continua guardado."
          links={[
            { label: "Pontuar sem conta", href: "/fll/score/bioglow" },
            { label: "Ver a aula de exemplo", href: "/aula/exemplo" },
            { label: "Tirar uma dúvida", href: "/help" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

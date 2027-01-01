import { Accordion, ButtonLink } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { Bloco, Fecho, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { Familia } from "@/features/institutional/components/site/Familia";
import { BELIEFS, CLOSING_TEXT, ECOSYSTEM_MESSAGE, MANIFESTO_IS_NOT, MANIFESTO_READING, QUICK_START, ROLES } from "@/features/institutional/lib/every-stage-matters";
import { Cartoes } from "./Cartoes";
import { Etapas } from "./Etapas";
import { Grifos } from "./Grifos";
import { Mapa } from "./Mapa";
import { PrintCardsButton } from "./PrintCardsButton";
import { Rituais } from "./Rituais";
import { RodaMenu } from "./RodaMenu";
import "./esm.css";

/**
 * Every Stage Matters, a filosofia do RoboStage.
 *
 * O circuito do topo já leva a qualquer etapa. Depois: o manifesto, as oito
 * etapas com a ferramenta de cada uma, como começar na próxima reunião, os
 * cartões para a parede e o mapa de ferramentas.
 *
 * Âncoras que já foram divulgadas e continuam valendo: #por-que, #manifesto,
 * #caminho, #metodologia, #na-pratica, #como-usar, #cartoes, #juntos,
 * #ecossistema e #proximo-palco.
 */
export function EveryStageMattersPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title={
            <>
              Every Stage <span className="text-primary">Matters</span>
            </>
          }
          lead={
            <>
              <strong className="text-base-content">Cada etapa importa.</strong> Uma partida da FLL dura dois minutos e meio. A temporada dura meses, e é nela que a equipe aprende. Este é o nosso mapa desse
              caminho: oito etapas, cada uma com uma pergunta.
            </>
          }
          actions={
            <>
              <ButtonLink href="#na-pratica" size="lg">Começar na próxima reunião</ButtonLink>
              <TextLink href="#cartoes" variant="action" className="min-h-11">Imprimir os cartões</TextLink>
            </>
          }
          aside={<RodaMenu />}
        />

        <Bloco id="por-que" tom="areia" bordaTopo="torn">
          <div id="manifesto" className="scroll-mt-20">
            <h2 className="sr-only">O manifesto</h2>
            <Grifos />
          </div>
          <div className="mt-20 grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
            <Titulo size="md">O que muda na rotina da equipe</Titulo>
            <Accordion
              items={MANIFESTO_READING.map((r) => ({
                title: r.line,
                content: (
                  <>
                    <p>{r.meaning}</p>
                    <p className="mt-3"><strong>Na prática:</strong> {r.practice}</p>
                  </>
                ),
              }))}
            />
          </div>
        </Bloco>

        <Bloco id="caminho">
          <div id="metodologia" className="scroll-mt-20">
            <Titulo lead="A ordem não é obrigatória. Volte a uma etapa quando aprender algo novo, pule a que não serve agora ou use só uma.">Oito etapas que já acontecem na sua equipe</Titulo>
            <div className="mt-16 lg:mt-10">
              <Etapas />
            </div>
          </div>
        </Bloco>

        <Bloco id="na-pratica" tom="secondary" bordaTopo="pixel" bordaFim="pixel">
          <div id="como-usar" className="scroll-mt-20">
            <Titulo lead="Quinze minutos, um quadro e a equipe. Não precisa de conta nem de instalar nada.">Para começar na próxima reunião</Titulo>
            <ol className="mt-14 grid gap-x-10 gap-y-10 md:grid-cols-3">
              {QUICK_START.map((q) => (
                <li key={q.title} className="border-t-4 border-accent pt-5">
                  <h3 className="text-2xl font-black tracking-tight">{q.title}</h3>
                  <p className="mt-2 text-lg leading-8">{q.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </Bloco>

        <Bloco id="rituais">
          <Titulo className="mb-14" lead="Teste um por duas semanas antes de somar outro. Todos funcionam no papel; no RoboStage, o registro fica guardado e dá para comparar.">
            Cinco rituais curtos
          </Titulo>
          <Rituais />
        </Bloco>

        <Bloco id="cartoes" tom="muted">
          <Titulo lead="Oito cartões com a pergunta e três ideias de cada etapa. Saem em duas folhas A4.">Leve as etapas para a parede</Titulo>
          <div className="mb-10 mt-8">
            <PrintCardsButton />
          </div>
          <Cartoes />
        </Bloco>

        <Bloco id="juntos">
          <div id="ecossistema" className="scroll-mt-20">
            <Titulo className="mb-14" lead={ECOSYSTEM_MESSAGE}>Qual ferramenta ajuda em qual etapa</Titulo>
            <Mapa />
          </div>
          <div className="mt-24">
            <Titulo size="md">Para o seu lugar na equipe</Titulo>
            <Linhas
              className="mt-10"
              items={ROLES.map((r) => ({ title: r.title, text: r.points.map((p) => <p key={p} className="[&+p]:mt-2">{p}</p>) }))}
            />
          </div>
        </Bloco>

        <Bloco tom="areia" id="acreditamos" bordaTopo="torn">
          <div className="grid gap-x-20 gap-y-16 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo size="md">No que acreditamos</Titulo>
              <Linhas compact className="mt-8" items={BELIEFS.map((b) => ({ title: b.title, text: b.text }))} />
            </div>
            <div>
              <Titulo size="md">O que o manifesto não é</Titulo>
              <Linhas compact className="mt-8" items={MANIFESTO_IS_NOT} />
            </div>
          </div>
        </Bloco>

        <Bloco>
          <h2 className="sr-only">Os outros movimentos do RoboStage</h2>
          <Familia atual="/every-stage-matters" />
        </Bloco>

        <div id="proximo-palco" className="scroll-mt-16">
          <Fecho
            title="Em que etapa a sua equipe está?"
            text={CLOSING_TEXT}
            links={[
              { label: "Ver todas as ferramentas", href: "/recursos" },
              { label: "Conhecer o RoboStage", href: "/about" },
            ]}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}

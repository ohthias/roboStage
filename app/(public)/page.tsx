import { Check, Minus, Presentation } from "lucide-react";
import { ButtonLink } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import ClassEntry from "@/features/ensino/components/ClassEntry";
import NextEvents from "@/features/events/components/NextEvents";
import { brasiliaToday, upcoming } from "@/features/events/lib/event-core";
import { getEvents } from "@/features/events/lib/events.server";
import { ScoreDemo } from "@/features/guide/components/Demos";
import { LessonDemo } from "@/features/guide/components/LessonDemo";
import { DEMO_MISSIONS } from "@/features/guide/lib/demo-missions";
import { EventCodeForm } from "@/features/home/components/EventCodeForm";
import { HeroMotion } from "@/features/home/components/HeroMotion";
import { HomeSeason } from "@/features/home/components/HomeSeason";
import { NewsSection, type HomeNews } from "@/features/home/components/HomeSections";
import { LeagueIndex } from "@/features/home/components/LeagueIndex";
import { PersonaSentence } from "@/features/home/components/PersonaSentence";
import { QuickFind } from "@/features/home/components/QuickFind";
import { ShowliveDemo } from "@/features/home/components/ShowliveDemo";
import { SimulatorScroll } from "@/features/home/components/SimulatorScroll";
import { MOVEMENTS } from "@/features/home/lib/home-data";
import { Bloco, Duvidas, Fecho, Linhas, Titulo } from "@/features/institutional/components/site/Blocos";
import { Janela } from "@/features/institutional/components/site/Janela";
import { Moldura } from "@/features/institutional/components/site/Moldura";
import type { TelaId } from "@/features/institutional/lib/telas";
import { ContaCta } from "@/features/institutional/components/site/ContaCta";
import { Estrada } from "@/features/institutional/components/site/Estrada";
import { Movimento } from "@/features/institutional/components/site/Movimento";
import { getLatestNews } from "@/features/institutional/lib/news";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";
import "@/features/home/components/home-story.css";

// A lista de próximos eventos depende da data: refaz a página de hora em hora.
export const revalidate = 3600;

/** O que a conta acrescenta. À esquerda, o que já abre para qualquer pessoa. */
const ACCOUNT: { what: string; open: boolean }[] = [
  { what: "Pontuador, timers, Recall e rubricas", open: true },
  { what: "QuickBrick: estratégia, arenas e simuladores", open: true },
  { what: "Aulas, provas e telão de eventos pelo código", open: true },
  { what: "Salvar testes do robô e comparar versões", open: false },
  { what: "Espaço da equipe, com convites e cargos", open: false },
  { what: "Documentos, tarefas e calendário no Engrena", open: false },
  { what: "Publicar aulas e provas para a turma", open: false },
];

const FAQ = [
  { q: "O RoboStage é gratuito?", a: "Sim. Criar a conta é grátis, e várias ferramentas, como o pontuador, os timers e o Recall, abrem direto pelo site." },
  { q: "O RoboStage é oficial da FIRST ou da OBR?", a: "Não. É uma plataforma independente, criada por quem participa das competições. As regras oficiais sempre valem acima de qualquer ferramenta." },
  { q: "Como acompanho um evento ao vivo?", a: "Use o código que a organização passou em “Acessar evento”. Ele abre o telão no celular ou no computador, sem conta. Árbitros e avaliadores entram pelo mesmo lugar, cada um com o seu código." },
  { q: "Funciona no celular?", a: "Sim. Aulas, pontuador e timers foram pensados para o celular. As ferramentas de desenho do QuickBrick Studio rendem mais no computador." },
  { q: "Como sugiro uma ferramenta ou relato um problema?", a: <>Abra um <TextLink href={OUT.issues}>relato no GitHub</TextLink> ou escreva para <TextLink href={OUT.email}>robostage.dev@gmail.com</TextLink>.</> },
];

const TELOES: { id: TelaId; text: string }[] = [
  { id: "telaoFll", text: "FLL: três rounds e vale a melhor nota." },
  { id: "telaoObr", text: "OBR Resgate: soma as duas melhores rodadas." },
  { id: "telaoFtc", text: "FTC: alianças, último resultado e próximas partidas." },
];

export default async function Page() {
  const news: HomeNews[] = await getLatestNews(3);
  // Sem evento publicado no NECTA (ou com ele fora do ar), a lista não aparece.
  const today = brasiliaToday();
  const events = upcoming((await getEvents()).events, today);

  return (
    <>
      <Navbar />
      <main id="conteudo" tabIndex={-1} className="overflow-x-clip bg-base-100 outline-none">
        <Movimento />
        {/* Abertura: a promessa, a busca e a animação. A pista sai por baixo e vira a faixa. */}
        <header className="relative">
          <div className="px-6">
          <div className="mx-auto grid max-w-7xl lg:min-h-[min(44rem,calc(100svh-9rem))] lg:grid-cols-12 lg:gap-x-10">
            <div className="relative z-20 flex min-w-0 flex-col justify-center pb-10 pt-8 lg:col-span-6 lg:py-14">
              <h1 className="stage-display text-balance text-[2.9rem] leading-[0.95] sm:text-7xl xl:text-[5.25rem]">
                Do primeiro treino <span className="stage-noise mt-1 inline-block -rotate-1 bg-primary px-[0.14em] pb-[0.06em] text-primary-content">ao torneio.</span>
              </h1>
              <p className="mt-6 max-w-lg text-pretty text-lg leading-8 text-base-content/85">
                Ferramentas de robótica para pontuar, treinar, testar e organizar eventos. Grátis, no navegador, e boa parte sem conta.
              </p>
              <QuickFind className="mt-8 max-w-xl" />
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
                <ContaCta tone="primary" />
                <TextLink href="/recursos" variant="action" className="min-h-11">
                  Ver como funciona
                </TextLink>
              </div>
            </div>
            <div className="relative order-first -mx-6 min-w-0 lg:order-none lg:col-span-6 lg:mx-0">
              <div className="lg:absolute lg:inset-y-0 lg:left-0 lg:right-[min(-1.5rem,calc((80rem-100vw)/2))]">
                <div className="h-60 overflow-hidden rounded-br-[2.5rem] sm:h-[26rem] lg:h-full lg:rounded-br-none lg:rounded-tl-[4rem]">
                  <HeroMotion />
                </div>
              </div>
            </div>
          </div>
          </div>
          <Estrada
            label="Entrar com código ou link"
            items={[
              { label: "Acessar um evento", hint: "Com o código da organização", href: OUT.event },
              { label: "Entrar em uma aula", hint: "Com o link do professor", href: "/aula" },
              { label: "Responder uma prova", hint: "Com o código de 6 caracteres", href: "/prova" },
            ]}
          />
        </header>

        <Bloco tom="areia" id="comecar" bordaFim="torn">
          <PersonaSentence />
        </Bloco>

        <Bloco id="competicoes">
          <Titulo lead="O nome abre tudo da liga. Os botões abrem a ferramenta direto.">Cinco competições, cada uma com as suas regras</Titulo>
          <div className="mt-14">
            <LeagueIndex />
          </div>
        </Bloco>

        <SimulatorScroll />

        <Bloco tom="muted" id="pontuar">
          <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0">
            <div className="lg:sticky lg:top-28">
              <Titulo>Pontue agora mesmo</Titulo>
              <p className="mt-5 max-w-md text-lg leading-8 text-base-content/85">
                São duas missões reais da BIOGLOW. Marque o que o seu robô faria e o total muda na hora. Na página completa estão todas, com cronômetro.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <ButtonLink href="/fll/score/bioglow" size="lg">
                  Pontuar a rodada toda
                </ButtonLink>
                <TextLink href="/obr/score" variant="action" className="min-h-11">
                  Pontuar a OBR
                </TextLink>
              </div>
            </div>
            <ScoreDemo missions={DEMO_MISSIONS} />
          </div>
        </Bloco>

        <Bloco id="temporada">
          <Titulo size="xl" className="max-w-4xl">
            Uma temporada inteira no mesmo caminho
          </Titulo>
          <div className="mt-20">
            <HomeSeason />
          </div>
        </Bloco>

        <Bloco tom="night" id="ao-vivo" bordaTopo="checker">
          <Titulo lead="O ShowLive cuida do placar da seletiva, do amistoso ou do torneio da escola. Teste o caminho de uma nota: envie, aprove e veja a tabela mudar.">A nota sai da mesa e chega ao telão</Titulo>
          <div className="mt-14 rounded-tl-[2.5rem] rounded-br-[2.5rem] bg-base-100 p-5 text-base-content sm:p-10">
            <ShowliveDemo />
          </div>
          <ul className="mt-10 grid gap-8 md:grid-cols-3">
            {TELOES.map(({ id, text }) => (
              <li key={id}>
                <Janela id={id} sizes="(min-width: 768px) 30vw, 100vw" className="border-white/40 shadow-none" />
                <p className="mt-3 leading-7 text-white/85">{text}</p>
              </li>
            ))}
          </ul>
          <div className="mt-14 grid items-end gap-x-16 gap-y-8 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <h3 className="text-2xl font-black">Vai organizar um evento?</h3>
              <p className="mt-2 max-w-md leading-7 text-white/85">Cadastre as equipes, escolha a modalidade e ative quando for a hora. Os códigos de mesa, sala e telão saem na ativação.</p>
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <ButtonLink href={OUT.newEvent} target="_blank" rel="noopener noreferrer" tone="accent">
                  Criar um evento
                </ButtonLink>
                <TextLink href="/showlive" variant="action" className="min-h-11">
                  Conhecer o ShowLive
                </TextLink>
              </div>
            </div>
            <div className="[&_input]:text-base-content">
              <h3 className="mb-4 text-2xl font-black">Já está em um?</h3>
              <EventCodeForm />
            </div>
          </div>
          {events.length > 0 && (
            <div className="mt-16 rounded-tl-[2.5rem] rounded-br-[2.5rem] bg-base-100 p-5 text-base-content sm:p-10 [&>section]:mb-0">
              <NextEvents events={events} today={today} />
            </div>
          )}
        </Bloco>

        <Bloco id="aulas">
          <Titulo lead="Publique esta aula de teste e veja o que chega para a turma. Depois edite: a página só muda quando você publica de novo.">O professor publica. A turma abre pelo link.</Titulo>
          <div className="mt-12">
            <LessonDemo />
          </div>
          <div className="mt-12 grid items-end gap-x-16 gap-y-8 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <h3 className="text-2xl font-black">Dá aula de robótica?</h3>
              <p className="mt-2 max-w-md leading-7 text-base-content/85">Aulas, provas e trilhas ficam na conta de professor. Os alunos entram sem cadastro.</p>
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <ButtonLink href="/dashboard/ensino/planos" prefetch={false} tone="secondary" iconLeft={<Presentation size={18} aria-hidden />}>
                  Criar uma aula
                </ButtonLink>
                <TextLink href="/aula/exemplo" variant="action" className="min-h-11">
                  Ver uma aula pronta
                </TextLink>
              </div>
            </div>
            <div>
              <h3 className="mb-4 text-2xl font-black">Recebeu uma aula?</h3>
              <ClassEntry />
            </div>
          </div>
        </Bloco>

        <Bloco tom="secondary" id="conta" bordaTopo="studs">
          <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.25fr] [&>*]:min-w-0">
            <div>
              <Titulo>Use sem conta. Crie uma quando quiser guardar.</Titulo>
              <p className="mt-5 max-w-md text-lg leading-8">A conta é grátis e serve para o que precisa de memória ou de equipe.</p>
              <div className="mt-8">
                <ContaCta />
              </div>
            </div>
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">O que abre sem conta e com conta</caption>
              <thead>
                <tr className="border-b-2 border-current">
                  <th scope="col" className="py-3 pr-3 font-bold">
                    Para usar
                  </th>
                  <th scope="col" className="w-18 px-1 py-3 text-center align-bottom font-bold leading-5 sm:w-28">
                    Sem conta
                  </th>
                  <th scope="col" className="w-18 px-1 py-3 text-center align-bottom font-bold leading-5 sm:w-28">
                    Com conta
                  </th>
                </tr>
              </thead>
              <tbody>
                {ACCOUNT.map(({ what, open }) => (
                  <tr key={what} className="border-b border-current/35">
                    <th scope="row" className="py-4 pr-3 font-semibold leading-6">
                      {what}
                    </th>
                    <td className="text-center">{open ? <Check role="img" aria-label="Sim" className="mx-auto" /> : <Minus role="img" aria-label="Não" className="mx-auto opacity-70" />}</td>
                    <td className="text-center">
                      <Check role="img" aria-label="Sim" className="mx-auto" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-16 grid gap-x-8 gap-y-10 lg:grid-cols-[1.3fr_1fr] [&>*]:min-w-0">
            <Moldura id="bancada" base="brasa" inclina={-1.2} className="flex h-full items-center text-base-content [&>div]:w-full" />
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-1">
              <Moldura id="escala" base="sol" inclina={1.5} className="text-base-content" />
              <Moldura id="trama" base="noite" inclina={-1.5} className="text-base-content" />
            </div>
          </div>
        </Bloco>

        <Bloco id="fazer-parte">
          <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.5fr] [&>*]:min-w-0">
            <div>
              <Titulo>Além do robô</Titulo>
              <p className="mt-5 max-w-md text-lg leading-8 text-base-content/85">
                Cada etapa importa, também as que não aparecem no placar. Estes espaços cuidam do caminho, de quem compete e da comunidade em volta.
              </p>
            </div>
            <Linhas items={MOVEMENTS.map((m) => ({ title: m.title.replace(/\.$/, ""), text: m.text, href: m.href }))} />
          </div>
        </Bloco>

        {news.length > 0 && <NewsSection id="novidades" news={news} kicker="" title="O que mudou" highlight="por aqui." />}
        <Duvidas items={FAQ} />
        <Fecho
          title="O próximo treino pode começar por aqui."
          text="Crie a conta, chame a equipe e registre o primeiro teste. Se ainda não quiser, o pontuador já está aberto."
          links={[
            { label: "Pontuar sem conta", href: "/fll/score/bioglow" },
            { label: "Ver o código no GitHub", href: OUT.github },
            { label: "Apoiar o projeto", href: "/sponsors" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

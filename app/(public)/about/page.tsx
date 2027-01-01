import type { Metadata } from "next";
import Image from "next/image";
import { ButtonLink, CountUp } from "@robostage/stageui";
import packageJson from "../../../package.json";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { Bloco, Duvidas, Fecho, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { ContaCta } from "@/features/institutional/components/site/ContaCta";
import { Janela } from "@/features/institutional/components/site/Janela";
import { Foto } from "@/features/institutional/components/site/Foto";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";
import { NEXT_VERSION } from "@/features/institutional/lib/roadmap-2027";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";
import { audience, search, snapshot, topPages } from "@/features/institutional/lib/platform-stats";
import { asset } from "@/lib/assets";

export const metadata: Metadata = {
  title: "Sobre",
  description: "O RoboStage nasceu dentro de uma equipe de robótica e hoje reúne ferramentas grátis e abertas para FLL, OBR, FTC, WRO e FRC. Conheça a história, os números e quem faz.",
};

const nf = new Intl.NumberFormat("pt-BR");
const maxPage = Math.max(...topPages.map((p) => p.visitors));
const launch = new Date(NEXT_VERSION.date).toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });

/** Uma parada por mudança de rumo. O detalhe de cada versão fica no changelog. */
const STORY: { when: string; title: string; text: string }[] = [
  { when: "2025", title: "Um telão e um pontuador", text: "O ShowLive transmitia microeventos da FLL, e o pontuador ajudava a treinar a mesa." },
  { when: "2026.1", title: "A temporada entra no calendário", text: "Chega a BIOGLOW. As versões passam a levar o ano no nome e a seguir a temporada." },
  { when: "2026.3", title: "O ano inteiro, não só o torneio", text: "Documentos, tarefas, calendário e um novo LabTest entram no painel." },
  { when: "2026.5", title: "Cada competição com o seu espaço", text: "A OBR ganha ferramentas próprias e o Anatix começa a mandar dados do robô ao vivo." },
  { when: "2026.8", title: "Treino em equipe", text: "Sessões com presença e telemetria, escala de funções e o Anatix na FLL, com Pybricks." },
  { when: "2026.9", title: "Três ligas, uma história", text: "Chega a FTC. Nascem o Diário, as Metas e o Legado, para guardar o que cada temporada ensinou." },
  { when: "2027.1", title: NEXT_VERSION.name, text: `O LabTest vira uma ferramenta de experimento. FRC, WRO, provas e aulas, Simulador do Resgate e o novo ThinkLab chegam junto, antes do previsto. Lançamento previsto para ${launch}.` },
];

const PRINCIPLES = [
  { title: "Primeiro, o problema", text: "Nenhuma ferramenta nasce antes de uma equipe precisar dela." },
  { title: "Sem cadastro à toa", text: "O que não precisa guardar nada abre direto: pontuar, cronometrar, treinar a entrevista." },
  { title: "Dados da equipe são da equipe", text: "Testes e documentos ficam no espaço de quem criou e podem ser exportados." },
  { title: "Às claras", text: "O código, os erros conhecidos e o plano do ano ficam abertos para qualquer pessoa ler." },
];

const FAQ = [
  { q: "O RoboStage é oficial da FIRST ou da OBR?", a: "Não. É uma plataforma independente, criada por quem participa das competições. As regras oficiais sempre valem acima de qualquer ferramenta." },
  {
    q: "Quais competições são atendidas?",
    a: "FIRST LEGO League (incluindo a Future Edition), OBR, FIRST Tech Challenge, World Robot Olympiad e FIRST Robotics Competition. A BIOGLOW é a última temporada da FLL: em 2027 o roadmap traz a LEGO League, o novo programa K-8 da FIRST e o TBR.",
  },
  { q: "Comecei sozinho. Dá para levar meu trabalho para a equipe?", a: "Dá. Testes, cadernos, páginas, quadros e pastas têm o botão Transferir para equipe. O item muda de dono sem virar cópia, com histórico e execuções." },
  { q: "Como as versões são numeradas?", a: "Pelo ano e pela ordem. A 2026.9 é a nona atualização de 2026." },
  { q: "Posso contribuir?", a: <>Pode. O código é aberto sob licença MIT. A página <TextLink href="/sponsors">Apoie o projeto</TextLink> mostra por onde começar, também para quem não programa.</> },
];

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="Feito dentro de uma equipe de robótica"
          lead="O RoboStage é um conjunto de ferramentas grátis para quem treina, ensina, organiza ou compete. Nasceu para resolver a bagunça de uma temporada e continua sendo feito por quem está na arena."
          actions={
            <>
              <ContaCta tone="primary" />
              <TextLink href="/recursos" variant="action" className="min-h-11">
                Ver o que dá para fazer
              </TextLink>
            </>
          }
          photo="pista"
          caminhos={[
            { label: "História", href: "#historia" },
            { label: "Números", href: "#numeros" },
            { label: "Quem faz", href: "#quem-faz" },
            { label: "Plano de 2027", href: "/roadmap" },
          ]}
        />

        <Bloco>
          <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.35fr] [&>*]:min-w-0">
            <Titulo>Antes da plataforma, havia um problema</Titulo>
            <div className="space-y-6 text-xl leading-9 text-base-content/90">
              <p>As anotações ficavam em um caderno. As estratégias, em outro. Os resultados dos testes se perdiam em planilhas que só uma pessoa entendia.</p>
              <p>
                A primeira resposta foi o ShowLive, um telão para os eventos pequenos da FLL. Dele veio o pontuador, depois o QuickBrick, e a cada temporada uma necessidade nova virou ferramenta.
              </p>
              <p>No caminho ficou claro que o dia do torneio é só uma parte. A equipe passa meses montando, errando e refazendo, e é esse tempo que o RoboStage acompanha.</p>
            </div>
          </div>
        </Bloco>

        <Bloco tom="muted" id="historia">
          <Titulo size="xl">De um telão a cinco competições</Titulo>
          <div className="mt-16 grid gap-x-20 gap-y-14 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
            <Pista>
              <Trechos className="gap-y-14">
                {STORY.map(({ when, title, text }) => (
                  <Trecho key={when} className="flex gap-6 sm:gap-9">
                    <Parada className="mt-1" />
                    <div className="min-w-0">
                      <p className="text-lg font-bold text-primary tabular-nums">{when}</p>
                      <h3 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{title}</h3>
                      <p className="mt-2 max-w-lg text-lg leading-8 text-base-content/85">{text}</p>
                    </div>
                  </Trecho>
                ))}
              </Trechos>
            </Pista>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <figure className="m-0">
                <Image
                  src={asset("/images/products/showlive/ShowLiveDashboard.png")}
                  alt="Painel antigo do ShowLive, com blocos de rounds, cronograma e deliberação"
                  width={1440}
                  height={913}
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="h-auto w-full rounded-tl-[2.5rem] rounded-br-[2.5rem] border border-base-300"
                />
                <figcaption className="mt-3 text-base-content/80">O painel do primeiro ShowLive, com um torneio de demonstração.</figcaption>
              </figure>
              <div className="mt-8">
                <Janela id="slHub" />
                <p className="mt-5 text-base-content/80">O hub de hoje.</p>
              </div>
              <ul className="mt-8">
                <li>
                  <TextLink href="/changelog" variant="action" className="min-h-11">
                    Ler o que mudou em cada versão
                  </TextLink>
                </li>
                <li>
                  <TextLink href="/roadmap" variant="action" className="min-h-11">
                    Ver o plano de 2027
                  </TextLink>
                </li>
              </ul>
            </div>
          </div>
        </Bloco>

        <Bloco tom="secondary" id="numeros" bordaTopo="studs">
          <div className="grid items-end gap-x-16 gap-y-8 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
            <p>
              <CountUp value={audience.visitors.value} className="stage-display block text-[5.5rem] leading-[0.85] tabular-nums sm:text-[11rem]" />
              <span className="mt-4 block text-2xl font-black">pessoas passaram pelo site no período medido</span>
            </p>
            <p className="text-lg leading-8">
              É {audience.visitors.delta}% a mais do que no período anterior. {audience.brazilShare}% estão no Brasil, e metade chega pelo celular. De 19 de setembro a 18 de dezembro, a busca do Google trouxe {nf.format(search.clicks)} cliques.
            </p>
          </div>
          <h3 className="mt-16 text-2xl font-black">As páginas que mais abrem</h3>
          <ol className="mt-5 border-t-2 border-current">
            {topPages.map(({ path, label, visitors }) => (
              <li key={path} className="border-b border-current/35">
                <a href={path} className="group grid min-h-14 grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-3 focus-visible:outline-2 focus-visible:outline-current md:grid-cols-[16rem_1fr_3.5rem]">
                  <span className="font-bold underline-offset-4 group-hover:underline">{label}</span>
                  <span aria-hidden className="order-last col-span-2 h-3 md:order-none md:col-span-1">
                    <span className="block h-full rounded-br-md bg-accent" style={{ width: `${(visitors / maxPage) * 100}%` }} />
                  </span>
                  <span className="text-right font-bold tabular-nums">{nf.format(visitors)}</span>
                </a>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-sm">Visitantes únicos por página, no painel de audiência do site. Números copiados em {snapshot.date}.</p>
        </Bloco>

        <Bloco>
          <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.5fr] [&>*]:min-w-0">
            <Titulo>Como decidimos o que construir</Titulo>
            <Linhas items={PRINCIPLES} />
          </div>
        </Bloco>

        <Bloco tom="areia" id="quem-faz" bordaTopo="torn">
          <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo>Uma pessoa no código, muitas em volta</Titulo>
              <p className="mt-6 max-w-lg text-lg leading-8">
                O RoboStage é desenvolvido por <strong>Matheus Gabriel</strong>, mentor de robótica e desenvolvedor de software. As equipes VMRT e Sharks FLL testam, sugerem e apontam o que não funciona na prática.
              </p>
              <p className="mt-4 max-w-lg text-lg leading-8">Não há vínculo com a FIRST, a OBR, a WRO ou o LEGO Group.</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <ButtonLink href={OUT.github} target="_blank" rel="noopener noreferrer" tone="ink">
                  Ver o código no GitHub
                </ButtonLink>
                <TextLink href={OUT.email} variant="action" className="min-h-11">
                  Escrever um e-mail
                </TextLink>
              </div>
            </div>
            <div data-aproxima>
              <Foto id="bateria" tom="areia" revela className="aspect-[16/10] rounded-tl-[3rem] rounded-br-[3rem]" />
            </div>
          </div>
        </Bloco>

        <Duvidas title="Sobre o projeto" items={FAQ} />
        <Fecho
          title="Conte o que está faltando na sua equipe."
          text={`Várias ferramentas daqui começaram com uma frase assim. A versão no ar é a ${packageJson.version}.`}
          primary={
            <ButtonLink href={OUT.issues} target="_blank" rel="noopener noreferrer" tone="accent" size="lg">
              Enviar uma sugestão
            </ButtonLink>
          }
          links={[
            { label: "Criar conta grátis", href: "/sign-up" },
            { label: "Apoiar o projeto", href: "/sponsors" },
            { label: "Every Stage Matters, o manifesto", href: "/every-stage-matters" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

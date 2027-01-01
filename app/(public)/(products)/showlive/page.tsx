import type { Metadata } from "next";
import { ButtonLink, cn } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { EventCodeForm } from "@/features/home/components/EventCodeForm";
import { ShowliveDemo } from "@/features/home/components/ShowliveDemo";
import "@/features/home/components/home-story.css";
import { Bloco, Duvidas, Fecho, Linhas, Titulo } from "@/features/institutional/components/site/Blocos";
import { Competicoes, type UsoNaLiga } from "@/features/institutional/components/site/Competicoes";
import { Moldura } from "@/features/institutional/components/site/Moldura";
import { Palco } from "@/features/institutional/components/site/Palco";
import { Passos, type Passo } from "@/features/institutional/components/site/Passos";
import { TelaAnotada, type Ponto } from "@/features/institutional/components/site/TelaAnotada";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";

export const metadata: Metadata = {
  title: "ShowLive",
  description: "Organize torneios de robótica com mesas no celular, salas de avaliação com rubricas e um telão que atualiza sozinho. FLL, OBR, FTC ou o formato que você inventar.",
};

const LEAGUES: UsoNaLiga[] = [
  {
    liga: "fll",
    nome: "FLL",
    title: "Três rounds, a melhor nota e a conta pronta",
    usos: [
      { title: "Súmula da temporada", text: "As missões da BIOGLOW com imagem, na mesa do árbitro. O total sai do Pontuador." },
      { title: "Classificação", text: "Vale o melhor round. O telão mostra os três e destaca quem subiu." },
      { title: "Salas", text: "Rubricas de projeto, design do robô e Core Values, com cronograma por sala." },
    ],
    tela: "telaoFll",
    base: "sol",
    livre: { label: "Ver a mesa de exemplo", href: "#testar" },
  },
  {
    liga: "fll-future",
    nome: "Future Edition",
    title: "Missões e cartões na mesma súmula",
    usos: [
      { title: "Itens por missão", text: "A súmula agrupa os objetivos como no regulamento." },
      { title: "Penalidades", text: "Os cartões já descontam da nota." },
      { title: "Rubricas próprias", text: "As fichas da Future Edition vêm prontas." },
    ],
    tela: "slNotas",
    base: "azura",
    livre: { label: "Ver a mesa de exemplo", href: "#testar" },
  },
  {
    liga: "obr-resgate",
    nome: "OBR Resgate",
    title: "Três arenas e a soma das duas melhores",
    usos: [
      { title: "Uma arena por rodada", text: "Monte as três antes do evento, com perigos, checkpoints e Desafio Surpresa." },
      { title: "Desempate pelo tempo", text: "O telão soma as duas maiores notas e mostra o tempo ao lado." },
      { title: "Cronômetro de 5 minutos", text: "A mesa, o telão e o celular do público contam juntos." },
    ],
    tela: "telaoObr",
    base: "areia",
    livre: { label: "Pontuar uma rodada sem conta", href: "/obr/score" },
  },
  {
    liga: "ftc",
    nome: "FTC",
    title: "Alianças, cronograma e ranking points",
    usos: [
      { title: "Cronograma automático", text: "O sistema sorteia as partidas de dois contra dois e equilibra os jogos." },
      { title: "Classificação por RP", text: "O último resultado e as próximas partidas ficam no telão." },
      { title: "Formato cooperativo", text: "Também serve para partidas em que todos jogam juntos." },
    ],
    tela: "telaoFtc",
    base: "azura",
    livre: { label: "Abrir o cronômetro da partida", href: "/ftc/timers/match" },
  },
  {
    liga: "proprio",
    nome: "Desafio próprio",
    title: "A regra é sua",
    usos: [
      { title: "Súmula do zero", text: "Contagens, escolhas, tempo e penalidades. Vence quem soma mais ou quem faz em menos tempo." },
      { title: "Regulamento pronto", text: "O texto sai das regras que você montou." },
      { title: "Visual do evento", text: "Comece por um tema pronto e troque cores, fundo e fontes." },
    ],
    tela: "slVisual",
    base: "noite",
    livre: { label: "Ver a mesa de exemplo", href: "#testar" },
  },
];

const PARTS: Ponto[] = [
  { x: 52, y: 20, title: "A rodada de agora", text: "Quantas notas chegaram e o botão para ver o que falta." },
  { x: 76, y: 5, title: "Ligar e desligar", text: "Preparação, ao vivo ou encerrado. Os códigos nascem quando o evento entra no ar." },
  { x: 9, y: 31, title: "Preparar, conduzir, mostrar", text: "Equipes e cronograma antes; notas e salas durante; telão e premiação no fim." },
  { x: 55, y: 74, title: "O dia em números", text: "Notas lançadas, quem está na frente e quantas equipes já passaram pela sala." },
];

const STEPS: Passo[] = [
  { title: "Cadastre e escolha o formato", text: "Cole a lista de equipes e escolha a competição. A pontuação e o desempate já seguem a regra.", tela: "slHub" },
  { title: "Entregue os códigos", text: "Cada mesa e cada sala entra com o próprio código, pelo celular. Ninguém cria conta para arbitrar.", tela: "slAvaliacao" },
  { title: "Aprove as notas", text: "A mesa envia, você confere e a tabela muda. Se algo saiu errado, corrija na própria súmula.", tela: "slNotas" },
  { title: "Mostre no telão", text: "Abra o link em qualquer projetor ou TV. O público acompanha a mesma tabela pelo celular.", tela: "telaoFll" },
];

const SCREEN = [
  { title: "A cara do evento", text: "Cores, fundos, quatro layouts de tabela e fontes próprias para títulos e números." },
  { title: "Avisos", text: "Um por vez, em tom de informação, atenção ou comemoração, com duração se você quiser." },
  { title: "Câmera", text: "Webcam do telão ou transmissão do YouTube, Twitch ou Vimeo, em janela, lado a lado ou tela cheia." },
  { title: "Movimento", text: "A tabela reordena sem pular e a liderança ganha confete. Quem prefere menos movimento vê tudo parado." },
];

const JUDGING = [
  "27 rubricas prontas em 8 grupos: FLL, Future Edition, FTC, feiras, hackathon e mais",
  "Peso por critério, descrição por nível e comentário obrigatório quando você quiser",
  "Cronograma por sala e folha de retorno para imprimir e entregar à equipe",
  "Resultado geral ponderado, que pode incluir a nota da partida",
];

const RUBRIC = [
  { c: "Estratégia e planejamento", lvl: 3 },
  { c: "Programação", lvl: 4 },
  { c: "Inovação mecânica", lvl: 2 },
];

const NEW_EVENT = (tone: "primary" | "accent") => (
  <ButtonLink href={OUT.newEvent} target="_blank" rel="noopener noreferrer" tone={tone} size="lg">
    Criar um evento
  </ButtonLink>
);

const FAQ = [
  { q: "Quem precisa de conta?", a: "Só a organização. Árbitros, avaliadores e público entram com o código do lugar deles." },
  { q: "Os códigos podem vazar de um evento para outro?", a: "Não valem fora dele. São gerados a cada ativação e apagados quando o evento sai do ar. Dois eventos ao mesmo tempo nunca dividem um código, e cada mesa ou sala só acessa o que é dela." },
  { q: "E se a mesa errar uma nota?", a: "A organização aprova antes de a nota aparecer. Também dá para pausar os envios e pedir que a equipe confirme a súmula." },
  { q: "Uso a mesma conta do RoboStage?", a: "Sim, a conta é a mesma nos dois." },
];

export default function ShowLivePage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Palco
          title="Seu torneio, ao vivo"
          lead="O ShowLive põe as mesas no celular, as rubricas nas salas e a classificação no telão. Serve para a seletiva da escola, o amistoso ou a etapa regional."
          actions={
            <>
              {NEW_EVENT("primary")}
              <TextLink href="#codigo" variant="action" className="min-h-11">
                Tenho um código
              </TextLink>
            </>
          }
          note="Só a organização precisa de conta. Evento e equipes das telas são de exemplo."
          tela="telaoFll"
          segunda="slPartidas"
          base="noite"
          caminhos={[
            { label: "Testar agora", href: "#testar" },
            { label: "Como usar", href: "#como-usar" },
            { label: "Na sua competição", href: "#competicao" },
            { label: "Rubricas", href: "#avaliacao" },
          ]}
        />

        <Bloco id="testar">
          <Titulo lead="Você faz os três papéis: preenche a nota na mesa, aprova como organização e vê o público receber.">Leve uma nota até o telão</Titulo>
          <div className="mt-14">
            <ShowliveDemo />
          </div>
        </Bloco>

        <Bloco tom="areia" id="codigo" bordaTopo="ticket" bordaFim="ticket">
          <div className="grid items-end gap-x-16 gap-y-8 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo>Recebeu um código?</Titulo>
              <p className="mt-4 max-w-md text-lg leading-8">Ele abre o telão, a sua mesa ou a sua sala, sem conta.</p>
            </div>
            <EventCodeForm />
          </div>
        </Bloco>

        <Bloco id="como-usar">
          <Titulo size="xl" className="mb-14 max-w-4xl lg:mb-0">
            Da lista de equipes ao telão
          </Titulo>
          <Passos items={STEPS} base="azura" />
        </Bloco>

        <Bloco tom="muted" id="dentro">
          <Titulo lead="O hub diz o que está acontecendo e o que falta fazer. É a única tela que a organização precisa deixar aberta.">O evento inteiro em uma tela</Titulo>
          <div className="mt-14">
            <TelaAnotada id="slHub" points={PARTS} />
          </div>
        </Bloco>

        <Bloco tom="night" bordaTopo="checker">
          <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo>O telão tem a cara do seu evento</Titulo>
              <p className="mt-5 max-w-lg text-lg leading-8 text-white/85">Ajuste no editor, confira na prévia e aplique quando estiver pronto.</p>
            </div>
            <Moldura id="slVisual" base="brasa" inclina={1.5} link={false} />
          </div>
          <Linhas className="mt-14" items={SCREEN} />
        </Bloco>

        <Bloco tom="primary" id="competicao">
          <Titulo lead="Escolha a sua. A pontuação, o desempate e o ranking já seguem o formato.">Como usar na sua competição</Titulo>
          <div className="mt-12">
            <Competicoes items={LEAGUES} cta="Criar um evento" action={NEW_EVENT("accent")} />
          </div>
        </Bloco>

        <Bloco id="avaliacao">
          <div className="grid items-center gap-x-20 gap-y-12 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo>Avaliação sem pilha de papel</Titulo>
              <p className="mt-5 max-w-lg text-lg leading-8 text-base-content/85">Projeto, design do robô, portfólio, entrevista ou pitch: os avaliadores preenchem no celular e o resultado fica só com a organização.</p>
              <ul className="mt-8 border-b border-base-content/25">
                {JUDGING.map((t) => (
                  <li key={t} className="border-t border-base-content/25 py-4 leading-7">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <figure className="m-0">
              <div className="rounded-tl-[2.5rem] rounded-br-[2.5rem] border-2 border-base-content bg-base-100 p-6 sm:p-9">
                <p className="text-xl font-black">Sala 2, design do robô</p>
                {RUBRIC.map(({ c, lvl }) => (
                  <div key={c} className="mt-6">
                    <p className="font-bold">
                      {c} <span className="font-normal text-base-content/80">nível {lvl}</span>
                    </p>
                    <div aria-hidden className="mt-2 grid grid-cols-4 gap-2">
                      {[1, 2, 3, 4].map((n) => (
                        <span key={n} className={cn("grid h-11 place-items-center rounded-tl-lg rounded-br-lg border font-bold", n === lvl ? "border-base-content bg-base-content text-base-100" : "border-base-content/30")}>
                          {n}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                <p className="mt-7 flex items-baseline justify-between border-t-2 border-base-content pt-4 font-bold">
                  Total <span className="stage-display text-3xl tabular-nums">9 de 12</span>
                </p>
              </div>
              <figcaption className="mt-3 text-sm text-base-content/80">Exemplo de ficha preenchida.</figcaption>
            </figure>
          </div>
        </Bloco>

        <Bloco>
          <Titulo size="md" className="mb-8">
            Para completar o dia do evento
          </Titulo>
          <Linhas
            compact
            items={[
              { title: "Timers", text: "Round e sala de avaliação, com os tempos oficiais, prontos para projetar.", href: "/fll/timers" },
              { title: "Checklist", text: "O que preparar antes e o que avaliar depois.", href: "/fll/cheklist" },
              { title: "Divulgar no calendário", text: "Publique a data no NECTA e receba equipes de fora.", href: OUT.necta },
            ]}
          />
        </Bloco>

        <Duvidas items={FAQ} />
        <Fecho
          title="A próxima rodada já tem telão."
          text="Cadastre as equipes hoje e ative no dia. Os códigos de mesa, sala e telão saem na ativação."
          primary={NEW_EVENT("accent")}
          links={[
            { label: "Ver eventos publicados", href: "/news?categoria=eventos" },
            { label: "Sugerir algo para o ShowLive", href: "https://github.com/ohthias/roboStage/issues/new?title=ShowLive%3A%20sugest%C3%A3o" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

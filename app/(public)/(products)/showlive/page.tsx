import type { Metadata } from "next";
import { ButtonLink, cn } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { EventCodeForm } from "@/features/home/components/EventCodeForm";
import { ShowliveDemo } from "@/features/home/components/ShowliveDemo";
import "@/features/home/components/home-story.css";
import { Bloco, Duvidas, Fecho, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { Foto } from "@/features/institutional/components/site/Foto";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";

export const metadata: Metadata = {
  title: "ShowLive",
  description: "Organize torneios de robótica com mesas no celular, salas de avaliação com rubricas e um telão que atualiza sozinho. FLL, OBR, FTC ou o formato que você inventar.",
};

const FORMATS = [
  { title: "FLL Challenge", text: "Missões da temporada com a conta do Pontuador e a imagem de cada missão na mesa." },
  { title: "FLL Future Edition", text: "Itens agrupados por missão e penalidade por cartões, como no regulamento." },
  { title: "OBR Resgate", text: "Três arenas, checkpoints e Desafio Surpresa. Valem as duas maiores notas, com desempate pelo tempo." },
  { title: "Alianças da FTC", text: "Partidas vermelha contra azul ou cooperativas, cronograma automático e classificação por RP." },
  { title: "Desafio personalizado", text: "Monte a súmula do zero: contagens, escolhas, tempo, penalidades. O regulamento sai pronto." },
];

const ROLES = [
  { who: "A organização prepara", text: "Equipes, rodadas, desafio, avisos e aprovação de notas ficam no hub do evento. Só ela precisa de conta." },
  { who: "A mesa pontua no celular", text: "O voluntário entra com o código da mesa, preenche a súmula e a conta sai na hora." },
  { who: "A sala avalia sem papel", text: "Cada sala tem um código e vê só as próprias sessões. As fichas ficam fora do telão." },
  { who: "O público acompanha", text: "O ranking muda quando a nota é aprovada, no telão e no celular de quem leu o QR code." },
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
        <Topo
          title="ShowLive: seu torneio, ao vivo"
          lead="Mesas no celular, salas de avaliação com rubricas e um telão que atualiza sozinho. Serve para a seletiva da escola, o amistoso ou a etapa regional."
          actions={
            <>
              <ButtonLink href={OUT.newEvent} target="_blank" rel="noopener noreferrer" size="lg">
                Criar um evento
              </ButtonLink>
              <TextLink href="#codigo" variant="action" className="min-h-11">
                Tenho um código
              </TextLink>
            </>
          }
          photo="estacao"
          caminhos={[
            { label: "Testar agora", href: "#testar" },
            { label: "Quem faz o quê", href: "#papeis" },
            { label: "Modalidades", href: "#modalidades" },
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

        <Bloco id="papeis">
          <div className="grid items-start gap-x-20 gap-y-14 lg:grid-cols-2 [&>*]:min-w-0">
            <div className="lg:sticky lg:top-28">
              <Titulo>Cada pessoa vê só a própria tela</Titulo>
              <div className="mt-10">
                <div data-aproxima>
                  <Foto id="arena" tom="brasa" revela className="aspect-[16/11] rounded-tl-[3rem] rounded-br-[3rem]" />
                </div>
              </div>
            </div>
            <Pista>
              <Trechos className="gap-y-14">
                {ROLES.map(({ who, text }) => (
                  <Trecho key={who} className="flex gap-6 sm:gap-9">
                    <Parada className="mt-1" />
                    <div>
                      <h3 className="text-2xl font-black tracking-tight sm:text-3xl">{who}</h3>
                      <p className="mt-2 max-w-md text-lg leading-8 text-base-content/85">{text}</p>
                    </div>
                  </Trecho>
                ))}
              </Trechos>
            </Pista>
          </div>
        </Bloco>

        <Bloco tom="night" bordaTopo="checker">
          <Titulo lead="Ajuste no editor, confira na prévia e aplique quando estiver pronto. Quem está no celular vê a mesma tabela.">O telão tem a cara do seu evento</Titulo>
          <Linhas className="mt-14" items={SCREEN} />
        </Bloco>

        <Bloco id="modalidades">
          <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
            <div className="lg:sticky lg:top-28">
              <Titulo>A regra vem junto com a modalidade</Titulo>
              <p className="mt-5 max-w-sm text-lg leading-8 text-base-content/85">Escolha um modelo e a pontuação, o desempate e o ranking já seguem o formato.</p>
            </div>
            <Linhas items={FORMATS} />
          </div>
        </Bloco>

        <Bloco tom="muted" id="avaliacao">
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
          primary={
            <ButtonLink href={OUT.newEvent} target="_blank" rel="noopener noreferrer" tone="accent" size="lg">
              Criar um evento
            </ButtonLink>
          }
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

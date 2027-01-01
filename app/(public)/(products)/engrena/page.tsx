import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { GearTrain, type GearSpec } from "@/features/institutional/components/product/GearTrain";
import { Bloco, Duvidas, Fecho, Titulo } from "@/features/institutional/components/site/Blocos";
import { Competicoes, type UsoNaLiga } from "@/features/institutional/components/site/Competicoes";
import { ContaCta } from "@/features/institutional/components/site/ContaCta";
import { Moldura } from "@/features/institutional/components/site/Moldura";
import { Palco } from "@/features/institutional/components/site/Palco";
import { Passos, type Passo } from "@/features/institutional/components/site/Passos";
import { RoomIndex } from "@/features/institutional/components/engrena/RoomIndex";

export const metadata: Metadata = {
  title: "Engrena",
  description: "Documentos, diagramas, tarefas, agenda e decisões da equipe de robótica, ligados entre si. Com modelos prontos para FLL, Future Edition, OBR e FTC.",
};

const GEARS: GearSpec[] = [
  { teeth: 10, tone: "secondary", label: "Pessoas" },
  { teeth: 8, tone: "accent", angle: 28, label: "Ideias" },
  { teeth: 12, tone: "primary", angle: -22, label: "Páginas" },
  { teeth: 9, tone: "paper", angle: 30, label: "Tarefas" },
  { teeth: 13, tone: "neutral", angle: -18, label: "Saber" },
];

/** A mesma história em todas as telas: a garra que soltava a semente. */
const STEPS: Passo[] = [
  { title: "Anote o problema", text: "“A garra solta a semente na curva.” Abra uma página, escreva o que viram e marque o assunto.", tela: "documento" },
  { title: "Procure a causa", text: "No ThinkLab, um diagrama de causa e efeito separa o que é mesa, código, bateria e piloto.", tela: "thinklab" },
  { title: "Divida o trabalho", text: "Cada ideia vira cartão no Kanban, com responsável, prioridade e prazo.", tela: "kanban" },
  { title: "Marque o teste", text: "O prazo do cartão já aparece no calendário, junto com treinos, ensaios e torneios.", tela: "agenda" },
  { title: "Registre a decisão", text: "O que escolheram, o que descartaram e por quê. É isso que o juiz pergunta.", tela: "decisao" },
  { title: "Veja o caminho inteiro", text: "A Trama mostra como a página, o teste, a tarefa e a decisão se ligam.", tela: "trama" },
];

const LEAGUES: UsoNaLiga[] = [
  {
    liga: "fll",
    nome: "FLL",
    title: "As páginas seguem a rubrica",
    usos: [
      { title: "Projeto de Inovação", text: "Problema, pesquisa, solução e o roteiro dos cinco minutos." },
      { title: "Design do Robô", text: "Estratégia de missões, anexos, código e versões." },
      { title: "Plano de saídas", text: "A ordem das saídas e o registro das rodadas." },
      { title: "Ensaio da sala", text: "Core Values, evidências e perguntas para treinar." },
    ],
    tela: "modelos",
    base: "azura",
    livre: { label: "Ver as rubricas da FLL", href: "/fll/rubric" },
  },
  {
    liga: "fll-future",
    nome: "Future Edition",
    title: "Do projeto ao plano de partida",
    usos: [
      { title: "Projeto", text: "Explorar, idealizar, implementar e comunicar." },
      { title: "Design de Engenharia", text: "Identificar, projetar e criar, iterar e comunicar." },
      { title: "Plano de partida", text: "Estratégia, papéis na mesa e registro das partidas." },
    ],
    tela: "documento",
    base: "sol",
    livre: { label: "Ver a Future Edition", href: "/fll/future-edition" },
  },
  {
    liga: "obr-resgate",
    nome: "OBR Resgate",
    title: "Cada rodada deixa um registro",
    usos: [
      { title: "Registro de rodada", text: "Perigos do percurso, sala de resgate, falhas e pontos." },
      { title: "Calibração de sensores", text: "Leituras por cor, luz do local e ajustes do seguidor." },
      { title: "Lógica da pista", text: "Um fluxograma pronto no ThinkLab: linha, marca verde e obstáculo." },
      { title: "Estudo para a Teórica", text: "Assuntos, provas antigas e dúvidas." },
    ],
    tela: "thinklab",
    base: "brasa",
    livre: { label: "Fazer um simulado da Teórica", href: "/obr/teorica" },
  },
  {
    liga: "obr-artistica",
    nome: "OBR Artística",
    title: "O roteiro na mão de todos",
    usos: [
      { title: "Roteiro da apresentação", text: "Cenas, tempos, robôs e recursos no palco." },
      { title: "Recursos escolhidos", text: "Os quatro recursos: como funcionam, por que entraram e como se ligam." },
      { title: "Ensaio da entrevista", text: "O que levar, as perguntas e quem responde." },
    ],
    tela: "agenda",
    base: "noite",
    livre: { label: "Abrir a Central da Artística", href: "/obr/artistica" },
  },
  {
    liga: "ftc",
    nome: "FTC",
    title: "O portfólio nasce durante a temporada",
    usos: [
      { title: "Portfólio de engenharia", text: "Equipe, design, controle, alcance e prêmios que vocês querem." },
      { title: "Registro de mecanismo", text: "Requisitos, opções comparadas, testes e decisão." },
      { title: "Estratégia de partida", text: "Autônomo, TeleOp por fases e o combinado com a aliança." },
      { title: "Scouting do evento", text: "Anotações das equipes e a lista para a seleção de alianças." },
    ],
    tela: "decisao",
    base: "noite",
    livre: { label: "Pesquisar equipes no QuickScout", href: "/ftc/scouting" },
  },
];

const FAQ = [
  { q: "O que aconteceu com o StageBook?", a: "Virou o Engrena. A conta e os documentos são os mesmos; só o nome mudou." },
  { q: "Preciso aprender todos esses nomes?", a: "Não. No menu, cada ambiente aparece com o nome de sempre: Documentos, Kanban, Calendário." },
  { q: "Dá para usar sozinho?", a: "Dá. Você tem um espaço pessoal e pode passar qualquer página, quadro ou pasta para a equipe depois, com o histórico." },
  { q: "Minha liga não tem modelo. E agora?", a: "Há modelos gerais: reunião, briefing, quadro semanal, retrospectiva e registro de treino. Você também pode começar em branco." },
  { q: "Consigo tirar meus documentos de lá?", a: "Sim. As páginas saem em HTML e PDF, com os desenhos do ThinkLab." },
];

export default function EngrenaPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Palco
          title="Engrena: uma ideia puxa a outra"
          lead="A anotação vira tarefa, a tarefa ganha data e a data vira teste do robô. Documentos, Kanban, agenda e decisões da equipe, ligados."
          actions={
            <>
              <ContaCta tone="primary" label="Começar uma página" href="/dashboard/documents" openLabel="Abrir o Engrena" />
              <TextLink href="#como-usar" variant="action" className="min-h-11">
                Seguir um exemplo
              </TextLink>
            </>
          }
          note="Conta grátis, sozinho ou em equipe. Os dados das telas são de exemplo."
          tela="documento"
          segunda="kanban"
          base="sol"
          caminhos={[
            { label: "Como usar", href: "#como-usar" },
            { label: "O que tem dentro", href: "#dentro" },
            { label: "Na sua competição", href: "#competicao" },
            { label: "Equipe", href: "/equipe" },
          ]}
        />

        <Bloco id="como-usar">
          <div className="grid items-end gap-x-16 gap-y-10 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
            <div>
              <Titulo size="xl">A garra soltava a semente</Titulo>
              <p className="mt-6 max-w-xl text-lg leading-8 text-base-content/85">Acompanhe um problema de treino, do primeiro registro à decisão. Ele muda de ferramenta, mas continua sendo a mesma história.</p>
            </div>
            <GearTrain gears={GEARS} label="Pessoas, ideias, páginas, tarefas e saber girando como um mecanismo" secondsPerTooth={2} className="max-w-lg" />
          </div>
          <div className="mt-14 lg:mt-0">
            <Passos items={STEPS} base="azura" />
          </div>
        </Bloco>

        <Bloco tom="night" id="dentro" bordaTopo="gear">
          <Titulo lead="Os apelidos dão personalidade. No menu, cada um aparece também com o nome comum.">Nove ambientes, um mecanismo</Titulo>
          <div className="mt-14">
            <RoomIndex />
          </div>
        </Bloco>

        <Bloco tom="areia" id="competicao">
          <Titulo lead="Os modelos de página aparecem conforme a liga da sua conta, já com os títulos que a avaliação pede.">Como usar na sua competição</Titulo>
          <div className="mt-12">
            <Competicoes items={LEAGUES} cta="Criar conta e usar os modelos" href="/dashboard/documents" openLabel="Abrir os modelos" />
          </div>
        </Bloco>

        <Bloco>
          <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-2 [&>*]:min-w-0">
            <Moldura id="diario" base="brasa" inclina={-1.5} link={false} />
            <div>
              <Titulo>A temporada termina. O que vocês aprenderam, não.</Titulo>
              <p className="mt-6 max-w-lg text-lg leading-8 text-base-content/85">O Diário guarda o que cada pessoa fez no dia. O histórico mostra as versões de uma página. O Legado junta resultado, robô e prêmios de cada competição.</p>
              <p className="mt-4 max-w-lg text-lg leading-8 text-base-content/85">Assim a próxima turma não depende da memória de quem já saiu.</p>
            </div>
          </div>
        </Bloco>

        <Duvidas items={FAQ} />
        <Fecho
          title="Qual é o problema desta semana?"
          text="Escreva em uma página. O resto do mecanismo começa a girar daí."
          primary={<ContaCta label="Começar uma página" href="/dashboard/documents" openLabel="Abrir o Engrena" />}
          links={[
            { label: "Criar uma equipe", href: "/equipe" },
            { label: "Levar testes do LabTest", href: "/labtest" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { cn, toneText, type Tone } from "@robostage/stageui";
import { GearTrain, type GearSpec } from "@/features/institutional/components/product/GearTrain";
import { Bloco, Duvidas, Fecho, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { ContaCta } from "@/features/institutional/components/site/ContaCta";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";
import { RoomIndex } from "@/features/institutional/components/engrena/RoomIndex";

export const metadata: Metadata = {
  title: "Engrena",
  description: "O espaço de trabalho da equipe de robótica: documentos, ideias, tarefas e agenda ligados entre si.",
};

const heroGears: GearSpec[] = [
  { teeth: 14, tone: "primary", label: "Traços", sublabel: "documentos" },
  { teeth: 9, tone: "accent", angle: -35, label: "Fluxo", sublabel: "kanban" },
  { teeth: 11, tone: "secondary", angle: 45, label: "Ritmo", sublabel: "calendário" },
  { teeth: 7, tone: "paper", angle: 110 },
];

const mechanismGears: GearSpec[] = [
  { teeth: 10, tone: "secondary", label: "Pessoas" },
  { teeth: 8, tone: "accent", angle: 28, label: "Ideias" },
  { teeth: 12, tone: "primary", angle: -22, label: "Páginas" },
  { teeth: 9, tone: "paper", angle: 30, label: "Tarefas" },
  { teeth: 13, tone: "neutral", angle: -18, label: "Saber" },
];

/** Brincadeira com o prefixo EN: cada verbo é um recurso real. */
const enWords: { rest: string; line: string; text: string; tools: string[]; tone: Tone }[] = [
  {
    rest: "caixa",
    line: "Encontre o lugar de cada ideia.",
    text: "Pastas, páginas e subpáginas dão a cada registro um lugar óbvio para morar.",
    tools: ["Pastas", "Subpáginas"],
    tone: "primary",
  },
  {
    rest: "contra",
    line: "Descubra o que a equipe já sabe.",
    text: "As mesmas tags marcam documentos e cartões: um assunto aparece em qualquer ferramenta.",
    tools: ["Tags", "Marcos"],
    tone: "secondary",
  },
  {
    rest: "volve",
    line: "Construa com toda a equipe.",
    text: "Troque entre o espaço pessoal e o da equipe com um clique. O que é do time fica com o time.",
    tools: ["Equipe", "Notificações"],
    tone: "accent",
  },
  {
    rest: "frenta",
    line: "Transforme problemas em desafios.",
    text: "Ishikawa, 5W2H e mapa de empatia para entender a causa antes de correr para a solução.",
    tools: ["ThinkLab"],
    tone: "primary",
  },
  {
    rest: "sina",
    line: "Compartilhe suas descobertas.",
    text: "Diário, histórico de versões e páginas que ficam para a próxima geração da equipe.",
    tools: ["Diário", "Histórico"],
    tone: "secondary",
  },
  {
    rest: "grena",
    line: "Coloque tudo em movimento.",
    text: "A página vira cartão, o cartão ganha data, a data vira teste. Tudo ligado.",
    tools: ["Kanban", "Calendário"],
    tone: "accent",
  },
];

const flow: { tool: string; title: string; text: string; tone: Tone }[] = [
  { tool: "Traços", title: "Uma ideia aparece", text: "A equipe registra a possibilidade em uma página, com as tags do assunto.", tone: "primary" },
  { tool: "ThinkLab", title: "A ideia ganha forma", text: "Um Ishikawa ou um 5W2H ajuda a entender causas e planejar a ação.", tone: "secondary" },
  { tool: "Fluxo", title: "A ideia vira tarefa", text: "O próximo passo ganha cartão, responsável, prazo e a página vinculada.", tone: "accent" },
  { tool: "Ritmo", title: "A tarefa ganha data", text: "O treino em que ela será testada entra no calendário, com a página anexada.", tone: "primary" },
  { tool: "LabTest", title: "O teste gera dados", text: "As execuções são registradas, comparadas e podem ser exportadas.", tone: "secondary" },
  { tool: "Rastro", title: "O resultado puxa a próxima ideia", text: "O que aconteceu vira conhecimento da equipe, e o ciclo gira de novo.", tone: "accent" },
];

const FAQ = [
  { q: "O que aconteceu com o StageBook?", a: "Virou o Engrena. A conta e os documentos são os mesmos; só o nome mudou." },
  { q: "Preciso aprender todos esses nomes?", a: "Não. No menu, cada ambiente aparece com o nome de sempre: Documentos, Kanban, Calendário." },
  { q: "Dá para usar sozinho?", a: "Dá. Você tem um espaço pessoal e pode passar qualquer página, quadro ou pasta para a equipe depois, com o histórico." },
  { q: "Consigo tirar meus documentos de lá?", a: "Sim. As páginas saem em HTML e PDF, com os desenhos do ThinkLab." },
];

export default function EngrenaPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title={
            <>
              <span className="block text-7xl sm:text-8xl xl:text-9xl">engrena</span>
              <span className="mt-3 block text-3xl leading-tight sm:text-4xl">Uma ideia puxa a outra</span>
            </>
          }
          lead="Documentos, tarefas e agenda da equipe ligados entre si. A anotação vira tarefa, a tarefa ganha data, e a data vira teste do robô."
          actions={
            <>
              <ContaCta tone="primary" href="/dashboard/documents" openLabel="Abrir o Engrena" />
              <TextLink href="#caminho" variant="action" className="min-h-11">
                Ver um exemplo
              </TextLink>
            </>
          }
          aside={<GearTrain gears={heroGears} label="Engrenagens Traços, Fluxo e Ritmo girando juntas" className="mx-auto max-w-[34rem]" />}
          caminhos={[
            { label: "De ideia a teste", href: "#caminho" },
            { label: "Os ambientes", href: "#ambientes" },
            { label: "Seis verbos", href: "#recursos" },
            { label: "Equipe", href: "/equipe" },
          ]}
        />

        <Bloco id="caminho">
          <div className="grid items-start gap-x-20 gap-y-14 lg:grid-cols-[1fr_1.15fr] [&>*]:min-w-0">
            <div className="lg:sticky lg:top-28">
              <Titulo>Uma garra com elástico, da ideia ao dado</Titulo>
              <p className="mt-5 max-w-md text-lg leading-8 text-base-content/85">Acompanhe uma ideia qualquer de treino. Em cada parada ela muda de ferramenta, mas continua sendo a mesma história, com os links entre uma e outra.</p>
              <GearTrain gears={mechanismGears} label="Pessoas, ideias, páginas, tarefas e saber girando como um mecanismo" secondsPerTooth={2} className="mt-12 max-w-lg" />
            </div>
            <Pista>
              <Trechos className="gap-y-14">
                {flow.map(({ tool, title, text }) => (
                  <Trecho key={tool} className="flex gap-6 sm:gap-9">
                    <Parada className="mt-1" />
                    <div>
                      <h3 className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h3>
                      <p className="mt-2 max-w-md text-lg leading-8 text-base-content/85">{text}</p>
                      <p className="mt-1 font-bold">No {tool}</p>
                    </div>
                  </Trecho>
                ))}
              </Trechos>
            </Pista>
          </div>
        </Bloco>

        <Bloco tom="night" id="ambientes" bordaTopo="gear">
          <Titulo lead="Os apelidos dão personalidade. No menu, cada um aparece também com o nome comum.">Nove ambientes, um mecanismo</Titulo>
          <div className="mt-14">
            <RoomIndex />
          </div>
        </Bloco>

        <Bloco tom="areia" id="recursos">
          <Titulo size="xl">Tudo começa com en</Titulo>
          <ul className="mt-14 grid border-t-2 border-current sm:grid-cols-2 sm:gap-x-16">
            {enWords.map(({ rest, line, text, tools, tone }) => (
              <li key={rest} className="border-b border-current/30 py-8">
                <h3 className="stage-display text-5xl sm:text-6xl">
                  <span className={tone === "accent" ? undefined : cn("tom-na-areia", toneText[tone])}>en</span>
                  {rest}
                </h3>
                <p className="mt-4 text-lg font-bold">{line}</p>
                <p className="mt-1 max-w-md leading-7">{text}</p>
                <p className="mt-2 text-sm font-semibold">{tools.join(", ")}</p>
              </li>
            ))}
          </ul>
        </Bloco>

        <Bloco>
          <div className="grid items-start gap-x-16 gap-y-8 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
            <Titulo size="xl">A temporada termina. O que vocês aprenderam, não.</Titulo>
            <div className="space-y-5 text-lg leading-8 text-base-content/90">
              <p>Uma equipe toma centenas de decisões por temporada. Quando elas ficam escritas, a próxima turma não depende da memória de quem já saiu.</p>
              <p>O Diário guarda o dia a dia, o histórico mostra cada versão de uma página, e o Legado junta resultado, robô e prêmios de cada competição.</p>
            </div>
          </div>
        </Bloco>

        <Duvidas items={FAQ} />
        <Fecho
          title="Qual é a próxima ideia da equipe?"
          text="Escreva. O resto do mecanismo começa a girar daí."
          primary={<ContaCta href="/dashboard/documents" openLabel="Abrir o Engrena" />}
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

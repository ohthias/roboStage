import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  CalendarDays,
  Cog,
  FlaskConical,
  Flag,
  History,
  KanbanSquare,
  LayoutDashboard,
  Network,
  NotebookPen,
  RotateCw,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { GearTrain, type GearSpec } from "@/features/institutional/components/product/GearTrain";
import { ProductCta } from "@/features/institutional/components/product/ProductBlocks";
import {
  ActivityCard,
  ButtonLink,
  Card,
  Kicker,
  Marquee,
  PullQuote,
  Reveal,
  Section,
  SectionTitle,
  Sparkle,
  StickerTag,
  TaskCard,
  Timeline,
  cn,
  toneSoft,
  toneText,
  type Tone,
} from "@/components/stage";

export const metadata = {
  title: "Engrena",
  description:
    "Ideias que colocam tudo em movimento. O espaço de trabalho da robótica: documentos, ideias, tarefas e agenda da equipe conectados como peças de um mesmo mecanismo.",
};

/* -------------------------------------------------------------- dados */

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

const expressions = [
  "Bora engrenar?",
  "Juntos, tudo engrena.",
  "Pensou? Engrena!",
  "Destravou? Engrenou!",
  "Menos atrito. Mais movimento.",
  "Não gira sozinho.",
  "Uma ideia puxa a outra.",
  "Cada peça faz parte.",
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

/** Ambientes: nome com personalidade + nome funcional (que continua na navegação). */
const rooms: {
  name: string;
  verb: string;
  fn: string;
  text: string;
  icon: LucideIcon;
  href: string;
  tone: Tone;
}[] = [
  { name: "Bancada", verb: "Comece", fn: "Visão geral", text: "O ponto de partida do trabalho, com atalhos para tudo o que a equipe usa.", icon: LayoutDashboard, href: "/dashboard", tone: "accent" },
  { name: "Traços", verb: "Registre", fn: "Documentos", text: "Páginas, subpáginas e blocos para ideias, reuniões, pesquisas e decisões ganharem forma.", icon: NotebookPen, href: "/dashboard/documents", tone: "primary" },
  { name: "ThinkLab", verb: "Imagine", fn: "Quadros visuais", text: "Ishikawa, 5W2H e mapa de empatia: experimentação criativa antes da solução.", icon: BrainCircuit, href: "/dashboard/thinklab", tone: "secondary" },
  { name: "Fluxo", verb: "Execute", fn: "Kanban", text: "Cartões com responsáveis, prioridades, prazos e regras por coluna.", icon: KanbanSquare, href: "/dashboard/kanban", tone: "accent" },
  { name: "Ritmo", verb: "Planeje", fn: "Calendário", text: "Treinos, reuniões e competições da temporada, com páginas anexadas.", icon: CalendarDays, href: "/dashboard/calendar", tone: "primary" },
  { name: "Marcos", verb: "Evolua", fn: "Tags e marcos", text: "Objetivos que reúnem documentos e cartões e mostram o quanto o projeto andou.", icon: Flag, href: "/dashboard/settings?tab=tags", tone: "secondary" },
  { name: "Trama", verb: "Conecte", fn: "Vínculos", text: "Menções de página, blocos sincronizados e cartões ligados a documentos e eventos.", icon: Network, href: "#da-ideia-ao-teste", tone: "accent" },
  { name: "Rastro", verb: "Relembre", fn: "Diário e histórico", text: "O diário da equipe e as versões das páginas: a memória do que foi feito.", icon: History, href: "/dashboard/diario", tone: "primary" },
  { name: "Sintonia", verb: "Colabore", fn: "Equipe", text: "Membros, papéis e o espaço compartilhado, todos no mesmo ritmo.", icon: Users, href: "/dashboard/team", tone: "secondary" },
];

const flow: { tool: string; title: string; text: string; tone: Tone }[] = [
  { tool: "Traços", title: "Uma ideia aparece", text: "A equipe registra a possibilidade em uma página, com as tags do assunto.", tone: "primary" },
  { tool: "ThinkLab", title: "A ideia ganha forma", text: "Um Ishikawa ou um 5W2H ajuda a entender causas e planejar a ação.", tone: "secondary" },
  { tool: "Fluxo", title: "A ideia vira tarefa", text: "O próximo passo ganha cartão, responsável, prazo e a página vinculada.", tone: "accent" },
  { tool: "Ritmo", title: "A tarefa ganha data", text: "O treino em que ela será testada entra no calendário, com a página anexada.", tone: "primary" },
  { tool: "LabTest", title: "O teste gera dados", text: "As execuções são registradas, comparadas e podem ser exportadas.", tone: "secondary" },
  { tool: "Rastro", title: "O resultado puxa a próxima ideia", text: "O que aconteceu vira conhecimento da equipe, e o ciclo gira de novo.", tone: "accent" },
];

/** Ciclo ENGRENA. */
const cycle: { letter: string; word: string; text: string; tone: Tone }[] = [
  { letter: "E", word: "Explorar", text: "Investigar problemas e descobrir possibilidades.", tone: "primary" },
  { letter: "N", word: "Nortear", text: "Definir objetivos e direcionar o trabalho.", tone: "secondary" },
  { letter: "G", word: "Gerar", text: "Criar ideias e desenvolver soluções.", tone: "accent" },
  { letter: "R", word: "Registrar", text: "Documentar decisões, conhecimentos e descobertas.", tone: "primary" },
  { letter: "E", word: "Executar", text: "Transformar o planejamento em ação.", tone: "secondary" },
  { letter: "N", word: "Nutrir", text: "Compartilhar conhecimento e fortalecer o trabalho coletivo.", tone: "accent" },
  { letter: "A", word: "Aprimorar", text: "Avaliar resultados e iniciar um novo ciclo.", tone: "primary" },
];

/* --------------------------------------------------------------- partes */

/** Palavra com o "en" destacado: en·caixa. */
function EnWord({ rest, tone }: { rest: string; tone: Tone }) {
  return (
    <span className="stage-display text-4xl leading-none sm:text-5xl">
      <span className={toneText[tone]}>en</span>
      {rest}
      <span className="text-base-content/30">.</span>
    </span>
  );
}

/* --------------------------------------------------------------- página */

export default function EngrenaPage() {
  return (
    <>
      <Navbar />

      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        {/* =========================================================== HERO */}
        <section className="relative isolate overflow-hidden px-6 pb-20 pt-14 sm:pt-20">
          <div aria-hidden className="stage-dots absolute inset-0 -z-10 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
          <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.05fr_1fr] [&>*]:min-w-0">
            <div>
              <Reveal effect="fade-up">
                <p className="inline-flex items-center gap-2 rounded-tl-md rounded-br-md border border-base-300 bg-base-100 px-3 py-1 font-mono text-[11px] tracking-[0.14em] text-base-content/60">
                  <Cog size={13} className="text-primary" />
                  O STAGEBOOK AGORA É ENGRENA
                </p>
                <h1 className="stage-display mt-6 text-7xl leading-[0.85] tracking-tight sm:text-8xl lg:text-[8.5rem]">
                  engrena<span className="text-primary">.</span>
                </h1>
                <p className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
                  Ideias que colocam{" "}
                  <span className="inline-block -rotate-1 bg-accent px-2 italic text-accent-content">tudo em movimento.</span>
                </p>
              </Reveal>
              <Reveal effect="fade-up" delay={150}>
                <p className="mt-6 max-w-xl text-base leading-relaxed text-base-content/65 sm:text-lg">
                  O espaço de trabalho da robótica. Documentos, ideias, tarefas e a
                  agenda da equipe conectados como peças de um mesmo mecanismo:
                  quando uma gira, todas avançam.
                </p>
              </Reveal>
              <Reveal effect="fade-up" delay={300}>
                <div className="mt-9 flex flex-wrap items-center gap-3">
                  <ButtonLink href="/dashboard" size="lg" iconRight={<ArrowUpRight size={18} aria-hidden />}>
                    Bora engrenar?
                  </ButtonLink>
                  <ButtonLink href="#mecanismo" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowDown size={18} aria-hidden />}>
                    Como funciona
                  </ButtonLink>
                </div>
                <p className="mt-6 font-mono text-xs text-base-content/45">
                  Mesma conta, mesmos documentos. Só o nome mudou.
                </p>
              </Reveal>
            </div>

            <Reveal effect="pop" delay={200} className="relative">
              <div className="relative mx-auto max-w-md lg:max-w-none">
                <GearTrain
                  gears={heroGears}
                  label="Engrenagens Traços, Fluxo e Ritmo girando juntas"
                  className="mx-auto max-w-[30rem]"
                />
                <TaskCard
                  title="Testar garra com elástico"
                  priority="alta"
                  assignees={["Ana Lima", "Davi Rocha"]}
                  due="sáb, 14h"
                  tags={["robô", "missão-05"]}
                  className="absolute -bottom-14 -left-4 hidden w-64 -rotate-3 stage-shadow-lg lg:block"
                />
                <Sparkle size={34} tone="accent" motion="float" className="absolute right-4 top-0" />
              </div>
            </Reveal>
          </div>
        </section>

        <div className="relative z-10 -my-2 overflow-hidden py-2">
          <Marquee items={expressions} tone="ink" tilt={-1} speed={50} />
        </div>

        {/* ===================================================== METÁFORA */}
        <Section id="mecanismo" tone="glow">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ A IDEIA POR TRÁS DO NOME"
                title="Uma peça sozinha gira."
                highlight="Juntas, movem o time."
                highlightTone="secondary"
                description="Uma engrenagem isolada tem sua função. Conectada às outras, vira parte de um mecanismo capaz de algo maior. Com pessoas, ideias, documentos, tarefas e conhecimento acontece a mesma coisa."
              />
            </Reveal>

            <div className="mt-14 grid gap-6 lg:grid-cols-[1fr_2.2fr] [&>*]:min-w-0">
              <Reveal delay={60} className="h-full">
                <Card corner className="flex h-full flex-col border border-base-300">
                  <Kicker className="text-base-content/45">UMA PEÇA</Kicker>
                  <div className="grid flex-1 place-items-center py-8">
                    <GearTrain gears={[{ teeth: 10, tone: "neutral" }]} still className="w-28" />
                  </div>
                  <p className="text-sm leading-6 text-base-content/60">
                    Uma anotação perdida num grupo, um arquivo no computador de
                    alguém. Funciona, mas não leva nada adiante.
                  </p>
                </Card>
              </Reveal>
              <Reveal delay={140} effect="pop" className="h-full">
                <Card featured className="flex h-full flex-col border border-base-300 shadow-[8px_8px_0_0_var(--color-secondary)]">
                  <div className="flex items-center justify-between">
                    <Kicker className="text-secondary">UM MECANISMO</Kicker>
                    <span className="hidden font-mono text-[11px] text-base-content/40 sm:inline">uma ideia movimenta a outra</span>
                  </div>
                  <div className="flex flex-1 items-center py-6">
                    <GearTrain
                      gears={mechanismGears}
                      label="Pessoas, ideias, páginas, tarefas e saber girando como um mecanismo"
                      secondsPerTooth={2}
                    />
                  </div>
                  <p className="text-sm leading-6 text-base-content/60">
                    Quando pessoas, conhecimento e projetos se conectam, a equipe
                    inteira avança. Não é só organizar tarefas: é fazer o trabalho
                    coletivo produzir movimento.
                  </p>
                </Card>
              </Reveal>
            </div>
          </div>
        </Section>

        {/* =========================================================== EN- */}
        <Section id="recursos" tone="muted" edgeTop="torn">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ TUDO COMEÇA COM EN"
                title="Seis verbos,"
                highlight="um só lugar."
                description="Cada verbo é uma parte do Engrena que você já pode usar hoje, sem aprender um sistema novo."
              />
            </Reveal>
            <ol className="mt-14 grid gap-x-10 border-t border-base-300 sm:grid-cols-2">
              {enWords.map(({ rest, line, text, tools, tone }, i) => (
                <li key={rest} className="border-b border-base-300">
                  <Reveal delay={(i % 2) * 80} className="group flex h-full flex-col gap-3 py-8">
                    <div className="flex items-baseline justify-between gap-4">
                      <EnWord rest={rest} tone={tone} />
                      <span className="font-mono text-xs text-base-content/35">/{String(i + 1).padStart(2, "0")}</span>
                    </div>
                    <p className="font-bold">{line}</p>
                    <p className="max-w-md text-sm leading-6 text-base-content/60">{text}</p>
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {tools.map((t) => (
                        <span key={t} className="rounded bg-base-100 px-2 py-0.5 font-mono text-[11px] text-base-content/65 ring-1 ring-base-300">
                          {t}
                        </span>
                      ))}
                    </span>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </Section>

        {/* ===================================================== AMBIENTES */}
        <Section id="ambientes" tone="night">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="max-w-3xl">
                <p className="font-mono text-xs tracking-[0.2em] text-white/50">/ O MECANISMO DA EQUIPE</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
                  Cada ambiente é uma peça.{" "}
                  <span className="mt-2 inline-block -rotate-1 bg-primary px-3 py-1 italic text-primary-content">Cada verbo, um passo.</span>
                </h2>
                <p className="mt-6 max-w-2xl text-base leading-7 text-white/65 sm:text-lg">
                  Os nomes dão personalidade. Na navegação, cada ambiente continua
                  com o nome de sempre (Documentos, Kanban, Calendário), para a
                  marca nunca atrapalhar quem só quer trabalhar.
                </p>
              </div>
            </Reveal>

            <ul className="mt-14 grid gap-px overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map(({ name, verb, fn, text, icon: Icon, href, tone }, i) => (
                <li key={name} className="bg-[var(--stage-night)]">
                  <Reveal delay={(i % 3) * 70} className="h-full">
                    <Link
                      href={href}
                      className="group relative flex h-full flex-col p-7 outline-none transition-colors duration-300 hover:bg-white/[0.04] focus-visible:bg-white/[0.06]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] tracking-[0.16em] text-white/60">
                          {String(i + 1).padStart(2, "0")} · {verb.toUpperCase()}
                        </span>
                        <span className={cn("grid size-10 place-items-center rounded-tl-xl rounded-br-xl transition-colors duration-300", toneSoft[tone])}>
                          <Icon size={18} strokeWidth={1.8} />
                        </span>
                      </div>
                      <h3 className="stage-display mt-6 text-3xl text-white">{name}</h3>
                      <p className="mt-1 font-mono text-xs text-white/50">{fn}</p>
                      <p className="mt-4 flex-1 text-sm leading-6 text-white/65">{text}</p>
                      <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-accent">
                        {verb}
                        <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* ==================================================== DA IDEIA AO TESTE */}
        <Section id="da-ideia-ao-teste">
          <div className="mx-auto grid max-w-6xl items-start gap-14 lg:grid-cols-[1.1fr_1fr] [&>*]:min-w-0">
            <div>
              <Reveal>
                <SectionTitle
                  kicker="/ UMA IDEIA PUXA A OUTRA"
                  title="Sai do papel."
                  highlight="Entra em movimento."
                  highlightTone="accent"
                  description="Nada fica dividido entre arquivos, mensagens e anotações espalhadas. Veja uma ideia passar por todo o mecanismo e voltar maior."
                />
              </Reveal>
              <Reveal delay={100}>
                <Timeline
                  className="mt-10"
                  items={flow.map(({ tool, title, text, tone }, i) => ({
                    time: String(i + 1).padStart(2, "0"),
                    title: `${title} · ${tool}`,
                    text,
                    tone,
                    current: i === 2,
                  }))}
                />
              </Reveal>
            </div>
            <Reveal delay={150} effect="slide-left" className="lg:sticky lg:top-28">
              <ActivityCard
                title="Tá tudo engrenando"
                items={[
                  { who: "Ana", action: "criou a página", target: "Ideia: garra com elástico", time: "seg · Traços", icon: <NotebookPen size={14} />, tone: "primary" },
                  { who: "Bruno", action: "montou um 5W2H em", target: "ThinkLab", time: "ter · ThinkLab", icon: <BrainCircuit size={14} />, tone: "secondary" },
                  { who: "Carla", action: "moveu para Em andamento", target: "Testar garra", time: "qua · Fluxo", icon: <KanbanSquare size={14} />, tone: "accent" },
                  { who: "Davi", action: "agendou", target: "Treino de mesa · sáb", time: "qui · Ritmo", icon: <CalendarDays size={14} />, tone: "primary" },
                  { who: "Eva", action: "registrou 10 runs no", target: "LabTest", time: "sáb · LabTest", icon: <FlaskConical size={14} />, tone: "secondary" },
                ]}
              />
              <ButtonLink href="/labtest" tone="outline" className="mt-5 font-mono font-medium" iconLeft={<FlaskConical size={16} />} iconRight={<ArrowRight size={15} />}>
                /labtest
              </ButtonLink>
            </Reveal>
          </div>
        </Section>

        {/* ===================================================== CICLO ENGRENA */}
        <Section id="ciclo" tone="muted" edgeTop="torn">
          <div className="mx-auto max-w-6xl">
            <div className="grid items-end gap-8 lg:grid-cols-[1.4fr_1fr]">
              <Reveal>
                <SectionTitle
                  kicker="/ UMA METODOLOGIA PRÓPRIA"
                  title="O ciclo"
                  highlight="ENGRENA."
                  highlightTone="primary"
                  description="Sete etapas para pensar o trabalho colaborativo. É uma filosofia, não uma regra: funciona junto com a metodologia de engenharia que sua equipe já usa."
                />
              </Reveal>
              <Reveal delay={100} className="lg:justify-self-end">
                <StickerTag tone="accent" rotate={-3}>
                  De ideia em ideia, a gente engrena.
                </StickerTag>
              </Reveal>
            </div>

            <ol className="relative mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-7">
              <span aria-hidden className="absolute left-[7%] right-[7%] top-12 hidden border-t-2 border-dashed border-base-300 lg:block" />
              {cycle.map(({ letter, word, text, tone }, i) => (
                <li key={word} className="h-full">
                  <Reveal delay={i * 60} className="h-full">
                    <div className="stage-paper group relative flex h-full flex-col rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[5px_5px_0_0_var(--stage-shadow)]">
                      <span className={cn("relative z-10 grid size-14 place-items-center rounded-tl-xl rounded-br-xl stage-display text-3xl transition-colors duration-300", toneSoft[tone])}>
                        {letter}
                      </span>
                      <h3 className="mt-5 font-bold">{word}</h3>
                      <p className="mt-1.5 text-sm leading-6 text-base-content/60">{text}</p>
                      {i === cycle.length - 1 && (
                        <span className="mt-4 inline-flex items-center gap-1.5 font-mono text-[11px] text-primary">
                          <RotateCw size={12} /> novo ciclo
                        </span>
                      )}
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </Section>

        {/* ==================================================== CONTINUIDADE */}
        <Section tone="secondary" edgeTop="wave" edgeBottom="wave">
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
            <Reveal>
              <p className="stage-kicker opacity-60">/ O CONHECIMENTO PERMANECE</p>
              <h2 className="stage-display mt-3 text-3xl sm:text-5xl">
                A temporada termina.{" "}
                <span className="mt-2 inline-block -rotate-1 bg-accent px-3 py-1 italic text-accent-content">O conhecimento continua girando.</span>
              </h2>
              <div className="mt-6 space-y-4 text-base leading-7 opacity-80 sm:text-lg sm:leading-8">
                <p>
                  Ao longo de uma temporada a equipe toma centenas de decisões.
                  Algumas funcionam, outras precisam ser revistas.
                </p>
                <p>
                  Quando esse processo fica registrado, o conhecimento não depende
                  da memória de quem estava lá, e o próximo projeto já começa
                  girando.
                </p>
              </div>
            </Reveal>
            <Reveal delay={100} effect="pop">
              <Card tone="paper" featured tilt={1.5} className="p-8">
                <PullQuote className="py-0 pl-12 sm:pl-14">Uma descoberta movimenta a próxima.</PullQuote>
                <Kicker className="mt-4 pl-12 text-secondary sm:pl-14">FAÇA O CONHECIMENTO GIRAR</Kicker>
              </Card>
            </Reveal>
          </div>
        </Section>

        <ProductCta
          kicker="ENGRENA"
          icon={Cog}
          title="O que move seu time?"
          text="Comece pela próxima ideia. Conecte as peças e deixe o Engrena colocar a temporada em movimento."
          primary={{ label: "Bora engrenar?", href: "/dashboard" }}
          links={[
            { label: "Conhecer Equipes", href: "/equipe" },
            { label: "Criar conta grátis", href: "/sign-up" },
          ]}
          tone="primary"
        />
      </main>

      <Footer />
    </>
  );
}

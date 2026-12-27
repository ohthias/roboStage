import { asset } from "@/lib/assets";
import Image from "next/image";
import Link from "@robostage/stageui/core/StageLink";
import {
  Gamepad2,
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  Bot,
  BrainCircuit,
  Bug,
  Clapperboard,
  Clock,
  Cuboid,
  FlaskConical,
  Gauge,
  Globe2,
  GraduationCap,
  HeartPulse,
  ListCheck,
  Map,
  MapPin,
  MessageSquare,
  Mountain,
  NotepadText,
  Palette,
  Play,
  Radar,
  Route,
  ShieldAlert,
  Spline,
  Theater,
  Timer,
  Trophy,
  UserPlus,
  type LucideIcon,
} from "lucide-react";

import Hero from "@/components/layout/Hero";
import ObrChart from "@/features/institutional/components/roboticar/ObrChart";
import { NewsSection } from "@/features/home/components/HomeSections";
import {
  ButtonLink,
  FeatureCard,
  Gear,
  Kicker,
  Marquee,
  Reveal,
  Section,
  SectionTitle,
  Sparkle,
  StageImage,
  Starburst,
  StickerTag,
  Squiggle,
  cn,
  toneSoft,
  toneText,
  type Tone,
} from "@robostage/stageui";
import { getLatestNews } from "@/features/institutional/lib/news";
import { NewTabNote } from "@/components/kit/TextLink";

/* ================================================================ DADOS */

type ModalityKey = "resgate" | "artistica" | "teorica";

/** As três frentes da OBR, na mesma ordem e com os mesmos caminhos do menu da OBR. */
const modalities: {
  key: ModalityKey;
  icon: LucideIcon;
  kind: string;
  title: string;
  text: string;
  who: string;
  tone: Tone;
  tools: string[];
  isNew?: boolean;
}[] = [
  {
    key: "resgate",
    icon: Bot,
    kind: "Prática · em equipe",
    title: "Resgate",
    text: "Um robô autônomo segue a linha, supera obstáculos e resgata vítimas num cenário de desastre simulado.",
    who: "Equipes de até 4 estudantes, por nível escolar",
    tone: "primary",
    tools: ["Pontuador", "Criador de arenas", "LabTest", "Anatix", ".BUG"],
  },
  {
    key: "artistica",
    icon: Palette,
    kind: "Prática · em equipe",
    title: "Artística",
    text: "Teatro, dança, mágica ou show em que robôs autônomos dividem o palco e interagem com a equipe.",
    who: "Equipes de até 4 estudantes, por nível escolar",
    tone: "accent",
    tools: ["Mapa de palco", "Rubrica de avaliação", "Timers"],
    isNew: true,
  },
  {
    key: "teorica",
    icon: GraduationCap,
    kind: "Prova · individual",
    title: "Teórica",
    text: "Prova escrita sobre robótica, ciência, matemática e lógica, aplicada na escola por nível escolar.",
    who: "Estudantes, sem precisar de robô nem da prática",
    tone: "secondary",
    tools: ["Provas e gabaritos", "Testes de conhecimento", "Recall"],
    isNew: true,
  },
];

type ToolItem = {
  icon: LucideIcon;
  tag: string;
  title: string;
  description: string;
  href: string;
  tone: "primary" | "secondary" | "accent";
  badge?: string;
};

/** Resgate: planejar, pontuar, testar e programar (menu Resgate + QuickBrick). */
const resgateTools: ToolItem[] = [
  {
    icon: Trophy,
    tag: "Pontuação",
    title: "Pontuador",
    description: "Perigos, checkpoints, vítimas e chegada, com o cronômetro de calibração e round.",
    href: "/obr/score",
    tone: "primary",
  },
  {
    icon: Map,
    tag: "Planejamento",
    title: "Criador de arenas",
    description: "Monte o percurso e a sala de resgate e veja a pontuação máxima e o que corrigir.",
    href: "/obr/quickbrick/criador-de-arenas",
    tone: "secondary",
  },
  {
    icon: Gamepad2,
    tag: "Simulação",
    title: "Simulador",
    description: "Programe em blocos ou C++ e veja o robô na arena, com sensores ao vivo e as falhas de cada ladrilho.",
    href: "/obr/simulador",
    tone: "primary",
    badge: "Novo",
  },
  {
    icon: Activity,
    tag: "Telemetria",
    title: "Anatix",
    description: "Distância, sensores, estados e tempos do robô em tempo real, pelo cabo USB.",
    href: "/anatix",
    tone: "accent",
  },
  {
    icon: Bug,
    tag: ".BUG",
    title: "Seguidor de linha",
    description: "Como criar um seguidor de linha: sensores, lógica e ajuste do controle.",
    href: "/obr/resgate/seguidor-de-linha",
    tone: "primary",
    badge: "Guia",
  },
  {
    icon: Bug,
    tag: ".BUG",
    title: "Desafios do resgate",
    description: "Como superar os desafios da arena, do gap à sala de resgate.",
    href: "/obr/resgate/desafios",
    tone: "secondary",
    badge: "Guia",
  },
  {
    icon: ShieldAlert,
    tag: "Riscos",
    title: "Matriz de risco",
    description: "Liste o que pode dar errado na arena e decida o que atacar primeiro.",
    href: "/obr/quickbrick/matriz-de-risco",
    tone: "accent",
  },
];

/** Regras da Robótica Artística usadas pelo Mapa de palco (features/quickbrick/stage-map/lib/stage.ts). */
const stageFacts = [
  { value: "2,70 m", label: "palco quadrado" },
  { value: "1:30–5:00", label: "de apresentação" },
  { value: "7 min", label: "janela no palco" },
  { value: "4", label: "recursos a demonstrar" },
];

/** Ferramentas que servem às três modalidades (menus Ferramentas e Recursos). */
const teamTools: ToolItem[] = [
  {
    icon: Cuboid,
    tag: "QuickBrick Studio",
    title: "Todas as ferramentas",
    description: "Criador de arenas, Mapa de palco, matrizes e mais, num lugar só.",
    href: "/obr/quickbrick",
    tone: "primary",
  },
  {
    icon: Clock,
    tag: "Tempo",
    title: "Timers",
    description: "Round da OBR com calibração e desistências, e um timer livre para os treinos.",
    href: "/obr/timers",
    tone: "secondary",
  },
  {
    icon: ListCheck,
    tag: "Checklist",
    title: "Confia, mas confira!",
    description: "O que levar e conferir antes da etapa, e a revisão depois dela.",
    href: "/obr/cheklist",
    tone: "accent",
  },
  {
    icon: ClipboardList,
    tag: "Documentos",
    title: "QuickDoc",
    description: "Relatório de Evolução, pôster, registro de rodada e fichas do robô, prontos para preencher e baixar.",
    href: "/obr/docs/quickdoc",
    tone: "secondary",
  },
  {
    icon: BookOpen,
    tag: "Regras",
    title: "Documentações",
    description: "Manuais e documentos oficiais da OBR por temporada, com link para cada um.",
    href: "/obr/docs",
    tone: "primary",
  },
  {
    icon: MessageSquare,
    tag: "Revisão",
    title: "Recall",
    description: "Flashcards para revisar conceitos de qualquer modalidade.",
    href: "/obr/recall",
    tone: "accent",
  },
];

const numbers = [
  { value: "+1 mi", label: "estudantes desde 2007" },
  { value: "198.297", label: "inscrições em 2023" },
  { value: "+3 mil", label: "escolas representadas" },
];

/** LabTest · modo Competitivo com a rodada da OBR Resgate (ver features/labtest/lib/obr.ts). */
const runsFeatures: { icon: LucideIcon; text: string }[] = [
  { icon: Clock, text: "Mesmo cronômetro e mesma pontuação do Pontuador" },
  { icon: Mountain, text: "Tentativas por perigo (gangorra, rampa, gap…) viram taxa de sucesso" },
  { icon: MapPin, text: "Cada falha guarda o instante e o ladrilho ou checkpoint: mapa de calor" },
  { icon: HeartPulse, text: "Linha do tempo da sala de resgate: entrada, capturas e depósitos" },
];

/** LabTest · CalibraBot com os testes prontos para a OBR (ver features/labtest/lib/obr-presets.ts). */
const calibraPresets: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: Gauge, title: "Sensores de cor", detail: "leituras, margem entre cores e confusões" },
  { icon: Spline, title: "Seguidor de linha", detail: "Kp, Ki, Kd, oscilação e saídas por curva" },
  { icon: Route, title: "Verde nas interseções", detail: "taxa de acerto em cada tipo de cruzamento" },
  { icon: Mountain, title: "Rampa e gangorra", detail: "inclinação, tempo e se escorregou" },
  { icon: Radar, title: "Detecção de vítimas", detail: "alcance, acertos e falsos positivos" },
];

/** Prévia do mapa de calor: falhas por ladrilho (3 tablados × 9 ladrilhos). Valores ilustrativos. */
const heatmap = [
  [0, 0, 1, 0, 0, 2, 0, 0, 0],
  [0, 3, 0, 0, 1, 0, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0, 4, 1],
];

/* =============================================================== PÁGINA */

export default async function OBRHome() {
  const news = await getLatestNews(3, "OBR");

  return (
    <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
      <Hero />
      <AboutSection />
      <ModalityStrip />
      <ResgateSection />
      <LabTestSection />
      <ArtisticaSection />
      <TeoricaSection />
      <NumbersSection />
      <TeamToolsSection />
      <NewsSection news={news} kicker="/ NOVIDADES" title="O que há de novo" highlight="no RoboStage." />
      <FinalCta />
    </main>
  );
}

/* ============================================================ SOBRE A OBR */

function AboutSection() {
  return (
    <Section tone="glow">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1fr_1.05fr] [&>*]:min-w-0">
        <Reveal effect="pop" className="relative">
          <StageImage
            src={asset("/images/home/banner_hero_obr2.webp")}
            alt="Ilustração de um robô de resgate seguindo a linha na arena da OBR"
            ratio="4/3"
            frame="card"
            tape
            sizes="(min-width: 1024px) 45vw, 100vw"
          />
        </Reveal>

        <Reveal delay={100}>
          <SectionTitle
            kicker="/ SOBRE A OBR"
            title="Ciência e tecnologia"
            highlight="para todo o Brasil."
            description="A Olimpíada Brasileira de Robótica é uma iniciativa pública e gratuita para estudantes de 6 a 19 anos, que aproxima a escola da ciência por meio de desafios de criatividade, lógica e resolução de problemas."
          />
          <dl className="mt-8 grid grid-cols-3 divide-x divide-base-300 border-y border-base-300">
            {numbers.map(({ value, label }) => (
              <div key={label} className="min-w-0 px-3 py-4 first:pl-0">
                <dt className="sr-only">{label}</dt>
                <dd className="stage-display text-xl tabular-nums sm:text-3xl">{value}</dd>
                <dd className="stage-kicker mt-1 text-base-content/50">{label}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink
              href="https://obr.robocup.org.br/"
              target="_blank"
              rel="noopener noreferrer"
              iconRight={<ArrowUpRight size={17} />}
            >
              Conhecer a competição
            <NewTabNote /></ButtonLink>
            <ButtonLink href="#numeros" tone="ghost" shape="rounded" iconRight={<ArrowRight size={17} />}>
              Ver a evolução
            </ButtonLink>
          </div>
        </Reveal>
      </div>

      <div id="modalidades" className="mx-auto mt-20 max-w-6xl scroll-mt-24">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionTitle kicker="/ TRÊS MODALIDADES" title="Escolha por onde" highlight="sua equipe entra." highlightTone="accent" />
            <p className="max-w-sm text-sm leading-6 text-base-content/55">
              Dá para participar de mais de uma. Cada modalidade tem as próprias ferramentas no RoboStage.
            </p>
          </div>
        </Reveal>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {modalities.map(({ key, icon: Icon, kind, title, text, who, tone, tools, isNew }, i) => (
            <Reveal key={key} delay={i * 80} className="h-full">
              <a
                href={`#${key}`}
                className="stage-paper group relative flex h-full flex-col overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-base-content/40 hover:shadow-[6px_6px_0_0_var(--stage-shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:hover:translate-y-0"
              >
                <div className="flex items-center justify-between">
                  <span className={cn("flex size-12 items-center justify-center rounded-tl-xl rounded-br-xl transition-colors duration-300", toneSoft[tone])}>
                    <Icon size={22} strokeWidth={1.8} />
                  </span>
                  {isNew ? (
                    <StickerTag tone={tone === "accent" ? "primary" : "accent"} size="sm" rotate={4}>
                      Novo aqui
                    </StickerTag>
                  ) : (
                    <span className="font-mono text-xs text-base-content/35">/{String(i + 1).padStart(2, "0")}</span>
                  )}
                </div>
                <p className={cn("stage-kicker mt-6 text-[10px]", toneText[tone])}>{kind.toUpperCase()}</p>
                <h3 className="mt-1 text-2xl font-black tracking-tight">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-base-content/65">{text}</p>
                <p className="mt-3 text-xs text-base-content/45">{who}</p>
                <ul className="mt-5 flex flex-1 flex-wrap content-end gap-1.5">
                  {tools.map((t) => (
                    <li key={t} className="rounded-tl-md rounded-br-md bg-base-200 px-2 py-0.5 font-mono text-[11px] text-base-content/70">
                      {t}
                    </li>
                  ))}
                </ul>
                <span className={cn("mt-5 inline-flex items-center gap-1 border-t border-dashed border-base-300 pt-4 text-sm font-bold", toneText[tone])}>
                  Ferramentas de {title}
                  <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
                </span>
              </a>
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* =============================================================== NÚMEROS */

function NumbersSection() {
  return (
    <Section id="numeros" tone="muted">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[0.9fr_1.2fr] [&>*]:min-w-0">
        <Reveal>
          <SectionTitle
            kicker="/ A OBR EM NÚMEROS"
            title="De 6.500 para quase"
            highlight="200 mil inscrições."
            highlightTone="secondary"
            description="Desde 2007 a olimpíada cresceu cerca de 30 vezes. A queda de 2020 marca a pandemia, quando a etapa nacional foi virtual; em 2023 as inscrições voltaram para perto do recorde de 2019."
          />
          <ButtonLink
            href="/roboticar#dados"
            tone="outline"
            iconLeft={<Globe2 size={16} />}
            iconRight={<ArrowRight size={15} />}
            className="mt-8"
          >
            Mais dados no Roboticar
          </ButtonLink>
          <p className="mt-4 text-xs text-base-content/45">Fonte: OBR, números por edição (obr.robocup.org.br).</p>
        </Reveal>
        <Reveal delay={100}>
          <ObrChart />
        </Reveal>
      </div>
    </Section>
  );
}

/* ================================================== LABTEST · OBR RESGATE */

/** Faixa azul com bordas de pixel: Competitivo e CalibraBot para a OBR Resgate. */
function LabTestSection() {
  return (
    <Section tone="secondary" edgeTop="pixel" edgeBottom="pixel" innerClassName="stage-grid-on-color">
      <div className="relative mx-auto max-w-6xl">
        <Gear size={120} tone="accent" motion="spin" className="absolute -right-10 -top-16 hidden md:inline-block" />

        <Reveal>
          <div className="max-w-3xl">
            <StickerTag tone="accent" rotate={-3}>
              Novo para a OBR Resgate
            </StickerTag>
            <p className="stage-kicker mt-5 text-secondary-content/70">/ LABTEST NA OBR</p>
            <h2 className="stage-display mt-3 text-3xl sm:text-5xl">
              Cada rodada vira{" "}
              <span className="mt-2 inline-block -rotate-1 bg-accent px-3 py-1 italic text-accent-content">
                dado de treino.
              </span>
            </h2>
            <p className="mt-6 max-w-2xl text-base leading-7 text-secondary-content/80 sm:text-lg">
              No LabTest, a OBR Resgate tem dois caminhos: o modo <strong>Competitivo</strong>, para registrar a
              rodada inteira na arena, e o <strong>CalibraBot</strong>, com testes prontos para os sensores
              e o controle do robô.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {/* ------------------------------------------------------- Runs */}
          <Reveal className="h-full">
            <article className="stage-paper flex h-full flex-col overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] bg-base-100 text-base-content shadow-[8px_8px_0_0_var(--stage-shadow)]">
              <div className="relative grid grid-cols-[1fr_auto] items-center gap-4 border-b border-base-300 bg-base-200/60 px-6 pt-6 sm:px-8">
                <div className="pb-6">
                  <p className="stage-kicker flex items-center gap-2 text-secondary">
                    <Play size={14} /> MODO RUNS
                  </p>
                  <h3 className="stage-display mt-2 text-2xl sm:text-3xl">Rodada da OBR Resgate</h3>
                  <p className="mt-2 text-sm leading-6 text-base-content/60">
                    Pontue a rodada como no campeonato e saia com o mapa de onde o robô falha.
                  </p>
                </div>
                <Image
                  src={asset("/images/products/labtest/run_OBR.png")}
                  alt=""
                  width={500}
                  height={500}
                  sizes="160px"
                  className="h-auto w-28 self-end drop-shadow-[0_10px_14px_rgba(0,0,0,0.2)] sm:w-40"
                />
              </div>
              <ul className="flex-1 space-y-3 p-6 pb-5 sm:px-8">
                {runsFeatures.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex gap-3 text-sm leading-6">
                    <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-tl-md rounded-br-md", toneSoft.secondary)}>
                      <Icon size={15} />
                    </span>
                    <span className="text-base-content/75">{text}</span>
                  </li>
                ))}
              </ul>
              <div aria-hidden="true" className="mx-6 mb-6 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/50 p-4 sm:mx-8">
                <div className="flex items-center justify-between">
                  <span className="stage-kicker text-base-content/50">MAPA DE FALHAS · 12 RODADAS</span>
                  <span className="font-mono text-[10px] text-base-content/40">gangorra 7/12</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-3 sm:gap-4">
                  {heatmap.map((board, b) => (
                    <div key={b}>
                      <div className="grid w-16 grid-cols-3 gap-0.5 sm:w-20">
                        {board.map((n, c) => (
                          <span
                            key={c}
                            className="aspect-square rounded-[3px] border border-base-300"
                            style={{
                              backgroundColor: n
                                ? `color-mix(in oklab, var(--color-primary) ${18 + n * 20}%, var(--color-base-100))`
                                : "var(--color-base-100)",
                            }}
                          />
                        ))}
                      </div>
                      <span className="mt-1 block text-center font-mono text-[10px] text-base-content/40">tablado {b + 1}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-dashed border-base-300 px-6 py-4 sm:px-8">
                <Link href="/labtest#modos" className="inline-flex items-center gap-1 text-sm font-bold text-secondary hover:underline">
                  Ver o modo Competitivo <ArrowRight size={14} />
                </Link>
                <span className="text-xs text-base-content/50">Liga a rodada a uma arena do Criador de Arenas.</span>
              </div>
            </article>
          </Reveal>

          {/* -------------------------------------------------- CalibraBot */}
          <Reveal delay={100} className="h-full">
            <article className="stage-paper flex h-full flex-col overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] bg-base-100 text-base-content shadow-[8px_8px_0_0_var(--stage-shadow)]">
              <div className="border-b border-base-300 bg-base-200/60 p-6 sm:px-8">
                <p className="stage-kicker flex items-center gap-2 text-primary">
                  <Gauge size={14} /> CALIBRABOT
                </p>
                <h3 className="stage-display mt-2 text-2xl sm:text-3xl">5 testes prontos para a OBR</h3>
                <p className="mt-2 text-sm leading-6 text-base-content/60">
                  Meça um componente por vez, repita e compare até achar a configuração mais estável.
                </p>
              </div>
              <ol className="flex-1 divide-y divide-base-300">
                {calibraPresets.map(({ icon: Icon, title, detail }, i) => (
                  <li key={title} className="flex items-center gap-3 px-6 py-3.5 sm:px-8">
                    <span className="w-5 font-mono text-xs text-base-content/35">{String(i + 1).padStart(2, "0")}</span>
                    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-tl-md rounded-br-md", toneSoft.primary)}>
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">{title}</span>
                      <span className="block text-xs text-base-content/55">{detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="border-t border-dashed border-base-300 px-6 py-4 sm:px-8">
                <Link href="/labtest#calibrabot" className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
                  Ver o CalibraBot <ArrowRight size={14} />
                </Link>
              </div>
            </article>
          </Reveal>
        </div>

        <Reveal delay={150}>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <ButtonLink href="/labtest" tone="accent" size="lg" iconLeft={<FlaskConical size={19} />}>
              Abrir o LabTest
            </ButtonLink>
            <p className="text-sm text-secondary-content/75">Grátis, com a conta do RoboStage.</p>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

/* ======================================================= FAIXA DE MODALIDADES */

/** Faixa preta inclinada com as três modalidades, entre o "sobre" e o Resgate. */
function ModalityStrip() {
  return (
    <Marquee
      items={["Resgate", "Artística", "Teórica", "Seguidor de linha", "Palco", "Provas e gabaritos", "Sala de resgate", "Ensaio"]}
      tone="ink"
      tilt={-1}
      speed={45}
      className="relative z-10 -my-2"
    />
  );
}

/** Cabeçalho comum das seções de modalidade. */
function ModalityHeader({
  index,
  kicker,
  title,
  highlight,
  tone,
  description,
  onColor,
}: {
  index: string;
  kicker: string;
  title: string;
  highlight: string;
  tone: Tone;
  description: string;
  onColor?: boolean;
}) {
  return (
    <div className="flex items-start gap-5">
      <span
        className={cn(
          "stage-display hidden text-6xl leading-none sm:block",
          onColor ? "text-current opacity-25" : "text-base-content/10",
        )}
        aria-hidden
      >
        {index}
      </span>
      <SectionTitle kicker={kicker} title={title} highlight={highlight} highlightTone={tone} description={description} />
    </div>
  );
}

/* ================================================================ RESGATE */

function ResgateSection() {
  return (
    <Section id="resgate" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <ModalityHeader
              index="01"
              kicker="/ MODALIDADE PRÁTICA · RESGATE"
              title="Do percurso"
              highlight="à sala de resgate."
              tone="primary"
              description="Planeje a arena, pontue as rodadas como no campeonato, veja o robô por dentro e estude cada desafio."
            />
            <ButtonLink href="/obr/score" iconLeft={<Trophy size={17} />}>
              Abrir o pontuador
            </ButtonLink>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {resgateTools.map(({ icon: Icon, tag, title, description, href, tone, badge }, i) => (
            <Reveal key={href} delay={(i % 3) * 60} className="h-full">
              <FeatureCard
                title={title}
                description={description}
                category={tag}
                icon={<Icon />}
                href={href}
                index={i + 1}
                badge={badge}
                tone={tone}
              />
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ============================================================== ARTÍSTICA */

/** Palco visto de cima, como no Mapa de palco: marcações, atores e trajetórias. Ilustrativo. */
function StagePreview() {
  return (
    <div className="stage-paper relative overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--color-primary)]">
      <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
        <span className="inline-flex items-center gap-2 font-mono text-xs text-base-content/60">
          <Theater size={13} className="text-primary" /> mapa-de-palco · cena 2
        </span>
        <span className="stage-kicker text-base-content/35">270 × 270 CM</span>
      </div>
      <svg viewBox="0 0 300 300" className="block w-full bg-base-200/50" role="img" aria-label="Palco visto de cima com dois robôs, três integrantes e as trajetórias da cena">
        <defs>
          <pattern id="obr-stage-grid" width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M30 0H0V30" fill="none" stroke="currentColor" strokeOpacity=".12" />
          </pattern>
          <marker id="obr-stage-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill="var(--color-secondary)" />
          </marker>
        </defs>
        <rect x="15" y="15" width="270" height="270" fill="var(--color-base-100)" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" />
        <rect x="15" y="15" width="270" height="270" fill="url(#obr-stage-grid)" className="text-base-content" />
        {/* plateia */}
        <text x="150" y="296" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="currentColor" fillOpacity=".45" className="text-base-content">
          PLATEIA
        </text>
        {/* marcação de fita e área */}
        <rect x="190" y="40" width="70" height="50" fill="var(--color-accent)" fillOpacity=".25" stroke="var(--color-accent)" strokeDasharray="4 3" />
        <text x="225" y="69" textAnchor="middle" fontSize="8" fontWeight="700" fill="currentColor" fillOpacity=".6" className="text-base-content">
          CENÁRIO
        </text>
        <path d="M45 255 L45 200" stroke="currentColor" strokeOpacity=".5" strokeWidth="3" className="text-base-content" />
        {/* trajetórias */}
        <path d="M70 230 C 110 200, 120 140, 170 130" fill="none" stroke="var(--color-secondary)" strokeWidth="2" strokeDasharray="5 4" markerEnd="url(#obr-stage-arrow)" />
        <path d="M230 230 C 210 190, 240 160, 215 115" fill="none" stroke="var(--color-secondary)" strokeWidth="2" strokeDasharray="5 4" markerEnd="url(#obr-stage-arrow)" />
        {/* robôs */}
        {[
          [70, 230],
          [230, 230],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect x="-12" y="-12" width="24" height="24" rx="5" fill="var(--color-primary)" />
            <text y="4" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--color-primary-content)">
              R{i + 1}
            </text>
          </g>
        ))}
        {/* integrantes */}
        {[
          [120, 80, "A"],
          [150, 200, "B"],
          [90, 150, "C"],
        ].map(([x, y, l]) => (
          <g key={String(l)} transform={`translate(${x} ${y})`}>
            <circle r="11" fill="var(--color-accent)" stroke="var(--color-accent-content)" strokeOpacity=".35" />
            <text y="4" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--color-accent-content)">
              {l}
            </text>
          </g>
        ))}
      </svg>
      {/* linha do tempo: mínimo e máximo da apresentação */}
      <div className="border-t border-base-300 px-5 py-4">
        <div className="flex items-center justify-between font-mono text-[11px] text-base-content/50">
          <span>2:40 de apresentação</span>
          <span className="text-success">dentro do tempo</span>
        </div>
        <div className="relative mt-2 h-2 rounded-full bg-base-200">
          <div className="absolute inset-y-0 rounded-full bg-success/25" style={{ left: "30%", width: "70%" }} />
          <div className="absolute inset-y-0 left-0 w-[53%] rounded-full bg-primary" />
          {[
            { at: "30%", l: "1:30" },
            { at: "100%", l: "5:00" },
          ].map((m) => (
            <span key={m.l} className="absolute -top-1 h-4 w-px bg-base-content/40" style={{ left: m.at }}>
              <span className="absolute -left-2.5 top-4 font-mono text-[9px] text-base-content/45">{m.l}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ArtisticaSection() {
  return (
    <Section id="artistica" tone="accent" edgeTop="scallop" innerClassName="relative overflow-hidden scroll-mt-20">
      <Sparkle size={34} tone="primary" motion="float" className="absolute right-[8%] top-14 hidden md:inline-block" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1fr_1.05fr] [&>*]:min-w-0">
        <Reveal>
          <StickerTag tone="primary" rotate={-3}>
            Novo no RoboStage
          </StickerTag>
          <p className="stage-kicker mt-5 text-accent-content">/ 02 · MODALIDADE PRÁTICA · ARTÍSTICA</p>
          <h2 className="stage-display mt-3 text-3xl sm:text-5xl">
            Robôs que{" "}
            <span className="mt-2 inline-block -rotate-1 bg-primary px-3 py-1 italic text-primary-content">sobem ao palco.</span>
          </h2>
          <p className="mt-6 max-w-lg text-base leading-7 text-accent-content">
            Teatro, dança, mágica ou show: a equipe cria uma apresentação em que robôs autônomos contracenam com
            ela. Planeje cada cena no palco, ensaie com o relógio e avalie a apresentação pelos critérios da
            rubrica.
          </p>
          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-tl-xl rounded-br-xl border border-accent-content/15 bg-accent-content/15 sm:grid-cols-4">
            {stageFacts.map(({ value, label }) => (
              <div key={label} className="bg-accent px-3 py-3">
                <dt className="sr-only">{label}</dt>
                <dd className="stage-display text-xl tabular-nums">{value}</dd>
                <dd className="mt-0.5 text-[11px] leading-4 text-accent-content">{label}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[11px] text-accent-content">Regras de 2026 usadas pelo Mapa de palco.</p>

          <ul className="mt-8 grid gap-3">
            {[
              {
                icon: Clapperboard,
                title: "Mapa de palco",
                text: "Cenas quadro a quadro, trajetórias dos robôs e modo ensaio em tela cheia.",
                href: "/obr/quickbrick/mapa-de-palco",
              },
              {
                icon: NotepadText,
                title: "Rubrica de avaliação",
                text: "Avalie a apresentação critério a critério, como a banca.",
                href: "/obr/artistica/rubric",
              },
              {
                icon: BrainCircuit,
                title: "Recall da Artística",
                text: "Flashcards com perguntas de entrevista sobre recursos, palco e processo.",
                href: "/obr/recall?tema=robotica-artistica",
              },
              {
                icon: Timer,
                title: "Timer de palco",
                text: "Cronometre a apresentação e a janela de montagem nos ensaios.",
                href: "/obr/timers/artistica",
              },
            ].map(({ icon: Icon, title, text, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="stage-paper group flex items-center gap-4 rounded-tl-xl rounded-br-xl bg-base-100 p-4 text-base-content shadow-[4px_4px_0_0_var(--stage-shadow)] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--stage-shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-tl-lg rounded-br-lg", toneSoft.primary)}>
                    <Icon size={19} strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-black tracking-tight">{title}</span>
                    <span className="block text-sm leading-5 text-base-content/60">{text}</span>
                  </span>
                  <ArrowRight size={17} className="shrink-0 text-base-content/35 transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={100} effect="pop" className="relative">
          <Starburst size={78} tone="secondary" motion="spin" rotate={10} className="absolute -bottom-8 -left-6 z-10 hidden sm:inline-grid">
            <span className="text-[0.7rem] leading-none">
              MODO
              <span className="block text-[0.55rem] tracking-widest">ENSAIO</span>
            </span>
          </Starburst>
          <StagePreview />
        </Reveal>
      </div>
    </Section>
  );
}

/* ================================================================ TEÓRICA */

/** Questão de exemplo no estilo da prova (escrita para o RoboStage, não é de uma prova oficial). */
const sampleQuestion = {
  text: "Um robô seguidor de linha usa dois sensores de cor, um de cada lado da linha preta. O sensor da direita passa a ler preto. Para manter o robô sobre a linha, o que ele deve fazer?",
  options: ["Seguir reto e acelerar", "Virar para a direita", "Virar para a esquerda", "Dar ré até os dois lerem branco"],
  answer: 1,
  why: "Se o sensor da direita viu preto, a linha ficou à direita do robô: ele corrige virando para esse lado até a linha voltar para o meio dos sensores.",
};

function TeoricaSection() {
  return (
    <Section id="teorica" tone="muted" edgeTop="zigzag" innerClassName="scroll-mt-20">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.05fr_1fr] [&>*]:min-w-0">
        {/* questão de exemplo */}
        <Reveal effect="pop" className="relative order-last lg:order-first">
          <Squiggle size={70} tone="secondary" className="absolute -left-6 -top-10 hidden md:inline-block" />
          <article className="stage-paper relative overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--color-secondary)]">
            <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
              <span className="inline-flex items-center gap-2 font-mono text-xs text-base-content/60">
                <BrainCircuit size={13} className="text-secondary" /> teste de conhecimento · questão 3/10
              </span>
              <span className="stage-kicker text-base-content/35">EXEMPLO</span>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-[15px] font-semibold leading-7">{sampleQuestion.text}</p>
              <ol className="mt-5 grid gap-2">
                {sampleQuestion.options.map((o, i) => (
                  <li
                    key={o}
                    className="flex items-center gap-3 rounded-tl-lg rounded-br-lg border border-base-300 px-3 py-2.5 text-sm"
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded bg-base-200 font-mono text-xs font-bold">
                      {String.fromCharCode(65 + i)}
                    </span>
                    {o}
                  </li>
                ))}
              </ol>
              <details className="group mt-5 rounded-tl-lg rounded-br-lg border border-dashed border-base-300">
                <summary className="flex cursor-pointer select-none items-center justify-between px-3 py-2.5 text-sm font-bold text-secondary">
                  Ver o gabarito
                  <ArrowRight size={15} className="transition-transform group-open:rotate-90" />
                </summary>
                <p className="border-t border-dashed border-base-300 px-3 py-3 text-sm leading-6 text-base-content/70">
                  <strong className="text-success">
                    {String.fromCharCode(65 + sampleQuestion.answer)}) {sampleQuestion.options[sampleQuestion.answer]}.
                  </strong>{" "}
                  {sampleQuestion.why}
                </p>
              </details>
            </div>
          </article>
        </Reveal>

        <Reveal delay={100}>
          <StickerTag tone="accent" rotate={3}>
            Novo no RoboStage
          </StickerTag>
          <div className="mt-5">
            <ModalityHeader
              index="03"
              kicker="/ MODALIDADE TEÓRICA"
              title="Estude para a prova"
              highlight="com o que já caiu."
              tone="secondary"
              description="Uma prova escrita e individual, por nível escolar, aplicada na própria escola. Não precisa de robô nem de participar da prática."
            />
          </div>
          <ul className="mt-8 grid gap-3">
            {[
              {
                icon: GraduationCap,
                title: "Provas e gabaritos",
                text: "Provas dos anos anteriores com os gabaritos, por nível.",
                href: "/obr/teorica/provas",
              },
              {
                icon: BrainCircuit,
                title: "Testes de conhecimento",
                text: "Responda, veja o gabarito explicado e acompanhe o seu desempenho.",
                href: "/obr/teorica/testes",
              },
              {
                icon: MessageSquare,
                title: "Recall",
                text: "Flashcards para revisar conceitos até eles ficarem.",
                href: "/obr/recall",
              },
            ].map(({ icon: Icon, title, text, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="stage-paper group flex items-center gap-4 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-4 transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-base-content/40 hover:shadow-[6px_6px_0_0_var(--stage-shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-tl-lg rounded-br-lg", toneSoft.secondary)}>
                    <Icon size={19} strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-black tracking-tight">{title}</span>
                    <span className="block text-sm leading-5 text-base-content/60">{text}</span>
                  </span>
                  <ArrowRight size={17} className="shrink-0 text-base-content/35 transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </Section>
  );
}

/* ================================================== FERRAMENTAS DA EQUIPE */

function TeamToolsSection() {
  return (
    <Section>
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionTitle
              kicker="/ PARA TODAS AS MODALIDADES"
              title="O resto da"
              highlight="caixa de ferramentas."
              highlightTone="accent"
              description="Tempo, checklist, regras e revisão para a equipe toda."
            />
            <ButtonLink href="/obr/docs" tone="outline" iconLeft={<BookOpen size={16} />} iconRight={<ArrowUpRight size={15} />}>
              Regras da OBR
            </ButtonLink>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {teamTools.map(({ icon: Icon, tag, title, description, href, tone, badge }, i) => (
            <Reveal key={href} delay={(i % 3) * 60} className="h-full">
              <FeatureCard
                title={title}
                description={description}
                category={tag}
                icon={<Icon />}
                href={href}
                index={i + 1}
                badge={badge}
                tone={tone}
              />
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ============================================================= CTA FINAL */

/** Faixa amarela com borda em zigue-zague só em cima (o rodapé vem logo depois). */
function FinalCta() {
  return (
    <Section tone="accent" edgeTop="zigzag" innerClassName="relative overflow-hidden">
      <Gear size={200} tone="primary" motion="spin" className="absolute -right-14 -top-10 hidden sm:inline-block" />
      <Starburst size={60} tone="secondary" rotate={12} className="absolute bottom-10 right-28 hidden md:inline-grid" />

      <Reveal>
        <div className="relative mx-auto max-w-6xl">
          <Kicker className="text-accent-content">RESGATE · ARTÍSTICA · TEÓRICA</Kicker>
          <h2 className="stage-display mt-4 max-w-3xl text-3xl sm:text-5xl">Na arena, no palco ou na prova.</h2>
          <p className="mt-5 max-w-xl text-accent-content">
            Resgate, Artística e Teórica: planeje, ensaie, estude e transforme cada treino em aprendizado na OBR.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/sign-up" size="lg" iconLeft={<UserPlus size={20} />}>
              Criar conta grátis
            </ButtonLink>
            {[
              { href: "/obr/score", label: "Pontuar uma arena", icon: Trophy },
              { href: "/obr/quickbrick/mapa-de-palco", label: "Planejar o palco", icon: Theater },
              { href: "/obr/teorica/testes", label: "Treinar para a prova", icon: BrainCircuit },
            ].map(({ href, label, icon: Icon }) => (
              <ButtonLink
                key={href}
                href={href}
                tone="ghost"
                size="lg"
                shape="rounded"
                iconLeft={<Icon size={18} />}
                className="text-accent-content hover:bg-accent-content/10"
              >
                {label}
              </ButtonLink>
            ))}
          </div>
        </div>
      </Reveal>
    </Section>
  );
}
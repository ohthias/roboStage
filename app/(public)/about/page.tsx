import type { Metadata } from "next";
import packageJson from "../../../package.json";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  BrainCircuit,
  CalendarCheck,
  Clock,
  Code2,
  Compass,
  Cpu,
  Cuboid,
  FlaskConical,
  Flag,
  Github,
  Globe2,
  HeartHandshake,
  History,
  LifeBuoy,
  Lightbulb,
  MousePointerClick,
  Linkedin,
  MessageSquare,
  NotebookPen,
  Quote,
  Radar,
  Radio,
  Search,
  Rocket,
  Route,
  Sparkles,
  Target,
  Trophy,
  Users,
  UsersRound,
  Wrench,
  type LucideIcon,
  LayoutTemplateIcon,
} from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { asset } from "@/lib/assets";
import { Navbar } from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import {
  Accordion,
  ButtonLink,
  Card,
  Code,
  CountdownCard,
  FeatureCard,
  Gear,
  Highlight,
  IconList,
  Kbd,
  Mascot,
  MediaText,
  Parallax,
  Reveal,
  Section,
  SectionTitle,
  SplitText,
  StatCard,
  Squiggle,
  StageImage,
  Starburst,
  StickerTag,
  TeamAvatar,
  toneText,
  type Tone,
} from "@robostage/stageui";
import { IconTile, LinkArrow, LinkCard, PublicCta, ToneLabel, extProps } from "@/features/institutional/components/public/PublicKit";
import { NEXT_VERSION } from "@/features/institutional/lib/roadmap-2027";
import { audience, referrers, search, snapshot, topPages } from "@/features/institutional/lib/platform-stats";

export const metadata: Metadata = {
  title: "Sobre",
  description:
    "O RoboStage é um ecossistema gratuito e aberto para equipes de FLL, OBR e FTC: estratégia, testes, treinos, documentação, avaliação, eventos e o legado de cada temporada.",
};

const REPO = "https://github.com/ohthias/roboStage";
const VERSION = `v${packageJson.version}`;

/**
 * Próxima atualização (contagem regressiva). Vem do roadmap
 * (`features/institutional/lib/roadmap-2027.ts`): a v2026.11 saiu do
 * planejamento e o novo ciclo começa na v2027.1.
 */
const NEXT_RELEASE = NEXT_VERSION;

/* ================================================================ DADOS */

const nf = new Intl.NumberFormat("pt-BR");
const maxPage = Math.max(...topPages.map((p) => p.visitors));
const maxMonth = Math.max(...search.monthly.map((m) => m.clicks));
const maxRef = Math.max(...referrers.map((r) => r.visitors));

const facts: { label: string; value: string }[] = [
  { label: "versão", value: VERSION },
  { label: "competições", value: "FLL · OBR · FTC" },
  { label: "licença", value: "MIT" },
  { label: "preço", value: "gratuito" },
];

const journey = ["planejar", "treinar", "testar", "documentar", "competir", "lembrar"];

const leagues: { src: string; alt: string; name: string; text: string; tone: Tone; speed: number; tilt: number }[] = [
  {
    src: asset("/images/home/banner_hero_fll2.webp"),
    alt: "Equipe da FIRST LEGO League na mesa de competição",
    name: "FIRST LEGO League",
    text: "BIOGLOW e Future Edition: pontuador, QuickBrick, Partiu Mesa!, rubricas, Recall e timers da mesa.",
    tone: "primary",
    speed: 0.06,
    tilt: -2,
  },
  {
    src: asset("/images/home/banner_hero_obr.webp"),
    alt: "Robô da OBR na arena de resgate",
    name: "OBR",
    text: "Resgate no LabTest com falhas e presets, Anatix ao vivo, docs, teórica e bastidores.",
    tone: "secondary",
    speed: 0.14,
    tilt: 1.5,
  },
  {
    src: asset("/images/home/banner_hero_ftc.webp"),
    alt: "Robô da FIRST Tech Challenge em campo",
    name: "FIRST Tech Challenge",
    text: "Arena BIOBUZZ, Estratégia da Aliança, Na Mão, scouting com FTCScout, pontuador e timer de partida.",
    tone: "accent",
    speed: 0.09,
    tilt: -1,
  },
];

const timeline: { icon: LucideIcon; tag: string; title: string; text: string; tone: Tone }[] = [
  {
    icon: Radio,
    tag: "2025 · O COMEÇO",
    title: "ShowLive e pontuador",
    text: "Um hub para transmitir microeventos da FLL e um pontuador para treinar a mesa.",
    tone: "primary",
  },
  {
    icon: Sparkles,
    tag: "2026.1 · NOVO CICLO",
    title: "BIOGLOW e versão por ano",
    text: "Depois da reformulação 5.0, o projeto passa a numerar as versões por ano e a seguir a temporada.",
    tone: "secondary",
  },
  {
    icon: NotebookPen,
    tag: "2026.3 · ALÉM DO TORNEIO",
    title: "Stagebook",
    text: "Documentos, Kanban, calendário e um novo LabTest: o ano inteiro, não só o dia do evento.",
    tone: "accent",
  },
  {
    icon: BrainCircuit,
    tag: "2026.5 · OUTRA LIGA",
    title: "Um ecossistema por competição",
    text: "A OBR ganha ferramentas próprias, o Anatix manda dados ao vivo e o QuickBrick vira o caderno do robô.",
    tone: "primary",
  },
  {
    icon: UsersRound,
    tag: "2026.8 · TREINO",
    title: "Treino em equipe",
    text: "Sessões com presença, execuções e telemetria, escala de funções, feed e Anatix na FLL com Pybricks.",
    tone: "secondary",
  },
  {
    icon: Rocket,
    tag: `${VERSION.toUpperCase()} · AGORA`,
    title: "Três ligas, uma história",
    text: "Chega a FTC. Nascem o Diário, as Metas e o Legado, e a Stage UI passa a desenhar o site.",
    tone: "accent",
  },
];

const nextUp = [
  { icon: <FlaskConical aria-hidden />, title: "LabTest Competitivo", text: "O antigo Runs vira Competitivo, com protocolos por liga, CalibraBot, modo Personalizado e painéis de análise.", tone: "primary" as Tone },
  { icon: <Wrench aria-hidden />, title: "Engrena e Bancada", text: "O Engrena ganha a Bancada, uma visão de oficina com estações e ferramentas, e o painel ganha um tour guiado.", tone: "secondary" as Tone },
  { icon: <Compass aria-hidden />, title: "Nova página inicial", text: "A história do RoboStage contada em capítulos, com as ferramentas de cada etapa da temporada.", tone: "accent" as Tone },
];

type ToolItem = {
  icon: LucideIcon;
  tag: string;
  title: string;
  description: string;
  href: string;
  tone: "primary" | "secondary" | "accent";
  status?: string;
};

const tools: ToolItem[] = [
  { icon: Trophy, tag: "PONTUAÇÃO", title: "Pontuador", description: "Missões e rodadas com cronômetro para FLL, OBR e FTC, temporada por temporada.", href: "/fll/score", tone: "primary" },
  { icon: Cuboid, tag: "ESTRATÉGIA", title: "QuickBrick Studio", description: "Trajetórias, mapa de palco, heatmap, SWOT, matriz de risco e o caderno do robô.", href: "/fll/quickbrick", tone: "secondary" },
  { icon: FlaskConical, tag: "TESTES", title: "LabTest", description: "Execuções, calibração e um painel com análise missão a missão.", href: "/labtest", tone: "accent" },
  { icon: NotebookPen, tag: "DOCUMENTAÇÃO", title: "Engrena", description: "Projetos, documentos, tarefas e agenda conectados: páginas com blocos inteligentes, histórico e a Trama.", href: "/engrena", tone: "primary" },
  { icon: Users, tag: "EQUIPE", title: "Espaço da equipe", description: "Treinos, escala, Diário, Metas com critérios e o Legado de cada temporada.", href: "/equipe", tone: "secondary" },
  { icon: Cpu, tag: "TELEMETRIA", title: "Anatix", description: "Sensores, estados e tempos do robô ao vivo, na OBR e na FLL com Pybricks.", href: "/anatix", tone: "accent" },
  { icon: Radio, tag: "EVENTOS", title: "ShowLive", description: "Ranking no telão em tempo real, agora criado direto do painel.", href: "/showlive", tone: "primary" },
  { icon: MessageSquare, tag: "AVALIAÇÃO", title: "Recall", description: "Treine a sala de avaliação com perguntas cronometradas e flashcards.", href: "/fll/recall", tone: "secondary" },
  { icon: Clock, tag: "TEMPO", title: "Timers", description: "Round do Robô, Sala de Avaliação, FTC Match e timer livre com alertas.", href: "/fll/timers", tone: "accent" },
  { icon: Target, tag: "FTC", title: "Estratégia da Aliança", description: "Prancheta tática na arena: robôs, trajetórias, fases da partida, reprodução e briefing.", href: "/ftc/quickbrick/alliance-strategy", tone: "primary" },
  { icon: Radar, tag: "FTC", title: "Scouting", description: "Dados da FTCScout com as notas dos scouts: OPR, parceiros e simulação de alianças.", href: "/ftc/scouting", tone: "secondary" },
  { icon: Flag, tag: "FTC", title: "Arena BIOBUZZ", description: "Elementos de campo, fases da partida, pontos, Ranking Points e faltas.", href: "/ftc/arena", tone: "accent" },
  { icon: LayoutTemplateIcon, tag: "DIAGRAMAÇÃO", title: "ThinkLab", description: "Crie diagramas e fluxos de trabalho com facilidade.", href: "/engrena", tone: "primary", status: "beta" },
];

const seasonFlow = [
  { icon: <CalendarCheck aria-hidden />, title: "Diário", text: "O que rolou hoje, com templates, tags e vínculos para testes, páginas e cadernos.", tone: "primary" as Tone },
  { icon: <Target aria-hidden />, title: "Metas", text: "Critérios que qualquer membro marca e progresso somado com o Kanban.", tone: "secondary" as Tone },
  { icon: <History aria-hidden />, title: "Legado", text: "Cada competição vira um capítulo, com resultado, robô, prêmios e aprendizados.", tone: "accent" as Tone },
  { icon: <ArrowRight aria-hidden />, title: "Transferir para a equipe", text: "O que nasceu no espaço pessoal vai para a equipe sem cópia e sem perder histórico.", tone: "primary" as Tone },
];

const principles: { icon: LucideIcon; title: string; text: string; tone: Tone }[] = [
  { icon: Target, title: "Problema primeiro", text: "Nenhuma ferramenta nasce antes da necessidade real de uma equipe.", tone: "primary" },
  { icon: Users, title: "Feito com a comunidade", text: "Sugestões, testes e conversas guiam cada nova versão.", tone: "secondary" },
  { icon: Sparkles, title: "Menos burocracia", text: "Processos manuais viram fluxos simples. Sobra tempo para criar.", tone: "accent" },
];

const builder: { icon: LucideIcon; title: string; text: string; tone: Tone }[] = [
  { icon: Code2, title: "Desenvolvimento", text: "Software aberto, pensado para a comunidade.", tone: "primary" },
  { icon: Wrench, title: "Mentoria", text: "Experiência de dentro das equipes e competições.", tone: "secondary" },
  { icon: Lightbulb, title: "Propósito", text: "Infraestrutura aberta para a robótica educacional.", tone: "accent" },
];

const community: { icon: LucideIcon; title: string; text: string; href: string; tone: Tone }[] = [
  { icon: Github, title: "Código aberto", text: "Veja o código, abra issues e envie Pull Requests.", href: REPO, tone: "primary" },
  { icon: HeartHandshake, title: "Apoie o projeto", text: "Contribua com código, divulgação e mais.", href: "/sponsors", tone: "secondary" },
  { icon: Users, title: "Roboticar", text: "Iniciativas de equipes e números da robótica brasileira.", href: "/roboticar", tone: "accent" },
  { icon: BookOpen, title: "Changelog", text: "Tudo o que mudou, versão por versão.", href: "/changelog", tone: "primary" },
];

const faq = [
  {
    q: "O RoboStage é gratuito?",
    a: "Sim. Criar a conta é grátis, e várias ferramentas, como o pontuador, os timers, o Recall e as ferramentas da FTC, abrem direto pelo site.",
  },
  {
    q: "O RoboStage é oficial da FIRST ou da OBR?",
    a: "Não. É uma plataforma independente, criada por quem participa das competições. As regras oficiais sempre valem acima de qualquer ferramenta.",
  },
  {
    q: "Quais competições são atendidas?",
    a: "FIRST LEGO League (incluindo a Future Edition), OBR, FIRST Tech Challenge com a temporada BIOBUZZ , World Robot Olympiad (WRO) e FIRST Robotics Competition (FRC), as duas na preparação para 2027. A BIOGLOW é a última temporada da FLL: em 2027 o roadmap traz LEGO League, o novo programa K-8 da FIRST e o TBR.",
  },
  {
    q: "Comecei sozinho. Dá para levar meu trabalho para a equipe?",
    a: "Dá. Testes, cadernos, páginas, quadros e pastas têm o botão Transferir para equipe. O item muda de dono sem virar cópia, com histórico e execuções.",
  },
  {
    q: "Como as versões são numeradas?",
    a: (
      <>
        No formato <Code>AAAA.N</Code>: o ano e a ordem da atualização naquele ano. A <Code>2026.9</Code> é a nona de 2026.
      </>
    ),
  },
  {
    q: "Posso contribuir com o projeto?",
    a: "Pode. O código é aberto sob licença MIT. Abra uma issue, sugira ideias ou envie um Pull Request seguindo o guia de contribuição.",
  },
];

/* ================================================================ PÁGINA */

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <PageHero
          kicker="SOBRE O ROBOSTAGE"
          title="Sobre"
          highlight="construído por quem vive a robótica."
          description="O RoboStage nasceu dentro de uma equipe e virou um ecossistema aberto para FLL, OBR e FTC, que acompanha a temporada do primeiro treino ao legado que fica."
          actions={
            <>
              <ButtonLink href="#historia" size="lg" iconRight={<ArrowDown size={20} aria-hidden />}>
                Conhecer a história
              </ButtonLink>
              <ButtonLink href="#ecossistema" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowRight size={18} aria-hidden />}>
                Explorar ferramentas
              </ButtonLink>
            </>
          }
          aside={
            <>
              <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
                <span className="inline-flex items-center gap-2 font-mono text-xs text-base-content/60">
                  <Sparkles size={13} className="text-primary" aria-hidden /> robostage.json
                </span>
                <span className="stage-kicker text-[10px] text-base-content/35">{VERSION}</span>
              </div>
              <dl className="grid grid-cols-2 gap-px border-b border-base-300 bg-base-300">
                {facts.map(({ label, value }) => (
                  <div key={label} className="bg-base-100 px-5 py-4">
                    <dt className="stage-kicker text-[10px] text-base-content/45">{label}</dt>
                    <dd className="stage-display mt-1 text-lg">{value}</dd>
                  </div>
                ))}
              </dl>
              <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 px-5 py-4 font-mono text-xs text-base-content/60">
                {journey.map((step, i) => (
                  <li key={step} className="inline-flex items-center gap-2">
                    <span className={i === journey.length - 1 ? "font-bold text-primary" : ""}>{step}</span>
                    {i < journey.length - 1 && <ArrowRight size={11} className="text-base-content/30" aria-hidden />}
                  </li>
                ))}
              </ol>
              <div className="stage-night px-5 py-3 font-mono text-[11px] leading-6 sm:text-xs">
                <span className="opacity-60">próxima</span> {NEXT_RELEASE.version} <span className="text-accent">·</span>{" "}
                <span className="opacity-60">feito</span> com a comunidade
              </div>
            </>
          }
        />

        {/* ========================================================= ORIGEM */}
        <Section id="historia" tone="muted" edgeTop="torn">
          <div className="relative mx-auto max-w-6xl">
            <Reveal>
              <SplitText
                kicker="DE ONDE VEIO"
                title={
                  <>
                    Antes da plataforma, <Highlight variant="underline" tone="secondary">um problema.</Highlight>
                  </>
                }
              >
                <p>
                  O <strong className="text-base-content">RoboStage</strong> não nasceu como ideia de mercado. Nasceu dentro de uma
                  equipe, como resposta a problemas reais de uma temporada.
                </p>
                <p>
                  Informações espalhadas. Estratégias difíceis de acompanhar. <Highlight>Resultados de teste que se perdiam</Highlight>{" "}
                  entre cadernos e planilhas. A tecnologia entrou como uma forma simples de colocar ordem nisso.
                </p>
                <p>
                  Com o tempo, ficou claro: equipes não precisavam só de uma ferramenta para o dia da competição. Precisavam de um
                  lugar que acompanhasse{" "}
                  <span className="font-bold">
                    <Highlight variant="block" tone="primary">a jornada toda.</Highlight>
                  </span>
                </p>
              </SplitText>
            </Reveal>

            <Reveal delay={120} className="mt-20">
              <MediaText image={asset("/images/products/showlive/ShowLiveDashboard.png")} alt="Painel do ShowLive com o ranking de um torneio" frame="card" ratio="16/9">
                <ToneLabel tone="primary">PRIMEIRO PASSO</ToneLabel>
                <h3 className="stage-display mt-2 text-3xl leading-tight sm:text-4xl">Tudo começou no telão.</h3>
                <p className="mt-4 text-base leading-7 text-base-content/70 sm:text-lg">
                  O <strong className="text-base-content">ShowLive</strong> organizava e transmitia microeventos da FLL. Dele vieram o
                  pontuador, depois o QuickBrick, e o resto foi crescendo a cada temporada.
                </p>
                <p className="mt-3 text-base leading-7 text-base-content/70">
                  Hoje ele abre direto do painel, com a mesma conta: cria eventos com os modelos de desafio e abre o hub e o
                  telão.
                </p>
              </MediaText>
            </Reveal>
          </div>
        </Section>

        {/* ===================================================== TRÊS LIGAS */}
        <Section>
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ TRÊS LIGAS"
                title="FLL, OBR e FTC."
                highlight="Uma casa só."
                highlightTone="accent"
                description="Cada competição tem ferramentas próprias. A conta, a equipe e o histórico são os mesmos."
              />
            </Reveal>
            <ul className="mt-14 grid gap-10 md:grid-cols-3 md:gap-6">
              {leagues.map(({ src, alt, name, text, tone, speed, tilt }, i) => (
                <li key={name}>
                  <Reveal delay={i * 80}>
                    <Parallax speed={speed}>
                      <StageImage src={src} alt={alt} frame="sticker" ratio="4/3" tilt={tilt} tone={tone} />
                    </Parallax>
                    <h3 className={`mt-6 text-xl font-black tracking-tight ${toneText[tone]}`}>{name}</h3>
                    <p className="mt-2 text-sm leading-6 text-base-content/65">{text}</p>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* ======================================================= EVOLUÇÃO */}
        <Section tone="muted" edgeTop="wave">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ NOSSA EVOLUÇÃO"
                title="Uma ideia que"
                highlight="continuou crescendo."
                description="Cada nova ferramenta surgiu de uma necessidade diferente da comunidade. Só em 2026 foram dez atualizações."
              />
            </Reveal>
            <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {timeline.map(({ icon, tag, title, text, tone }, i) => {
                const last = i === timeline.length - 1;
                return (
                  <li key={title} className="relative">
                    {last && (
                      <Starburst size={58} tone="accent" rotate={14} className="absolute -right-3 -top-5 z-20 text-[10px]">
                        hoje
                      </Starburst>
                    )}
                    <Reveal delay={(i % 3) * 60} className="h-full">
                      <Card
                        corner={!last}
                        featured={last}
                        interactive
                        className={`flex h-full flex-col border ${last ? "border-primary/40" : "border-base-300"}`}
                      >
                        <div className="flex items-center justify-between">
                          <IconTile icon={icon} tone={tone} className="relative z-10" />
                          <span className="font-mono text-xs tracking-widest text-base-content/40">{String(i + 1).padStart(2, "0")}</span>
                        </div>
                        <ToneLabel tone={tone} className="mt-6">{tag}</ToneLabel>
                        <h3 className="mt-1 text-lg font-black tracking-tight">{title}</h3>
                        <p className="mt-2 text-sm leading-6 text-base-content/60">{text}</p>
                      </Card>
                    </Reveal>
                  </li>
                );
              })}
            </ol>

            {/* Próxima atualização */}
            <div className="mt-16 grid items-start gap-10 lg:grid-cols-[minmax(0,26rem)_1fr]">
              <Reveal effect="pop">
                <div className="relative">
                  <CountdownCard title={NEXT_RELEASE.title} date={NEXT_RELEASE.date} tone="secondary" />
                </div>
              </Reveal>
              <Reveal delay={100}>
                <p className="stage-kicker text-base-content/50">/ O QUE VEM POR AÍ</p>
                <h3 className="stage-display mt-2 text-2xl sm:text-3xl">
                  Um novo ciclo <Highlight tone="accent">começa em 2027.</Highlight>
                </h3>
                <IconList items={nextUp} columns={1} className="mt-8" />
                <LinkCard href="/roadmap" featured className="mt-8" cardClassName="flex-row items-center justify-between gap-4 px-6 py-4 hover:text-primary">
                  <span className="font-semibold">Veja o roadmap de 2027, ciclo por ciclo.</span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs">
                    roadmap <ArrowRight size={14} aria-hidden />
                  </span>
                </LinkCard>
                <LinkCard href="/changelog" dashed className="mt-4" cardClassName="flex-row items-center justify-between gap-4 bg-transparent px-6 py-4 hover:text-primary">
                  <span className="font-semibold">Veja tudo o que já mudou, versão por versão.</span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs">
                    changelog <ArrowRight size={14} aria-hidden />
                  </span>
                </LinkCard>
              </Reveal>
            </div>
          </div>
        </Section>

        {/* ===================================================== ECOSSISTEMA */}
        <Section id="ecossistema">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionTitle
                  kicker="/ O ECOSSISTEMA"
                  title="Uma temporada."
                  highlight="Várias necessidades."
                  highlightTone="accent"
                  description="Estratégia, testes, treinos, documentação, avaliação e competição, nas três ligas."
                />
                <ButtonLink href="/fll" tone="outline" iconRight={<ArrowRight size={15} aria-hidden />} className="font-mono font-medium">
                  ver todas
                </ButtonLink>
              </div>
            </Reveal>
            <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {tools.map(({ icon: Icon, tag, title, description, href, tone, status }, i) => (
                <li key={title}>
                  <Reveal delay={(i % 4) * 60} className="h-full">
                    <FeatureCard
                      title={title}
                      description={description}
                      category={tag}
                      icon={<Icon aria-hidden />}
                      href={href}
                      index={i + 1}
                      badge={status}
                      tone={tone}
                    />
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* ====================================================== EM NÚMEROS */}
        <Section id="numeros" tone="muted" edgeTop="wave">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ EM NÚMEROS"
                title="Quem usa,"
                highlight="e como chega."
                highlightTone="secondary"
                description="O desempenho da plataforma no site e na busca do Google. A maior parte vem do Brasil, durante a temporada BIOGLOW."
              />
            </Reveal>

            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <li>
                <Reveal className="h-full">
                  <StatCard
                    label="Visitantes únicos"
                    value={nf.format(audience.visitors.value)}
                    delta={audience.visitors.delta}
                    deltaLabel="vs. período anterior"
                    icon={<Users aria-hidden />}
                    tone="primary"
                    className="h-full"
                  />
                </Reveal>
              </li>
              <li>
                <Reveal delay={60} className="h-full">
                  <StatCard
                    label="Visualizações de página"
                    value={nf.format(audience.pageViews.value)}
                    delta={audience.pageViews.delta}
                    deltaLabel="vs. período anterior"
                    icon={<BarChart3 aria-hidden />}
                    tone="secondary"
                    className="h-full"
                  />
                </Reveal>
              </li>
              <li>
                <Reveal delay={120} className="h-full">
                  <StatCard
                    label="Cliques vindos do Google"
                    value={nf.format(search.clicks)}
                    icon={<Search aria-hidden />}
                    tone="accent"
                    className="h-full"
                  />
                </Reveal>
              </li>
              <li>
                <Reveal delay={180} className="h-full">
                  <StatCard
                    label="Visitantes no Brasil"
                    value={`${audience.brazilShare}%`}
                    icon={<Globe2 aria-hidden />}
                    tone="primary"
                    className="h-full"
                  />
                </Reveal>
              </li>
            </ul>

            <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr] [&>*]:min-w-0">
              <Reveal>
                <Card corner className="h-full border border-base-300">
                  <p className="stage-kicker text-base-content/50">/ PÁGINAS MAIS VISITADAS</p>
                  <p className="mt-1 text-sm text-base-content/60">Visitantes únicos por página.</p>
                  <ol className="mt-6 space-y-3">
                    {topPages.map(({ path, label, visitors }: { path: string; label: string; visitors: number }) => (
                      <li key={path}>
                        <a
                          href={path}
                          title={`${label}: ${nf.format(visitors)} visitantes`}
                          className="group grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[minmax(0,13rem)_1fr_auto]"
                        >
                          <span className="truncate font-semibold group-hover:text-primary">{label}</span>
                          <span className="h-3 rounded-r-[4px] bg-base-200" aria-hidden>
                            <span
                              className="block h-full rounded-r-[4px] bg-primary transition-opacity group-hover:opacity-80"
                              style={{ width: `${(visitors / maxPage) * 100}%` }}
                            />
                          </span>
                          <span className="w-10 text-right font-mono text-xs tabular-nums text-base-content/70">{nf.format(visitors)}</span>
                        </a>
                      </li>
                    ))}
                  </ol>
                </Card>
              </Reveal>

              <Reveal delay={100}>
                <Card corner className="flex h-full flex-col border border-base-300">
                  <p className="stage-kicker text-base-content/50">/ CLIQUES NO GOOGLE POR MÊS</p>
                  <p className="mt-1 text-sm text-base-content/60">De {search.range}, com {nf.format(search.impressions)} aparições na busca.</p>
                  <ol className="mt-6 flex h-40 items-end gap-4" aria-label="Cliques vindos do Google por mês">
                    {search.monthly.map(({ month, clicks, partial }) => (
                      <li key={month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${month}: ${nf.format(clicks)} cliques${partial ? ` (${partial})` : ""}`}>
                        <span className="font-mono text-xs tabular-nums text-base-content/70">{nf.format(clicks)}</span>
                        <span
                          aria-hidden
                          className={`w-full max-w-12 rounded-t-[4px] bg-secondary ${partial ? "opacity-45" : ""}`}
                          style={{ height: `${Math.max(3, (clicks / maxMonth) * 100)}%` }}
                        />
                        <span className="font-mono text-xs text-base-content/55">
                          {month}
                          {partial ? "*" : ""}
                        </span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-3 font-mono text-[11px] text-base-content/45">* mês incompleto</p>
                  <p className="mt-6 text-sm leading-6 text-base-content/65">
                    Fora o nome do site, as buscas que mais trazem gente são{" "}
                    {search.topQueries.map((q, i) => (
                      <span key={q}>
                        <Code>{q}</Code>
                        {i < search.topQueries.length - 2 ? ", " : i === search.topQueries.length - 2 ? " e " : "."}
                      </span>
                    ))}
                  </p>
                </Card>
              </Reveal>
            </div>

            <Reveal delay={100}>
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <div>
                  <p className="stage-kicker flex items-center gap-2 text-base-content/50">
                    <MousePointerClick size={13} aria-hidden /> DE ONDE CHEGAM
                  </p>
                  <ul className="mt-3 space-y-2">
                    {referrers.map(({ label, visitors }) => (
                      <li key={label} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3 text-sm" title={`${label}: ${nf.format(visitors)} visitantes`}>
                        <span className="font-semibold">{label}</span>
                        <span className="h-2 rounded-r-[4px] bg-base-300/60" aria-hidden>
                          <span className="block h-full rounded-r-[4px] bg-secondary" style={{ width: `${Math.max(1, (visitors / maxRef) * 100)}%` }} />
                        </span>
                        <span className="w-10 text-right font-mono text-xs tabular-nums text-base-content/70">{nf.format(visitors)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="stage-kicker text-base-content/50">APARELHOS</p>
                  <ul className="mt-3 space-y-2">
                    {audience.devices.map(({ label, share }) => (
                      <li key={label} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3 text-sm" title={`${label}: ${share}% dos visitantes`}>
                        <span className="font-semibold">{label}</span>
                        <span className="h-2 rounded-r-[4px] bg-base-300/60" aria-hidden>
                          <span className="block h-full rounded-r-[4px] bg-primary" style={{ width: `${Math.max(1, share)}%` }} />
                        </span>
                        <span className="w-10 text-right font-mono text-xs tabular-nums text-base-content/70">{share}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="mt-8 font-mono text-[11px] text-base-content/45">
                Audiência do painel de analytics do site (taxa de rejeição de {audience.bounceRate}%) e busca do Google Search Console. Números de {snapshot.date}.
              </p>
            </Reveal>
          </div>
        </Section>

        {/* ================================================ DA TEMPORADA AO LEGADO */}
        <Section>
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <MediaText image={asset("/images/home/banner_stagebook.png")} alt="Página do Engrena com blocos e propriedades" frame="card" ratio="16/9" reverse>
                <ToneLabel tone="secondary">NOVO NA {VERSION.toUpperCase()}</ToneLabel>
                <h3 className="stage-display mt-2 text-3xl leading-tight sm:text-4xl">
                  Da temporada <Highlight variant="block" tone="secondary">ao legado.</Highlight>
                </h3>
                <p className="mt-4 text-base leading-7 text-base-content/70 sm:text-lg">
                  A equipe agora guarda o que viveu: o que foi feito em cada dia, as metas que fecharam e as competições que
                  viraram história.
                </p>
                <p className="mt-3 text-sm leading-6 text-base-content/60">
                  No Engrena, <Kbd>Ctrl</Kbd> + <Kbd>K</Kbd> (ou <Kbd>⌘</Kbd> + <Kbd>K</Kbd>) abre a paleta de comandos para
                  inserir blocos, pular para um título ou buscar em todas as páginas.
                </p>
              </MediaText>
            </Reveal>
            <Reveal delay={100} className="mt-14">
              <IconList items={seasonFlow} columns={2} />
            </Reveal>
          </div>
        </Section>

        {/* ===================================================== FILOSOFIA */}
        <Section>
          <div className="relative mx-auto max-w-6xl">
            <Reveal effect="pop">
              <Card
                  tone="primary"
                  featured
                  padded={false}
                  className="stage-grid-on-color grid gap-10 overflow-hidden p-8 pt-14 sm:p-12 lg:grid-cols-[1.15fr_1fr] lg:items-center"
                >
                  <Gear size={240} color="var(--color-primary-content)" motion="spin" className="pointer-events-none absolute -right-24 -top-24 opacity-10" />
                  <div className="relative">
                    <p className="stage-kicker text-primary-content/70">/ POR QUE EXISTE</p>
                    <Quote size={36} className="mt-6 text-accent" aria-hidden />
                    <blockquote className="stage-display mt-3 text-4xl leading-[1.05] sm:text-5xl">
                      Cada funcionalidade existe porque, em algum momento, ela{" "}
                      <Highlight variant="block" tone="accent">fez falta.</Highlight>
                    </blockquote>
                    <p className="mt-6 max-w-xl text-primary-content/80">
                      Primeiro vem o problema. Depois, a tecnologia. É assim que o RoboStage decide o que construir.
                    </p>
                    <ol className="mt-8 flex flex-wrap items-center gap-2" aria-label="Como uma ferramenta nasce">
                      {["problema", "conversa", "protótipo", "ferramenta"].map((step, i, all) => (
                        <li key={step} className="inline-flex items-center gap-2">
                          <StickerTag tone={i === all.length - 1 ? "accent" : "paper"} size="sm" rotate={i % 2 ? 2 : -2}>
                            {step}
                          </StickerTag>
                          {i < all.length - 1 && <ArrowRight size={14} className="text-primary-content/50" aria-hidden />}
                        </li>
                      ))}
                    </ol>
                  </div>
                  <ol className="relative grid gap-4">
                    {principles.map(({ icon, title, text, tone }, i) => (
                      <li
                        key={title}
                        className={`stage-noise stage-corner stage-shadow stage-press flex gap-4 bg-base-100 p-5 text-base-content ${i % 2 ? "lg:rotate-1" : "lg:-rotate-1"}`}
                      >
                        <IconTile icon={icon} tone={tone} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="font-black tracking-tight">{title}</span>
                            <span className="font-mono text-xs text-base-content/35">{String(i + 1).padStart(2, "0")}</span>
                          </span>
                          <span className="mt-1 block text-sm leading-6 text-base-content/65">{text}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </Card>
            </Reveal>
          </div>
        </Section>

        {/* =================================================== QUEM CONSTRÓI */}
        <Section tone="muted" edgeTop="gear">
          <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
            <Reveal>
              <SectionTitle kicker="/ QUEM CONSTRÓI" title="Feito por alguém que" highlight="também está na arena." highlightTone="secondary">
                <div className="mt-6 max-w-2xl space-y-4 text-base leading-7 text-base-content/65 sm:text-lg">
                  <p>
                    O RoboStage é desenvolvido por <strong className="text-base-content">Matheus Gabriel</strong>, mentor de robótica
                    e desenvolvedor de software.
                  </p>
                  <p>
                    A vivência em equipes e competições pesa em cada decisão: a ferramenta precisa fazer sentido para quem a usa no
                    meio da temporada, não só no papel.
                  </p>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                  <ButtonLink href="https://github.com/ohthias" {...extProps("https://github.com/ohthias")} tone="ink" iconLeft={<Github size={18} aria-hidden />}>
                    GitHub
                  </ButtonLink>
                  <ButtonLink
                    href="https://www.linkedin.com/in/mathgab/"
                    {...extProps("https://www.linkedin.com/in/mathgab/")}
                    tone="outline"
                    iconLeft={<Linkedin size={18} aria-hidden />}
                    iconRight={<ArrowUpRight size={15} aria-hidden />}
                  >
                    LinkedIn
                  </ButtonLink>
                </div>
              </SectionTitle>
            </Reveal>

            <Reveal delay={100} effect="pop">
              <div className="relative">
                <Parallax speed={0.15} className="absolute -right-5 -top-8 z-10">
                  <Mascot size={70} motion="wiggle" rotate={10} />
                </Parallax>
                <Card featured padded={false} className="overflow-hidden">
                  <div className="flex items-center gap-4 border-b border-base-300 px-5 py-5">
                    <TeamAvatar name="Matheus Gabriel" size={56} tone="ink" />
                    <span className="min-w-0">
                      <span className="block font-bold">Matheus Gabriel</span>
                      <span className="block truncate font-mono text-xs text-base-content/50">@ohthias · criador</span>
                    </span>
                    <StickerTag tone="accent" size="sm" rotate={-4} className="ml-auto">mentor</StickerTag>
                  </div>
                  <ul className="divide-y divide-base-300">
                    {builder.map(({ icon, title, text, tone }) => (
                      <li key={title} className="flex items-center gap-4 px-5 py-4">
                        <IconTile icon={icon} tone={tone} size="sm" />
                        <span className="min-w-0">
                          <span className="block font-semibold">{title}</span>
                          <span className="block text-sm text-base-content/55">{text}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </Reveal>
          </div>
        </Section>

        {/* ===================================================== COMUNIDADE */}
        <Section>
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ CONSTRUÍDO COM A COMUNIDADE"
                title="O próximo capítulo pode ser"
                highlight="a sua ideia."
                description="Muitas funcionalidades nasceram de sugestões, conversas e experiências de equipes. Escolha por onde entrar."
              />
            </Reveal>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {community.map(({ icon, title, text, href, tone }, i) => (
                <li key={title}>
                  <Reveal delay={i * 60} className="h-full">
                    <LinkCard href={href} cardClassName="p-5">
                      <IconTile icon={icon} tone={tone} size="sm" />
                      <h3 className="mt-4 font-bold">{title}</h3>
                      <p className="mt-1.5 flex-1 text-sm leading-6 text-base-content/60">{text}</p>
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-base-content/70 group-hover:text-primary">
                        Acessar
                        <LinkArrow href={href} size={14} />
                      </span>
                    </LinkCard>
                  </Reveal>
                </li>
              ))}
            </ul>
            <Reveal delay={200}>
              <p className="mt-8 text-sm text-base-content/60">
                Quer mexer no visual? Os componentes do site ficam em <Code>@robostage/stageui</Code>, a Stage UI. Clone o repositório
                e rode <Code>npm run dev</Code>.
              </p>
            </Reveal>
          </div>
        </Section>

        {/* ============================================================ FAQ */}
        <Section tone="muted" edgeTop="scallop">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.4fr] [&>*]:min-w-0">
            <Reveal>
              <div className="lg:sticky lg:top-28">
                <SectionTitle kicker="/ DÚVIDAS" title="Sobre o" highlight="projeto." />
                <ButtonLink
                  href="/help"
                  tone="ghost"
                  shape="rounded"
                  iconLeft={<LifeBuoy size={18} className="text-success" aria-hidden />}
                  iconRight={<ArrowRight size={15} aria-hidden />}
                  className="mt-8 -ml-4"
                >
                  Mais respostas na central de ajuda
                </ButtonLink>
                <p className={`mt-3 font-mono text-xs ${toneText.accent}`}>Plataforma independente, sem vínculo oficial com FIRST ou OBR.</p>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <Accordion defaultOpen={0} items={faq.map(({ q, a }) => ({ title: q, content: <p>{a}</p> }))} />
            </Reveal>
          </div>
        </Section>

        <PublicCta
          kicker="COMECE AGORA"
          icon={Rocket}
          title="Sua jornada na robótica começa aqui."
          text="Explore as ferramentas, acompanhe a evolução do projeto e ajude a construir um ecossistema feito para quem vive a robótica."
          actions={[
            { label: "Explorar RoboStage", href: "/fll", variant: "accent" },
            { label: "Ver no GitHub", href: REPO, variant: "ghost" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
import type { Metadata } from "next";
import packageJson from "../../../package.json";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  BrainCircuit,
  Clock,
  Code,
  Code2,
  Cuboid,
  FlaskConical,
  Github,
  HeartHandshake,
  LifeBuoy,
  Lightbulb,
  Linkedin,
  MessageSquare,
  NotebookPen,
  Quote,
  Radio,
  Rocket,
  Sparkles,
  Target,
  Trophy,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import {
  Accordion,
  ButtonLink,
  Card,
  FeatureCard,
  Highlight,
  Mascot,
  Reveal,
  Section,
  SectionTitle,
  Squiggle,
  Starburst,
  StickerTag,
  TeamAvatar,
  toneText,
  type Tone,
} from "@/components/stage";
import { IconTile, LinkArrow, LinkCard, PublicCta, ToneLabel, extProps } from "@/features/institutional/components/public/PublicKit";

export const metadata: Metadata = {
  title: "Sobre",
  description:
    "O RoboStage é um ecossistema gratuito e aberto para equipes de robótica: planejamento, testes, documentação, avaliação e eventos em um só lugar.",
};

const REPO = "https://github.com/ohthias/roboStage";
const VERSION = `v${packageJson.version}`;

/* ================================================================ DADOS */

const facts: { label: string; value: string }[] = [
  { label: "versão", value: VERSION },
  { label: "competições", value: "FLL · OBR" },
  { label: "licença", value: "MIT" },
  { label: "preço", value: "gratuito" },
];

const journey = ["planejar", "estratégia", "documentar", "testar", "analisar", "competir"];

const timeline: { icon: LucideIcon; tag: string; title: string; text: string; tone: Tone }[] = [
  {
    icon: Radio,
    tag: "O COMEÇO",
    title: "ShowLive",
    text: "A primeira solução: um hub para organizar e transmitir microeventos da FIRST LEGO League.",
    tone: "primary",
  },
  {
    icon: Boxes,
    tag: "VIRADA",
    title: "Um ecossistema",
    text: "O foco deixou de ser só o dia do evento e passou a acompanhar planejamento, testes e inovação.",
    tone: "secondary",
  },
  {
    icon: BrainCircuit,
    tag: "ESPECIALIZAÇÃO",
    title: "Ferramentas dedicadas",
    text: "Surgiram módulos para estratégia, avaliação, documentação e análise de desempenho.",
    tone: "accent",
  },
  {
    icon: Rocket,
    tag: VERSION.toUpperCase(),
    title: "FLL, OBR e FTC",
    text: "O ecossistema agora atende a todas as competições de robótica educacional, com foco em FLL e OBR.",
    tone: "primary",
  },
];

type ToolItem = {
  icon: LucideIcon;
  tag: string;
  title: string;
  description: string;
  href: string;
  tone: Tone;
  status?: string;
};

const tools: ToolItem[] = [
  {
    icon: Trophy,
    tag: "PONTUAÇÃO",
    title: "Pontuador",
    description: "Simule missões ou rodadas completas com cronômetro, temporada por temporada.",
    href: "/fll/score",
    tone: "primary",
  },
  {
    icon: Cuboid,
    tag: "ESTRATÉGIA",
    title: "QuickBrick Studio",
    description: "Trajetórias no tapete, matrizes SWOT e de risco e o caderno do robô.",
    href: "/fll/quickbrick",
    tone: "secondary",
  },
  {
    icon: FlaskConical,
    tag: "TESTES",
    title: "LabTest",
    description: "Registre execuções e compare versões do robô com dados, não com achismo.",
    href: "/labtest",
    tone: "accent",
  },
  {
    icon: NotebookPen,
    tag: "PROCESSO",
    title: "Stagebook",
    description: "Ideias, projetos e tarefas da equipe virando conhecimento que fica.",
    href: "/stagebook",
    tone: "primary",
  },
  {
    icon: MessageSquare,
    tag: "AVALIAÇÃO",
    title: "Recall",
    description: "Treine a sala de avaliação com perguntas cronometradas.",
    href: "/fll/recall",
    tone: "secondary",
  },
  {
    icon: Clock,
    tag: "TEMPO",
    title: "Timers",
    description: "Round do Robô, Sala de Avaliação e timer livre com alertas.",
    href: "/fll/timers",
    tone: "accent",
  },
  {
    icon: Code,
    tag: "TELEMETRIA",
    title: "Anatix",
    description: "Sensores, estados e tempos do robô da OBR enquanto ele roda.",
    href: "/anatix",
    tone: "primary",
  },
  {
    icon: Radio,
    tag: "EVENTOS",
    title: "ShowLive",
    description: "Ranking no telão em tempo real para torneios e microeventos.",
    href: "/showlive",
    tone: "secondary",
  },
];

const principles: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Target, title: "Problema primeiro", text: "Nenhuma ferramenta nasce antes da necessidade real de uma equipe." },
  { icon: Users, title: "Feito com a comunidade", text: "Sugestões, testes e conversas guiam cada nova versão." },
  { icon: Sparkles, title: "Menos burocracia", text: "Processos manuais viram fluxos simples. Sobra tempo para criar." },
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
    a: "Sim. Criar a conta é grátis, e várias ferramentas, como o pontuador, os timers e o Recall, abrem direto pelo site.",
  },
  {
    q: "O RoboStage é oficial da FIRST ou da OBR?",
    a: "Não. É uma plataforma independente, criada por quem participa das competições. As regras oficiais sempre valem acima de qualquer ferramenta.",
  },
  {
    q: "Quais competições são atendidas?",
    a: "Hoje, FIRST LEGO League (incluindo a Future Edition) e OBR. A FTC e outras modalidades estão nos planos.",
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
      <main className="overflow-x-clip bg-base-100 text-base-content">
        <PageHero
          kicker="SOBRE O ROBOSTAGE"
          title="Sobre"
          highlight="construído por quem vive a robótica."
          description="O RoboStage nasceu dentro de uma equipe de robótica e virou um ecossistema aberto que acompanha toda a temporada, do primeiro planejamento ao dia da competição."
          burst={VERSION}
          actions={
            <>
              <ButtonLink href="#historia" size="lg" iconRight={<ArrowDown size={20} aria-hidden />}>
                Conhecer a história
              </ButtonLink>
              <ButtonLink href="/fll" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowRight size={18} aria-hidden />}>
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
                <span className="opacity-60">feito</span> para equipes <span className="text-accent">·</span>{" "}
                <span className="opacity-60">construído</span> com a comunidade
              </div>
            </>
          }
        />

        {/* ========================================================= ORIGEM */}
        <Section id="historia" tone="muted" edgeTop="torn">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0">
            <Reveal>
              <div className="lg:sticky lg:top-28">
                <SectionTitle kicker="/ DE ONDE VEIO" title="Antes da plataforma," highlight="um problema." highlightTone="secondary" />
                <Squiggle size={120} tone="primary" className="mt-8 hidden lg:block" />
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="space-y-6 text-base leading-8 text-base-content/70 sm:text-lg">
                <p>
                  O <strong className="text-base-content">RoboStage</strong> não nasceu como ideia de mercado. Nasceu dentro de uma
                  equipe, como resposta a problemas reais de uma temporada.
                </p>
                <p>
                  Informações espalhadas. Estratégias difíceis de acompanhar. Resultados de teste que se perdiam entre cadernos e
                  planilhas. A tecnologia entrou como uma forma simples de colocar ordem nisso.
                </p>
                <p>
                  Com o tempo, ficou claro: equipes não precisavam só de uma ferramenta para o dia da competição. Precisavam de um
                  lugar que acompanhasse{" "}
                  <span className="font-bold">
                    <Highlight variant="block">a jornada toda.</Highlight>
                  </span>
                </p>
              </div>
            </Reveal>
          </div>
        </Section>

        {/* ======================================================= EVOLUÇÃO */}
        <Section>
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ NOSSA EVOLUÇÃO"
                title="Uma ideia que"
                highlight="continuou crescendo."
                description="Cada nova ferramenta surgiu de uma necessidade diferente da comunidade."
              />
            </Reveal>
            <div className="relative mt-14">
              <div aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[2.9rem] hidden border-t-2 border-dashed border-base-300 lg:block" />
              <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {timeline.map(({ icon, tag, title, text, tone }, i) => {
                  const last = i === timeline.length - 1;
                  return (
                    <li key={title} className="relative">
                      {last && (
                        <Starburst size={58} tone="accent" rotate={14} className="absolute -right-3 -top-5 z-20 text-[10px]">
                          hoje
                        </Starburst>
                      )}
                      <Reveal delay={i * 60} className="h-full">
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
              <Reveal delay={200}>
                <LinkCard href="/changelog" dashed className="mt-6" cardClassName="flex-row items-center justify-between gap-4 bg-transparent px-6 py-4 hover:text-primary">
                  <span className="font-semibold">O próximo capítulo está sendo escrito agora.</span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs">
                    changelog <ArrowRight size={14} aria-hidden />
                  </span>
                </LinkCard>
              </Reveal>
            </div>
          </div>
        </Section>

        {/* ===================================================== ECOSSISTEMA */}
        <Section tone="muted" edgeTop="wave">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionTitle
                  kicker="/ O ECOSSISTEMA"
                  title="Uma temporada."
                  highlight="Várias necessidades."
                  highlightTone="accent"
                  description="Ferramentas para cada momento da temporada, conectando estratégia, testes, documentação, avaliação e competição."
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
                      tone={tone === "secondary" ? "secondary" : tone === "accent" ? "accent" : "primary"}
                    />
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* ===================================================== FILOSOFIA */}
        <Section>
          <div className="relative mx-auto max-w-6xl">
            <Reveal effect="pop">
              <Card tone="primary" featured padded={false} className="grid gap-10 overflow-hidden p-8 sm:p-12 lg:grid-cols-[1.2fr_1fr] lg:items-center">
                <div aria-hidden className="absolute -right-16 -top-16 size-56 rounded-full border-[28px] border-primary-content/10" />
                <div aria-hidden className="absolute inset-0 bg-[radial-gradient(currentColor_1px,transparent_1px)] bg-[size:22px_22px] opacity-[0.06]" />
                <div className="relative">
                  <p className="stage-kicker text-primary-content/70">/ POR QUE EXISTE</p>
                  <Quote size={36} className="mt-6 text-accent" aria-hidden />
                  <blockquote className="stage-display mt-3 text-3xl leading-tight sm:text-4xl">
                    Cada funcionalidade existe porque, em algum momento, ela fez falta.
                  </blockquote>
                  <p className="mt-5 max-w-xl text-primary-content/80">
                    Primeiro vem o problema. Depois, a tecnologia. É assim que o RoboStage decide o que construir.
                  </p>
                </div>
                <ul className="relative grid gap-3">
                  {principles.map(({ icon: Icon, title, text }) => (
                    <li key={title} className="flex gap-4 rounded-tl-2xl rounded-br-2xl bg-primary-content/10 p-5">
                      <span className="stage-noise grid size-10 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-primary-content text-primary">
                        <Icon size={18} aria-hidden />
                      </span>
                      <span>
                        <span className="block font-bold">{title}</span>
                        <span className="mt-1 block text-sm leading-6 text-primary-content/75">{text}</span>
                      </span>
                    </li>
                  ))}
                </ul>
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
                <Mascot size={70} motion="wiggle" rotate={10} className="absolute -right-5 -top-8 z-10" />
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

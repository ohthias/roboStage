import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Globe2,
  Lightbulb,
  MapPin,
  Megaphone,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";

import Link from "@/components/stage/core/StageLink";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import {
  ButtonLink,
  Card,
  Chip,
  Gear,
  IconList,
  Reveal,
  Section,
  SectionTitle,
  Starburst,
  StickerTag,
  cn,
  toneText,
} from "@/components/stage";
import ObrChart from "@/features/institutional/components/roboticar/ObrChart";
import InitiativesExplorer from "@/features/institutional/components/roboticar/InitiativesExplorer";
import { FeaturedProjects } from "@/features/institutional/components/roboticar/FeaturedProjects";
import { RoboticarMark } from "@/features/institutional/components/roboticar/RoboticarMark";
import "@/features/institutional/components/roboticar/roboticar.css";
import { PublicCta, extProps } from "@/features/institutional/components/public/PublicKit";
import {
  brazilStats,
  initiatives,
  sources,
  worldStats,
  SUGGEST_URL,
  type Stat,
} from "@/features/institutional/lib/roboticar";

export const metadata: Metadata = {
  title: "Roboticar",
  description:
    "Projetos de equipes do Brasil e do mundo que ajudam outras equipes, e os números da robótica educacional brasileira: OBR, FIRST, MNR, CBR, RoboCup e mais.",
};

const sourceIndex = Object.fromEntries(sources.map((s, i) => [s.id, i + 1]));

function SourceRef({ id, onDark }: { id: string; onDark?: boolean }) {
  const n = sourceIndex[id];
  return (
    <a
      href={`#fonte-${n}`}
      className={cn(
        "ml-1 align-super font-mono text-[10px] no-underline",
        onDark ? "opacity-60 hover:opacity-100" : "text-base-content/45 hover:text-primary",
      )}
      aria-label={`Fonte ${n}`}
    >
      [{n}]
    </a>
  );
}

const ringHover = {
  primary: "group-hover:border-primary/30",
  secondary: "group-hover:border-secondary/30",
  accent: "group-hover:border-accent/50",
} as const;

function StatCard({ stat, index }: { stat: Stat; index: number }) {
  return (
    <Card corner interactive className="flex h-full flex-col overflow-hidden border border-base-300">
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -right-10 -top-10 size-28 rounded-full border border-base-300 transition-transform duration-500 group-hover:scale-125",
          ringHover[stat.tone],
        )}
      />
      <span className="relative font-mono text-xs text-base-content/35">/{String(index + 1).padStart(2, "0")}</span>
      <p className="stage-display relative mt-4">
        <span className="text-4xl tabular-nums">{stat.value}</span>
        {stat.unit && <span className="ml-1.5 text-lg text-base-content/70">{stat.unit}</span>}
      </p>
      <p className={cn("relative mt-1 text-sm font-bold", toneText[stat.tone])}>{stat.label}</p>
      <p className="relative mt-3 flex-1 text-sm leading-6 text-base-content/60">
        {stat.detail}
        <SourceRef id={stat.source} />
      </p>
    </Card>
  );
}

const brasilCount = initiatives.filter((i) => i.region === "brasil").length;
const mundoCount = initiatives.length - brasilCount;

export default function RoboticarPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip">
        {/* =============================================================== HERO */}
        <PageHero
          kicker="COMUNIDADE · PROJETOS · DADOS"
          title="Roboticar"
          lead="Robótica se faz"
          highlight="em rede."
          description="Projetos de equipes do Brasil e do mundo que ajudam outras equipes a aprender, treinar e competir. E os números que mostram o tamanho da robótica educacional brasileira."
          actions={
            <>
              <ButtonLink href="#projetos" size="lg" iconLeft={<Lightbulb size={20} aria-hidden />}>
                Ver os projetos
              </ButtonLink>
              <ButtonLink
                href={SUGGEST_URL}
                {...extProps(SUGGEST_URL)}
                tone="ghost"
                size="lg"
                shape="rounded"
                iconLeft={<Megaphone size={18} aria-hidden />}
                iconRight={<ArrowUpRight size={16} aria-hidden />}
              >
                Divulgar meu projeto
              </ButtonLink>
            </>
          }
          footer={
            <>
              <Chip icon={<Lightbulb size={11} aria-hidden />}>{initiatives.length} projetos</Chip>
              <Chip icon={<MapPin size={11} aria-hidden />}>{brasilCount} do Brasil</Chip>
              <Chip icon={<Globe2 size={11} aria-hidden />}>{mundoCount} do mundo</Chip>
              <Chip soon>
                <a href="#dados" className="hover:underline">
                  Ver os dados
                </a>
              </Chip>
            </>
          }
          asideFrame={false}
          aside={
            <div className="relative mx-auto grid aspect-square w-full max-w-[17rem] place-items-center sm:max-w-[26rem]">
              <span aria-hidden className="stage-dots absolute inset-[6%] rounded-full opacity-50" />
              <RoboticarMark animated size={360} className="relative h-auto w-[86%]" />
              <StickerTag tone="accent" rotate={-6} className="absolute bottom-[8%] left-[2%]">
                {initiatives.length} projetos na rede
              </StickerTag>
            </div>
          }
        />

        {/* ===================================================== FEITO NO BRASIL */}
        <Section tone="muted" edgeTop="torn">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ FEITO NO BRASIL"
                title="Projetos que"
                highlight="fazem a rede."
                description="Equipes brasileiras que transformaram o que aprenderam em algo que outras equipes podem usar: um programa social, um guia em português e um glossário em Libras."
              />
            </Reveal>
            <div className="mt-12">
              <FeaturedProjects />
            </div>
          </div>
        </Section>

        {/* ======================================================== INICIATIVAS */}
        <Section id="projetos" className="scroll-mt-20">
          <span id="iniciativas" aria-hidden className="block scroll-mt-20" />
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionTitle
                  kicker="/ TODOS OS PROJETOS"
                  title="Quem está construindo"
                  highlight="junto."
                  description="Sites, ferramentas, guias e comunidades criados por equipes e organizações. Busque pelo que sua equipe precisa; todos os links abrem o site original."
                />
                <ButtonLink
                  href={SUGGEST_URL}
                  {...extProps(SUGGEST_URL)}
                  tone="outline"
                  iconLeft={<Megaphone size={16} aria-hidden />}
                  iconRight={<ArrowUpRight size={15} aria-hidden />}
                >
                  Sugerir projeto
                </ButtonLink>
              </div>
            </Reveal>

            <Reveal delay={80}>
              <div className="mt-12">
                <InitiativesExplorer />
              </div>
            </Reveal>
          </div>
        </Section>

        {/* ========================================================= DIVULGUE */}
        <section className="px-6 pb-24">
          <Reveal effect="pop">
            <div className="relative mx-auto max-w-6xl">
              <Starburst size={80} tone="accent" rotate={12} motion="wiggle" className="absolute -right-3 -top-8 z-10 text-[11px]">
                você!
              </Starburst>
              <Card corner padded={false} className="grid gap-8 overflow-hidden border border-base-300 bg-base-200/60 px-8 py-12 sm:px-12 md:grid-cols-[1.3fr_1fr] md:items-center">
                <div aria-hidden="true" className="absolute -right-16 -top-16 size-48 rounded-full border border-secondary/20" />
                <div className="relative">
                  <p className="stage-kicker text-base-content/45">/ SUA EQUIPE AQUI</p>
                  <h2 className="stage-display mt-3 text-2xl sm:text-4xl">
                    Sua equipe criou algo que{" "}
                    <span className="stage-noise inline-block -rotate-1 bg-primary px-2 italic text-primary-content">ajuda outras?</span>
                  </h2>
                  <p className="mt-5 max-w-xl text-base leading-7 text-base-content/65">
                    Um site, um simulador, um guia, um canal ou um projeto de inovação aberto. Mande o link e uma descrição curta: o projeto
                    entra na rede do Roboticar.
                  </p>
                </div>
                <ol className="relative space-y-3 text-sm">
                  {["Abra uma sugestão no GitHub do RoboStage", "Conte o nome, o link e quem criou", "Diga para quais competições serve"].map((t, i) => (
                    <li key={t} className="stage-paper flex items-center gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 px-4 py-3">
                      <StickerTag tone="primary" size="sm" shadow={false}>{String(i + 1).padStart(2, "0")}</StickerTag>
                      <span className="text-base-content/75">{t}</span>
                    </li>
                  ))}
                  <li>
                    <ButtonLink href={SUGGEST_URL} {...extProps(SUGGEST_URL)} iconLeft={<Megaphone size={18} aria-hidden />} className="mt-2 w-full">
                      Divulgar meu projeto
                    </ButtonLink>
                  </li>
                </ol>
              </Card>
            </div>
          </Reveal>
        </section>

        {/* ============================================================ SÍMBOLO */}
        <section aria-labelledby="simbolo-titulo" className="px-6 pb-24">
          <div className="mx-auto grid max-w-6xl items-center gap-10 rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 p-8 sm:p-12 md:grid-cols-[auto_1fr]">
            <RoboticarMark size={180} className="mx-auto" />
            <div>
              <h2 id="simbolo-titulo" className="stage-display mt-3 text-2xl sm:text-3xl">
                Uma engrenagem feita de rede.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-base-content/70">
                Da mesma família do <Link href="/every-stage-matters" className="font-semibold underline underline-offset-4 hover:text-primary">Every Stage Matters</Link> e do{" "}
                <Link href="/faz-parte" className="font-semibold underline underline-offset-4 hover:text-primary">Faz Parte</Link>: traço fino, pontos e círculos.
              </p>
              <dl className="mt-6 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                {[
                  ["A engrenagem", "é a robótica."],
                  ["Os nós nos dentes", "são equipes e projetos, nenhum igual ao outro."],
                  ["As cordas", "ligam cada nó a outro do lado oposto: a rede atravessa tudo."],
                  ["O centro", "é o Roboticar, o ponto de encontro. O nó aceso é o próximo projeto."],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <dt className="shrink-0 font-bold">{k}</dt>
                    <dd className="text-base-content/70">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {/* ============================================================== DADOS */}
        <Section id="dados" tone="muted" edgeTop="torn" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ A REDE EM NÚMEROS"
                title="Os números de um país que"
                highlight="compete e cria."
                description="Olimpíadas, torneios, mostras científicas e indústria: um retrato da robótica brasileira a partir de dados oficiais e reportagens."
              />
            </Reveal>

            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {brazilStats.map((s, i) => (
                <Reveal key={s.label} delay={(i % 4) * 60} className="h-full">
                  <StatCard stat={s} index={i} />
                </Reveal>
              ))}
            </div>
          </div>
        </Section>

        {/* ================================================================ OBR */}
        <Section>
          <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[0.9fr_1.2fr] [&>*]:min-w-0">
            <Reveal>
              <SectionTitle kicker="/ OLIMPÍADA BRASILEIRA DE ROBÓTICA" title="Dezessete edições," highlight="uma curva." highlightTone="secondary" />
              <IconList
                columns={1}
                className="mt-8 gap-y-5"
                items={[
                  {
                    icon: <TrendingUp aria-hidden />,
                    tone: "secondary",
                    title: "Recorde em 2019",
                    text: (
                      <>
                        204.952 inscrições, mais de 31 vezes a primeira edição.
                        <SourceRef id="obr-invista" />
                      </>
                    ),
                  },
                  {
                    icon: <TrendingDown aria-hidden />,
                    tone: "primary",
                    title: "Pandemia",
                    text: (
                      <>
                        Em 2020 a etapa nacional foi virtual e as inscrições caíram cerca de 39%, para 125.527.
                        <SourceRef id="obr-invista" />
                      </>
                    ),
                  },
                  {
                    icon: <Trophy aria-hidden />,
                    tone: "accent",
                    title: "Retomada",
                    text: (
                      <>
                        Em 2023 foram 198.297 inscrições, cerca de 97% do recorde, com nacional em Salvador.
                        <SourceRef id="obr-invista" />
                      </>
                    ),
                  },
                ]}
              />
              <p className="mt-8 text-xs leading-5 text-base-content/50">
                A organização publica a série completa até 2023. Os valores de 2007 e 2008 são aproximados.
              </p>
              <ButtonLink href="/obr" tone="ghost" shape="rounded" iconRight={<ArrowRight size={16} aria-hidden />} className="-ml-4 mt-6">
                Ferramentas do RoboStage para a OBR
              </ButtonLink>
            </Reveal>

            <Reveal delay={100} effect="pop">
              <ObrChart />
            </Reveal>
          </div>
        </Section>

        {/* ============================================================== MUNDO */}
        <Section tone="secondary" edgeTop="wave" edgeBottom="wave" className="isolate overflow-x-clip" innerClassName="relative overflow-hidden">
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(currentColor_1px,transparent_1px)] bg-[size:22px_22px] opacity-[0.08]" />
          <Gear size={240} tone="accent" shadow={false} motion="spin" className="pointer-events-none absolute -right-24 -top-24 hidden opacity-90 sm:block" />
          <div className="relative mx-auto max-w-6xl">
            <Reveal>
              <p className="stage-kicker opacity-60">/ O BRASIL NO MUNDO</p>
              <h2 className="stage-display mt-3 max-w-3xl text-3xl sm:text-5xl">
                Uma comunidade global, com{" "}
                <span className="stage-noise mt-2 inline-block -rotate-1 bg-accent px-3 py-1 italic text-accent-content">sotaque brasileiro.</span>
              </h2>
              <p className="mt-6 max-w-2xl text-base leading-7 opacity-80 sm:text-lg">
                Em julho de 2025 Salvador sediou a RoboCup, o mundial de robótica e inteligência artificial, e o Brasil levou a maior
                delegação: 45 equipes.
                <SourceRef id="robocup-2025" onDark />
              </p>
            </Reveal>

            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {worldStats.map((s, i) => (
                <Reveal key={s.label} delay={i * 80} className="h-full">
                  <Card corner tone="secondary" texture="none" className="flex h-full flex-col border border-secondary-content/20 bg-secondary-content/10 backdrop-blur-sm">
                    <p className="stage-display">
                      <span className="text-4xl tabular-nums">{s.value}</span>
                      {s.unit && <span className="ml-1.5 text-lg opacity-80">{s.unit}</span>}
                    </p>
                    <p className="mt-1 text-sm font-bold">{s.label}</p>
                    <p className="mt-3 flex-1 text-sm leading-6 opacity-75">
                      {s.detail}
                      <SourceRef id={s.source} onDark />
                    </p>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </Section>

        {/* ============================================================ FONTES */}
        <Section id="fontes" tone="muted" innerClassName="py-20">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
            <div>
              <SectionTitle kicker="/ FONTES" title="De onde vêm" highlight="os dados." />
              <p className="mt-6 flex items-start gap-3 text-sm leading-6 text-base-content/60">
                <BookOpenCheck size={18} className="mt-0.5 shrink-0 text-success" aria-hidden />
                Cada número da página aponta para a fonte original. Encontrou algo desatualizado? Avise pelo GitHub.
              </p>
            </div>
            <ol className="space-y-3">
              {sources.map((s, i) => (
                <li key={s.id} id={`fonte-${i + 1}`} className="scroll-mt-24">
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="stage-paper group flex items-start gap-4 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 px-4 py-3 transition-colors hover:border-primary/50 target:border-primary"
                  >
                    <span className="font-mono text-xs font-bold text-base-content/45">[{i + 1}]</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-snug group-hover:text-primary">{s.label}</span>
                      <span className="mt-0.5 block text-xs text-base-content/55">
                        {s.publisher} · {s.date}
                      </span>
                    </span>
                    <ArrowUpRight size={15} className="mt-0.5 shrink-0 text-base-content/35" aria-hidden />
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </Section>

        {/* =========================================================== CTA */}
        <PublicCta
          kicker="E A SUA EQUIPE?"
          title="Faça parte desses números."
          text="Treine, pontue e registre a evolução da equipe com as ferramentas do RoboStage para FLL e OBR."
          actions={[
            { label: "Começar na FLL", href: "/fll", variant: "primary" },
            { label: "Começar na OBR", href: "/obr", variant: "accent" },
            { label: "Notícias", href: "/news", variant: "ghost" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

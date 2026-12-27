import type { Metadata } from "next";
import { ArrowDown, ArrowRight, MapPin, UserPlus } from "lucide-react";

import StageLink from "@robostage/stageui/core/StageLink";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import {
  Accordion,
  AnimatedBackground,
  Bolt,
  ButtonLink,
  CountUp,
  Gear,
  Highlight,
  Marquee,
  Reveal,
  Section,
  Sparkle,
  Starburst,
  StickerTag,
  cn,
  toneFill,
} from "@robostage/stageui";
import { AllianceToggle } from "@/features/institutional/components/frc/AllianceToggle";
import { AreasExplorer } from "@/features/institutional/components/frc/AreasExplorer";
import { AwardsExplorer } from "@/features/institutional/components/frc/AwardsExplorer";
import { MatchWalkthrough } from "@/features/institutional/components/frc/MatchWalkthrough";
import { NextDate } from "@/features/institutional/components/frc/NextDate";
import { RobotCompanion, RobotSlot } from "@/features/institutional/components/frc/RobotCompanion";
import {
  AREAS,
  EVENT_STEPS,
  FAQ,
  FRC_MONTH,
  READY_FOR_FTC,
  RULES_NOTE,
  SEASON,
  SPECS,
  STATS,
  TOP_AWARD,
} from "@/features/institutional/lib/frc";
import { NewTabNote, textLink } from "@/components/kit/TextLink";

export const metadata: Metadata = {
  title: "FRC · FIRST Robotics Competition",
  description:
    "Entenda a FIRST Robotics Competition (FRC): como funciona a partida, as áreas de uma equipe, os prêmios, os regionais do Brasil em 2027 e o que chega ao RoboStage.",
};

const h2 = "stage-display text-4xl text-balance sm:text-5xl lg:text-6xl";
const lead = "mt-6 max-w-[60ch] text-lg leading-8 text-base-content/75";

export default function Page() {
  return (
    <>
      <Navbar />
      <RobotCompanion />

      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        {/* ============================================================ HERO */}
        <header className="relative isolate overflow-hidden">
          <AnimatedBackground />
          <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-7xl items-center gap-x-6 px-6 pb-14 pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:py-10">
            <div className="relative z-10 lg:order-1">
              <StickerTag tone="accent" rotate={-2} size="lg">
                Chega ao RoboStage em {FRC_MONTH}
              </StickerTag>
              <h1 className="stage-display mt-6 text-[clamp(2.75rem,6.4vw,5.75rem)]">
                FIRST<span className="text-[0.4em] align-super">®</span> Robotics{" "}
                <span className="stage-noise inline-block -rotate-1 bg-primary px-3 pb-1 italic text-primary-content">
                  Competition
                </span>
              </h1>
              <p className="mt-6 max-w-[46ch] text-pretty text-lg leading-8 text-base-content/75 sm:text-xl">
                Estudantes constroem um robô de até 52&nbsp;kg em poucas semanas e jogam três contra três, numa arena de 16 metros.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <ButtonLink href="#partida" size="lg" iconRight={<ArrowDown size={18} aria-hidden />}>
                  Ver uma partida
                </ButtonLink>
                <ButtonLink href="#robostage" tone="ghost" size="lg" shape="rounded">
                  FRC no RoboStage
                </ButtonLink>
              </div>
            </div>
            <div className="order-first lg:order-2">
              <RobotSlot
                scene="hero"
                poster
                label="Modelo 3D de um robô de FRC, com bumpers na cor da aliança, intake, torre de lançamento e escalador"
                className="h-[42svh] min-h-72 lg:h-[min(70svh,42rem)]"
              />
              <AllianceToggle className="relative z-10 mb-8 justify-center lg:mb-0" />
            </div>
          </div>
        </header>

        <Marquee
          tone="primary"
          tilt={-1}
          speed={42}
          items={["Três contra três", "Autônomo", "Coopertition", "Scouting", "Seleção de alianças", "Gracious Professionalism", "BIOCORE 2027"]}
          className="z-20"
        />

        {/* =========================================================== SOBRE */}
        <Section id="sobre" innerClassName="pt-28 pb-24">
          <div className="mx-auto max-w-7xl">
            <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
              <RobotSlot
                scene="sobre"
                label="O robô de FRC visto de lado, andando"
                className="h-[40svh] min-h-72 lg:h-[34rem]"
              />
              <div>
                <h2 className={h2}>
                  O robô é grande. A ideia é{" "}
                  <Highlight variant="block" tone="accent">
                    maior
                  </Highlight>
                </h2>
                <p className={lead}>
                  A FRC é a competição da FIRST® para estudantes de 14 a 18 anos. Todo janeiro sai um jogo novo. As equipes têm
                  poucas semanas para projetar, construir e programar um robô de porte industrial, ao lado de mentores que
                  trabalham com isso.
                </p>
                <p className="mt-4 max-w-[60ch] text-lg leading-8 text-base-content/75">
                  Ela funciona como uma empresa pequena: tem engenharia, finanças, comunicação e gente cuidando de gente.
                </p>
                <dl className="mt-10 border-t-2 border-base-content">
                  {SPECS.map((s) => (
                    <div key={s.label} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-base-300 py-3">
                      <dt className="text-sm text-base-content/65">{s.label}</dt>
                      <dd className="font-bold">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <ul className="mt-20 grid grid-cols-2 gap-x-8 gap-y-10 lg:grid-cols-4">
              {STATS.map((s) => (
                <li key={s.label} className="border-l-4 border-primary pl-4">
                  <p className="stage-display text-4xl tabular-nums sm:text-6xl">
                    {s.plain ? s.value : <CountUp value={s.value} prefix={s.prefix} suffix={s.suffix} />}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-base-content/70">{s.label}</p>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* ========================================================= VALORES */}
        <Section tone="secondary" edgeTop="gear" edgeBottom="gear" innerClassName="py-20">
          <div className="relative mx-auto grid max-w-7xl gap-12 md:grid-cols-2 md:gap-16">
            <Sparkle size={44} tone="accent" motion="spin" className="absolute -top-10 right-0" />
            <Reveal>
              <h2 className="stage-display text-3xl sm:text-4xl">Gracious Professionalism®</h2>
              <p className="mt-4 max-w-[52ch] text-lg leading-8 opacity-90">
                Competir com tudo e tratar todo mundo com respeito. É comum uma equipe emprestar uma peça para o robô que vai
                enfrentar na partida seguinte.
              </p>
            </Reveal>
            <Reveal delay={100}>
              <h2 className="stage-display text-3xl sm:text-4xl">Coopertition®</h2>
              <p className="mt-4 max-w-[52ch] text-lg leading-8 opacity-90">
                Cooperação e competição na mesma palavra. As equipes aprendem umas com as outras, mesmo em lados opostos da
                arena.
              </p>
            </Reveal>
          </div>
        </Section>

        {/* =========================================================== ÁREAS */}
        <Section id="areas" innerClassName="pt-28 pb-24">
          <div className="mx-auto max-w-7xl">
            <h2 className={h2}>
              {AREAS.length} áreas,{" "}
              <span className="stage-noise inline-block -rotate-1 bg-primary px-3 pb-1 italic text-primary-content">um robô</span>
            </h2>
            <p className={lead}>
              Cada equipe se organiza do seu jeito, mas quase todas passam por estas áreas. Escolha uma e veja no robô o que é
              dela.
            </p>
            <AreasExplorer />
          </div>
        </Section>

        {/* ========================================================= PARTIDA */}
        <Section id="partida" innerClassName="border-t border-base-300 pt-28 pb-20">
          <div className="mx-auto max-w-7xl">
            <h2 className={h2}>
              Uma partida em{" "}
              <Highlight variant="block" tone="accent">
                2min30
              </Highlight>
            </h2>
            <p className={lead}>
              Seis robôs, duas alianças e um relógio que não para. O jogo muda todo ano, mas a partida costuma ter estas três
              fases.
            </p>
            <MatchWalkthrough />
            <p className="mt-10 max-w-[70ch] text-sm leading-6 text-base-content/65">{RULES_NOTE}</p>
          </div>
        </Section>

        {/* ========================================================= TORNEIO */}
        <Section id="torneio" tone="muted" innerClassName="py-28">
          <div className="mx-auto max-w-7xl">
            <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <div>
                <h2 className={h2}>
                  Do pit à{" "}
                  <span className="stage-noise inline-block rotate-1 bg-secondary px-3 pb-1 italic text-secondary-content">final</span>
                </h2>
                <p className={lead}>
                  Um regional dura de três a quatro dias. Os adversários da manhã podem virar parceiros à tarde, e isso muda o
                  jeito de competir.
                </p>
              </div>
              <RobotSlot scene="torneio" label="O robô de FRC visto de cima, pronto para a inspeção" className="h-[34svh] min-h-64 lg:h-96" />
            </div>

            <ol className="mt-14 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {EVENT_STEPS.map((s, i) => (
                <li key={s.title} className="border-t-2 border-base-content pt-5">
                  <span aria-hidden className={cn("stage-corner-sm grid size-9 place-items-center font-black", toneFill[(["neutral", "accent", "secondary", "primary"] as const)[i]])}>
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-xl font-black tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-base-content/70">{s.text}</p>
                </li>
              ))}
            </ol>

            {/* ------------------------------------------------ temporada */}
            <div className="mt-28 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
              <div className="lg:sticky lg:top-24 lg:self-start">
                <h2 className="stage-display text-3xl sm:text-5xl">Temporada 2027</h2>
                <p className="mt-5 max-w-[48ch] text-lg leading-8 text-base-content/75">
                  A BIOCORE faz parte da FIRST® CANOPY™ e tem três regionais no Brasil. Em cada um, as quatro equipes com
                  mais pontos que ainda não têm vaga vão direto para Houston.
                </p>
                <NextDate className="mt-8" />
              </div>
              <ol className="border-t-2 border-base-content">
                {SEASON.map((d) => (
                  <li key={d.title} className="grid gap-x-6 gap-y-1 border-b border-base-300 py-6 sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <p className="text-lg font-black tabular-nums tracking-tight text-primary">
                      <time dateTime={d.start.slice(0, 10)}>{d.when}</time>
                    </p>
                    <div>
                      <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xl font-black tracking-tight">
                        {d.title}
                        {d.brazil && (
                          <StickerTag tone="success" size="sm" shadow={false}>
                            Brasil
                          </StickerTag>
                        )}
                      </h3>
                      {d.place && (
                        <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-base-content/70">
                          <MapPin size={14} aria-hidden /> {d.place}
                        </p>
                      )}
                      <p className="mt-1 text-base-content/70">{d.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Section>

        {/* ========================================================= PRÊMIOS */}
        <Section id="premios" innerClassName="py-28">
          <div className="mx-auto max-w-7xl">
            <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div>
                <h2 className={h2}>
                  O prêmio principal não é de quem{" "}
                  <Highlight variant="block" tone="accent">
                    vence
                  </Highlight>
                </h2>
                <p className={lead}>
                  Além do troféu da arena, os juízes reconhecem robôs, equipes e pessoas. Eles conversam com os estudantes no pit
                  e em entrevistas.
                </p>
                <div className="stage-texture stage-shadow-lg relative mt-10 rounded-tl-[2rem] rounded-br-[2rem] bg-primary p-7 text-primary-content sm:p-9">
                  <Starburst size={64} tone="accent" motion="spin" className="absolute -right-3 -top-7" />
                  <h3 className="stage-display text-3xl sm:text-4xl">{TOP_AWARD.name}</h3>
                  <p className="mt-4 text-lg leading-8">{TOP_AWARD.text}</p>
                  <p className="mt-3 text-sm leading-6 opacity-90">{TOP_AWARD.detail}</p>
                </div>
              </div>
              <RobotSlot scene="premios" label="O robô de FRC carregando um troféu" className="order-first h-[42svh] min-h-72 lg:order-none lg:h-[36rem]" />
            </div>
            <AwardsExplorer />
          </div>
        </Section>

        {/* ========================================================= DÚVIDAS */}
        <Section tone="muted" innerClassName="py-24">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <h2 className="stage-display text-3xl sm:text-5xl">Dúvidas de quem está chegando</h2>
            <Accordion items={FAQ} defaultOpen={0} />
          </div>
        </Section>

        {/* ======================================================= ROBOSTAGE */}
        <Section id="robostage" tone="glow" innerClassName="pt-20 pb-24">
          <div className="mx-auto max-w-7xl">
            <div className="relative mx-auto max-w-4xl text-center">
              <Gear size={64} tone="secondary" motion="spin" className="absolute -left-2 top-4 hidden lg:block" />
              <Bolt size={52} tone="accent" motion="wiggle" className="absolute -right-2 top-10 hidden lg:block" />
              <RobotSlot
                scene="robostage"
                label="O robô de FRC em cima de um palco, sob dois refletores"
                className="mx-auto h-[44svh] min-h-80 max-w-3xl lg:h-[34rem]"
              />
              <h2 className="stage-display mt-4 text-5xl text-balance sm:text-6xl lg:text-7xl">
                A FRC sobe no{" "}
                <span className="stage-noise inline-block -rotate-1 bg-primary px-3 pb-1 italic text-primary-content">RoboStage</span>
              </h2>
              <p className="mx-auto mt-6 max-w-[56ch] text-lg leading-8 text-base-content/75">
                Depois da FLL, da OBR e da FTC, é a vez dos robôs grandes. A FRC entra no RoboStage em {FRC_MONTH} de 2027, no meio
                da temporada de construção, e cresce ao longo do semestre.
              </p>
            </div>

            <p className="mt-6 text-center text-sm text-base-content/65">
              Datas planejadas.{" "}
              <StageLink href="/roadmap" className={textLink("inline", "text-primary")}>
                Acompanhe no roadmap
              </StageLink>
              .
            </p>

            <div className="mx-auto mt-20 max-w-5xl">
              <h3 className="stage-display text-2xl sm:text-3xl">Enquanto isso, veja o que a FTC já usa</h3>
              <ul className="mt-6 border-t-2 border-base-content">
                {READY_FOR_FTC.map((t) => (
                  <li key={t.href} className="border-b border-base-300">
                    <StageLink href={t.href} className="group flex min-h-16 items-center justify-between gap-6 py-4 transition-colors hover:text-primary">
                      <span className="grid gap-x-8 sm:grid-cols-[15rem_1fr] sm:items-baseline">
                        <strong className="text-xl font-black tracking-tight">{t.title}</strong>
                        <span className="text-base-content/70">{t.text}</span>
                      </span>
                      <ArrowRight size={20} aria-hidden className="shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                    </StageLink>
                  </li>
                ))}
              </ul>
              <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
                <ButtonLink href="/sign-up" size="lg" iconLeft={<UserPlus size={20} aria-hidden />}>
                  Criar conta grátis
                </ButtonLink>
                <ButtonLink
                  href="https://www.firstinspires.org/programs/frc/"
                  target="_blank"
                  rel="noopener noreferrer"
                  tone="ghost"
                  size="lg"
                  shape="rounded"
                >
                  Site oficial da FRC
                <NewTabNote /></ButtonLink>
              </div>
            </div>

            <p className="mx-auto mt-16 max-w-[80ch] text-center text-xs leading-5 text-base-content/60">
              FIRST®, FIRST® Robotics Competition, Coopertition® e Gracious Professionalism® são marcas da FIRST®. O RoboStage é um
              projeto independente e não é afiliado à FIRST®. O robô desta página é um modelo original, que não representa nenhuma
              equipe. Informações conferidas em 21 de dezembro de 2026.
            </p>
          </div>
        </Section>
      </main>
      <Footer />
    </>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import {
  ArrowDown,
  ArrowRight,
  Bot,
  CalendarDays,
  CircuitBoard,
  Globe2,
  Leaf,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";

import { asset } from "@/lib/assets";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import {
  ButtonLink,
  Card,
  CountdownCard,
  Flower,
  Gear,
  Highlight,
  Kicker,
  Marquee,
  Parallax,
  Reveal,
  Section,
  SectionEdge,
  Sparkle,
  StickerTag,
  Timeline,
} from "@robostage/stageui";
import { NewTabNote } from "@/components/kit/TextLink";

export const metadata: Metadata = {
  title: "FIRST® CANOPY™",
  description:
    "Descubra a FIRST® CANOPY™, a temporada 2026-2027 da FIRST, inspirada pela natureza e impulsionada pela inovação. Explore programas para todas as idades, desde o BIOGLOW™ para crianças até o BIOCORE™ para adolescentes, e faça parte de uma comunidade global que transforma vidas através da robótica e do trabalho em equipe.",
};

/* ------------------------------------------------------------ paleta */
/** Cores tiradas da ilustração da selva (dossel → chão da mata). */
const CANOPY = {
  night: "#0B1F0E", // sombra das folhas da frente
  forest: "#2C6629", // verde-floresta da arte oficial
  moss: "#1B4D25",
  leaf: "#7BAE43", // copa iluminada
  amber: "#B88A0F", // folhas secas do chão
  ember: "#D2622B", // brotos laranja
} as const;

const HERO_IMAGE = asset("/images/home/canopy.webp");
const IMAGE_CREDIT =
  "https://www.magnific.com/br/vetores-gratis/fundo-organico-de-selva-plana_13839964.htm#fromView=search&page=2&position=15&uuid=1616cf51-50c5-4dbb-87c4-374c3ad41cb4&track=ais_hybrid&query=florest";

/* ------------------------------------------------------------- dados */
const programs = [
  {
    title: "BIOGLOW™",
    subtitle: "FIRST® LEGO® League",
    age: "5 – 16 anos",
    release: "04 ago 2026",
    description:
      "Uma experiência prática para introduzir crianças ao STEM com desafios inspirados na biodiversidade e no pensamento criativo.",
    image:
      "https://www.sistemafibra.org.br/sesi/images/categorias/noticias/2017/11-novembro/robotica-sesisistema-fibra.jpg",
    icon: Leaf,
    color: "#466421",
    href: "/fll",
  },
  {
    title: "BIOBUZZ™",
    subtitle: "FIRST® Tech Challenge",
    age: "12 – 18 anos",
    release: "12 set 2026",
    description:
      "Equipes projetam, constroem e programam robôs para um desafio dinâmico, com foco em colaboração, estratégia e inovação.",
    image:
      "https://www.ftcbenelux.eu/wp-content/themes/yootheme/cache/a3/FTC-Championship-2024-door-Thomas-Vugs-2024-02-24-LR067.jpg_compressed-a3c55c3f.jpeg",
    icon: Bot,
    color: "#8F6200",
    href: "/ftc",
  },
  {
    title: "BIOCORE™",
    subtitle: "FIRST® Robotics Competition",
    age: "14 – 18 anos",
    release: "09 jan 2027",
    description:
      "Robôs de escala industrial, engenharia avançada e uma competição intensa que amplia liderança, organização e solução de problemas.",
    image:
      "https://firstroboticscanada.org/wp-content/uploads/2021/01/frcteamworkingonrobot-2-600x380-1.jpg",
    icon: CircuitBoard,
    color: "#0F3B59",
    href: null,
  },
];

const highlights = [
  {
    title: "Biodiversidade",
    text: "Genes, espécies e ecossistemas conectados.",
    icon: Globe2,
  },
  {
    title: "Inovação",
    text: "Soluções de engenharia inspiradas na natureza.",
    icon: Sparkles,
  },
  {
    title: "Trabalho em equipe",
    text: "Ninguém cresce sozinho, nem na mata nem na arena.",
    icon: Users,
  },
  {
    title: "Impacto real",
    text: "Projetos que saem da mesa e chegam à comunidade.",
    icon: ShieldCheck,
  },
];

const season = [
  {
    time: "AGO 26",
    title: "BIOGLOW™ · FIRST® LEGO® League",
    text: "Desafio revelado em 04 de agosto. Temporada em andamento.",
    tone: "success" as const,
  },
  {
    time: "SET 26",
    title: "BIOBUZZ™ · FIRST® Tech Challenge",
    text: "Jogo revelado em 12 de setembro. Temporada em andamento.",
    tone: "warning" as const,
  },
  {
    time: "JAN 27",
    title: "BIOCORE™ · FIRST® Robotics Competition",
    text: "Kickoff em 09 de janeiro de 2027. É o próximo da fila.",
    tone: "info" as const,
  },
];

/* ============================================================== PÁGINA */
export default function Page() {
  return (
    <>
      <Navbar />

      {/* ================================================================ HERO */}
      <header
        className="relative isolate flex min-h-[calc(100svh-80px)] items-center overflow-hidden text-white"
        style={{ backgroundColor: CANOPY.night }}
      >
        {/* selva com parallax leve (a imagem fica 20% maior para não abrir bordas) */}
        <Parallax speed={0.18} className="absolute inset-0 -z-20 [&>div]:h-full">
          <div className="relative h-full scale-[1.2]">
            <Image
              src={HERO_IMAGE}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover object-center"
            />
          </div>
        </Parallax>

        {/* vinheta: escurece o miolo iluminado para o texto e funde no verde-floresta */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{
            background: `radial-gradient(ellipse 70% 60% at 50% 45%, ${CANOPY.night}b3 0%, ${CANOPY.night}59 55%, transparent 100%), linear-gradient(to bottom, ${CANOPY.night}66 0%, transparent 30%, transparent 60%, ${CANOPY.forest} 100%)`,
          }}
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 pb-36 pt-20 sm:px-8 md:px-12">
          <div className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
            <Flower
              size={72}
              color={CANOPY.ember}
              motion="spin"
              className="absolute -left-4 -top-10 hidden sm:block lg:-left-16"
            />
            <Sparkle
              size={40}
              color={CANOPY.leaf}
              motion="float"
              className="absolute -right-2 top-1/2 hidden sm:block lg:-right-14"
            />

            <Reveal effect="fade-up">
              <StickerTag tone="success" rotate={-3} size="lg">
                Temporada 2026 – 2027
              </StickerTag>
            </Reveal>

            <Reveal effect="fade-up" delay={120}>
              <p className="stage-kicker mt-8 text-white/70">FIRST® apresenta</p>
              <h1 className="stage-display mt-2 text-[clamp(3.5rem,13vw,10rem)] italic leading-[0.85] [text-shadow:0_6px_30px_rgba(0,0,0,0.45)]">
                CANOPY<span className="align-super text-[0.3em]">™</span>
              </h1>
            </Reveal>

            <Reveal effect="fade-up" delay={240}>
              <p className="mt-6 text-lg font-bold sm:text-2xl">
                Inspirada pela natureza.{" "}
                <Highlight variant="block" tone="success">
                  Impulsionada pela inovação.
                </Highlight>
              </p>
            </Reveal>

            <Reveal effect="fade-up" delay={360}>
              <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row">
                <ButtonLink
                  href="#programas"
                  tone="success"
                  size="lg"
                  iconRight={<ArrowDown size={18} aria-hidden />}
                >
                  Conhecer os programas
                </ButtonLink>
                <ButtonLink
                  href="/sign-up"
                  tone="ghost"
                  size="lg"
                  shape="rounded"
                  iconLeft={<UserPlus size={18} aria-hidden />}
                  className="text-white hover:bg-white/10"
                >
                  Criar conta grátis
                </ButtonLink>
              </div>
            </Reveal>
          </div>
        </div>

        {/* faixa dos três desafios, apoiada no chão da mata */}
        <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-8 sm:px-8 md:px-12">
          <ul className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-3">
            {programs.map(({ title, release, icon: Icon }, i) => (
              <li key={title}>
                <Reveal effect="pop" delay={480 + i * 90}>
                  <span className="flex items-center gap-2 rounded-tl-lg rounded-br-lg border border-white/20 bg-black/30 px-3 py-1.5 backdrop-blur-md">
                    <Icon size={16} aria-hidden className="text-[#7BAE43]" />
                    <span className="text-sm font-black italic">{title}</span>
                    <span className="font-mono text-[11px] text-white/60">
                      {release}
                    </span>
                  </span>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>

        <a
          href={IMAGE_CREDIT}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-2 right-3 z-10 text-[11px] text-white/60 underline hover:text-white"
        >
          Imagem de magnific
        <NewTabNote /></a>
      </header>

      {/* ============================================================ TEMA */}
      <section className="relative z-10">
        <div
          className="stage-texture relative overflow-hidden pb-24 pt-16 text-white"
          style={{ backgroundColor: CANOPY.forest }}
        >
          <Gear
            size={380}
            color={CANOPY.leaf}
            shadow={false}
            motion="spin"
            className="pointer-events-none absolute -right-40 -top-2 hidden opacity-15 md:block"
          />
          <Flower
            size={260}
            color={CANOPY.leaf}
            shadow={false}
            motion="spin"
            className="pointer-events-none absolute -bottom-2 -left-20 hidden opacity-15 md:block"
          />

          <div className="relative mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:px-8">
            <Reveal>
              <Kicker className="text-white/80">O DESAFIO</Kicker>
              <h2 className="stage-display mt-3 text-4xl leading-[1.05] sm:text-5xl">
                Engenhe um{" "}
                <span className="stage-noise inline-block -rotate-1 px-2 italic text-[#0B1F0E]" style={{ backgroundColor: CANOPY.leaf }}>
                  planeta próspero
                </span>
              </h2>
              <p className="mt-6 max-w-xl text-lg text-white/85">
                Nada na Terra prospera sozinho. Cada gene, espécie e ecossistema
                faz parte de uma rede rica de biodiversidade que sustenta a
                vida.
              </p>
            </Reveal>

            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {highlights.map(({ title, text, icon: Icon }, i) => (
                <li key={title}>
                  <Reveal delay={i * 70} className="h-full">
                    <div className="flex h-full gap-4 rounded-tl-2xl rounded-br-2xl border border-white/15 bg-white/[0.04] p-5 backdrop-blur-sm transition-colors hover:border-[#7BAE43]/60 hover:bg-[#7BAE43]/10">
                      <span className="stage-noise stage-shadow-sm grid size-11 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-accent text-accent-content">
                        <Icon size={20} aria-hidden />
                      </span>
                      <div>
                        <p className="font-black italic">{title}</p>
                        <p className="mt-1 text-sm leading-6 text-white/80">
                          {text}
                        </p>
                      </div>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-px translate-y-full">
          <SectionEdge variant="torn" color={CANOPY.forest} direction="down" />
        </div>
      </section>

      <main id="conteudo" className="relative overflow-x-clip">
        {/* ======================================================= PROGRAMAS */}
        <Section id="programas" innerClassName="pt-32">
          <div className="mx-auto max-w-7xl">
            <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <Kicker>PROGRAMAS FIRST</Kicker>
                <h2 className="stage-display mt-3 text-3xl sm:text-5xl">
                  Três desafios,{" "}
                  <span className="stage-noise mt-2 inline-block -rotate-1 bg-primary px-3 py-1 italic text-primary-content">
                    uma floresta
                  </span>
                </h2>
              </div>
              <p className="max-w-sm text-base-content/65">
                Do primeiro bloco LEGO® ao robô de escala industrial: cada
                programa é uma camada do mesmo ecossistema.
              </p>
            </Reveal>

            <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
              {programs.map(
                (
                  { title, subtitle, age, release, description, image, icon: Icon, color, href },
                  i,
                ) => (
                  <Reveal key={title} delay={i * 90} className="h-full">
                    <Card
                      featured
                      interactive
                      padded={false}
                      texture="noise"
                      tilt={i === 1 ? 0 : i === 0 ? -0.6 : 0.6}
                      className="flex h-full cursor-default flex-col overflow-hidden text-white"
                      style={{ backgroundColor: color }}
                    >
                      <div className="relative h-52 w-full overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image}
                          alt={`Equipe do ${subtitle}`}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div
                          aria-hidden
                          className="absolute inset-0 -bottom-1"
                          style={{
                            backgroundImage: `linear-gradient(to bottom, transparent 35%, ${color})`,
                          }}
                        />
                        <span className="stage-noise stage-shadow-sm absolute left-5 top-5 grid size-11 place-items-center rounded-tl-lg rounded-br-lg bg-base-100 text-base-content">
                          <Icon size={20} aria-hidden />
                        </span>
                        <span className="absolute right-5 top-5">
                          <StickerTag tone="paper" size="sm" rotate={3}>
                            {age}
                          </StickerTag>
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col p-6 pt-2">
                        <p className="stage-kicker text-white/90">{subtitle}</p>
                        <h3 className="stage-display mt-1 text-3xl italic">{title}</h3>
                        <p className="mt-3 flex-1 text-sm leading-6 text-white/90">
                          {description}
                        </p>

                        <div className="mt-8 flex items-center justify-between gap-3 border-t border-white/20 pt-4">
                          <span className="flex items-center gap-1.5 font-mono text-xs text-white/90">
                            <CalendarDays size={14} aria-hidden />
                            {release}
                          </span>
                          {href ? (
                            <ButtonLink
                              href={href}
                              tone="ghost"
                              size="sm"
                              shape="rounded"
                              iconRight={<ArrowRight size={14} aria-hidden />}
                              className="text-white hover:bg-white/15"
                            >
                              Ferramentas
                            </ButtonLink>
                          ) : (
                            <span className="font-mono text-[11px] uppercase tracking-widest text-white/60">
                              Em breve no RoboStage
                            </span>
                          )}
                        </div>
                      </div>
                    </Card>
                  </Reveal>
                ),
              )}
            </div>
          </div>
        </Section>

        <Marquee
          tone="success"
          tilt={-1.5}
          speed={40}
          items={[
            "Muito mais que robôs",
            "BIOGLOW™",
            "BIOBUZZ™",
            "BIOCORE™",
            "Biodiversidade",
            "Trabalho em equipe",
          ]}
          className="z-20"
        />

        {/* ====================================================== CALENDÁRIO */}
        <Section tone="muted" innerClassName="py-28">
          <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-[1.2fr_1fr]">
            <Reveal>
              <Kicker>CALENDÁRIO DA TEMPORADA</Kicker>
              <h2 className="stage-display mt-3 text-3xl sm:text-4xl">
                A copa cresce em{" "}
                <Highlight variant="underline" tone="success">
                  três estações
                </Highlight>
              </h2>
              <Timeline items={season} className="mt-10" />
            </Reveal>

            <Reveal effect="pop" delay={120} className="relative">
              <Sparkle
                size={44}
                tone="accent"
                motion="spin"
                className="absolute -right-3 -top-5 z-10"
              />
              <CountdownCard
                title="Kickoff BIOCORE™"
                date="2027-01-09T00:00:00-03:00"
                location="FIRST® Robotics Competition · mundial"
                tone="info"
              />
            </Reveal>
          </div>
        </Section>

        {/* ====================================================== COMUNIDADE */}
        <Section>
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-12 md:flex-row">
            <Reveal className="md:max-w-[50%]">
              <Kicker>COMUNIDADE</Kicker>
              <h2 className="stage-display mt-3 text-3xl sm:text-4xl">
                Uma comunidade global que{" "}
                <Highlight variant="block" tone="primary">
                  muda vidas
                </Highlight>
              </h2>
              <p className="mt-5 text-lg text-base-content/70">
                A FIRST é mais do que robótica. É uma rede de estudantes,
                mentores, educadores, voluntários, patrocinadores, pais e
                ex-alunos dedicados a desenvolver habilidades para o futuro.
              </p>
            </Reveal>
            <Reveal effect="pop" delay={120} className="relative w-full md:max-w-[50%]">
              <Flower
                size={48}
                color={CANOPY.ember}
                motion="spin"
                className="absolute -left-4 -top-5 z-10"
              />
              <div className="stage-shadow-lg overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://community.firstinspires.org/hubfs/20250419BEN01206%20(1).jpg"
                  alt="Equipe colaborando"
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
            </Reveal>
          </div>
        </Section>

        {/* ============================================================= CTA */}
        {/* Volta à selva: a mesma ilustração, enquadrada no chão da mata. */}
        <section className="relative isolate mt-10 overflow-hidden text-white">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
            <SectionEdge variant="torn" color="var(--color-base-100)" direction="down" />
          </div>
          <Image
            src={HERO_IMAGE}
            alt=""
            fill
            sizes="100vw"
            className="-z-20 object-cover object-bottom"
          />
          <div
            aria-hidden
            className="absolute inset-0 -z-10"
            style={{
              background: `linear-gradient(to bottom, ${CANOPY.night}cc, ${CANOPY.night}e6 60%, ${CANOPY.night})`,
            }}
          />

          <div className="relative mx-auto max-w-5xl px-6 pb-28 pt-36 text-center">
            <Reveal>
              <Kicker className="text-white/80">ROBOSTAGE</Kicker>
              <h2 className="stage-display mt-3 text-4xl leading-tight md:text-6xl">
                Bem-vindo à{" "}
                <span className="italic" style={{ color: CANOPY.leaf }}>
                  FIRST® CANOPY™
                </span>{" "}
                no RoboStage
              </h2>
              <p className="mx-auto mt-6 max-w-3xl text-lg text-white/75 md:text-xl">
                Construindo, resolvendo problemas e crescendo mais fortes
                através do trabalho em equipe.
              </p>
              <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
                <ButtonLink
                  href="/sign-up"
                  tone="success"
                  size="lg"
                  iconLeft={<UserPlus size={20} aria-hidden />}
                >
                  Criar conta grátis
                </ButtonLink>
                <ButtonLink
                  href="/"
                  tone="ghost"
                  size="lg"
                  shape="rounded"
                  iconRight={<ArrowRight size={18} aria-hidden />}
                  className="text-white hover:bg-white/10"
                >
                  Voltar para o Início
                </ButtonLink>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
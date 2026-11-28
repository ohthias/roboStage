import type { Metadata } from "next";
import { ArrowRight, Bot, CircuitBoard, Globe2, Leaf, ShieldCheck, Sparkles, UserPlus, Users } from "lucide-react";

import { asset } from "@/lib/assets";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import {
  ButtonLink,
  Card,
  Flower,
  Gear,
  Highlight,
  Kicker,
  Marquee,
  MediaHero,
  Reveal,
  Section,
  SectionEdge,
  Sparkle,
  StickerTag,
} from "@/components/stage";

export const metadata: Metadata = {
  title: "FIRST® CANOPY™",
  description:
    "Descubra a FIRST® CANOPY™, a temporada 2026-2027 da FIRST, inspirada pela natureza e impulsionada pela inovação. Explore programas para todas as idades, desde o BIOGLOW™ para crianças até o BIOCORE™ para adolescentes, e faça parte de uma comunidade global que transforma vidas através da robótica e do trabalho em equipe.",
};

/** Verde-floresta da temporada (arte oficial). */
const FOREST = "#203935";

const programs = [
  {
    title: "BIOGLOW™",
    subtitle: "FIRST® LEGO® League",
    age: "5 – 16 anos",
    release: "04 de agosto de 2026",
    description:
      "Uma experiência prática para introduzir crianças ao STEM com desafios inspirados na biodiversidade e no pensamento criativo.",
    image: "https://www.sistemafibra.org.br/sesi/images/categorias/noticias/2017/11-novembro/robotica-sesisistema-fibra.jpg",
    icon: Leaf,
    color: "466421",
  },
  {
    title: "BIOBUZZ™",
    subtitle: "FIRST® Tech Challenge",
    age: "12 – 18 anos",
    release: "12 de setembro de 2026",
    description:
      "Equipes projetam, constroem e programam robôs para um desafio dinâmico, com foco em colaboração, estratégia e inovação.",
    image:
      "https://www.ftcbenelux.eu/wp-content/themes/yootheme/cache/a3/FTC-Championship-2024-door-Thomas-Vugs-2024-02-24-LR067.jpg_compressed-a3c55c3f.jpeg",
    icon: Bot,
    color: "C98C02",
  },
  {
    title: "BIOCORE™",
    subtitle: "FIRST® Robotics Competition",
    age: "14 – 18 anos",
    release: "09 de janeiro de 2027",
    description:
      "Robôs de escala industrial, engenharia avançada e uma competição intensa que amplia liderança, organização e solução de problemas.",
    image: "https://firstroboticscanada.org/wp-content/uploads/2021/01/frcteamworkingonrobot-2-600x380-1.jpg",
    icon: CircuitBoard,
    color: "0F3B59",
  },
];

const highlights = [
  { title: "Biodiversidade", icon: Globe2 },
  { title: "Inovação", icon: Sparkles },
  { title: "Trabalho em equipe", icon: Users },
  { title: "Impacto real", icon: ShieldCheck },
];

export default function Page() {
  return (
    <>
      <Navbar />

      {/* ================================================================ HERO */}
      <MediaHero image={asset("/images/home/heroImage.webp")} minHeight="min-h-[calc(100svh-80px)]" className="bg-[#203935]">
        <div className="relative flex flex-col items-center gap-3 text-center">
          <Flower size={64} tone="accent" motion="spin" className="absolute -top-16 left-[8%] hidden sm:block" />
          <Sparkle size={36} tone="success" motion="float" className="absolute -bottom-10 right-[10%] hidden sm:block" />
          <Reveal effect="fade-up">
            <StickerTag tone="success" rotate={-3} size="lg">
              Temporada 2026 – 2027
            </StickerTag>
          </Reveal>
          <Reveal effect="fade-up" delay={120}>
            <h1 className="stage-display mt-3 text-5xl italic sm:text-6xl md:text-7xl lg:text-8xl">FIRST® CANOPY™</h1>
          </Reveal>
          <Reveal effect="fade-up" delay={240}>
            <p className="mt-2 text-lg font-bold sm:text-xl">
              Inspirada pela natureza. <Highlight variant="block" tone="success">Impulsionada pela inovação.</Highlight>
            </p>
          </Reveal>
        </div>
        <a
          href="https://www.magnific.com/br/vetores-gratis/floresta-ilustracao-plana-desenhada-a-mao_29610992.htm#fromView=search&page=1&position=1&uuid=0d42a9de-b5ff-41eb-a3d4-967b0ab14993&query=canopy+florest"
          target="_blank"
          rel="noopener noreferrer"
          className="absolute -bottom-16 right-0 text-xs underline opacity-30 hover:opacity-100"
        >
          Imagem de freepik
        </a>
      </MediaHero>

      {/* ============================================================ TEMA */}
      <section className="relative z-10">
        <div className="pointer-events-none absolute inset-x-0 top-px -translate-y-full">
          <SectionEdge variant="cloud" color={FOREST} direction="up" />
        </div>
        <div className="stage-texture relative overflow-hidden py-20 text-white" style={{ backgroundColor: FOREST }}>
          <Gear size={380} color="#6FA230" shadow={false} motion="spin" className="pointer-events-none absolute -right-40 -top-24 hidden opacity-20 md:block" />
          <Flower size={260} color="#6FA230" shadow={false} motion="spin" className="pointer-events-none absolute -bottom-32 -left-20 hidden opacity-20 md:block" />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <Kicker className="text-white/55">O DESAFIO</Kicker>
              <h2 className="stage-display mt-3 text-3xl sm:text-4xl">Engenhe um planeta próspero</h2>
              <p className="mt-4 max-w-3xl text-lg text-white/85">
                Nada na Terra prospera sozinho. Cada gene, espécie e ecossistema faz parte de uma rede rica de biodiversidade que sustenta a
                vida.
              </p>
            </Reveal>
            <ul className="ml-auto mt-10 grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
              {highlights.map(({ title, icon: Icon }, i) => (
                <li key={title}>
                  <Reveal delay={i * 70}>
                    <div className="flex items-center gap-3 rounded-tl-xl rounded-br-xl border border-white/15 bg-white/5 px-4 py-3 backdrop-blur-sm">
                      <span className="stage-noise stage-shadow-sm grid size-10 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-accent text-accent-content">
                        <Icon size={20} aria-hidden />
                      </span>
                      <span className="font-bold italic">{title}</span>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-px translate-y-full">
          <SectionEdge variant="drip" color={FOREST} direction="down" />
        </div>
      </section>

      <main className="relative overflow-x-clip">
        {/* ======================================================= PROGRAMAS */}
        <Section innerClassName="pt-28">
          <div className="mx-auto max-w-7xl">
            <Reveal>
              <Kicker>PROGRAMAS FIRST</Kicker>
              <h2 className="stage-display mt-3 text-3xl sm:text-5xl">
                Programas para{" "}
                <span className="stage-noise mt-2 inline-block -rotate-1 bg-primary px-3 py-1 italic text-primary-content">todas as idades</span>
              </h2>
            </Reveal>
            <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
              {programs.map(({ title, subtitle, age, release, description, image, icon: Icon, color }, i) => (
                <Reveal key={title} delay={i * 90} className="h-full">
                  <Card
                    featured
                    interactive
                    padded={false}
                    texture="noise"
                    className="flex h-full cursor-default select-none flex-col overflow-hidden text-white"
                    style={{ backgroundColor: `#${color}` }}
                  >
                    <div className="relative h-48 w-full">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image} alt={title} loading="lazy" className="h-48 w-full object-cover" />
                      <div aria-hidden className="absolute inset-0 -bottom-1" style={{ backgroundImage: `linear-gradient(to bottom, transparent, #${color})` }} />
                      <span className="stage-noise stage-shadow-sm absolute left-5 top-5 grid size-11 place-items-center rounded-tl-lg rounded-br-lg bg-base-100 text-base-content">
                        <Icon size={20} aria-hidden />
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <p className="stage-kicker text-white/75">{subtitle}</p>
                      <h3 className="stage-display mt-1 text-2xl">{title}</h3>
                      <p className="mt-2 flex-1 text-sm text-white/90">{description}</p>
                      <div className="mt-8 flex items-center justify-between gap-3">
                        <StickerTag tone="ink" size="sm" shadow={false}>
                          {age}
                        </StickerTag>
                        <p className="font-mono text-xs">{release}</p>
                      </div>
                    </div>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </Section>

        <Marquee
          tone="success"
          tilt={-1.5}
          speed={40}
          items={["Muito mais que robôs", "BIOGLOW™", "BIOBUZZ™", "BIOCORE™", "Biodiversidade", "Trabalho em equipe"]}
        />

        {/* ====================================================== COMUNIDADE */}
        <Section>
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-12 md:flex-row">
            <Reveal className="md:max-w-[50%]">
              <Kicker>COMUNIDADE</Kicker>
              <h2 className="stage-display mt-3 text-3xl sm:text-4xl">
                Uma comunidade global que <Highlight variant="block" tone="primary">muda vidas</Highlight>
              </h2>
              <p className="mt-5 text-lg text-base-content/70">
                A FIRST é mais do que robótica. É uma rede de estudantes, mentores, educadores, voluntários, patrocinadores, pais e ex-alunos
                dedicados a desenvolver habilidades para o futuro.
              </p>
            </Reveal>
            <Reveal effect="pop" delay={120} className="relative w-full md:max-w-[50%]">
              <Sparkle size={44} tone="accent" motion="spin" className="absolute -right-4 -top-5 z-10" />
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
        <Section tone="night" edgeTop="gear">
          <div className="relative mx-auto max-w-5xl text-center">
            <Reveal>
              <Kicker className="opacity-60">ROBOSTAGE</Kicker>
              <h2 className="stage-display mt-3 text-4xl leading-tight md:text-5xl">Bem-vindo à FIRST® CANOPY™ no ROBOSTAGE</h2>
              <p className="mx-auto mt-6 max-w-3xl text-lg opacity-70 md:text-xl">
                Construindo, resolvendo problemas e crescendo mais fortes através do trabalho em equipe.
              </p>
              <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
                <ButtonLink href="/sign-up" size="lg" iconLeft={<UserPlus size={20} aria-hidden />}>
                  Criar conta grátis
                </ButtonLink>
                <ButtonLink href="/" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowRight size={18} aria-hidden />} className="text-current hover:bg-current/10">
                  Voltar para o Início
                </ButtonLink>
              </div>
            </Reveal>
          </div>
        </Section>
      </main>
      <Footer />
    </>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import {
  ArrowRight,
  Bell,
  Bot,
  Cog,
  Globe2,
  Lightbulb,
  Medal,
  Plane,
  Timer,
  Trophy,
  UserPlus,
  Users,
  Volleyball,
  Calculator,
  ClipboardList,
} from "lucide-react";

import { asset } from "@/lib/assets";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import {
  Bolt,
  ButtonLink,
  Card,
  CountdownCard,
  CountUp,
  Gear,
  Highlight,
  Kicker,
  Marquee,
  Parallax,
  Reveal,
  Section,
  SectionEdge,
  Sparkle,
  Starburst,
  StatusBadge,
  Steps,
  StickerTag,
  Timeline,
} from "@robostage/stageui";
import { NewTabNote } from "@/components/kit/TextLink";

export const metadata: Metadata = {
  title: "WRO® · World Robot Olympiad",
  description:
    "Conheça a World Robot Olympiad (WRO®), a olimpíada mundial de robótica para estudantes de 8 a 22 anos: categorias, tema da temporada 2026 \"Robots Meet Culture\" e a Final Internacional. As ferramentas da WRO chegam em breve ao RoboStage.",
};

/* ------------------------------------------------------------- dados */
const stats = [
  { value: 2004, label: "primeira edição, em Singapura", suffix: "", plain: true },
  { value: 27920, label: "equipes oficiais na temporada 2025", suffix: "" },
  { value: 100, label: "países na Final de 2025", prefix: "~" },
  { value: 4, label: "categorias de competição", suffix: "" },
];

const categories = [
  {
    title: "RoboMission",
    age: "8 – 19 anos",
    groups: "Elementary · Junior · Senior",
    description:
      "O robô percorre uma mesa de desafios e cumpre missões de forma autônoma. Cada faixa etária tem a sua mesa, ligada ao tema da temporada.",
    icon: Bot,
    tone: "primary" as const,
    color: "bg-primary text-primary-content",
  },
  {
    title: "Future Innovators",
    age: "8 – 19 anos",
    groups: "Projeto + protótipo",
    description:
      "A equipe escolhe um problema real ligado ao tema, pesquisa, constrói um protótipo robótico com qualquer material e apresenta em estande aos juízes.",
    icon: Lightbulb,
    tone: "accent" as const,
    color: "bg-accent text-accent-content",
  },
  {
    title: "Future Engineers",
    age: "14 – 22 anos",
    groups: "Veículo autônomo",
    description:
      "Engenharia de verdade: um carro autônomo com visão e sensores que precisa completar voltas e desviar de obstáculos sozinho.",
    icon: Cog,
    tone: "info" as const,
    color: "bg-info text-info-content",
  },
  {
    title: "RoboSports",
    age: "11 – 19 anos",
    groups: "Double Tennis em 2026",
    description:
      "Duas equipes, dois robôs por lado, uma partida ao vivo. Estratégia, controle e trabalho em dupla contra o relógio.",
    icon: Volleyball,
    tone: "success" as const,
    color: "bg-success text-success-content",
  },
];

const path = [
  {
    title: "Etapa nacional",
    text: "As equipes competem no próprio país, com as regras do organizador nacional. Só por aqui se chega à Final.",
  },
  {
    title: "Open Championships",
    text: "Torneios regionais abertos (Américas, Ásia-Pacífico e outros), com todas as categorias e faixas etárias.",
  },
  {
    title: "Final Internacional",
    text: "Mais de 500 equipes, cerca de 3 mil pessoas e um país-sede diferente a cada ano.",
  },
];

const finals = [
  { time: "2025", title: "Singapura", text: "Volta ao berço da WRO, com recorde de público." },
  {
    time: "2026",
    title: "San Juan, Porto Rico",
    text: "08 a 10 de dezembro de 2026.",
    current: true,
  },
  { time: "2027", title: "Índia", text: "Previsão: novembro de 2027." },
  { time: "2028", title: "Cidade do Cabo, África do Sul", text: "Primeira Final no continente africano." },
];

const roadmap = [
  {
    title: "Cronômetro RoboMission",
    text: "Tempo de rodada, avisos sonoros e modo treino para a mesa.",
    icon: Timer,
  },
  {
    title: "Pontuador por temporada",
    text: "Missões da mesa com a pontuação oficial e histórico de rodadas.",
    icon: Calculator,
  },
  {
    title: "Checklist e documentos",
    text: "Regras gerais, desafio da temporada e Q&A num só lugar.",
    icon: ClipboardList,
  },
];

/* ============================================================== PÁGINA */
export default function Page() {
  return (
    <>
      <Navbar />

      {/* ================================================================ HERO */}
      <header className="relative isolate flex min-h-[calc(100svh-80px)] items-center overflow-hidden bg-[var(--stage-night)] text-white">
        {/* foto da mesa de RoboMission com parallax leve */}
        <Parallax speed={0.15} className="absolute inset-0 -z-20 [&>div]:h-full">
          <div className="relative h-full scale-[1.15]">
            <Image
              src={asset("/images/competitions/wro/mesa.webp")}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover object-[60%_center]"
            />
          </div>
        </Parallax>
        {/* escurece a esquerda (texto) e funde na faixa escura dos números */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{
            background:
              "linear-gradient(90deg, var(--stage-night) 0%, color-mix(in oklab, var(--stage-night) 85%, transparent) 35%, color-mix(in oklab, var(--stage-night) 20%, transparent) 70%, transparent 100%), linear-gradient(to bottom, transparent 55%, var(--stage-night) 100%)",
          }}
        />

        <Bolt
          size={56}
          tone="accent"
          motion="wiggle"
          className="absolute left-[46%] top-16 hidden lg:block"
        />
        <Sparkle
          size={36}
          tone="info"
          motion="float"
          className="absolute bottom-28 left-[6%] hidden md:block"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 py-24 sm:px-8 md:px-12">
          <div className="max-w-2xl">
            <Reveal>
              <div className="flex flex-wrap items-center gap-3">
                <StickerTag tone="accent" rotate={-3} size="lg">
                  Em breve no RoboStage
                </StickerTag>
              </div>
            </Reveal>

            <Reveal delay={120}>
              <p className="stage-kicker mt-8 text-white/55">/ WRO®</p>
              <h1 className="stage-display mt-2 text-[clamp(3rem,8vw,6.5rem)] leading-[0.9]">
                World Robot{" "}
                <span className="stage-noise inline-block -rotate-1 bg-primary px-3 italic text-primary-content">
                  Olympiad
                </span>
              </h1>
            </Reveal>

            <Reveal delay={240}>
              <p className="mt-6 max-w-xl text-lg text-white/80 sm:text-xl">
                A olimpíada mundial de robótica para estudantes de 8 a 22 anos.
                Missões autônomas, projetos de inovação, carros autônomos e
                partidas ao vivo, num só campeonato.
              </p>
            </Reveal>

            <Reveal delay={360}>
              <div className="mt-10 flex flex-col gap-4 sm:flex-row">
                <ButtonLink
                  href="/sign-up"
                  size="lg"
                  iconLeft={<Bell size={18} aria-hidden />}
                >
                  Quero ser avisado
                </ButtonLink>
                <ButtonLink
                  href="#categorias"
                  tone="ghost"
                  size="lg"
                  shape="rounded"
                  iconRight={<ArrowRight size={18} aria-hidden />}
                  className="text-white hover:bg-white/10"
                >
                  Conhecer as categorias
                </ButtonLink>
              </div>
            </Reveal>
          </div>
        </div>
      </header>

      <main id="conteudo" className="relative overflow-x-clip">
        {/* ========================================================= NÚMEROS */}
        <Section tone="night" edgeBottom="gear" innerClassName="pt-4 pb-20">
          <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-8 md:grid-cols-4">
            {stats.map((s, i) => (
              <li key={s.label}>
                <Reveal delay={i * 80}>
                  <p className="stage-display text-4xl tabular-nums sm:text-5xl">
                    {s.plain ? (
                      s.value
                    ) : (
                      <CountUp value={s.value} prefix={s.prefix ?? ""} />
                    )}
                  </p>
                  <p className="mt-2 text-sm opacity-60">{s.label}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </Section>

        {/* ============================================================ TEMA */}
        <Section innerClassName="pt-28">
          <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
            <Reveal>
              <Kicker>TEMA DA TEMPORADA 2026</Kicker>
              <h2 className="stage-display mt-3 text-4xl sm:text-5xl">
                Robots Meet{" "}
                <Highlight variant="block" tone="accent">
                  Culture
                </Highlight>
              </h2>
              <p className="mt-6 text-lg text-base-content/70">
                Em 2026, as equipes investigam como robôs podem ajudar a criar,
                proteger e difundir arte, história e patrimônio cultural, e
                como a tecnologia pode ajudar comunidades a contar as próprias
                histórias.
              </p>
            </Reveal>

            <Reveal effect="pop" delay={120}>
              <Card featured tone="paper" className="relative">
                <Sparkle
                  size={40}
                  tone="accent"
                  motion="spin"
                  className="absolute -right-4 -top-5"
                />
                <StickerTag tone="success" size="sm" rotate={-2}>
                  Brasil nas Américas
                </StickerTag>
                <p className="mt-4 text-xl font-black leading-snug tracking-tight">
                  Robótica + literatura de cordel
                </p>
                <p className="mt-2 text-base-content/70">
                  Com o projeto &ldquo;Ritmo&rdquo;, a equipe All Might Kids
                  (Sesi Senai Parangaba, CE) venceu a etapa das Américas da WRO
                  em setembro de 2026, levando a cultura nordestina para o
                  tema da temporada.
                </p>
              </Card>
            </Reveal>
          </div>
        </Section>

        <Marquee
          tone="primary"
          tilt={-1.5}
          speed={40}
          items={[
            "RoboMission",
            "Future Innovators",
            "Future Engineers",
            "RoboSports",
            "Robots Meet Culture",
            "Em breve no RoboStage",
          ]}
          className="z-20"
        />

        {/* ====================================================== CATEGORIAS */}
        <Section id="categorias" tone="muted" innerClassName="py-28">
          <div className="mx-auto max-w-7xl">
            <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <Kicker>CATEGORIAS</Kicker>
                <h2 className="stage-display mt-3 text-3xl sm:text-5xl">
                  Quatro jeitos de{" "}
                  <span className="stage-noise mt-2 inline-block -rotate-1 bg-primary px-3 py-1 italic text-primary-content">
                    competir
                  </span>
                </h2>
              </div>
              <p className="max-w-sm text-base-content/65">
                Cada equipe disputa uma única categoria por temporada. As
                faixas etárias seguem o ano de nascimento.
              </p>
            </Reveal>

            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map(({ title, age, groups, description, icon: Icon, color }, i) => (
                <Reveal key={title} delay={i * 80} className="h-full">
                  <Card interactive corner className="flex h-full cursor-default flex-col">
                    <span
                      className={`stage-noise stage-shadow-sm grid size-12 place-items-center rounded-tl-lg rounded-br-lg ${color}`}
                    >
                      <Icon size={22} aria-hidden />
                    </span>
                    <h3 className="stage-display mt-5 text-2xl">{title}</h3>
                    <p className="stage-kicker mt-1 text-base-content/50">{groups}</p>
                    <p className="mt-3 flex-1 text-sm leading-6 text-base-content/70">
                      {description}
                    </p>
                    <div className="mt-6 flex items-center justify-between border-t border-base-300 pt-4">
                      <StickerTag tone="ink" size="sm" shadow={false}>
                        {age}
                      </StickerTag>
                      <StatusBadge status="soon" />
                    </div>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </Section>

        {/* ===================================================== COMO CHEGAR */}
        <Section innerClassName="py-28">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <Kicker>O CAMINHO</Kicker>
              <h2 className="stage-display mt-3 text-3xl sm:text-4xl">
                Da escola ao{" "}
                <Highlight variant="underline" tone="primary">
                  palco mundial
                </Highlight>
              </h2>
            </Reveal>
            <Reveal delay={120}>
              <Steps items={path} className="mt-12" />
            </Reveal>
          </div>
        </Section>

        {/* ================================================= FINAL MUNDIAL */}
        <Section tone="muted" innerClassName="py-28">
          <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-[1fr_1.1fr]">
            <Reveal effect="pop" className="relative order-2 md:order-1">
              <Trophy
                size={44}
                aria-hidden
                className="absolute -left-3 -top-6 z-10 rotate-[-12deg] text-accent"
              />
              <CountdownCard
                title="Final Internacional WRO 2026"
                date="2026-12-08T09:00:00-04:00"
                location="San Juan, Porto Rico · 08–10 dez"
                tone="primary"
              />
            </Reveal>

            <Reveal className="order-1 md:order-2">
              <Kicker>FINAL INTERNACIONAL</Kicker>
              <h2 className="stage-display mt-3 text-3xl sm:text-4xl">
                Um país-sede{" "}
                <Highlight variant="block" tone="primary">
                  por ano
                </Highlight>
              </h2>
              <Timeline items={finals} className="mt-10" />
            </Reveal>
          </div>
        </Section>

        {/* ======================================== O QUE VEM NO ROBOSTAGE */}
        <Section innerClassName="py-28">
          <div className="mx-auto max-w-6xl">
            <Reveal className="text-center">
              <Kicker>NO ROBOSTAGE</Kicker>
              <h2 className="stage-display mt-3 text-3xl sm:text-5xl">
                A WRO está{" "}
                <span className="stage-noise inline-block rotate-1 bg-accent px-3 py-1 italic text-accent-content">
                  chegando
                </span>
              </h2>
              <p className="mx-auto mt-5 max-w-2xl text-lg text-base-content/70">
                Assim como fizemos com a FLL, a FTC e a OBR, estamos preparando
                ferramentas para equipes da WRO treinarem e pontuarem. Começando
                pela RoboMission.
              </p>
            </Reveal>

            <div className="mt-14 grid items-center gap-10 md:grid-cols-2">
              <Reveal effect="pop" className="relative">
                <Gear
                  size={64}
                  tone="primary"
                  motion="spin"
                  className="absolute -left-5 -top-6 z-10"
                />
                <div className="stage-shadow-lg relative aspect-[3/2] overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300">
                  <Image
                    src={asset("/images/competitions/wro/robos.webp")}
                    alt="Robôs de RoboMission montados com peças LEGO® sobre a mesa"
                    fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <span className="absolute -bottom-4 right-6">
                  <StickerTag tone="accent" rotate={-4}>
                    Começando pela RoboMission
                  </StickerTag>
                </span>
              </Reveal>

              <ul className="space-y-4">
                {roadmap.map(({ title, text, icon: Icon }, i) => (
                  <li key={title}>
                    <Reveal delay={i * 90}>
                      <Card corner className="flex items-start gap-4 border-2 border-dashed border-base-300 bg-transparent">
                        <span className="grid size-11 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-base-200 text-base-content">
                          <Icon size={20} aria-hidden />
                        </span>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="text-lg font-black tracking-tight">{title}</h3>
                            <StickerTag tone="paper" size="sm" rotate={3}>
                              Planejado
                            </StickerTag>
                          </div>
                          <p className="mt-1 text-sm leading-6 text-base-content/65">{text}</p>
                        </div>
                      </Card>
                    </Reveal>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        {/* ============================================================= CTA */}
        <section className="relative isolate overflow-hidden text-white">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
            <SectionEdge variant="gear" color="var(--color-base-100)" direction="down" />
          </div>
          <Image
            src={asset("/images/competitions/wro/fileira.webp")}
            alt=""
            fill
            sizes="100vw"
            className="-z-20 object-cover object-center"
          />
          <div
            aria-hidden
            className="absolute inset-0 -z-10"
            style={{
              background:
                "linear-gradient(to bottom, color-mix(in oklab, var(--stage-night) 80%, transparent), color-mix(in oklab, var(--stage-night) 92%, transparent) 65%, var(--stage-night))",
            }}
          />
          <div className="relative mx-auto max-w-5xl px-6 pb-24 pt-36 text-center">
            <Reveal>
              <div className="flex justify-center gap-3 opacity-80">
                <Globe2 size={20} aria-hidden />
                <Users size={20} aria-hidden />
                <Medal size={20} aria-hidden />
                <Plane size={20} aria-hidden />
              </div>
              <h2 className="stage-display mt-6 text-4xl leading-tight md:text-5xl">
                Sua equipe vai para a WRO?
              </h2>
              <p className="mx-auto mt-6 max-w-3xl text-lg opacity-70 md:text-xl">
                Crie sua conta grátis e seja das primeiras a usar as ferramentas
                da WRO no RoboStage quando elas forem lançadas.
              </p>
              <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
                <ButtonLink
                  href="/sign-up"
                  size="lg"
                  iconLeft={<UserPlus size={20} aria-hidden />}
                >
                  Criar conta grátis
                </ButtonLink>
                <ButtonLink
                  href="https://wro-association.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  tone="ghost"
                  size="lg"
                  shape="rounded"
                  iconRight={<ArrowRight size={18} aria-hidden />}
                  className="text-white hover:bg-white/10"
                >
                  Site oficial da WRO
                <NewTabNote /></ButtonLink>
              </div>
              <p className="mx-auto mt-12 max-w-2xl text-xs opacity-40">
                WRO® e World Robot Olympiad® são marcas da World Robot Olympiad
                Association. O RoboStage não é afiliado à WRO nem ao seu
                organizador nacional.
              </p>
            </Reveal>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

import { asset } from "@/lib/assets";
import Image from "next/image";
import Link from "@robostage/stageui/core/StageLink";
import { ArrowRight, ArrowUpRight, CalendarDays, FolderGit2, HeartHandshake, LifeBuoy, type LucideIcon } from "lucide-react";

import {
  Accordion,
  ButtonLink,
  Card,
  Gear,
  Marquee,
  Mascot,
  Reveal,
  Section,
  SectionTitle,
  TiltCard,
  cn,
} from "@robostage/stageui";
import { EsmMark } from "@/features/institutional/components/every-stage-matters/EsmMark";
import { RoboticarMark } from "@/features/institutional/components/roboticar/RoboticarMark";
import { LEAGUES, LEAGUE_ENTRIES, MOVEMENTS, leaguePath, type HomeLeague } from "../lib/home-data";
import ClassEntry from "@/features/ensino/components/ClassEntry";
import { ScoreDemo } from "@/features/guide/components/Demos";
import { LessonDemo } from "@/features/guide/components/LessonDemo";
import { DEMO_MISSIONS } from "@/features/guide/lib/demo-missions";
import { getEvents } from "@/features/events/lib/events.server";
import { brasiliaToday, upcoming } from "@/features/events/lib/event-core";
import NextEvents from "@/features/events/components/NextEvents";
import { CompetitionLogo } from "@/features/leagues/shared/components/CompetitionLogo";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import { EventCodeForm } from "./EventCodeForm";
import { ShowliveDemo } from "./ShowliveDemo";
import { AccountLink, CelebrateSignUp, ChapterNumeral } from "./StoryDecor";
import { ToolsExplorer } from "./ToolsExplorer";
import { EmotionsMark } from "@/features/emotions/components/Glyphs";
import { textLink } from "@/components/kit/TextLink";

/* ================================================================== */
/*  A história da home, em cinco capítulos:                             */
/*    01 Competições → as ligas e uma amostra do pontuador              */
/*    02 Ao vivo     → ShowLive: da mesa ao telão, para mexer           */
/*    03 Treinar     → ferramentas pelo momento de uso (ToolsExplorer)  */
/*    04 Aprender    → publicar uma aula e entrar em uma                */
/*    05 Fazer parte → os movimentos do RoboStage                       */
/*  Cada capítulo fecha com uma ação curta; o CTA final fecha a página. */
/*                                                                      */
/*  Hierarquia: h1 no hero; h2 por capítulo; h3 por grupo; h4 por card. */
/*  scroll-mt-32: navbar (4rem) + índice dos capítulos (3rem) + folga.  */
/* ================================================================== */

const CHAPTER_ANCHOR = "scroll-mt-32";

/* ============================================== FAIXA ENTRE HERO E HISTÓRIA */

/** Os verbos da temporada, em fita inclinada: a ponte entre o hero e o capítulo 01. */
const seasonVerbs = ["Treine", "Pontue", "Cronometre", "Teste", "Planeje", "Avalie", "Compita", "Faça parte"];

export function SeasonStrip() {
  return (
    <div className="relative z-10 -my-1 overflow-hidden py-3">
      <Marquee items={seasonVerbs} tone="ink" tilt={-1.5} speed={42} />
    </div>
  );
}

/* =================================================== 01 · COMPETIÇÕES */

const leagueArt: Record<HomeLeague, string> = {
  fll: asset("/images/home/banner_hero_fll.webp"),
  obr: asset("/images/home/banner_hero_obr.webp"),
  ftc: asset("/images/home/banner_hero_ftc.webp"),
  wro: asset("/images/competitions/wro/fileira.webp"),
  frc: asset("/images/home/banner_hero_frc.webp"),
};

export function CompetitionsChapter() {
  return (
    <Section id="competicoes" className={CHAPTER_ANCHOR}>
      <div className="relative isolate mx-auto max-w-6xl">
        <ChapterNumeral n="01" />
        <Reveal>
          <SectionTitle
            kicker="/ CAPÍTULO 01 · COMPETIÇÕES"
            title="Escolha a sua"
            highlight="competição."
            description="Cada uma tem o próprio espaço, com pontuador, timers, documentos e estratégia."
          />
        </Reveal>

        <ul className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-6">
          {LEAGUES.map((l, i) => {
            const e = LEAGUE_ENTRIES[l];
            return (
              <li
                key={l}
                className={cn(
                  "flex min-w-0 flex-col overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100",
                  // Cinco ligas: duas na primeira linha, três na segunda.
                  i < 2 ? "lg:col-span-3" : "lg:col-span-2",
                )}
              >
                <Link href={leaguePath(l)} className="group relative block focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary">
                  <div className="relative aspect-[16/9] overflow-hidden">
                    <Image src={leagueArt[l]} alt="" fill sizes="(min-width: 768px) 36rem, 100vw" className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
                  </div>
                  <div className="flex items-center gap-3 px-5 pb-1 pt-5">
                    <CompetitionLogo competition={l} className="h-11" />
                    <div className="min-w-0">
                      <h3 className="text-xl font-black leading-tight tracking-tight group-hover:underline">{e.name}</h3>
                      <span className="text-sm text-base-content/75">{e.context}</span>
                    </div>
                  </div>
                </Link>
                <ul className="flex flex-1 flex-col px-5 pb-4 pt-2">
                  {e.shortcuts.map(({ icon: Icon, label, href }) => (
                    <li key={href} className="border-t border-base-300 first:border-0">
                      <Link href={href} className="group flex min-h-12 items-center gap-3 font-semibold hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
                        <Icon size={18} aria-hidden className="shrink-0 text-base-content/65 group-hover:text-primary" />
                        <span className="flex-1">{label}</span>
                        <ArrowRight size={16} aria-hidden className="shrink-0 text-base-content/50 transition-transform group-hover:translate-x-1" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>

        <div className="mt-20 grid items-start gap-x-14 gap-y-6 lg:grid-cols-[1fr_1.35fr] [&>*]:min-w-0">
          <div className="lg:sticky lg:top-28">
            <h3 className="stage-display text-3xl sm:text-4xl">Pontue agora</h3>
            <p className="mt-4 leading-7 text-base-content/80">
              Estas são duas missões reais da temporada BIOGLOW. Marque o que o seu robô faria e veja o total.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/fll/score/bioglow" iconRight={<ArrowRight size={17} aria-hidden />}>
                Pontuar a rodada toda
              </ButtonLink>
              <ButtonLink href="/obr/score" tone="outline">
                Pontuar OBR
              </ButtonLink>
            </div>
          </div>
          <ScoreDemo missions={DEMO_MISSIONS} />
        </div>
      </div>
    </Section>
  );
}

/* ======================================================= 02 · AO VIVO */

export async function LiveChapter() {
  // Sem evento publicado no NECTA (ou com ele fora do ar), a lista não aparece.
  const today = brasiliaToday();
  const events = upcoming((await getEvents()).events, today);

  return (
    <Section id="ao-vivo" tone="muted" edgeTop="checker" className={CHAPTER_ANCHOR}>
      <div className="relative isolate mx-auto max-w-6xl">
        <ChapterNumeral n="02" className="sm:-top-24" />
        <Reveal>
          <SectionTitle
            kicker="/ CAPÍTULO 02 · AO VIVO"
            title="Da mesa ao telão,"
            highlight="ao vivo."
            description="O ShowLive cuida do placar da seletiva, do amistoso ou do torneio da escola. Faça o caminho de uma nota: envie, aprove e veja o ranking mudar."
          />
        </Reveal>

        <div className="mt-12">
          <ShowliveDemo />
        </div>

        <div className="mt-12 grid items-center gap-x-12 gap-y-6 rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-5 sm:p-8 lg:grid-cols-[1fr_1.2fr] [&>*]:min-w-0">
          <div>
            <h3 className="text-2xl font-black tracking-tight">Está em um evento agora?</h3>
            <p className="mt-2 leading-7 text-base-content/75">O código abre o telão para o público, a mesa para os árbitros e a sala para os avaliadores. Sem conta.</p>
          </div>
          <EventCodeForm />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ButtonLink href={`${SHOWLIVE_URL}/hub`} iconRight={<ArrowUpRight size={17} aria-hidden />}>
            Criar um evento
          </ButtonLink>
          <ButtonLink href="/showlive" tone="outline">
            Conhecer o ShowLive
          </ButtonLink>
          <ButtonLink href="/news?categoria=eventos" tone="ghost" shape="rounded" iconLeft={<CalendarDays size={17} aria-hidden />}>
            Calendário de eventos
          </ButtonLink>
        </div>

        {events.length > 0 && (
          <div className="mt-20 [&>section]:mb-0">
            <NextEvents events={events} today={today} />
          </div>
        )}
      </div>
    </Section>
  );
}

/* ======================================================= 03 · TREINAR */

export function TrainChapter() {
  return (
    <Section id="treinar" className={CHAPTER_ANCHOR}>
      <div className="relative isolate mx-auto max-w-6xl">
        <ChapterNumeral n="03" />
        <Reveal>
          <SectionTitle
            kicker="/ CAPÍTULO 03 · TREINAR"
            title="Antes da arena,"
            highlight="o treino."
            description="Cada ferramenta resolve uma parte da temporada. Elas estão agrupadas pelo momento em que você vai precisar delas."
          />
        </Reveal>

        <div className="mt-12">
          <ToolsExplorer />
        </div>
      </div>
    </Section>
  );
}

/* ====================================================== 04 · APRENDER */

export function LearnChapter() {
  return (
    <Section id="aprender" tone="muted" className={CHAPTER_ANCHOR}>
      <div className="relative isolate mx-auto max-w-6xl">
        <ChapterNumeral n="04" />
        <Reveal>
          <SectionTitle
            kicker="/ CAPÍTULO 04 · APRENDER"
            title="O professor publica,"
            highlight="a turma abre."
            highlightTone="secondary"
            description="Publique esta aula de teste e veja o que chega para a turma. Depois edite: a página dela só muda quando você publica de novo."
          />
        </Reveal>

        <div className="mt-12">
          <LessonDemo />
        </div>

        <div className="mt-8 grid items-center gap-x-10 gap-y-5 rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-5 sm:p-8 lg:grid-cols-[1fr_1.2fr] [&>*]:min-w-0">
          <div>
            <h3 className="text-2xl font-black tracking-tight">Recebeu uma aula?</h3>
            <p className="mt-2 leading-7 text-base-content/75">
              Entre sem criar conta. Se não tiver um link, abra a{" "}
              <Link href="/aula/exemplo" className={textLink("inline", "text-base-content")}>
                aula de exemplo
              </Link>
              .
            </p>
          </div>
          <ClassEntry />
        </div>
      </div>
    </Section>
  );
}

/* =================================================== 05 · FAZER PARTE */

const community: { icon: LucideIcon; label: string; href: string; external?: boolean }[] = [
  { icon: FolderGit2, label: "Código aberto no GitHub", href: "https://github.com/ohthias/roboStage", external: true },
  { icon: HeartHandshake, label: "Apoie o projeto", href: "/sponsors" },
  { icon: LifeBuoy, label: "Central de ajuda", href: "/help" },
];

/** Um card por movimento; cada um com a identidade da própria página. */
const movementStyle: Record<string, { card: string; kicker: string; text: string; span: string }> = {
  esm: {
    card: "stage-night text-white shadow-[8px_8px_0_0_var(--color-primary)]",
    kicker: "text-white/60",
    text: "text-white/80",
    span: "lg:col-span-7",
  },
  "faz-parte": {
    card: "bg-secondary text-secondary-content shadow-[8px_8px_0_0_var(--color-accent)]",
    kicker: "text-secondary-content/75",
    text: "text-secondary-content/85",
    span: "lg:col-span-5",
  },
  roboticar: {
    card: "stage-paper border border-base-300 bg-base-100 text-base-content hover:border-base-content/40",
    kicker: "text-primary",
    text: "text-base-content/70",
    span: "lg:col-span-5",
  },
  canopy: {
    card: "bg-[#091A07] text-white shadow-[8px_8px_0_0_#9BE15D]",
    kicker: "text-[#9BE15D]",
    text: "text-white/80",
    span: "lg:col-span-7",
  },
};

export function BelongChapter() {
  return (
    <Section id="fazer-parte" className={CHAPTER_ANCHOR}>
      <div className="relative isolate mx-auto max-w-6xl">
        <ChapterNumeral n="05" />
        <Reveal>
          <SectionTitle
            kicker="/ CAPÍTULO 05 · FAZER PARTE"
            title="Robótica vai além"
            highlight="do robô."
            highlightTone="accent"
            description="Os movimentos do RoboStage cuidam do que não aparece no placar: o caminho, as emoções e a comunidade que faz tudo acontecer."
          />
        </Reveal>

        <ul className="mt-12 grid gap-6 lg:grid-cols-12">
          {MOVEMENTS.map((m, i) => {
            const s = movementStyle[m.id];
            return (
              <li key={m.id} className={cn("min-w-0", s.span)}>
                <Reveal delay={i * 80} className="h-full">
                  {/* Inclina seguindo o mouse, com brilho (só mouse; parado no modo leve). */}
                  <TiltCard max={5} className="h-full">
                  <article
                    className={cn(
                      "group relative isolate flex h-full min-h-56 flex-col overflow-hidden rounded-tl-[1.75rem] rounded-br-[1.75rem] p-6 sm:p-8",
                      s.card,
                    )}
                  >
                    {m.id === "esm" && <EsmMark size={300} surface="var(--stage-night)" className="text-white absolute -right-10 -bottom-1/2 hidden sm:inline-block animate-float animate-delay-1000" />}
                    {m.id === "faz-parte" && (
                      <EmotionsMark size={300} className="absolute -right-10 -top-1/2 opacity-[0.3] hidden sm:inline-block animate-spin-slow animation-duration-2000 z-0" />
                    )}
                    {m.id === "roboticar" && <RoboticarMark size={300} className="absolute -right-10 -top-1/2 opacity-[0.15] hidden sm:inline-block animate-float" />}
                    {m.id === "canopy" && (
                      <div aria-hidden className="absolute inset-y-0 right-0 -z-10 w-full sm:w-3/5">
                        <Image
                          src={asset("/images/home/canopy.webp")}
                          alt=""
                          fill
                          sizes="(min-width: 1024px) 40vw, 100vw"
                          className="object-cover opacity-30 sm:opacity-90"
                        />
                        <div className="absolute inset-0 hidden bg-gradient-to-l from-transparent to-[#091A07] sm:block" />
                      </div>
                    )}
                    <p className={cn("stage-kicker", s.kicker)}>/ {m.kicker}</p>
                    <h3 className="stage-display mt-2 max-w-md text-3xl sm:text-4xl">{m.title}</h3>
                    <p className={cn("mt-3 max-w-md flex-1 text-sm leading-6 sm:text-base", s.text)}>{m.text}</p>
                    <Link
                      href={m.href}
                      className="mt-6 inline-flex items-center gap-2 self-start text-sm font-bold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-4px] focus-visible:after:outline-current"
                    >
                      {m.cta}
                      <ArrowRight size={16} aria-hidden className="transition-transform group-hover:translate-x-1" />
                    </Link>
                  </article>
                  </TiltCard>
                </Reveal>
              </li>
            );
          })}
        </ul>

        <Reveal delay={120}>
          <div className="mt-10 flex flex-col gap-4 border-t border-base-300 pt-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-md text-sm leading-6 text-base-content/70">
              Um projeto independente, feito junto com equipes, organizadores e voluntários.
            </p>
            <ul className="flex flex-wrap gap-2">
              {community.map(({ icon: Icon, label, href, external }) => {
                const cls =
                  "inline-flex min-h-11 items-center gap-2 rounded-tl-lg rounded-br-lg border border-base-300 bg-base-100 px-4 text-sm font-semibold transition-colors hover:border-base-content/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
                return (
                  <li key={href}>
                    {external ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
                        <Icon size={16} aria-hidden />
                        {label}
                        <ArrowUpRight size={14} aria-hidden className="text-base-content/50" />
                        <span className="sr-only"> (abre em nova aba)</span>
                      </a>
                    ) : (
                      <Link href={href} className={cls}>
                        <Icon size={16} aria-hidden />
                        {label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

/* ================================================================== FAQ */

const faq = [
  {
    title: "O RoboStage é gratuito?",
    content:
      "Sim. Criar a conta é grátis, e várias ferramentas, como o pontuador, os timers e o Recall, abrem direto pelo site.",
  },
  {
    title: "Como acompanho um evento ao vivo?",
    content:
      "Use o código que a organização passou em “Acessar evento”. Ele abre o telão no celular ou no computador, sem conta. Árbitros e avaliadores entram pelo mesmo lugar, cada um com o seu código.",
  },
  {
    title: "Como entro em uma aula?",
    content:
      "Abra o link que o professor enviou ou cole em “Entrar em uma aula”, no topo do site. A aula abre no celular ou no computador, sem criar conta.",
  },
  {
    title: "Preciso de conta para usar as ferramentas?",
    content:
      "Não para todas. Aulas, pontuador, timers, Recall, QuickBrick e documentos abrem sem login. A conta libera os recursos da equipe, como o painel, o LabTest e o Engrena.",
  },
  {
    title: "Quais competições são atendidas?",
    content:
      "FIRST LEGO League, FIRST Tech Challenge, OBR, World Robot Olympiad (WRO) e FIRST Robotics Competition (FRC).",
  },
  {
    title: "Funciona no celular?",
    content:
      "Sim. Aulas, pontuador e timers foram pensados para o celular. As ferramentas de desenho do QuickBrick Studio rendem mais no computador.",
  },
  {
    title: "Como sugerir uma ferramenta ou relatar um problema?",
    content:
      "Abra uma issue no GitHub ou fale pela central de ajuda. As sugestões da comunidade orientam as próximas atualizações.",
  },
];

export function FaqSection() {
  return (
    <Section tone="muted" className="[&>div]:border-b-0">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.4fr] [&>*]:min-w-0">
        <Reveal>
          <div className="lg:sticky lg:top-36">
            <SectionTitle kicker="/ DÚVIDAS" title="Antes de" highlight="começar." />
            <Link
              href="/help"
              className="mt-8 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-base-content/75 transition-colors hover:text-primary"
            >
              <LifeBuoy size={18} aria-hidden className="text-success" />
              Mais respostas na central de ajuda
              <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        </Reveal>
        <Reveal delay={100}>
          <Accordion items={faq} defaultOpen={0} />
        </Reveal>
      </div>
    </Section>
  );
}

/* ============================================================ CTA FINAL */

const steps = ["Crie a conta", "Monte a equipe", "Treine e compare a evolução"];

export function FinalCta() {
  return (
    <Section>
      <Reveal effect="pop">
        <Card
          tone="secondary"
          featured
          className="stage-grid-on-color relative mx-auto max-w-6xl overflow-hidden rounded-tl-[2.5rem] rounded-br-[2.5rem] px-6 py-12 sm:px-14 sm:py-14"
        >
          <Gear size={190} tone="accent" motion="spin" className="absolute -right-12 -top-12 hidden sm:inline-block" />
          {/* Bit acenando no canto do convite. */}
          <Mascot size={96} tone="paper" motion="wiggle" className="absolute bottom-8 right-10 hidden md:inline-block" />

          <div className="relative max-w-2xl">
            <p className="stage-kicker text-secondary-content/75">/ A PRÓXIMA RODADA COMEÇA AQUI</p>
            <h2 className="stage-display mt-4 text-3xl sm:text-5xl">Existe um lugar esperando pela sua equipe.</h2>

            <ol className="mt-7 grid gap-3 sm:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s} className="flex items-center gap-3 text-sm font-semibold text-secondary-content/90">
                  <span className="grid size-8 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-secondary-content/15 font-mono text-xs">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {s}
                </li>
              ))}
            </ol>

            <div className="mt-9 flex flex-wrap gap-3">
              <CelebrateSignUp />
              <AccountLink />
            </div>
          </div>
        </Card>
      </Reveal>
    </Section>
  );
}

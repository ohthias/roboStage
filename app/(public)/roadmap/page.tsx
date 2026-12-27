import type { Metadata } from "next";
import {
  ArrowDown,
  ArrowRight,
  Blocks,
  BookOpen,
  Boxes,
  Cuboid,
  Database,
  FlaskConical,
  Layers,
  Map as MapIcon,
  NotebookPen,
  Radio,
  Rocket,
  ShieldCheck,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import {
  ButtonLink,
  Callout,
  Card,
  CountdownCard,
  FactList,
  Highlight,
  Reveal,
  Section,
  SectionTitle,
  StickerTag,
  Timeline,
  toneText,
} from "@robostage/stageui";
import { IconTile, LinkCard, PublicCta, ToneLabel } from "@/features/institutional/components/public/PublicKit";
import {
  NEXT_VERSION,
  cycles,
  itemStatusHint,
  itemStatusLabel,
  type ItemStatus,
  fronts,
  indicators,
  positioning,
  priorities,
  secondHalf,
  structuralProjects,
} from "@/features/institutional/lib/roadmap-2027";

export const metadata: Metadata = {
  title: "Roadmap 2027",
  description:
    "O planejamento do RoboStage para 2027: seis ciclos no primeiro semestre, consolidação no segundo, FRC e WRO, LabTest Competitivo, ShowLive, Engrena e um ecossistema aberto à comunidade.",
};

const frontIcons: Record<string, LucideIcon> = {
  competicoes: Trophy,
  quickbrick: Cuboid,
  showlive: Radio,
  labtest: FlaskConical,
  engrena: NotebookPen,
  ecossistema: Blocks,
};

const projectIcons: LucideIcon[] = [Layers, Boxes, Trophy, Users, Database, ShieldCheck, BookOpen];

const priorityTone = { P0: "primary", P1: "secondary", P2: "accent", P3: "paper" } as const;

const statusLabel = { lancado: "lançado", proximo: "próxima", planejado: "planejado" } as const;

const itemStatusClass: Record<ItemStatus, string> = {
  pronto: "bg-success/15 text-success",
  andamento: "bg-accent/20 text-base-content/80",
  planejado: "bg-base-200 text-base-content/60",
  explorando: "border border-dashed border-base-300 text-base-content/45",
};

function StatusPill({ status }: { status: ItemStatus }) {
  return (
    <span
      title={itemStatusHint[status]}
      className={`stage-label inline-block shrink-0 whitespace-nowrap rounded-tl-md rounded-br-md px-1.5 py-0.5 ${itemStatusClass[status]}`}
    >
      {itemStatusLabel[status]}
    </span>
  );
}

function StatusList({ items, className = "" }: { items: { text: string; status: ItemStatus }[]; className?: string }) {
  return (
    <ul className={`space-y-2.5 text-sm leading-6 text-base-content/65 ${className}`}>
      {items.map(({ text, status }) => (
        <li key={text} className="flex items-start justify-between gap-3">
          <span className="min-w-0">{text}</span>
          <StatusPill status={status} />
        </li>
      ))}
    </ul>
  );
}

function StatusLegend({ className = "" }: { className?: string }) {
  return (
    <dl className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-4 ${className}`}>
      {(Object.keys(itemStatusLabel) as ItemStatus[]).map((st) => (
        <div key={st} className="flex items-start gap-3">
          <dt>
            <StatusPill status={st} />
          </dt>
          <dd className="text-xs leading-5 text-base-content/55">{itemStatusHint[st]}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function RoadmapPage() {
  const [first] = cycles;

  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <PageHero
          kicker="ROADMAP · JANEIRO — DEZEMBRO 2027"
          title="Roadmap 2027"
          lead="O ano de"
          highlight="expandir e consolidar."
          description="Uma versão por mês, cada uma fechando o que já começou antes de abrir algo novo. Cada item mostra em que pé está: pronto, em andamento, planejado ou ainda em estudo."
          actions={
            <>
              <ButtonLink href="#ciclos" size="lg" iconRight={<ArrowDown size={20} aria-hidden />}>
                Ver os ciclos
              </ButtonLink>
              <ButtonLink href="/changelog" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowRight size={18} aria-hidden />}>
                O que já mudou
              </ButtonLink>
            </>
          }
          aside={
            <>
              <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
                <span className="inline-flex items-center gap-2 font-mono text-xs text-base-content/60">
                  <MapIcon size={13} className="text-primary" aria-hidden /> roadmap-2027.json
                </span>
                <span className="stage-kicker text-[10px] text-base-content/35">1º semestre</span>
              </div>
              <ol className="divide-y divide-base-300">
                {cycles.map((c) => (
                  <li key={c.version} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="w-16 font-mono text-xs text-base-content/45">{c.version}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
                    <span className={`font-mono text-[11px] ${c.status === "proximo" ? "font-bold text-primary" : "text-base-content/45"}`}>
                      {c.status === "proximo" ? "próxima" : c.month.slice(0, 3).toLowerCase()}
                    </span>
                  </li>
                ))}
              </ol>
              <div className="stage-night px-5 py-3 font-mono text-[11px] leading-6 sm:text-xs">
                <span className="opacity-60">a v2026.11 saiu do plano ·</span> o ciclo começa na {NEXT_VERSION.version}
              </div>
            </>
          }
        />

        {/* ========================================================= CICLOS */}
        <Section id="ciclos" tone="muted" edgeTop="torn">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ 1º SEMESTRE · EXPANSÃO"
                title="Seis ciclos,"
                highlight="uma versão por mês."
                description="Cada mês acompanha o calendário das competições: a FRC na temporada de construção, a FTC e a OBR na época das etapas nacionais e o legado da FLL antes da troca de programas, em agosto."
              />
            </Reveal>
            <Reveal delay={60}>
              <StatusLegend className="mt-10" />
            </Reveal>

            <div className="mt-14 grid items-start gap-10 lg:grid-cols-[minmax(0,24rem)_1fr]">
              <Reveal effect="pop">
                <CountdownCard title={NEXT_VERSION.title} date={NEXT_VERSION.date} tone="primary" />
                <p className="mt-4 font-mono text-xs text-base-content/50">Data prevista. Pode mudar até o lançamento.</p>
              </Reveal>
              <Reveal delay={100}>
                <ToneLabel tone={first.tone}>
                  {first.version} · {first.month.toUpperCase()} · PRÓXIMA
                </ToneLabel>
                <h3 className="stage-display mt-2 text-3xl leading-tight sm:text-4xl">
                  {first.name}: <Highlight tone="accent">{first.theme}.</Highlight>
                </h3>
                <p className="mt-4 max-w-2xl text-base leading-7 text-base-content/70 sm:text-lg">{first.text}</p>
                <StatusList items={first.items} className="mt-6 max-w-2xl" />
              </Reveal>
            </div>

            <ol className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {cycles.map((c, i) => {
                const next = c.status === "proximo";
                return (
                  <li key={c.version}>
                    <Reveal delay={(i % 3) * 60} className="h-full">
                      <Card
                        corner={!next}
                        featured={next}
                        interactive
                        className={`flex h-full flex-col border ${next ? "border-primary/40" : "border-base-300"}`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-mono text-xs tracking-widest text-base-content/45">{c.version}</span>
                          <span
                            className={`stage-label rounded-tl-md rounded-br-md px-1.5 py-0.5 ${
                              next ? "bg-primary text-primary-content" : "bg-base-200 text-base-content/55"
                            }`}
                          >
                            {statusLabel[c.status]}
                          </span>
                        </div>
                        <ToneLabel tone={c.tone} className="mt-6">
                          {c.month.toUpperCase()} · {c.theme.toUpperCase()}
                        </ToneLabel>
                        <h3 className="mt-1 text-xl font-black tracking-tight">{c.name}</h3>
                        <p className="mt-2 text-sm leading-6 text-base-content/60">{c.text}</p>
                        <StatusList items={c.items} className="mt-4 border-t border-dashed border-base-300 pt-4 text-[13px]" />
                      </Card>
                    </Reveal>
                  </li>
                );
              })}
            </ol>
          </div>
        </Section>

        {/* ===================================================== 2º SEMESTRE */}
        <Section>
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.2fr] [&>*]:min-w-0">
            <Reveal>
              <SectionTitle
                kicker="/ 2º SEMESTRE · CONSOLIDAÇÃO"
                title="Menos funcionalidade solta,"
                highlight="mais integração."
                highlightTone="secondary"
                description="A BIOGLOW é a última temporada da FLL. Em agosto entram a LEGO League, o novo programa K-8 da FIRST e o TBR, e isso vem antes de qualquer módulo novo."
              />
              <Callout type="info" title="São direções, não datas" className="mt-8">
                Os temas do segundo semestre orientam o trabalho e podem mudar com o que acontecer no primeiro. Eles não são
                compromissos de lançamento.
              </Callout>
            </Reveal>
            <Reveal delay={100}>
              <Timeline
                items={secondHalf.map(({ month, direction, text, tone }) => ({
                  time: month,
                  title: direction,
                  text,
                  tone,
                }))}
              />
            </Reveal>
          </div>
        </Section>

        {/* ======================================================== FRENTES */}
        <Section tone="muted" edgeTop="wave">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ FRENTES DE DESENVOLVIMENTO"
                title="Seis frentes que"
                highlight="se completam."
                highlightTone="accent"
                description="Todos os ciclos trabalham sobre as mesmas seis frentes. Boa parte delas já tem base pronta."
              />
            </Reveal>
            <ul className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {fronts.map(({ id, title, items, tone }, i) => (
                <li key={id}>
                  <Reveal delay={(i % 3) * 60} className="h-full">
                    <Card corner className="flex h-full flex-col border border-base-300">
                      <div className="flex items-center justify-between">
                        <IconTile icon={frontIcons[id] ?? Blocks} tone={tone} />
                        <span className="font-mono text-xs tracking-widest text-base-content/40">{String(i + 1).padStart(2, "0")}</span>
                      </div>
                      <h3 className={`mt-6 text-lg font-black tracking-tight ${toneText[tone]}`}>{title}</h3>
                      <StatusList items={items} className="mt-4" />
                    </Card>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* ============================================ PROJETOS ESTRUTURANTES */}
        <Section>
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ O ANO INTEIRO"
                title="Projetos que"
                highlight="atravessam as versões."
                description="Além das entregas de cada ciclo, estes projetos seguem de janeiro a dezembro."
              />
            </Reveal>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {structuralProjects.map(({ title, text }, i) => (
                <li key={title}>
                  <Reveal delay={(i % 4) * 50} className="h-full">
                    <div className="stage-corner flex h-full gap-4 border border-base-300 bg-base-100 p-5">
                      <IconTile icon={projectIcons[i] ?? Layers} tone={(["primary", "secondary", "accent"] as const)[i % 3]} size="sm" />
                      <span className="min-w-0">
                        <span className="block font-bold">{title}</span>
                        <span className="mt-1 block text-sm leading-6 text-base-content/60">{text}</span>
                      </span>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* ===================================================== PRIORIDADES */}
        <Section tone="muted" edgeTop="scallop">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0">
            <Reveal>
              <div className="lg:sticky lg:top-28">
                <SectionTitle
                  kicker="/ PRIORIDADES"
                  title="O que vem"
                  highlight="primeiro."
                  highlightTone="secondary"
                  description="Terminar antes de começar. O que já está quase pronto vem antes de qualquer frente nova."
                />
              </div>
            </Reveal>
            <ol className="grid gap-4">
              {priorities.map(({ level, items }, i) => (
                <li key={level}>
                  <Reveal delay={i * 60}>
                    <Card padded={false} className="overflow-hidden border border-base-300">
                      <div className="flex items-center gap-3 border-b border-base-300 px-5 py-3">
                        <StickerTag tone={priorityTone[level]} size="sm" rotate={-2}>
                          {level}
                        </StickerTag>
                        <span className="font-mono text-xs text-base-content/45">
                          {items.length} {items.length === 1 ? "iniciativa" : "iniciativas"}
                        </span>
                      </div>
                      <ul className="divide-y divide-base-300">
                        {items.map(({ name, goal }) => (
                          <li key={name} className="flex flex-col gap-0.5 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                            <span className="font-semibold">{name}</span>
                            <span className="text-sm text-base-content/60 sm:text-right">{goal}</span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </Section>

        {/* ===================================================== INDICADORES */}
        <Section>
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.4fr] [&>*]:min-w-0">
            <Reveal>
              <SectionTitle
                kicker="/ COMO MEDIR"
                title="Como saber se 2027"
                highlight="está dando certo."
                highlightTone="accent"
                description="Sete indicadores para acompanhar o ano."
              />
            </Reveal>
            <Reveal delay={100}>
              <FactList items={indicators} />
            </Reveal>
          </div>
        </Section>

        {/* ===================================================== DIREÇÃO */}
        <Section tone="muted" edgeTop="gear">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ DIREÇÃO"
                title="A maior mudança de 2027 é"
                highlight="o que o RoboStage é."
                align="center"
              />
            </Reveal>
            <ol className="mt-14 grid gap-5 md:grid-cols-3">
              {positioning.map(({ when, text, tone }, i) => (
                <li key={when}>
                  <Reveal delay={i * 80} className="h-full">
                    <Card
                      corner={when !== "Agora"}
                      featured={when === "Agora"}
                      className={`flex h-full flex-col border ${when === "Agora" ? "border-primary/40" : "border-base-300"}`}
                    >
                      <ToneLabel tone={tone}>{when.toUpperCase()}</ToneLabel>
                      <p className="stage-display mt-3 text-xl leading-snug">{text}</p>
                    </Card>
                  </Reveal>
                </li>
              ))}
            </ol>
            <Reveal delay={200}>
              <LinkCard href="/about" dashed className="mt-10" cardClassName="flex-row items-center justify-between gap-4 bg-transparent px-6 py-4 hover:text-primary">
                <span className="font-semibold">Conheça a história do projeto até aqui.</span>
                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs">
                  sobre <ArrowRight size={14} aria-hidden />
                </span>
              </LinkCard>
            </Reveal>
          </div>
        </Section>

        <PublicCta
          kicker="CONSTRUA COM A GENTE"
          icon={Rocket}
          title="O roadmap também é da comunidade."
          text="Sugira ideias, abra issues ou contribua com código. Muitas das entregas de 2027 começaram em conversas com equipes."
          actions={[
            { label: "Ver no GitHub", href: "https://github.com/ohthias/roboStage", variant: "accent" },
            { label: "Ler o changelog", href: "/changelog", variant: "ghost" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

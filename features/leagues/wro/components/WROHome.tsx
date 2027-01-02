import Image from "next/image";
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Cuboid,
  FileText,
  Hourglass,
  ListCheck,
  MessageSquare,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { ButtonLink, CountdownCard, Reveal, Timeline } from "@robostage/stageui";
import { Section } from "@/components/kit/Section";
import { FeatureCard } from "@/components/kit/FeatureCard";
import { Mais } from "@/components/kit/Mais";
import { SectionTitle } from "@/components/kit/SectionTitle";

import Hero from "@/components/layout/Hero";
import { NewTabNote, TextLink } from "@/components/kit/TextLink";
import { NewsSection } from "@/features/home/components/HomeSections";
import { getLatestNews } from "@/features/institutional/lib/news";
import { asset } from "@/lib/assets";
import { CATEGORIES, LINKS, SEASON, rulesDatePassed } from "../lib/season";
import { SeasonCards } from "@/features/leagues/shared/components/SeasonCards";
import { WRO_SEASONS } from "../lib/seasons";
import { CategoryFinder } from "./CategoryFinder";

type Tool = { icon: LucideIcon; tag: string; title: string; description: string; href: string; tone: "primary" | "secondary" | "accent" };

const tools: Tool[] = [
  {
    icon: Trophy,
    tag: "Pontue",
    title: "Pontuador",
    description: "O Smart Warehouse 2027 e as mesas da RoboMission de 2026, 2025 e 2024, com tempo e melhor rodada.",
    href: "/wro/score",
    tone: "primary",
  },
  {
    icon: Clock,
    tag: "Cronometre",
    title: "Timers",
    description: "RoboMission, Smart Warehouse, partida de RoboSports com duração sorteada e apresentação aos juízes.",
    href: "/wro/timers",
    tone: "secondary",
  },
  {
    icon: BookOpen,
    tag: "Consulte",
    title: "Documentos",
    description: "Regras, tapetes para imprimir e rubricas de cada categoria, com link direto para o arquivo oficial.",
    href: "/wro/docs",
    tone: "accent",
  },
  {
    icon: MessageSquare,
    tag: "Ensaie",
    title: "Recall",
    description: "Perguntas para treinar a conversa com os juízes sobre projeto, robô, código e estratégia.",
    href: "/wro/recall",
    tone: "secondary",
  },
  {
    icon: ListCheck,
    tag: "Confira",
    title: "Confia, mas confira!",
    description: "O que revisar antes das regras, antes da viagem e no dia da etapa.",
    href: "/wro/cheklist",
    tone: "accent",
  },
  {
    icon: Cuboid,
    tag: "Planeje",
    title: "QuickBrick Studio",
    description: "Matriz SWOT e matriz de risco para escolher a estratégia da equipe.",
    href: "/wro/quickbrick",
    tone: "primary",
  },
  {
    icon: FileText,
    tag: "Registre",
    title: "QuickDoc",
    description: "Fichas de teste, relatórios de falha e atas prontos para preencher e imprimir.",
    href: "/wro/docs/quickdoc",
    tone: "secondary",
  },
];

const prep = [
  { title: "Feche a equipe", text: "Duas ou três pessoas e um treinador. Confira se todos cabem na mesma faixa de idade." },
  { title: "Monte uma base confiável", text: "Andar reto, girar 90 graus e parar na linha servem para qualquer mesa. Repita até acertar nove em dez." },
  { title: "Treine com o que já existe", text: "Rode as mesas das três últimas temporadas ou o campo do Smart Warehouse, com tempo e pontuação." },
  { title: "Comece o registro", text: "Anote cada teste e cada decisão. Na Future Engineers, a documentação vale 100 dos 500 pontos." },
];

const calendar = [
  { time: "15 jan 2027", title: "Tarefas de 2027", text: "Data informada pela WRO Suíça, às 8h de Brasília. A WRO Association ainda não confirmou." },
  { time: "2027, a definir", title: "Inscrições no Brasil", text: "Abrem depois do tema e das regras oficiais. A Robomind, organizadora no país, já recebe pré-inscrição." },
  { time: "Ago 2027", title: "Etapa nacional", text: "Em Balneário Camboriú (SC). Os dias ainda não foram divulgados." },
  { time: "4 a 6 nov 2027", title: "Final Internacional", text: "Em Nova Délhi, na Índia." },
];

export default async function WROHome() {
  const news = await getLatestNews(3, "WRO");
  const passed = rulesDatePassed(new Date());
  const ready = CATEGORIES.filter((c) => c.rules2027);
  const waiting = CATEGORIES.filter((c) => !c.rules2027);

  return (
    <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
      <Hero />

      {/* ==================================================== TEMPORADA */}
      <Section id="temporada-2027" tone="muted">
        <div className="mx-auto max-w-7xl">
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] [&>*]:min-w-0">
            <Reveal>
              <SectionTitle
                kicker="/ TEMPORADA 2027"
                title="The Future"
                highlight="of Work."
                highlightTone="accent"
                description="O tema de 2027 é o futuro do trabalho: como robôs e tecnologia podem mudar o jeito de trabalhar."
              />
              <div className="mt-8 space-y-4">
                <p className="flex gap-3 leading-7">
                  <Check size={20} aria-hidden className="mt-1 shrink-0 text-success" />
                  <span>
                    <strong>Já saiu:</strong> as regras da {ready.map((c) => c.name).join(", ")}, com o desafio novo Smart Warehouse.
                  </span>
                </p>
                <p className="flex gap-3 leading-7">
                  <Hourglass size={20} aria-hidden className="mt-1 shrink-0 text-base-content/80" />
                  <span>
                    <strong>Falta:</strong> as regras de {waiting.map((c) => c.name).join(", ").replace(/, ([^,]*)$/, " e $1")}.
                  </span>
                </p>
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/wro/score/2027" iconLeft={<Trophy size={17} aria-hidden />}>
                  Pontuar o Smart Warehouse
                </ButtonLink>
                <ButtonLink href="/wro/docs" tone="outline" iconLeft={<BookOpen size={17} aria-hidden />}>
                  Ler as regras
                </ButtonLink>
              </div>
            </Reveal>

            <Reveal delay={100}>
              {passed ? (
                <div className="rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-7">
                  <h3 className="text-2xl font-black tracking-tight">A data das tarefas chegou</h3>
                  <p className="mt-3 leading-7 text-base-content/80">
                    Confira as regras no site da WRO. O RoboStage troca as mesas de 2026 pelas de 2027 assim que elas forem revisadas.
                  </p>
                  <TextLink href={LINKS.official} variant="action" className="mt-4">
                    Site da WRO Association
                  </TextLink>
                </div>
              ) : (
                <CountdownCard title="Tarefas da temporada 2027" date={SEASON.rulesAt} location="15 jan, 8h em Brasília · previsão" tone="secondary" />
              )}
            </Reveal>
          </div>

          <Reveal delay={80}>
            <h3 className="mt-20 text-2xl font-black tracking-tight">O caminho até a Índia</h3>
            <Timeline items={calendar} className="mt-6" />
          </Reveal>
        </div>
      </Section>

      {/* =================================================== CATEGORIAS */}
      <Section id="categorias">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <SectionTitle
              kicker="/ CATEGORIAS"
              title="Em qual delas a equipe"
              highlight="entra?"
              highlightTone="secondary"
              description="São quatro categorias, com equipes de duas ou três pessoas. As faixas dependem do ano de nascimento."
            />
          </Reveal>
          <div className="mt-10">
            <CategoryFinder />
          </div>
          <p className="mt-6 max-w-3xl text-sm leading-6 text-base-content/75">
            Na Future Engineers, os anos são os do regulamento de 2027. Nas outras, saem das idades de 2026 e podem mudar com as regras novas. A
            etapa nacional pode ter regras próprias.
          </p>
        </div>
      </Section>

      {/* ================================================== PREPARAÇÃO */}
      <Section id="preparacao" tone="night" edgeTop="circuit">
        <div className="mx-auto grid max-w-7xl items-start gap-12 lg:grid-cols-[1fr_1.2fr] [&>*]:min-w-0">
          <Reveal>
            <h2 className="stage-display text-4xl sm:text-5xl">Não espere as regras para começar.</h2>
            <p className="mt-5 max-w-md text-lg leading-8 text-white/80">Quatro coisas que servem para qualquer mesa que a WRO publicar.</p>
            <div className="relative mt-8 aspect-[3/2] overflow-hidden rounded-tl-3xl rounded-br-3xl">
              <Image
                src={asset("/images/competitions/wro/robos.webp")}
                alt="Robôs da RoboMission montados com peças LEGO sobre a mesa"
                fill
                sizes="(min-width: 1024px) 45vw, 100vw"
                className="object-cover"
              />
            </div>
          </Reveal>
          <ol className="space-y-7">
            {prep.map((p, i) => (
              <li key={p.title}>
                <Reveal delay={i * 60} className="flex gap-5">
                  <span aria-hidden className="stage-display w-9 shrink-0 text-4xl leading-none text-accent">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-xl font-black tracking-tight">{p.title}</h3>
                    <p className="mt-1 leading-7 text-white/80">{p.text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
            <li className="list-none pl-14">
              <ButtonLink href="/wro/cheklist" tone="accent" iconRight={<ArrowRight size={17} aria-hidden />}>
                Abrir a checklist
              </ButtonLink>
            </li>
          </ol>
        </div>
      </Section>

      {/* ================================================= FERRAMENTAS */}
      <Section id="ferramentas">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <SectionTitle
              kicker="/ FERRAMENTAS DA WRO"
              title="Prontas para"
              highlight="o próximo treino."
              highlightTone="accent"
              description="Funcionam no celular, sem login. As rodadas ficam salvas no aparelho."
            />
          </Reveal>
          <Mais n={6} total={tools.length} nome="ferramentas">
          <div className="mt-12 grid gap-3 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map(({ icon: Icon, tag, title, description, href, tone }, i) => (
              <Reveal key={href} delay={(i % 3) * 60} className="h-full">
                <FeatureCard title={title} description={description} category={tag} icon={<Icon />} href={href} index={i + 1} tone={tone} />
              </Reveal>
            ))}
          </div>
          </Mais>
        </div>
      </Section>

      {/* =================================================== TEMPORADAS */}
      <Section id="temporadas" innerClassName="pt-4">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <SectionTitle kicker="/ TEMPORADAS DA WRO" title="Pontue qualquer" highlight="temporada." description="A temporada nova e as três anteriores, para treinar com mesas de verdade." />
          </Reveal>
          <SeasonCards competicao="wro" seasons={WRO_SEASONS} className="mt-12" />
        </div>
      </Section>

      {/* ====================================================== BRASIL */}
      <Section id="brasil" tone="muted">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1fr_1.2fr] [&>*]:min-w-0">
          <Reveal>
            {/* O logo tem texto preto: a placa branca mantém a leitura no tema escuro. */}
            <div className="rounded-tl-3xl rounded-br-3xl border border-base-300 bg-white p-8 sm:p-10">
              <Image src={asset("/images/competitions/logo/wro-brasil-logo.png")} alt="World Robot Olympiad Brasil" width={800} height={217} className="h-auto w-full" />
            </div>
          </Reveal>
          <Reveal delay={80}>
            <h2 className="stage-display text-4xl sm:text-5xl">No Brasil, a vaga sai na etapa nacional.</h2>
            <p className="mt-5 leading-8 text-base-content/85">
              A Robomind organiza a WRO no país. A etapa de 2026, em Joinville (SC), reuniu 111 equipes de 11 estados. As mais bem colocadas
              se classificam para eventos internacionais. As inscrições são feitas com a organização, não pelo RoboStage.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <ButtonLink href={LINKS.brazil} target="_blank" rel="noopener noreferrer">
                Pré-inscrição 2027
                <NewTabNote />
              </ButtonLink>
              <TextLink href={LINKS.noic}>Guia do NOIC sobre a WRO</TextLink>
              <TextLink href="/news?categoria=eventos&liga=WRO#lista">Calendário de eventos</TextLink>
            </div>
          </Reveal>
        </div>
      </Section>

      <NewsSection news={news} kicker="/ NOVIDADES" title="O que há de novo" highlight="no RoboStage." />

      <Section innerClassName="py-12">
        <p className="mx-auto max-w-4xl text-center text-sm leading-6 text-base-content/75">
          WRO® e World Robot Olympiad™ são marcas da World Robot Olympiad Association. O RoboStage não é afiliado à WRO nem à Robomind.
          Informações conferidas em 27/12/2026; vale sempre o regulamento oficial.
        </p>
      </Section>
    </main>
  );
}

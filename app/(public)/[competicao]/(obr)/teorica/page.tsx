import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BrainCircuit, Clock, FileQuestion, GraduationCap, Layers, ListChecks, NotebookPen, Timer } from "lucide-react";

import {
  ButtonLink,
  Callout,
  DocCard,
  Gear,
  Kicker,
  Marquee,
  Reveal,
  Section,
  SectionTitle,
  Starburst,
  StickerTag,
  cn,
  toneSoft,
  type Tone,
} from "@robostage/stageui";
import { TeoricaHero } from "@/features/leagues/obr/teorica/components/TeoricaShared";
import { ACERVO, ACERVO_TOTAL, NIVEIS, TEORICA_LINKS, formatDuracao } from "@/features/leagues/obr/teorica/lib/teorica";
import { simuladosDoNivel } from "@/features/leagues/obr/teorica/lib/teorica-simulados";
import { QUESTOES } from "@/features/leagues/obr/teorica/lib/teorica-questoes";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "obr") return {};
  const description =
    "Níveis, conteúdos, provas anteriores com gabarito e testes de conhecimento para estudar para a Modalidade Teórica da OBR.";
  return {
    title: { absolute: "Modalidade Teórica | OBR | RoboStage" },
    description,
    alternates: { canonical: "/obr/teorica" },
    openGraph: { title: "Modalidade Teórica da OBR | RoboStage", description, url: "/obr/teorica", type: "website" },
  };
}

/** Cor da capa do caderno de cada nível no Manual de Estudos. */
const cadernoSwatch: Record<string, string> = {
  Verde: "bg-[#4f7a2a]",
  Vermelho: "bg-[#cf2a2a]",
  Cinza: "bg-[#8a8a8a]",
  Laranja: "bg-[#e5772f]",
  Branco: "bg-white border border-base-300",
  Preto: "bg-[#1b150f]",
};

const nivelTone: Tone[] = ["success", "primary", "neutral", "warning", "secondary", "ink"];

const estudo = [
  {
    icon: NotebookPen,
    title: "Leia o caderno do seu nível",
    text: "O Manual de Estudos lista o que cai em cada nível, por matéria, seguindo a BNCC. Comece por ele e marque o que ainda não viu na escola.",
  },
  {
    icon: FileQuestion,
    title: "Resolva provas anteriores",
    text: "Faça as provas dos últimos anos do seu nível. Os gabaritos finais trazem a prova inteira, a resposta e a regra de correção de cada questão.",
  },
  {
    icon: ListChecks,
    title: "Separe os erros por tema",
    text: "Anote as questões que errou e o assunto de cada uma. Repetir só o que errou rende mais do que refazer a prova inteira.",
  },
  {
    icon: Timer,
    title: "Simule com o relógio",
    text: "Na reta final, faça provas cronometradas, sem calculadora e sem consulta, como no dia da prova.",
  },
];

export default async function TeoricaPage({ params }: Params) {
  const { competicao } = await params;
  // Seção exclusiva da OBR.
  if (competicao !== "obr") notFound();

  const anos = ACERVO.map((a) => a.ano);

  return (
    <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
      <TeoricaHero
        crumb={[{ label: "Teórica" }]}
        title="Modalidade Teórica"
        lead="Robótica que se resolve"
        highlight="com papel e lápis."
        description={
          <p>
            Uma prova de múltipla escolha com o conteúdo da sua série, contextualizado em robôs reais. Aqui você encontra o que
            cai em cada nível, as provas dos anos anteriores com gabarito e testes para treinar.
          </p>
        }
        actions={
          <>
            <ButtonLink href="/obr/teorica/testes" size="lg" iconLeft={<BrainCircuit size={20} />}>
              Fazer um teste
            </ButtonLink>
            <ButtonLink href="/obr/teorica/provas" tone="outline" size="lg" iconLeft={<GraduationCap size={19} />}>
              Provas & gabaritos
            </ButtonLink>
          </>
        }
        aside={
          <Reveal effect="pop" className="relative">
            <Gear size={104} tone="accent" rotate={-12} motion="wiggle" className="absolute -right-3 -top-8 z-10 text-sm" />
            <div aria-hidden className="absolute -bottom-5 -left-5 size-20 rounded-full border-2 border-dashed border-secondary/50" />
            <div className="stage-paper relative overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--color-secondary)]">
              <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
                <span className="font-mono text-xs text-base-content/60">ficha · modalidade teórica</span>
                <span className="font-mono text-[10px] tracking-widest text-base-content/35">OBR</span>
              </div>
              <dl className="grid grid-cols-3 divide-x divide-base-300 border-b border-base-300">
                {[
                  { v: "0–5", l: "NÍVEIS", c: "text-primary" },
                  { v: String(ACERVO_TOTAL), l: "PROVAS", c: "text-secondary" },
                  { v: String(QUESTOES.length), l: "QUESTÕES", c: "text-base-content" },
                ].map(({ v, l, c }) => (
                  <div key={l} className="px-4 py-4">
                    <dt className={cn("text-[10px] font-bold tracking-[0.15em]", c)}>{l}</dt>
                    <dd className="stage-display mt-1 text-3xl tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="stage-night px-5 py-4 font-mono text-[11px] leading-6 sm:text-xs">
                <p className="opacity-60">{"// regras da prova"}</p>
                <p>
                  múltipla escolha <span className="text-accent">·</span> sem calculadora{" "}
                  <span className="text-accent">·</span> sem consulta
                </p>
                <p>
                  fase 1 na escola <span className="text-accent">→</span> fase 2 online
                </p>
              </div>
            </div>
          </Reveal>
        }
      />

      <Marquee
        tilt={-1.5}
        tone="ink"
        speed={40}
        items={["Matemática", "Ciências", "Lógica", "Programação", "Sensores", "Língua Portuguesa", "Inglês", "Atuadores"]}
        className="z-10 mt-[-1px]"
      />

      {/* ============================================================ NÍVEIS */}
      <Section id="niveis" tone="muted">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SectionTitle
              kicker="/ OS SEIS NÍVEIS"
              title="Uma prova para"
              highlight="cada etapa da escola."
              highlightTone="secondary"
              description="O nível depende da série em que você está matriculado. Duração e número de questões seguem o Manual de Estudos 2025."
            />
          </Reveal>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {NIVEIS.map((n, i) => (
              <Reveal key={n.id} delay={Math.min(i, 5) * 60} className="h-full">
                <article className="stage-paper group relative flex h-full flex-col rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-base-content/40 hover:shadow-[6px_6px_0_0_var(--stage-shadow)] motion-reduce:hover:translate-y-0">
                  <div className="flex items-start justify-between gap-3">
                    <span className={cn("stage-display grid size-14 place-items-center rounded-tl-xl rounded-br-xl text-2xl transition-colors", toneSoft[nivelTone[n.id]])}>
                      {n.id}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-base-content/45">
                      <span aria-hidden className={cn("size-3 rounded-sm", cadernoSwatch[n.caderno])} />
                      CADERNO {n.caderno.toUpperCase()}
                    </span>
                  </div>
                  <p className="stage-kicker mt-6 text-[10px] text-base-content/50">{n.etapa.toUpperCase()}</p>
                  <h3 className="mt-1 text-xl font-black tracking-tight">Nível {n.id}</h3>
                  <p className="mt-1 text-sm text-base-content/65">{n.publico}</p>

                  <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
                    {[
                      { icon: Clock, v: formatDuracao(n.duracaoMin), l: "de prova" },
                      { icon: FileQuestion, v: String(n.questoes), l: "questões" },
                      { icon: Layers, v: n.fases === 1 ? "1" : "2", l: n.fases === 1 ? "fase" : "fases" },
                    ].map(({ icon: Icon, v, l }) => (
                      <div key={l} className="rounded-tl-lg rounded-br-lg border border-base-300 bg-base-200/50 px-2 py-2.5">
                        <Icon size={14} className="mx-auto text-base-content/45" aria-hidden />
                        <dd className="mt-1 font-mono text-sm font-bold">{v}</dd>
                        <dt className="text-[10px] text-base-content/50">{l}</dt>
                      </div>
                    ))}
                  </dl>

                  <div className="mt-5 flex-1">
                    <p className="stage-label text-base-content/50">Robótica no nível</p>
                    <ul className="mt-2 space-y-1.5 text-sm leading-5 text-base-content/70">
                      {n.robotica.map((r) => (
                        <li key={r} className="flex gap-2">
                          <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-dashed border-base-300 pt-4">
                    <Link href={`/obr/teorica/testes?nivel=${n.id}`} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
                      Treinar <ArrowRight size={14} />
                    </Link>
                    <Link href={`/obr/teorica/testes?simulado=${simuladosDoNivel(n.id)[0].id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-base-content/60 hover:text-secondary hover:underline">
                      Simulado pronto
                    </Link>
                    <Link href={`/obr/teorica/provas?nivel=${n.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-base-content/60 hover:text-secondary hover:underline">
                      Provas do nível
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          <Reveal>
            <p className="mt-8 text-xs text-base-content/50">
              Fonte: Manual de Estudos da Modalidade Teórica 2025 (OBR). Datas e regras de cada ano saem no Manual de Aplicação.
            </p>
          </Reveal>
        </div>
      </Section>

      {/* ======================================================= COMO ESTUDAR */}
      <Section>
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.9fr_1.2fr] [&>*]:min-w-0">
          <Reveal>
            <SectionTitle
              kicker="/ COMO ESTUDAR"
              title="Quatro passos,"
              highlight="do manual ao simulado."
              highlightTone="accent"
              description="A prova cobra o que você vê na escola. O que muda é o contexto: cada questão parte de um robô ou de uma situação de robótica."
            />
            <Callout type="rule" title="No dia da prova" className="mt-8">
              <p>
                O aluno usa só o próprio conhecimento: sem material de estudo, sem calculadora e sem ajuda do professor. Quem
                desrespeitar o código de conduta pode ser desclassificado.
              </p>
            </Callout>
          </Reveal>

          <ol className="relative grid gap-4">
            <span aria-hidden className="absolute bottom-8 left-[27px] top-8 hidden border-l-2 border-dashed border-base-300 sm:block" />
            {estudo.map(({ icon: Icon, title, text }, i) => (
              <Reveal as="li" key={title} delay={i * 70} className="relative">
                <div className="stage-paper flex gap-4 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5">
                  <span className="stage-noise relative z-10 grid size-14 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-base-content text-base-100">
                    <Icon size={22} strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] tracking-[0.2em] text-base-content/40">PASSO {String(i + 1).padStart(2, "0")}</p>
                    <h3 className="mt-1 text-lg font-black tracking-tight">{title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-base-content/65">{text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </Section>

      {/* ===================================================== DOCS OFICIAIS */}
      <Section tone="muted">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionTitle kicker="/ DOCUMENTOS OFICIAIS" title="Direto da" highlight="fonte." />
              <ButtonLink href="/obr/docs" tone="outline" iconRight={<ArrowRight size={15} />}>
                Todos os documentos da OBR
              </ButtonLink>
            </div>
          </Reveal>
          <div className="mt-10 grid gap-3 md:grid-cols-2">
            <DocCard title="Manual de Estudos 2025" meta="Conteúdos dos níveis 0 a 5 · BNCC" href={TEORICA_LINKS.manualEstudos} />
            <DocCard title="Manual de Aplicação 2025" meta="Fases, datas e regras de aplicação" href={TEORICA_LINKS.manualAplicacao} />
            <DocCard title="Documentos e Manuais" meta={`Acervo completo de provas (${anos.at(-1)} em diante)`} kind="link" href={TEORICA_LINKS.documentos} />
            <DocCard title="Perguntas frequentes" meta="Inscrição, níveis e aplicação" kind="link" href={TEORICA_LINKS.faq} />
          </div>
        </div>
      </Section>

      {/* =============================================================== CTA */}
      <Section tone="secondary" edgeTop="circuit" innerClassName="stage-grid-on-color">
        <div className="relative mx-auto grid max-w-6xl gap-6 md:grid-cols-2">
          <Gear size={110} tone="accent" motion="spin" className="absolute -right-8 -top-20 hidden md:inline-block" />
          {[
            {
              href: "/obr/teorica/provas",
              icon: GraduationCap,
              kicker: "PROVAS & GABARITOS",
              title: `${ACERVO_TOTAL} provas oficiais`,
              text: `De ${anos.at(-1)} a ${anos[0]}, filtradas por nível, com o gabarito final de cada uma.`,
              shadow: "shadow-[8px_8px_0_0_var(--color-accent)]",
            },
            {
              href: "/obr/teorica/testes",
              icon: BrainCircuit,
              kicker: "TESTES DE CONHECIMENTO",
              title: "Treino e simulado",
              text: "Questões no formato da prova, com correção na hora e explicação de cada resposta.",
              shadow: "shadow-[8px_8px_0_0_var(--stage-shadow)]",
            },
          ].map(({ href, icon: Icon, kicker, title, text, shadow }, i) => (
            <Reveal key={href} delay={i * 80} className="h-full">
              <Link
                href={href}
                className={cn(
                  "stage-paper group flex h-full flex-col rounded-tl-[2rem] rounded-br-[2rem] bg-base-100 p-7 text-base-content transition-transform hover:-translate-y-1 motion-reduce:hover:translate-y-0",
                  shadow,
                )}
              >
                <div className="flex items-center justify-between">
                  <span className={cn("grid size-12 place-items-center rounded-tl-xl rounded-br-xl transition-colors", toneSoft.secondary)}>
                    <Icon size={22} />
                  </span>
                  {i === 1 && (
                    <StickerTag tone="primary" size="sm" rotate={4}>
                      Novo
                    </StickerTag>
                  )}
                </div>
                <Kicker className="mt-6">{kicker}</Kicker>
                <h2 className="stage-display mt-2 text-2xl sm:text-3xl">{title}</h2>
                <p className="mt-2 flex-1 text-sm leading-6 text-base-content/65">{text}</p>
                <span className="mt-6 inline-flex items-center gap-1 text-sm font-bold text-secondary">
                  Abrir <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </Section>
    </main>
  );
}

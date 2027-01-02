import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowUpRight, BrainCircuit, FileCheck2, Printer, ScrollText } from "lucide-react";

import { ButtonLink, Callout, Reveal, Section, SectionTitle, cn } from "@robostage/stageui";
import ProvasExplorer from "@/features/leagues/obr/teorica/components/ProvasExplorer";
import { TeoricaHero } from "@/features/leagues/obr/teorica/components/TeoricaShared";
import { ACERVO, ACERVO_TOTAL, TEORICA_LINKS, type NivelId } from "@/features/leagues/obr/teorica/lib/teorica";
import { NewTabNote } from "@/components/kit/TextLink";

type Props = {
  params: Promise<{ competicao: string }>;
  searchParams: Promise<{ nivel?: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "obr") return {};
  const description = "Provas anteriores da Modalidade Teórica da OBR com gabarito, organizadas por ano e nível (0 a 5).";
  return {
    title: { absolute: "Provas e gabaritos | OBR Teórica | RoboStage" },
    description,
    alternates: { canonical: "/obr/teorica/provas" },
    openGraph: { title: "Provas e gabaritos da OBR Teórica | RoboStage", description, url: "/obr/teorica/provas", type: "website" },
  };
}

function parseNivel(v?: string): NivelId | undefined {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 5 ? (n as NivelId) : undefined;
}

const usar = [
  { icon: Printer, title: "Imprima e marque o tempo", text: "Faça a prova como no dia: sem calculadora, sem consulta e com o relógio da duração do seu nível." },
  { icon: FileCheck2, title: "Corrija pelo gabarito final", text: "O gabarito traz cada questão com a resposta e quantos pontos ela vale. Some e veja a nota de 0 a 100." },
  { icon: ScrollText, title: "Volte no que errou", text: "Anote o assunto das questões erradas e procure no Manual de Estudos o conteúdo do seu nível." },
];

export default async function ProvasPage({ params, searchParams }: Props) {
  const { competicao } = await params;
  if (competicao !== "obr") notFound();
  const { nivel } = await searchParams;

  const recente = ACERVO[0].ano;
  const antigo = ACERVO.at(-1)!.ano;

  return (
    <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
      <TeoricaHero
        crumb={[{ label: "Teórica", href: "/obr/teorica" }, { label: "Provas" }]}
        title="Provas & gabaritos"
        lead="O jeito mais direto"
        highlight="de saber o que cai."
        highlightClass="bg-accent text-accent-content"
        description={
          <p>
            Provas oficiais da Modalidade Teórica de {antigo} a {recente}, separadas por nível. Os PDFs abrem no site da OBR; o
            gabarito final já traz a prova completa com as respostas.
          </p>
        }
        actions={
          <>
            <ButtonLink href="#acervo" size="lg" iconLeft={<ArrowDown size={19} />}>
              Ver as provas
            </ButtonLink>
            <ButtonLink href="/obr/teorica/testes" tone="ghost" size="lg" shape="rounded" iconLeft={<BrainCircuit size={18} />}>
              Treinar com testes
            </ButtonLink>
          </>
        }
        aside={
          <Reveal effect="pop">
            <div aria-hidden className="relative mx-auto max-w-sm">
              {/* pilha de provas */}
              {[
                "rotate-6 translate-x-6 bg-base-200",
                "-rotate-3 -translate-x-3 bg-base-100",
              ].map((c) => (
                <div key={c} aria-hidden className={cn("stage-paper absolute inset-0 rounded-tl-3xl rounded-br-3xl border border-base-300", c)} />
              ))}
              <div className="stage-paper relative rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-6 shadow-[8px_8px_0_0_var(--color-accent)]">
                <div className="flex items-center justify-between font-mono text-[10px] tracking-widest text-base-content/45">
                  <span>MODALIDADE TEÓRICA</span>
                  <span>GABARITO FINAL</span>
                </div>
                <p className="stage-display mt-4 text-2xl">Nível 4 · Fase 1</p>
                <p className="text-xs text-base-content/55">8º e 9º anos · 15 questões · 2 horas</p>
                <ol className="mt-5 space-y-2.5">
                  {["a", "b", "c", "d", "e"].map((l, i) => (
                    <li key={l} className="flex items-center gap-3">
                      <span
                        className={cn(
                          "grid size-6 place-items-center rounded-full border font-mono text-[11px] font-bold",
                          i === 2 ? "border-success bg-success text-success-content" : "border-base-300 text-base-content/50",
                        )}
                      >
                        {l}
                      </span>
                      <span className={cn("h-2 rounded-full", i === 2 ? "w-40 bg-success/40" : "w-28 bg-base-300")} />
                    </li>
                  ))}
                </ol>
                <p className="mt-5 border-t border-dashed border-base-300 pt-3 font-mono text-[11px] text-base-content/55">
                  SOLUÇÃO: C · marcou a alternativa correta: 6 pontos
                </p>
              </div>
            </div>
          </Reveal>
        }
      />

      <Section id="acervo" innerClassName="pt-10">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SectionTitle
              kicker={`/ ACERVO · ${ACERVO_TOTAL} PROVAS`}
              title="Escolha o nível"
              highlight="e o ano."
              description="Comece pelas provas mais recentes do seu nível, que seguem o formato atual: uma alternativa correta por questão. Nas mais antigas, algumas questões tinham mais de uma resposta."
            />
          </Reveal>
          <div className="mt-10">
            <ProvasExplorer initialNivel={parseNivel(nivel)} />
          </div>

          <Reveal>
            <Callout type="info" title="Não achou uma prova?" className="mt-12">
              <p>
                Reunimos aqui as provas que conferimos uma a uma. O acervo completo, desde 2007, está em{" "}
                <a href={TEORICA_LINKS.documentos} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-bold text-secondary underline">
                  Documentos e Manuais <ArrowUpRight size={13} />
                <NewTabNote /></a>
                , no site da OBR.
              </p>
            </Callout>
          </Reveal>
        </div>
      </Section>

      <Section tone="muted">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SectionTitle kicker="/ COMO USAR" title="Prova antiga" highlight="vira simulado." highlightTone="secondary" />
          </Reveal>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {usar.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} delay={i * 70} className="h-full">
                <article className="stage-paper h-full rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-6">
                  <div className="flex items-center justify-between">
                    <span className="stage-noise grid size-12 place-items-center rounded-tl-xl rounded-br-xl bg-base-content text-base-100">
                      <Icon size={21} strokeWidth={1.8} />
                    </span>
                    <span className="font-mono text-xs text-base-content/35">/{String(i + 1).padStart(2, "0")}</span>
                  </div>
                  <h3 className="mt-6 text-lg font-black tracking-tight">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-base-content/65">{text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>
    </main>
  );
}

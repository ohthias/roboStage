import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Section } from "@/components/kit/Section";
import QuizRunner from "@/features/leagues/obr/teorica/components/QuizRunner";
import { TeoricaCrumb } from "@/features/leagues/obr/teorica/components/TeoricaShared";
import { simuladoById } from "@/features/leagues/obr/teorica/lib/teorica-simulados";
import type { NivelId } from "@/features/leagues/obr/teorica/lib/teorica";
import { QUESTOES } from "@/features/leagues/obr/teorica/lib/teorica-questoes";

type Props = {
  params: Promise<{ competicao: string }>;
  searchParams: Promise<{ nivel?: string; simulado?: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "obr") return {};
  const description =
    "Testes de conhecimento para a OBR Teórica: questões por nível no formato da prova, em modo treino ou simulado cronometrado.";
  return {
    title: { absolute: "Testes de conhecimento | OBR Teórica | RoboStage" },
    description,
    alternates: { canonical: "/obr/teorica/testes" },
    openGraph: { title: "Testes de conhecimento da OBR Teórica | RoboStage", description, url: "/obr/teorica/testes", type: "website" },
  };
}

function parseNivel(v?: string): NivelId | undefined {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 5 ? (n as NivelId) : undefined;
}

export default async function TestesPage({ params, searchParams }: Props) {
  const { competicao } = await params;
  if (competicao !== "obr") notFound();
  const { nivel, simulado } = await searchParams;
  const pronto = simuladoById(simulado);

  return (
    <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
      <Section tone="glow" innerClassName="pb-10 pt-14 sm:pt-16">
        <div className="mx-auto max-w-6xl">
          <TeoricaCrumb items={[{ label: "Teórica", href: "/obr/teorica" }, { label: "Testes" }]} />
          <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <h1 className="stage-display text-5xl sm:text-6xl">
                Testes de conhecimento<span className="text-primary">.</span>
              </h1>
              <p className="mt-4 text-base leading-relaxed text-base-content/65 sm:text-lg">
                Escolha o nível e responda no formato da prova: cinco alternativas, uma certa. No treino a correção vem na hora;
                no simulado, só quando você entregar.
              </p>
            </div>
            <dl className="flex gap-6 font-mono">
              <div>
                <dt className="text-[10px] tracking-[0.15em] text-base-content/45">QUESTÕES</dt>
                <dd className="stage-display text-3xl tabular-nums">{QUESTOES.length}</dd>
              </div>
              <div>
                <dt className="text-[10px] tracking-[0.15em] text-base-content/45">NÍVEIS</dt>
                <dd className="stage-display text-3xl tabular-nums">6</dd>
              </div>
            </dl>
          </div>
        </div>
      </Section>

      <Section innerClassName="pt-6">
        <div className="mx-auto max-w-6xl">
          <QuizRunner initialNivel={pronto?.nivel ?? parseNivel(nivel)} initialSimulado={pronto?.id} />
        </div>
      </Section>
    </main>
  );
}

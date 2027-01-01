import type { Metadata } from "next";
import { ButtonLink, CountdownCard } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { RoadmapCycles, StatusMark } from "@/features/institutional/components/roadmap/RoadmapCycles";
import { Bloco, Fecho, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";
import { NEXT_VERSION, cycles, fronts, indicators, itemStatusLabel, priorities, secondHalf, structuralProjects } from "@/features/institutional/lib/roadmap-2027";

export const metadata: Metadata = {
  title: "Roadmap 2027",
  description: "O que o RoboStage planeja para 2027: seis versões no primeiro semestre, FRC e WRO, LabTest, ShowLive, Engrena e a chegada de novas ligas.",
};

const PRIORITY: Record<(typeof priorities)[number]["level"], string> = { P0: "Vem antes de tudo", P1: "Logo depois", P2: "Quando o essencial estiver firme", P3: "Segundo semestre ou 2028" };

export default function RoadmapPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="O plano de 2027, mês a mês"
          lead="Uma versão por mês no primeiro semestre. Cada ciclo termina algo já começado antes de abrir outra frente, porque o projeto é mantido por uma pessoa com a ajuda da comunidade."
          actions={
            <ButtonLink href="#versoes" size="lg">
              Ver as versões
            </ButtonLink>
          }
          aside={<CountdownCard title={NEXT_VERSION.title} date={NEXT_VERSION.date} tone="secondary" />}
          caminhos={[
            { label: "Janeiro a junho", href: "#versoes" },
            { label: "Julho a dezembro", href: "#segundo-semestre" },
            { label: "Por ferramenta", href: "#frentes" },
            { label: "O que já mudou", href: "/changelog" },
          ]}
        />

        <Bloco id="versoes">
          <Titulo className="mb-10">{cycles.length} versões até junho</Titulo>
          <RoadmapCycles />
        </Bloco>

        <Bloco tom="secondary" id="segundo-semestre" bordaTopo="pixel">
          <Titulo lead="A BIOGLOW é a última temporada da FLL. Em agosto entram a LEGO League, o novo programa K-8 da FIRST e o TBR, conforme as regras saírem. São direções, sem data marcada.">No segundo semestre, as ligas mudam</Titulo>
          <ol className="mt-14 grid border-t-2 border-current md:grid-cols-2 md:gap-x-14">
            {secondHalf.map((m) => (
              <li key={m.month} className="grid grid-cols-[4.5rem_1fr] gap-x-4 border-b border-current/35 py-6">
                <span className="stage-display text-2xl">{m.month}</span>
                <div>
                  <h3 className="text-xl font-black">{m.direction}</h3>
                  <p className="mt-1 leading-7">{m.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Bloco>

        <Bloco id="frentes">
          <Titulo lead="A mesma lista, agora pela parte que você usa.">O que muda em cada ferramenta</Titulo>
          <div className="mt-14 grid gap-x-16 gap-y-14 md:grid-cols-2">
            {fronts.map((f) => (
              <section key={f.id}>
                <h3 className="border-b-2 border-base-content pb-3 text-2xl font-black">{f.title}</h3>
                <ul>
                  {f.items.map((i) => (
                    <li key={i.text} className="flex gap-3.5 border-b border-base-content/20 py-3.5">
                      <StatusMark status={i.status} />
                      <span className="leading-7">
                        {i.text} <span className="text-sm text-base-content/75">({itemStatusLabel[i.status]})</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Bloco>

        <Bloco tom="areia" bordaTopo="torn">
          <Titulo lead="Quando o tempo aperta, esta ordem decide o que fica.">O que vem primeiro</Titulo>
          <div className="mt-14 space-y-12">
            {priorities.map((p) => (
              <section key={p.level} className="grid items-start gap-x-14 gap-y-4 lg:grid-cols-[1fr_2fr] [&>*]:min-w-0">
                <h3 className="text-balance text-2xl font-black">{PRIORITY[p.level]}</h3>
                <Linhas compact items={p.items.map((i) => ({ title: i.name, text: i.goal }))} />
              </section>
            ))}
          </div>
        </Bloco>

        <Bloco>
          <div className="grid items-start gap-x-20 gap-y-16 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo size="md">O trabalho que não aparece</Titulo>
              <Linhas compact className="mt-8" items={structuralProjects} />
            </div>
            <div>
              <Titulo size="md">Como saber se deu certo</Titulo>
              <Linhas compact className="mt-8" items={indicators.map((i) => ({ title: i.label, text: i.value }))} />
            </div>
          </div>
        </Bloco>

        <Fecho
          title="O que deveria estar nesta lista?"
          text="Várias entregas de 2027 começaram com uma conversa com equipes."
          primary={
            <ButtonLink href={OUT.issues} target="_blank" rel="noopener noreferrer" tone="accent" size="lg">
              Sugerir uma entrega
            </ButtonLink>
          }
          links={[
            { label: "Ver o que já mudou", href: "/changelog" },
            { label: "Contribuir com código", href: "/sponsors#codigo" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

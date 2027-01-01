import type { Metadata } from "next";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ButtonLink, cn } from "@robostage/stageui";
import ObrChart from "@/features/institutional/components/roboticar/ObrChart";
import InitiativesExplorer from "@/features/institutional/components/roboticar/InitiativesExplorer";
import { RoboticarMark } from "@/features/institutional/components/roboticar/RoboticarMark";
import "@/features/institutional/components/roboticar/roboticar.css";
import { Bloco, Fecho, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import {
  brazilStats,
  initiatives,
  sources,
  worldStats,
  SUGGEST_URL,
  type Stat,
} from "@/features/institutional/lib/roboticar";
import { TextLink } from "@/components/kit/TextLink";

export const metadata: Metadata = {
  title: "Roboticar",
  description:
    "Projetos de equipes do Brasil e do mundo que ajudam outras equipes, e os números da robótica educacional brasileira: OBR, FIRST, MNR, CBR, RoboCup e mais.",
};

const sourceIndex = Object.fromEntries(sources.map((s, i) => [s.id, i + 1]));

function SourceRef({ id }: { id: string }) {
  const n = sourceIndex[id];
  return (
    <a
      href={`#fonte-${n}`}
      className="ml-1 inline-block px-1 align-super text-xs font-bold underline underline-offset-2"
      aria-label={`Fonte ${n}`}
    >
      [{n}]
    </a>
  );
}

const brasil = initiatives.filter((i) => i.region === "brasil").length;
const featured = initiatives.filter((i) => i.featured);

/** Números em lista: o valor grande, o que ele conta e de onde veio. */
function Stats({ items }: { items: Stat[] }) {
  return (
    <ul className="grid border-t-2 border-current md:grid-cols-2 md:gap-x-16">
      {items.map((s) => (
        <li key={s.label} className="border-b border-current/30 py-7">
          <p className="stage-display text-5xl tabular-nums sm:text-6xl">
            {s.value}
            {s.unit && <span className="ml-2 text-2xl sm:text-3xl">{s.unit}</span>}
          </p>
          <h3 className="mt-2 text-xl font-black">{s.label}</h3>
          <p className="mt-1 max-w-md leading-7 opacity-90">
            {s.detail}
            <SourceRef id={s.source} />
          </p>
        </li>
      ))}
    </ul>
  );
}

const OBR_NOTES = [
  { title: "2019, o recorde", text: "204.952 inscrições, mais de 31 vezes a primeira edição." },
  { title: "2020, a pandemia", text: "Etapa nacional virtual e queda de cerca de 39%, para 125.527." },
  { title: "2023, a retomada", text: "198.297 inscrições, cerca de 97% do recorde, com nacional em Salvador." },
];

export default function RoboticarPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="Roboticar: equipes que ajudam equipes"
          lead={`${initiatives.length} projetos de quem aprendeu e resolveu compartilhar, ${brasil} deles do Brasil. E os números que mostram o tamanho da robótica educacional no país.`}
          actions={
            <>
              <ButtonLink href="#projetos" size="lg">
                Procurar um projeto
              </ButtonLink>
              <TextLink href={SUGGEST_URL} variant="action" className="min-h-11">
                Divulgar o meu
              </TextLink>
            </>
          }
          aside={
            <div className="mx-auto grid aspect-square w-full max-w-md place-items-center">
              <RoboticarMark animated size={440} className="h-auto w-full" />
            </div>
          }
          caminhos={[
            { label: "Todos os projetos", href: "#projetos" },
            { label: "Números do Brasil", href: "#dados" },
            { label: "Crescimento da OBR", href: "#obr" },
            { label: "Fontes", href: "#fontes" },
          ]}
        />

        {featured.length > 0 && (
          <Bloco tom="areia">
            <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
              <div>
                <Titulo>Feito no Brasil, aberto para todos</Titulo>
                <p className="mt-5 max-w-sm text-lg leading-8">Três projetos para conhecer primeiro.</p>
              </div>
              <Linhas items={featured.map((p) => ({ title: p.name, text: p.description, href: p.url, meta: p.by }))} />
            </div>
          </Bloco>
        )}

        <Bloco id="projetos">
          <span id="iniciativas" aria-hidden className="block scroll-mt-20" />
          <Titulo className="mb-12" lead="Busque pelo que a sua equipe precisa. Os links abrem o site original de cada projeto.">
            Encontre uma ferramenta, um guia ou uma comunidade
          </Titulo>
          <InitiativesExplorer />
          <div className="mt-20 grid items-end gap-x-16 gap-y-6 border-t-2 border-base-content pt-10 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
            <div>
              <h3 className="stage-display text-3xl sm:text-4xl">Sua equipe criou algo que ajuda outras?</h3>
              <p className="mt-4 max-w-xl text-lg leading-8 text-base-content/85">Um site, um simulador, um guia, um canal. Mande o nome, o link, quem criou e para quais competições serve.</p>
            </div>
            <div>
              <ButtonLink href={SUGGEST_URL} target="_blank" rel="noopener noreferrer" size="lg">
                Divulgar meu projeto
              </ButtonLink>
            </div>
          </div>
        </Bloco>

        <Bloco tom="muted" id="dados">
          <Titulo lead="Olimpíadas, torneios, mostras científicas e indústria. Cada número leva à fonte, no fim da página.">O Brasil compete, e muito</Titulo>
          <div className="mt-14">
            <Stats items={brazilStats} />
          </div>
        </Bloco>

        <Bloco id="obr">
          <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0">
            <div>
              <Titulo>A OBR em 17 edições</Titulo>
              <Linhas compact className="mt-8" items={OBR_NOTES} />
              <p className="mt-5 text-sm leading-6 text-base-content/80">
                A organização publica a série completa até 2023. Os valores de 2007 e 2008 são aproximados.
                <SourceRef id="obr-invista" />
              </p>
              <TextLink href="/obr" variant="action" className="mt-4 min-h-11">
                Abrir as ferramentas da OBR
              </TextLink>
            </div>
            <ObrChart />
          </div>
        </Bloco>

        <Bloco tom="secondary" bordaTopo="wave">
          <Titulo
            lead={
              <>
                Em julho de 2025 Salvador sediou a RoboCup, e o Brasil levou a maior delegação: 45 equipes.
                <SourceRef id="robocup-2025" />
              </>
            }
          >
            E o resto do mundo
          </Titulo>
          <div className="mt-14">
            <Stats items={worldStats} />
          </div>
        </Bloco>

        <Bloco id="fontes">
          <div className="grid items-start gap-x-16 gap-y-8 lg:grid-cols-[1fr_2fr] [&>*]:min-w-0">
            <div>
              <Titulo size="md">De onde vêm os dados</Titulo>
              <p className="mt-4 max-w-sm leading-7 text-base-content/85">
                Encontrou um número antigo? <TextLink href={SUGGEST_URL}>Avise pelo GitHub</TextLink>.
              </p>
            </div>
            <ol className="border-b border-base-content/25">
              {sources.map((s, i) => (
                <li key={s.id} id={`fonte-${i + 1}`} className="grid scroll-mt-28 grid-cols-[2.5rem_1fr] border-t border-base-content/25 py-4 target:bg-accent/25">
                  <span className="font-black tabular-nums">{i + 1}</span>
                  <div>
                    <TextLink href={s.url} variant="quiet" className="font-bold">
                      {s.label}
                    </TextLink>
                    <p className="text-sm leading-6 text-base-content/80">
                      {s.publisher}, {s.date}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Bloco>

        <Fecho
          title="Sua equipe também entra nessa conta."
          links={[
            { label: "Começar na FLL", href: "/fll" },
            { label: "Começar na OBR", href: "/obr" },
            { label: "Ver as outras competições", href: "/#competicoes" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

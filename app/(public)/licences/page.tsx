import type { Metadata } from "next";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prose } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { Bloco, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { LICENSE_LABEL, formatReviewed } from "@/features/institutional/lib/licenses";
import { LICENSES_SOURCE_URL, getLicensesPageData } from "@/features/institutional/lib/licenses.server";
import { LEAGUE_PHOTOS, PHOTOS } from "@/features/institutional/lib/photos";

export const metadata: Metadata = {
  title: "Licenças e créditos",
  description: "Bibliotecas de código aberto, fotos e recursos visuais usados pelo RoboStage, com autores e licenças.",
};

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

const summary =
  "flex min-h-16 cursor-pointer list-none items-center justify-between gap-5 py-4 text-xl font-black underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-2xl [&::-webkit-details-marker]:hidden";

/**
 * Página montada a partir do `.github/LICENSES.md` (fonte única), lido no build:
 * editar o arquivo atualiza a página no próximo deploy. As fotos vêm de
 * `features/institutional/lib/photos.ts`.
 */
export default function LicensesPage() {
  const { groups, visualAssets, snippets, markdown, reviewed: rev } = getLicensesPageData();
  const total = new Set(groups.flatMap((g) => g.dependencies.map((d) => d.name))).size;
  const reviewed = formatReviewed(rev);

  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="O que usamos do trabalho de outras pessoas"
          lead={`São ${total} bibliotecas de código, além de fotos, ícones e peças 3D. Aqui estão os autores e as licenças. O código do RoboStage é aberto, sob licença MIT.`}
          caminhos={[
            { label: "Código", href: "#licencas" },
            { label: "Fotos", href: "#fotos" },
            { label: "Ícones e peças", href: "#recursos-visuais" },
            { label: "Arquivo completo", href: LICENSES_SOURCE_URL },
          ]}
        />

        <Bloco id="licencas">
          <Titulo className="mb-10">Bibliotecas, por licença</Titulo>
          {groups.length === 0 && (
            <p className="text-lg leading-8">
              A lista não pôde ser lida nesta versão do site. Ela está no <TextLink href={LICENSES_SOURCE_URL}>LICENSES.md do GitHub</TextLink>.
            </p>
          )}
          <div className="border-b border-base-content/30">
            {groups.map((g, i) => (
              <details key={g.title} open={i > 0 && g.dependencies.length < 4} className="border-t border-base-content/30">
                <summary className={summary}>
                  {g.license === "Outra" ? g.title : LICENSE_LABEL[g.license]}
                  <span className="text-base font-semibold tabular-nums">{g.dependencies.length}</span>
                </summary>
                <div className="pb-8">
                  <TextLink href={g.licenseUrl}>Ler o texto da licença</TextLink>
                  <ul className="mt-5 grid gap-x-12 md:grid-cols-2">
                    {g.dependencies.map((d) => (
                      <li key={d.name} className="border-t border-base-content/20 py-4">
                        <TextLink href={d.repository} variant="quiet" className="break-words font-bold">
                          {d.name}
                        </TextLink>
                        {d.dev && <span className="ml-2 text-sm text-base-content/75">só no desenvolvimento</span>}
                        <p className="mt-1 leading-6 text-base-content/85">{d.description}</p>
                        <p className="mt-0.5 text-sm text-base-content/75">{d.author}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            ))}
          </div>
        </Bloco>

        <Bloco tom="muted" id="fotos">
          <Titulo lead="Robôs de competição, publicados pelas próprias equipes em projetos abertos. Foram recortadas, reduzidas e convertidas para WebP. Ao reusar uma foto, siga a licença dela.">Fotos das páginas</Titulo>
          <ul className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(PHOTOS).map(([id, p]) => (
              <li key={id}>
                <Image src={p.src} alt={p.alt} width={480} height={320} sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 100vw" className="aspect-[3/2] w-full rounded-tl-2xl rounded-br-2xl object-cover" />
                <p className="mt-2 font-bold">
                  <TextLink href={p.source} variant="quiet">
                    {p.by}
                  </TextLink>
                </p>
                <TextLink href={p.licenseUrl} variant="quiet" className="text-sm">
                  {p.license}
                </TextLink>
              </li>
            ))}
          </ul>
          <div className="mt-20" id="fotos-das-ligas">
            <Titulo size="md" lead="Pertencem às organizações e a quem fotografou, e não têm licença aberta. Aparecem com crédito, para identificar cada competição. Os logos das temporadas da FRC são da FIRST; os da WRO, da World Robot Olympiad Association.">
              Fotos e logos das ligas
            </Titulo>
            <ul className="mt-8 border-b border-base-content/25">
              {Object.values(LEAGUE_PHOTOS).map((p) => (
                <li key={p.src} className="flex items-center gap-5 border-t border-base-content/25 py-4">
                  <Image src={p.src} alt={p.alt} width={120} height={80} className="aspect-[3/2] w-24 shrink-0 rounded-tl-xl rounded-br-xl object-cover" />
                  <TextLink href={p.href}>{p.credit}</TextLink>
                </li>
              ))}
            </ul>
            <p className="mt-6 max-w-2xl leading-7">
              Aparece em uma foto ou é dono dela e quer que saia? Escreva para <TextLink href="mailto:robostage.dev@gmail.com">robostage.dev@gmail.com</TextLink> e ela sai do ar.
            </p>
          </div>
        </Bloco>

        {visualAssets.length > 0 && (
          <Bloco id="recursos-visuais">
            <Titulo className="mb-10">Ícones, ilustrações e peças</Titulo>
            <ul className="border-b border-base-content/25">
              {visualAssets.map((a) => (
                <li key={a.title} className="grid gap-x-10 gap-y-2 border-t border-base-content/25 py-6 md:grid-cols-[5fr_7fr] [&>*]:min-w-0">
                  <h3 className="text-xl font-black">{a.title}</h3>
                  <div>
                    <p className="leading-7 text-base-content/85">{a.description}</p>
                    {a.attribution && <p className="mt-2 font-bold">{a.attribution}</p>}
                    <p className="mt-2 flex flex-wrap gap-x-5">
                      {a.links.map((href) => (
                        <TextLink key={href} href={href}>
                          {host(href)}
                        </TextLink>
                      ))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {snippets.length > 0 && (
              <div className="mt-16" id="trechos-de-codigo">
                <Titulo size="md" className="mb-8">
                  Trechos de código adaptados
                </Titulo>
                <Linhas
                  compact
                  items={snippets.map((s) => ({
                    title: s.name,
                    text: <ReactMarkdown remarkPlugins={[remarkGfm]}>{s.text}</ReactMarkdown>,
                  }))}
                />
              </div>
            )}
          </Bloco>
        )}

        <Bloco tom="areia" bordaTopo="torn">
          <p className="max-w-3xl text-lg leading-8">
            Estas licenças pertencem aos autores e às organizações citados. Elas não passam ao RoboStage a propriedade de código, marcas ou logotipos. O texto de referência, em inglês, é o LICENSES.md
            {reviewed ? `, revisado em ${reviewed}` : ""}.
          </p>
          {markdown && (
            <details id="documento" className="mt-8 border-y border-current/30">
              <summary className={summary}>Ler o documento completo, em inglês</summary>
              <div className="rounded-tl-3xl rounded-br-3xl bg-base-100 p-6 text-base-content sm:p-10">
                <Prose size="sm" className="max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
                </Prose>
              </div>
            </details>
          )}
        </Bloco>
      </main>
      <Footer />
    </>
  );
}

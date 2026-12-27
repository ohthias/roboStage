import type { Metadata } from "next";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowDown, Code2, ExternalLink, FileText, Scale, ShieldCheck, Sparkles, Wrench, type LucideIcon } from "lucide-react";
import { LICENSE_LABEL, formatReviewed, type LicenseId } from "@/features/institutional/lib/licenses";
import {
  LICENSES_SOURCE_URL,
  getLicensesPageData,
  type DependencyCard,
} from "@/features/institutional/lib/licenses.server";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import PageHero from "@/components/layout/PageHero";
import {
  ButtonLink,
  Callout,
  Card,
  Chip,
  Kicker,
  Prose,
  Reveal,
  Section,
  StickerTag,
  type Tone,
} from "@robostage/stageui";
import { IconTile, extProps } from "@/features/institutional/components/public/PublicKit";
import { textLink } from "@/components/kit/TextLink";

export const metadata: Metadata = {
  title: "Licenças",
  description: "Licenças e atribuições das bibliotecas e projetos de código aberto utilizados pelo RoboStage.",
};

const LICENSE_META: Record<LicenseId, { icon: LucideIcon; tone: Tone }> = {
  MIT: { icon: Scale, tone: "primary" },
  ISC: { icon: FileText, tone: "secondary" },
  "Apache-2.0": { icon: ShieldCheck, tone: "accent" },
  "MPL-2.0": { icon: FileText, tone: "primary" },
  "BSD-2-Clause": { icon: Scale, tone: "secondary" },
  "BSD-3-Clause": { icon: Scale, tone: "accent" },
  Outra: { icon: Sparkles, tone: "primary" },
};

const anchor = (name: string) => `licenca-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

function GroupHeading({ icon, tone, title, subtitle }: { icon: LucideIcon; tone: Tone; title: string; subtitle: string }) {
  return (
    <div className="mb-6 flex items-center gap-4">
      <IconTile icon={icon} tone={tone} />
      <div>
        <h2 className="stage-display text-2xl sm:text-3xl">{title}</h2>
        <p className="text-sm text-base-content/60">{subtitle}</p>
      </div>
    </div>
  );
}

function LinkButton({ href, children, tone = "ghost" }: { href: string; children: React.ReactNode; tone?: "ghost" | "primary" }) {
  return (
    <ButtonLink
      href={href}
      {...extProps(href)}
      tone={tone}
      size="sm"
      shape={tone === "ghost" ? "rounded" : "corner"}
      iconRight={<ExternalLink className="size-4" aria-hidden />}
    >
      {children}
    </ButtonLink>
  );
}

function DependencyGrid({ dependencies, licenseUrl }: { dependencies: DependencyCard[]; licenseUrl: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {dependencies.map((dependency, i) => (
        <Reveal key={dependency.name} delay={(i % 2) * 60} className="h-full">
          <Card corner interactive className="flex h-full flex-col border border-base-300">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="truncate font-mono text-base font-bold">{dependency.name}</h3>
                <p className="mt-1 text-sm text-base-content/60">{dependency.author}</p>
              </div>
              <StickerTag size="sm" shadow={false} className="shrink-0">
                {dependency.license}
              </StickerTag>
            </div>

            <p className="mt-3 flex-1 text-sm leading-6 text-base-content/70">{dependency.description}</p>

            <div className="-ml-3 mt-4 flex flex-wrap gap-1">
              <LinkButton href={dependency.repository}>{host(dependency.repository) === "npmjs.com" ? "npm" : "Repositório"}</LinkButton>
              <LinkButton href={licenseUrl}>Licença</LinkButton>
            </div>
          </Card>
        </Reveal>
      ))}
    </div>
  );
}

/**
 * Página de licenças montada a partir do `.github/LICENSES.md` (fonte única).
 * O arquivo é lido no build (página estática): editar o LICENSES.md atualiza
 * a página no próximo deploy. Ver features/institutional/lib/licenses.ts.
 */
export default function LicensesPage() {
  const data = getLicensesPageData();
  const { groups, visualAssets, snippets, markdown } = data;
  const totalDependencies = new Set(groups.flatMap((g) => g.dependencies.map((d) => d.name))).size;
  const reviewed = formatReviewed(data.reviewed);

  return (
    <>
      <Navbar />
      <main id="conteudo" className="min-h-screen overflow-x-clip bg-base-100">
        <PageHero
          kicker="OPEN SOURCE"
          title="Licenças"
          highlight="e créditos."
          highlightTone="secondary"
          description="O RoboStage utiliza diversos projetos de código aberto e ferramentas de terceiros. Esta página apresenta as bibliotecas utilizadas e suas respectivas licenças, a partir do arquivo LICENSES.md do repositório."
          actions={
            <>
              <ButtonLink href="#licencas" size="lg" iconRight={<ArrowDown size={18} aria-hidden />}>
                Ver as licenças
              </ButtonLink>
              <ButtonLink href={LICENSES_SOURCE_URL} {...extProps(LICENSES_SOURCE_URL)} size="lg" tone="outline" iconRight={<ExternalLink size={16} aria-hidden />}>
                LICENSES.md
              </ButtonLink>
            </>
          }
          footer={
            <>
              <Chip active>{totalDependencies} dependências</Chip>
              {groups.map((g) => (
                <a key={g.title} href={`#${anchor(g.title)}`} className="rounded-tl-md rounded-br-md">
                  <Chip className="hover:border-primary hover:text-primary">
                    {LICENSE_LABEL[g.license]} · {g.dependencies.length}
                  </Chip>
                </a>
              ))}
              {visualAssets.length > 0 && (
                <a href="#recursos-visuais" className="rounded-tl-md rounded-br-md">
                  <Chip className="hover:border-primary hover:text-primary">Recursos visuais · {visualAssets.length}</Chip>
                </a>
              )}
            </>
          }
        />

        <Section id="licencas" tone="muted" edgeTop="torn" innerClassName="py-16">
          <div className="mx-auto max-w-6xl space-y-16">
            {groups.length === 0 && (
              <Callout type="warning" title="Lista indisponível">
                <p>
                  Não foi possível ler o arquivo de licenças nesta versão do site. Consulte o{" "}
                  <a className={textLink()} href={LICENSES_SOURCE_URL} {...extProps(LICENSES_SOURCE_URL)}>
                    LICENSES.md no GitHub
                  </a>
                  .
                </p>
              </Callout>
            )}

            {groups.map((group) => {
              const { icon, tone } = LICENSE_META[group.license];
              const app = group.dependencies.filter((d) => !d.dev);
              const dev = group.dependencies.filter((d) => d.dev);
              return (
                <section key={group.title} id={anchor(group.title)} className="scroll-mt-24">
                  <Reveal>
                    <GroupHeading
                      icon={icon}
                      tone={tone}
                      title={LICENSE_LABEL[group.license]}
                      subtitle={`${group.dependencies.length} ${group.dependencies.length === 1 ? "dependência" : "dependências"}`}
                    />
                  </Reveal>

                  {app.length > 0 && <DependencyGrid dependencies={app} licenseUrl={group.licenseUrl} />}

                  {dev.length > 0 && (
                    <div className={app.length > 0 ? "mt-8" : undefined}>
                      <Kicker className="mb-4 inline-flex items-center gap-2 text-base-content/50">
                        <Wrench size={13} aria-hidden /> / DESENVOLVIMENTO E TESTES
                      </Kicker>
                      <DependencyGrid dependencies={dev} licenseUrl={group.licenseUrl} />
                    </div>
                  )}
                </section>
              );
            })}

            {/* Recursos visuais */}
            {visualAssets.length > 0 && (
              <section id="recursos-visuais" className="scroll-mt-24">
                <Reveal>
                  <GroupHeading icon={Sparkles} tone="accent" title="Recursos visuais" subtitle="Atribuição específica" />
                </Reveal>

                <div className="grid gap-4 md:grid-cols-2">
                  {visualAssets.map((asset, i) => (
                    <Reveal key={asset.title} delay={(i % 2) * 60} className="h-full">
                      <Card featured className="flex h-full flex-col gap-4 border border-base-300">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <h3 className="font-mono text-base font-bold">{asset.title}</h3>
                          {asset.attribution && (
                            <StickerTag tone="warning" size="sm" rotate={-3}>
                              {asset.attribution}
                            </StickerTag>
                          )}
                        </div>

                        <p className="max-w-3xl flex-1 text-sm leading-6 text-base-content/70">{asset.description}</p>

                        {asset.links.length > 0 && (
                          <div className="-ml-3 flex flex-wrap gap-1">
                            {asset.links.map((href, j) => (
                              <LinkButton key={href} href={href} tone={j === 0 ? "primary" : "ghost"}>
                                {j === 0 ? "Site oficial" : host(href)}
                              </LinkButton>
                            ))}
                          </div>
                        )}
                      </Card>
                    </Reveal>
                  ))}
                </div>
              </section>
            )}

            {/* Trechos de código */}
            {snippets.length > 0 && (
              <section id="trechos-de-codigo" className="scroll-mt-24">
                <Reveal>
                  <GroupHeading icon={Code2} tone="secondary" title="Trechos de código" subtitle="Algoritmos adaptados de fontes públicas" />
                </Reveal>
                <div className="grid gap-4 md:grid-cols-2">
                  {snippets.map((s) => (
                    <Card key={s.name} corner className="border border-base-300">
                      <h3 className="font-mono text-base font-bold">{s.name}</h3>
                      <div className="mt-2 text-sm leading-6 text-base-content/70 [&_code]:font-mono [&_code]:text-xs">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{s.text}</ReactMarkdown>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {/* Aviso */}
            <Reveal>
              <Callout type="info" title="Sobre estas licenças">
                <p>
                  As licenças apresentadas nesta página pertencem aos respectivos autores e organizações. Elas não transferem propriedade
                  sobre o código, marcas, logotipos ou outros direitos de propriedade intelectual de terceiros para o RoboStage. O texto
                  de referência, em inglês, é o LICENSES.md abaixo.
                </p>
              </Callout>
            </Reveal>

            {/* Documento completo */}
            {markdown && (
              <details id="documento" className="group scroll-mt-24 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex items-center gap-2">
                    <FileText size={18} aria-hidden /> Documento completo (LICENSES.md, em inglês)
                  </span>
                  <span className="text-sm font-normal text-base-content/60 group-open:hidden">Mostrar</span>
                  <span className="hidden text-sm font-normal text-base-content/60 group-open:inline">Ocultar</span>
                </summary>
                <div className="border-t border-base-300 px-5 py-6">
                  <Prose size="sm" className="max-w-none">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
                  </Prose>
                </div>
              </details>
            )}

            <footer className="flex flex-col gap-3 border-t border-dashed border-base-300 pt-8 text-sm text-base-content/60 sm:flex-row sm:items-center sm:justify-between">
              <Kicker className="text-[10px]">{reviewed ? `Última revisão: ${reviewed}` : "Revisão: ver LICENSES.md"}</Kicker>
              <p>RoboStage © {new Date().getFullYear()}</p>
            </footer>
          </div>
        </Section>
      </main>
      <Footer />
    </>
  );
}

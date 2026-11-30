import type { Metadata } from "next";
import { ArrowDown, ExternalLink, FileText, Scale, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { licenses, visualAssets } from "@/features/institutional/lib/licenses";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import PageHero from "@/components/layout/PageHero";
import {
  ButtonLink,
  Callout,
  Card,
  Chip,
  Kicker,
  Reveal,
  Section,
  StickerTag,
  type Tone,
} from "@/components/stage";
import { IconTile, extProps } from "@/features/institutional/components/public/PublicKit";

export const metadata: Metadata = {
  title: "Licenças",
  description: "Licenças e atribuições das bibliotecas e projetos de código aberto utilizados pelo RoboStage.",
};

function licenseMeta(license: string): { icon: LucideIcon; tone: Tone } {
  if (license.includes("MIT")) return { icon: Scale, tone: "primary" };
  if (license.includes("ISC")) return { icon: FileText, tone: "secondary" };
  if (license.includes("Apache")) return { icon: ShieldCheck, tone: "accent" };
  return { icon: Sparkles, tone: "primary" };
}

const anchor = (name: string) => `licenca-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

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

export default function LicensesPage() {
  const groups = Object.entries(licenses);
  const totalDependencies = groups.reduce((total, [, dependencies]) => total + dependencies.length, 0) + 1;

  return (
    <>
      <Navbar />
      <main className="min-h-screen overflow-x-clip bg-base-100">
        <PageHero
          kicker="OPEN SOURCE"
          title="Licenças"
          highlight="e créditos."
          highlightTone="secondary"
          description="O RoboStage utiliza diversos projetos de código aberto e ferramentas de terceiros. Esta página apresenta as bibliotecas utilizadas e suas respectivas licenças."
          actions={
            <ButtonLink href="#licencas" size="lg" iconRight={<ArrowDown size={18} aria-hidden />}>
              Ver as licenças
            </ButtonLink>
          }
          footer={
            <>
              <Chip active>{totalDependencies} dependências</Chip>
              {groups.map(([name, deps]) => (
                <a key={name} href={`#${anchor(name)}`} className="rounded-tl-md rounded-br-md">
                  <Chip className="hover:border-primary hover:text-primary">
                    {name} · {deps.length}
                  </Chip>
                </a>
              ))}
            </>
          }
        />

        <Section id="licencas" tone="muted" edgeTop="torn" innerClassName="py-16">
          <div className="mx-auto max-w-6xl space-y-16">
            {groups.map(([licenseName, dependencies]) => {
              const { icon, tone } = licenseMeta(licenseName);
              return (
                <section key={licenseName} id={anchor(licenseName)} className="scroll-mt-24">
                  <Reveal>
                    <GroupHeading
                      icon={icon}
                      tone={tone}
                      title={licenseName}
                      subtitle={`${dependencies.length} ${dependencies.length === 1 ? "dependência" : "dependências"}`}
                    />
                  </Reveal>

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

                          {dependency.repository && (
                            <div className="-ml-3 mt-4 flex flex-wrap gap-1">
                              <LinkButton href={dependency.repository}>Repositório</LinkButton>
                              {dependency.official && <LinkButton href={dependency.official}>Licença</LinkButton>}
                            </div>
                          )}
                        </Card>
                      </Reveal>
                    ))}
                  </div>
                </section>
              );
            })}

            {/* Recursos visuais */}
            <section>
              <Reveal>
                <GroupHeading icon={Sparkles} tone="accent" title="Recursos visuais" subtitle="Atribuição específica" />
              </Reveal>

              <div className="grid gap-4 md:grid-cols-2">
                {visualAssets.map((asset, i) => (
                  <Reveal key={asset.name} delay={(i % 2) * 60} className="h-full">
                    <Card featured className="flex h-full flex-col gap-4 border border-base-300">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h3 className="font-mono text-base font-bold">{asset.name}</h3>
                          <p className="mt-1 text-sm text-base-content/60">{asset.author}</p>
                        </div>
                        <StickerTag tone="warning" size="sm" rotate={-3}>
                          {asset.license}
                        </StickerTag>
                      </div>

                      <p className="max-w-3xl flex-1 text-sm leading-6 text-base-content/70">{asset.description}</p>

                      {asset.official && (
                        <div>
                          <LinkButton href={asset.official} tone="primary">
                            Site oficial
                          </LinkButton>
                        </div>
                      )}
                    </Card>
                  </Reveal>
                ))}
              </div>
            </section>

            {/* Aviso */}
            <Reveal>
              <Callout type="info" title="Sobre estas licenças">
                <p>
                  As licenças apresentadas nesta página pertencem aos respectivos autores e organizações. Elas não transferem propriedade
                  sobre o código, marcas, logotipos ou outros direitos de propriedade intelectual de terceiros para o RoboStage.
                </p>
              </Callout>
            </Reveal>

            <footer className="flex flex-col gap-3 border-t border-dashed border-base-300 pt-8 text-sm text-base-content/60 sm:flex-row sm:items-center sm:justify-between">
              <Kicker className="text-[10px]">Última revisão: setembro de 2026</Kicker>
              <p>RoboStage © {new Date().getFullYear()}</p>
            </footer>
          </div>
        </Section>
      </main>
      <Footer />
    </>
  );
}

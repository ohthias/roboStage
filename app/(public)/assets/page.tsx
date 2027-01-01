import { asset } from "@/lib/assets";
import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, Check, Download, FileArchive, Image as ImageIcon, Printer, Monitor, Type, X } from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import {
  ButtonLink,
  Card,
  Chip,
  Reveal,
  Section,
  SectionTitle,
  Sparkle,
  StickerTag,
  buttonClasses,
  cn,
} from "@robostage/stageui";
import { PublicCta } from "@/features/institutional/components/public/PublicKit";
import ColorCard, { CopyPaletteButton, type BrandColor } from "@/features/institutional/components/ColorCard";
import { NewTabNote } from "@/components/kit/TextLink";

export const metadata: Metadata = {
  title: "Assets",
  description: "Logos, ícones, cores e tipografia oficiais do RoboStage para baixar e usar.",
};

const colors: BrandColor[] = [
  { name: "Brasa", token: "primary", value: "#CF2A2A", description: "A energia que transforma ideias em movimento robótico.", dark: false },
  { name: "Oceano", token: "secondary", value: "#1E459F", description: "A profundidade do conhecimento que guia cada projeto.", dark: false },
  { name: "Sol", token: "accent", value: "#FABD32", description: "A criatividade que ilumina novas soluções tecnológicas.", dark: true },
  { name: "Fundação", token: "neutral", value: "#DED6C4", description: "A base sólida para construir, testar e inovar.", dark: true },
];

const downloads = [
  {
    name: "Pacote completo",
    text: "Logos e ícones em todas as versões, para tela e para impressão.",
    href: asset("/files/downloads/robostage-assets.zip"),
    size: "3,8 MB",
    files: "73 arquivos",
    featured: true,
  },
  {
    name: "Kit de logos",
    text: "Logo principal, versão clara, outline e símbolo com e sem fundo.",
    href: asset("/files/downloads/robostage-logos.zip"),
    size: "3,3 MB",
    files: "45 arquivos",
  },
  {
    name: "Kit de ícones",
    text: "Símbolo do RoboStage nas versões padrão, inversa e outline.",
    href: asset("/files/downloads/robostage-icones.zip"),
    size: "556 KB",
    files: "27 arquivos",
  },
];

const jump = [
  { href: "#logos", label: "01 Logos" },
  { href: "#icone", label: "02 Ícone" },
  { href: "#cores", label: "03 Cores" },
  { href: "#tipografia", label: "04 Tipografia" },
  { href: "#downloads", label: "05 Downloads" },
  { href: "#uso", label: "06 Uso" },
];

function DownloadButton({ href, label = "Baixar" }: { href: string; label?: string }) {
  return (
    <a
      href={href}
      download
      className={buttonClasses({ tone: "outline", size: "sm", className: "hover:border-primary hover:bg-primary hover:text-primary-content" })}
    >
      <Download size={15} aria-hidden />
      {label}
    </a>
  );
}

function Checker({ dark = false, className = "", children }: { dark?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn("relative grid place-items-center overflow-hidden rounded-tl-2xl rounded-br-2xl border p-8", dark ? "stage-night border-neutral" : "stage-paper border-base-300 bg-[#f7f4ec]", className)}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 opacity-[0.08] [background-image:radial-gradient(currentColor_0.8px,transparent_0.8px)] [background-size:16px_16px] ${dark ? "text-white" : "text-black"}`}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

export default function BrandPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <PageHero
          kicker="IDENTIDADE VISUAL"
          burst="kit"
          title="Assets"
          highlight="a marca, pronta para usar."
          description="Recursos oficiais da identidade visual do RoboStage para projetos, apresentações, documentos, eventos e materiais digitais."
          actions={
            <>
              <a href={asset("/files/downloads/robostage-assets.zip")} download className={buttonClasses({ size: "lg" })}>
                <FileArchive size={20} aria-hidden />
                Baixar pacote completo
              </a>
              <ButtonLink href="#logos" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowDown size={18} aria-hidden />}>
                Explorar assets
              </ButtonLink>
            </>
          }
          aside={
            <>
              <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
                <span className="font-mono text-xs text-base-content/60">robostage-assets.zip</span>
                <span className="font-mono text-[10px] tracking-widest text-base-content/35">3,8 MB</span>
              </div>
              <div className="stage-paper grid place-items-center bg-[#f7f4ec] p-8">
                <Image src={asset("/brand/logo_padrao.png")} alt="Símbolo do RoboStage" width={180} height={180} className="h-auto w-36 sm:w-44" priority />
              </div>
              <div className="flex h-3">
                {colors.map((c) => (
                  <span key={c.name} className="flex-1" style={{ backgroundColor: c.value }} />
                ))}
              </div>
              <div className="stage-night px-5 py-3 font-mono text-[11px] leading-6 sm:text-xs">
                <p>
                  <span className="text-accent">RGB</span> <span className="opacity-60">para telas ·</span>{" "}
                  <span className="text-[#79a94b]">CMYK</span> <span className="opacity-60">para impressão</span>
                </p>
                <p className="opacity-60">formatos: SVG · PNG · PDF</p>
              </div>
            </>
          }
        />

        <nav aria-label="Seções" className="sticky top-(--stage-nav-h) z-20 border-y border-base-300 bg-base-100/85 px-6 py-3 backdrop-blur">
          <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto">
            {jump.map(({ href, label }) => (
              <li key={href} className="shrink-0">
                <a href={href} className="group block rounded-tl-md rounded-br-md">
                  <Chip className="bg-base-100 text-base-content/70 group-hover:border-base-content group-hover:bg-base-content group-hover:text-base-100">{label}</Chip>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* ============================================================ LOGOS */}
        <Section id="logos" className="scroll-mt-32">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ 01 · IDENTIDADE"
                title="Logos para"
                highlight="cada contexto."
                description="A identidade do RoboStage tem configurações diferentes para se adaptar a cada aplicação."
              />
            </Reveal>
            <div className="mt-14 grid gap-5 lg:grid-cols-3">
              <Reveal className="h-full lg:col-span-2">
                <Card featured padded={false} className="flex h-full flex-col overflow-hidden border border-base-300">
                  <div className="flex items-start justify-between gap-3 p-6">
                    <div>
                      <StickerTag tone="primary" size="sm" rotate={-3}>Principal</StickerTag>
                      <h3 className="stage-display mt-3 text-2xl">Logo principal</h3>
                      <p className="mt-1 text-sm text-base-content/60">Símbolo acompanhado do nome RoboStage. Use sempre que possível.</p>
                    </div>
                    <DownloadButton href={asset("/brand/full_logo_primary.png")} label="PNG" />
                  </div>
                  <div className="flex flex-1 flex-col px-6 pb-6">
                    <Checker className="min-h-64 flex-1">
                      <Image src={asset("/brand/full_logo_primary.png")} alt="Logo principal do RoboStage" width={520} height={132} className="h-auto w-full max-w-md" />
                    </Checker>
                  </div>
                </Card>
              </Reveal>
              <div className="grid gap-5">
                {[
                  { title: "Versão clara", text: "Para fundos escuros.", href: asset("/brand/full_logo_secondary.png"), img: asset("/brand/full_logo_secondary.png"), dark: true },
                  { title: "Versão outline", text: "Alternativa com contorno colorido.", href: asset("/brand/logo_outline_colorido.png"), img: asset("/brand/logo_outline_colorido.png"), dark: false },
                ].map((l, i) => (
                  <Reveal key={l.title} delay={80 * (i + 1)} className="h-full">
                    <Card corner interactive className="flex h-full flex-col border border-base-300 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold">{l.title}</h3>
                          <p className="text-sm text-base-content/60">{l.text}</p>
                        </div>
                        <ImageIcon size={18} className="text-base-content/40" />
                      </div>
                      <div className="mt-4 flex-1">
                        <Checker dark={l.dark}>
                          <Image src={l.img} alt={`${l.title} do logo`} width={260} height={66} className="h-auto w-full max-w-[220px]" />
                        </Checker>
                      </div>
                      <div className="mt-4">
                        <DownloadButton href={l.href} label="Baixar PNG" />
                      </div>
                    </Card>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* ============================================================ ÍCONE */}
        <Section id="icone" tone="muted" edgeTop="torn" className="scroll-mt-32">
          <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2 [&>*]:min-w-0">
            <Reveal>
              <div className="stage-paper relative grid aspect-square w-full max-w-md place-items-center justify-self-center rounded-tl-3xl rounded-br-3xl border border-base-300 bg-[#f7f4ec] p-12">
                <Sparkle size={44} tone="accent" motion="spin" className="absolute -right-4 -top-4 z-10" />
                <div aria-hidden="true" className="absolute inset-8 rounded-tl-2xl rounded-br-2xl border-2 border-dashed border-primary/40" />
                <span aria-hidden="true" className="absolute left-8 top-3 font-mono text-[10px] tracking-widest text-[#cf2a2a]">ÁREA DE PROTEÇÃO</span>
                <Image src={asset("/brand/logo_padrao.png")} alt="Ícone do RoboStage" width={260} height={260} className="relative h-auto w-3/5" />
              </div>
            </Reveal>
            <Reveal delay={100}>
              <SectionTitle
                kicker="/ 02 · SÍMBOLO"
                title="Dê espaço para"
                highlight="a marca respirar."
                highlightTone="secondary"
                description="O símbolo pode ser usado sozinho quando o contexto já deixa clara a relação com o RoboStage. Mantenha uma área livre ao redor dele, sem textos, gráficos ou outros logos."
              />
              <dl className="mt-8 grid grid-cols-2 gap-3">
                {[
                  { l: "FORMATOS", v: "SVG · PNG · PDF" },
                  { l: "USO MÍNIMO", v: "24 × 24 px" },
                  { l: "PROPORÇÃO", v: "1 : 1" },
                  { l: "COR PRINCIPAL", v: "#CF2A2A" },
                ].map(({ l, v }) => (
                  <Card key={l} corner className="border border-base-300 p-4">
                    <dt className="stage-kicker text-[10px] text-base-content/45">{l}</dt>
                    <dd className="mt-1 font-mono font-bold">{v}</dd>
                  </Card>
                ))}
              </dl>
              <div className="mt-6">
                <DownloadButton href={asset("/files/downloads/robostage-icones.zip")} label="Baixar kit de ícones" />
              </div>
            </Reveal>
          </div>
        </Section>

        {/* ============================================================ CORES */}
        <Section id="cores" className="scroll-mt-32">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionTitle
                  kicker="/ 03 · SISTEMA VISUAL"
                  title="Paleta"
                  highlight="de cores."
                  highlightTone="accent"
                  description="Vermelho e azul como cores principais, amarelo para destaques e um neutro quente como base. Clique numa cor para copiar."
                />
                <CopyPaletteButton colors={colors} />
              </div>
            </Reveal>
            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {colors.map((c, i) => (
                <Reveal key={c.name} delay={i * 60} className="h-full">
                  <ColorCard color={c} index={i} />
                </Reveal>
              ))}
            </div>
            <Reveal>
              <Card corner className="mt-8 flex flex-col gap-5 border border-base-300 bg-base-200/50 md:flex-row md:items-center md:justify-between">
                <div>
                  <StickerTag size="sm" shadow={false}>Uso recomendado</StickerTag>
                  <p className="mt-1 text-sm text-base-content/70">
                    Equilibre vermelho e azul e use o amarelo só como destaque.
                  </p>
                </div>
                <div className="flex h-12 w-full max-w-sm overflow-hidden rounded-tl-lg rounded-br-lg font-mono text-[10px]">
                  <span className="flex-[4] bg-[#CF2A2A]" />
                  <span className="flex-[3] bg-[#1E459F]" />
                  <span className="flex-[2] bg-[#DED6C4]" />
                  <span className="flex-[1] bg-[#FABD32]" />
                </div>
              </Card>
            </Reveal>
          </div>
        </Section>

        {/* ======================================================= TIPOGRAFIA */}
        <Section id="tipografia" tone="muted" edgeTop="wave" className="scroll-mt-32">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ 04 · TIPOGRAFIA"
                title="Roboto,"
                highlight="do título à legenda."
                description="A família Roboto foi escolhida pela legibilidade, neutralidade e versatilidade. Ela é gratuita no Google Fonts."
              />
            </Reveal>
            <Reveal>
              <Card featured padded={false} className="mt-14 overflow-hidden border border-base-300">
                <div className="grid gap-8 border-b border-base-300 p-8 md:grid-cols-[auto_1fr] md:items-end md:p-12">
                  <p className="stage-display text-8xl leading-none sm:text-9xl">Aa</p>
                  <div>
                    <p className="inline-flex items-center gap-2 font-mono text-xs text-base-content/55">
                      <Type size={14} /> Roboto · Sans Serif
                    </p>
                    <p className="mt-3 text-2xl font-light md:text-3xl">Regular · Medium · Bold · Black</p>
                    <p className="mt-3 break-all font-mono text-sm text-base-content/50">
                      ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
                    </p>
                  </div>
                </div>
                <div className="grid divide-y divide-base-300 md:grid-cols-4 md:divide-x md:divide-y-0">
                  {[
                    { l: "DISPLAY", c: "text-4xl font-black xl:text-5xl", s: "Black · 48px" },
                    { l: "TÍTULO", c: "text-3xl font-bold", s: "Bold · 30px" },
                    { l: "TEXTO", c: "text-xl font-medium", s: "Medium · 20px" },
                    { l: "LEGENDA", c: "text-sm", s: "Regular · 14px" },
                  ].map(({ l, c, s }) => (
                    <div key={l} className="p-6 md:p-8">
                      <p className="font-mono text-[10px] tracking-[0.15em] text-base-content/45">{l}</p>
                      <p className={`mt-4 ${c}`}>RoboStage</p>
                      <p className="mt-3 font-mono text-[11px] text-base-content/45">{s}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </Reveal>
            <ButtonLink
              href="https://fonts.google.com/specimen/Roboto"
              target="_blank"
              rel="noopener noreferrer"
              tone="ghost"
              shape="rounded"
              iconLeft={<Download size={15} aria-hidden />}
              className="-ml-4 mt-6"
            >
              Baixar a Roboto no Google Fonts
            <NewTabNote /></ButtonLink>
          </div>
        </Section>

        {/* ======================================================== DOWNLOADS */}
        <Section id="downloads" className="scroll-mt-32">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ 05 · DOWNLOADS"
                title="Baixe o que"
                highlight="precisa."
                description="Todos os pacotes trazem os arquivos em RGB, para telas, e em CMYK, para impressão."
              />
            </Reveal>
            <div className="mt-14 grid gap-5 lg:grid-cols-3">
              {downloads.map(({ name, text, href, size, files, featured }, i) => (
                <Reveal key={href} delay={i * 80} className="h-full">
                  <Card
                    tone={featured ? "primary" : "paper"}
                    featured
                    interactive
                    className={cn("flex h-full flex-col border p-7", featured ? "border-primary" : "border-base-300")}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`grid size-12 place-items-center rounded-tl-xl rounded-br-xl ${featured ? "bg-primary-content/15" : "bg-primary/10 text-primary"}`}>
                        <FileArchive size={22} />
                      </span>
                      <span className={`font-mono text-xs ${featured ? "text-primary-content/75" : "text-base-content/45"}`}>ZIP · {size}</span>
                    </div>
                    <h3 className="stage-display mt-6 text-2xl">{name}</h3>
                    <p className={`mt-2 flex-1 text-sm leading-6 ${featured ? "text-primary-content/80" : "text-base-content/60"}`}>{text}</p>
                    <ul className={`mt-5 flex flex-wrap gap-1.5 font-mono text-[11px] ${featured ? "text-primary-content/85" : "text-base-content/65"}`}>
                      {[files, "RGB + CMYK", "SVG · PNG · PDF"].map((t) => (
                        <li key={t} className={`rounded-md px-2 py-0.5 ${featured ? "bg-primary-content/15" : "bg-base-200"}`}>{t}</li>
                      ))}
                    </ul>
                    <a
                      href={href}
                      download
                      className={buttonClasses({ tone: featured ? "outline" : "primary", className: cn("mt-6", featured && "border-none stage-shadow stage-press") })}
                    >
                      <Download size={16} aria-hidden />
                      Baixar
                    </a>
                  </Card>
                </Reveal>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-4 font-mono text-xs text-base-content/55">
              <span className="inline-flex items-center gap-1.5"><Monitor size={14} /> RGB · site, slides, redes sociais</span>
              <span className="inline-flex items-center gap-1.5"><Printer size={14} /> CMYK · banners, camisetas, impressos</span>
            </div>
          </div>
        </Section>

        {/* ============================================================== USO */}
        <Section id="uso" tone="muted" edgeTop="scallop" className="scroll-mt-32">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ 06 · APLICAÇÃO"
                title="Use a marca"
                highlight="corretamente."
                highlightTone="secondary"
                description="Os assets são públicos, mas preservar a identidade visual é essencial para manter a consistência."
              />
            </Reveal>
            <div className="mt-14 grid gap-5 md:grid-cols-2">
              {[
                { type: "do", title: "Faça", items: ["Mantenha as proporções originais.", "Use a versão adequada para cada fundo.", "Respeite a área de proteção.", "Prefira os arquivos SVG quando possível."] },
                { type: "dont", title: "Evite", items: ["Distorcer ou esticar o logotipo.", "Alterar as cores oficiais.", "Adicionar sombras ou efeitos não previstos.", "Usar o logo sobre fundos que prejudiquem a leitura."] },
              ].map(({ type, title, items }, i) => (
                <Reveal key={title} delay={i * 80} className="h-full">
                  <Card corner className={cn("h-full border-2 p-7", type === "do" ? "border-success/50" : "border-error/50")}>
                    <div className="flex items-center gap-3">
                      <span className={cn("stage-noise grid size-10 place-items-center rounded-tl-lg rounded-br-lg", type === "do" ? "bg-success text-success-content" : "bg-error text-error-content")}>
                        {type === "do" ? <Check size={20} /> : <X size={20} />}
                      </span>
                      <h3 className="stage-display text-xl">{title}</h3>
                    </div>
                    <ul className="mt-6 space-y-3">
                      {items.map((it) => (
                        <li key={it} className="flex gap-3 text-sm leading-6 text-base-content/75">
                          <span className={`mt-2 size-1.5 shrink-0 rounded-sm ${type === "do" ? "bg-success" : "bg-error"}`} />
                          {it}
                        </li>
                      ))}
                    </ul>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </Section>

        <PublicCta
          kicker="LEVE O ROBOSTAGE COM VOCÊ"
          icon={Download}
          title="Construindo experiências para a robótica."
          text="Use os assets oficiais no seu projeto, evento ou apresentação, de forma responsável e preservando a identidade visual."
          actions={[
            { label: "Ir para os downloads", href: "#downloads", variant: "accent" },
            { label: "Apoie o projeto", href: "/sponsors", variant: "ghost" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

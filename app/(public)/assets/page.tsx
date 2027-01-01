import type { Metadata } from "next";
import Image from "next/image";
import { Check, Download, X } from "lucide-react";
import { buttonClasses, cn } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { asset, type PublicFile } from "@/lib/assets";
import { BrandSwatches, CopyPaletteButton, type BrandColor } from "@/features/institutional/components/ColorCard";
import { Bloco, Fecho, Titulo, Topo } from "@/features/institutional/components/site/Blocos";

export const metadata: Metadata = {
  title: "Marca e logos",
  description: "Baixe logos e ícones do RoboStage em SVG, PNG e PDF, copie as cores e veja como usar a marca.",
};

const COLORS: BrandColor[] = [
  { name: "Brasa", token: "primary", value: "#CF2A2A", description: "A cor da marca e da ação principal.", dark: false, share: 4 },
  { name: "Azura", token: "secondary", value: "#1E459F", description: "Contraponto da Brasa, para informação e tecnologia.", dark: false, share: 3 },
  { name: "Areia", token: "neutral", value: "#DED6C4", description: "Fundos e superfícies calmas.", dark: true, share: 2 },
  { name: "Sol", token: "accent", value: "#FABD32", description: "Só para destaque, em pouca quantidade.", dark: true, share: 1 },
];

const PACKS: { name: string; text: string; href: PublicFile; size: string }[] = [
  { name: "Pacote completo", text: "Logos e ícones em todas as versões. 73 arquivos.", href: asset("/files/downloads/robostage-assets.zip"), size: "3,8 MB" },
  { name: "Só os logos", text: "Principal, versão clara, contorno e símbolo. 45 arquivos.", href: asset("/files/downloads/robostage-logos.zip"), size: "3,3 MB" },
  { name: "Só os ícones", text: "Símbolo padrão, inverso e contorno. 27 arquivos.", href: asset("/files/downloads/robostage-icones.zip"), size: "556 KB" },
];

const LOGOS: { name: string; text: string; src: PublicFile; w: number; h: number; box: string }[] = [
  { name: "Principal", text: "Use sempre que couber.", src: asset("/brand/full_logo_primary.png"), w: 520, h: 132, box: "bg-[#f7f4ec] lg:col-span-2 lg:min-h-96" },
  { name: "Clara", text: "Para fundos escuros.", src: asset("/brand/full_logo_secondary.png"), w: 260, h: 66, box: "bg-(--stage-night)" },
  { name: "Contorno", text: "Para peças com pouca tinta.", src: asset("/brand/logo_outline_colorido.png"), w: 260, h: 66, box: "bg-[#f7f4ec]" },
];

const TYPE = [
  { use: "Abertura", spec: "Black, entrelinha 0,95", className: "stage-display text-6xl sm:text-8xl", text: "Do treino ao torneio" },
  { use: "Título", spec: "Black, 30 a 48 px", className: "stage-display text-3xl sm:text-5xl", text: "Meça o que mudou" },
  { use: "Texto", spec: "Regular, 16 a 20 px", className: "text-lg leading-8 sm:text-xl", text: "Repita a saída, registre cada tentativa e compare as duas versões do robô." },
  { use: "Ação", spec: "Bold, 14 a 18 px", className: "text-lg font-bold", text: "Pontuar a rodada toda" },
];

const DO = ["Manter as proporções originais.", "Deixar uma área livre em volta do logo.", "Escolher a versão com mais contraste no fundo.", "Creditar o RoboStage em materiais publicados."];
const DONT = ["Esticar, girar ou recolorir o logo.", "Aplicar sombra, brilho ou gradiente.", "Usar a marca como se fosse da FIRST, da OBR ou da WRO.", "Sugerir parceria oficial sem combinar antes."];

const download = (href: PublicFile, label: string) => (
  <a href={href} download className="inline-flex min-h-11 items-center gap-2 font-bold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
    <Download size={17} aria-hidden />
    {label}
  </a>
);

export default function BrandPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="Logos e cores do RoboStage"
          lead="Para slides, cartazes, reportagens e páginas de equipe. Tudo em SVG, PNG e PDF, com versões para tela e para impressão."
          actions={
            <>
              <a href={PACKS[0].href} download className={buttonClasses({ size: "lg" })}>
                <Download size={19} aria-hidden />
                Baixar o pacote completo
              </a>
              <span className="text-base-content/80">ZIP, {PACKS[0].size}</span>
            </>
          }
          aside={
            <div className="grid aspect-[5/4] grid-cols-4 grid-rows-4 overflow-hidden rounded-tl-[4rem] rounded-br-[4rem]">
              <div className="col-span-3 row-span-3 grid place-items-center bg-[#f7f4ec]">
                <Image src={asset("/brand/logo_padrao.png")} alt="Símbolo do RoboStage" width={360} height={360} priority className="h-auto w-3/5" />
              </div>
              <div className="row-span-2 bg-[#cf2a2a]" />
              <div className="row-span-1 bg-[#fabd32]" />
              <div className="col-span-2 bg-[#1e459f]" />
              <div className="col-span-2 bg-[#ded6c4]" />
            </div>
          }
          caminhos={[
            { label: "Logos", href: "#logos" },
            { label: "Cores", href: "#cores" },
            { label: "Letras e formas", href: "#letras" },
            { label: "Como usar", href: "#uso" },
          ]}
        />

        <Bloco id="logos">
          <Titulo lead="Na dúvida, fique com o principal. O símbolo sozinho serve quando o nome RoboStage já aparece por perto.">Escolha pelo fundo</Titulo>
          <ul className="mt-14 grid gap-x-6 gap-y-10 lg:grid-cols-4">
            {LOGOS.map((l) => (
              <li key={l.name} className={cn("flex min-w-0 flex-col", l.box.includes("col-span-2") && "lg:col-span-2")}>
                <div className={cn("grid min-h-64 flex-1 place-items-center rounded-tl-[2.5rem] rounded-br-[2.5rem] p-8", l.box.replace("lg:col-span-2", ""))}>
                  <Image src={l.src} alt={`Logo do RoboStage, versão ${l.name.toLowerCase()}`} width={l.w} height={l.h} className="h-auto w-full max-w-sm" />
                </div>
                <h3 className="mt-4 text-xl font-black">{l.name}</h3>
                <p className="text-base-content/80">{l.text}</p>
                <p>{download(l.src, "Baixar PNG")}</p>
              </li>
            ))}
          </ul>
          <ul className="mt-16 border-t-2 border-base-content">
            {PACKS.map((p) => (
              <li key={p.name} className="grid items-center gap-x-8 gap-y-1 border-b border-base-content/25 py-4 md:grid-cols-[1fr_1.6fr_auto]">
                <h3 className="text-xl font-black">{p.name}</h3>
                <p className="text-base-content/85">{p.text}</p>
                {download(p.href, `Baixar ZIP, ${p.size}`)}
              </li>
            ))}
          </ul>
        </Bloco>

        <Bloco tom="muted" id="cores">
          <Titulo lead="A largura de cada faixa mostra quanto usar. Clique em um código para copiar.">Vermelho manda, amarelo pontua</Titulo>
          <div className="mt-12">
            <BrandSwatches colors={COLORS} />
          </div>
          <div className="mt-8">
            <CopyPaletteButton colors={COLORS} />
          </div>
        </Bloco>

        <Bloco id="letras">
          <Titulo lead="A Roboto faz tudo, do título à legenda. A hierarquia vem do peso e do tamanho, sem trocar de família.">Uma letra só, com peso</Titulo>
          <dl className="mt-14 border-t-2 border-base-content">
            {TYPE.map((t) => (
              <div key={t.use} className="grid items-baseline gap-x-10 gap-y-2 border-b border-base-content/25 py-7 md:grid-cols-[12rem_1fr]">
                <dt>
                  <strong className="block">{t.use}</strong>
                  <span className="text-sm text-base-content/80">{t.spec}</span>
                </dt>
                <dd className={cn("min-w-0 text-balance", t.className)}>{t.text}</dd>
              </div>
            ))}
          </dl>
          <TextLink href="https://fonts.google.com/specimen/Roboto" variant="action" className="mt-5 min-h-11">
            Baixar a Roboto no Google Fonts
          </TextLink>

          <div className="mt-20 grid gap-x-16 gap-y-12 md:grid-cols-2">
            <div>
              <div aria-hidden className="grid h-52 place-items-center rounded-tl-[2.5rem] rounded-br-[2.5rem] bg-base-200">
                <span className="block size-28 rounded-tl-[2rem] rounded-br-[2rem] border-4 border-base-content bg-primary" />
              </div>
              <h3 className="mt-5 text-2xl font-black">O canto</h3>
              <p className="mt-2 max-w-md leading-7 text-base-content/85">Dois cantos opostos redondos, dois retos. Vem do encaixe das peças e aparece em botões, fotos e quadros.</p>
            </div>
            <div>
              <div aria-hidden className="grid h-52 place-items-center overflow-hidden rounded-tl-[2.5rem] rounded-br-[2.5rem] bg-base-200">
                <svg viewBox="0 0 320 160" className="h-full w-full" fill="none">
                  <path d="M-10 46H130Q156 46 156 72V88Q156 114 182 114H340" stroke="var(--stage-pista)" strokeWidth="22" />
                  <path d="M-10 46H130Q156 46 156 72V88Q156 114 182 114H340" stroke="#fff" strokeWidth="3" strokeDasharray="14 12" />
                  <rect x="144" y="68" width="24" height="24" rx="4" fill="#CF2A2A" />
                </svg>
              </div>
              <h3 className="mt-5 text-2xl font-black">A pista</h3>
              <p className="mt-2 max-w-md leading-7 text-base-content/85">Faixa preta com tracejado, curvas em ângulo reto. Liga etapas que têm ordem. Se não há sequência, não há pista.</p>
            </div>
          </div>
        </Bloco>

        <Bloco tom="areia" id="uso" bordaTopo="torn">
          <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[1.1fr_1fr_1fr] [&>*]:min-w-0">
            <div>
              <Titulo>Pode usar. Só não mude.</Titulo>
              <p className="mt-5 max-w-sm text-lg leading-8">O símbolo precisa de pelo menos 24 pixels de lado e de uma área livre em volta.</p>
            </div>
            {[
              { title: "Faça", items: DO, Icon: Check },
              { title: "Evite", items: DONT, Icon: X },
            ].map(({ title, items, Icon }) => (
              <div key={title}>
                <h3 className="border-b-2 border-current pb-2 text-xl font-black">{title}</h3>
                <ul>
                  {items.map((t) => (
                    <li key={t} className="flex gap-3 border-b border-current/25 py-3 leading-6">
                      <Icon size={20} aria-hidden className="mt-0.5 shrink-0" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Bloco>

        <Fecho
          title="Fez algo com a marca? Mostre para a gente."
          primary={
            <a href={PACKS[0].href} download className={buttonClasses({ tone: "accent", size: "lg" })}>
              <Download size={19} aria-hidden />
              Baixar o pacote completo
            </a>
          }
          links={[
            { label: "Enviar pelo Instagram", href: "https://www.instagram.com/robo.stage" },
            { label: "Stage UI, os componentes em código", href: "https://github.com/RoboStage/stageui" },
            { label: "Apoiar o projeto", href: "/sponsors" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}

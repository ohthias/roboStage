import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  Bug,
  Check,
  Code2,
  FileText,
  GitPullRequest,
  Heart,
  HeartHandshake,
  Lightbulb,
  MessageSquare,
  Search,
  Share2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import {
  ButtonLink,
  Card,
  Flower,
  Mascot,
  Reveal,
  Section,
  SectionTitle,
  StatusBadge,
  StickerTag,
  buttonClasses,
  toneText,
  type Tone,
} from "@/components/stage";
import { communities } from "@/features/institutional/lib/community";
import ShareButton, { CopyLinkButton } from "@/features/institutional/components/ShareButton";
import { IconTile, LinkArrow, LinkCard, PublicCta, ToneLabel, extProps } from "@/features/institutional/components/public/PublicKit";

export const metadata: Metadata = {
  title: "Apoie o RoboStage",
  description: "Contribua com código ou divulgação para manter o RoboStage em movimento.",
};

const REPO = "https://github.com/ohthias/roboStage";
const CONTRIBUTING = `${REPO}/blob/main/.github/CONTRIBUTING.md`;

const ways: {
  icon: LucideIcon;
  tag: string;
  title: string;
  text: string;
  href: string;
  cta: string;
  status: "aberto" | "em breve";
  tone: Tone;
}[] = [
  {
    icon: Code2,
    tag: "CÓDIGO",
    title: "Contribua no GitHub",
    text: "Corrija bugs, crie funcionalidades, melhore a documentação e a acessibilidade, revise Pull Requests e teste novas versões.",
    href: REPO,
    cta: "Abrir repositório",
    status: "aberto",
    tone: "primary",
  },
  {
    icon: Share2,
    tag: "DIVULGAÇÃO",
    title: "Apresente para alguém",
    text: "Uma das formas mais simples de ajudar: mostre o RoboStage para equipes, técnicos, mentores, professores e organizadores.",
    href: "#compartilhe",
    cta: "Compartilhar",
    status: "aberto",
    tone: "secondary",
  },
];

const noCode: { icon: LucideIcon; title: string; text: string; href: string; label: string }[] = [
  { icon: Bug, title: "Reporte um bug", text: "Algo não funcionou como deveria? Conte o que aconteceu e como reproduzir.", href: `${REPO}/issues/new?template=bug_report.md`, label: "Abrir relato" },
  { icon: Lightbulb, title: "Sugira uma ideia", text: "Uma ferramenta que faria falta no treino? As sugestões guiam as próximas versões.", href: `${REPO}/issues/new?template=feature_request.md`, label: "Sugerir" },
  { icon: FileText, title: "Melhore a documentação", text: "Guias, textos da plataforma, exemplos e mensagens de erro mais claras.", href: `https://docs.roboStage.com.br`, label: "Ver documentação" },
  { icon: MessageSquare, title: "Tire uma dúvida", text: "Perguntas também ajudam: elas mostram onde a plataforma precisa ficar mais clara.", href: `${REPO}/issues/new?template=question.md`, label: "Perguntar" },
  { icon: Users, title: "Ajude a comunidade", text: "Responda dúvidas, compartilhe experiências e traga necessidades reais das equipes.", href: "/roboticar", label: "Conhecer o Roboticar" },
];

const steps: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Search, title: "Procure antes", text: "Veja se já existe uma issue ou discussão sobre o mesmo assunto." },
  { icon: MessageSquare, title: "Abra uma issue", text: "Descreva o problema ou a ideia e combine o caminho antes de programar." },
  { icon: GitPullRequest, title: "Envie um Pull Request", text: "Crie uma branch, faça a mudança e explique o que foi alterado e como testou." },
  { icon: Check, title: "Revisão", text: "A mudança é revisada e, depois de aprovada, entra na próxima versão." },
];

const shareRules = {
  do: ["Use informações atualizadas.", "Use os materiais oficiais da marca.", "Deixe claro quando fala em nome próprio."],
  dont: ["Prometer funcionalidades que não existem.", "Apresentar o RoboStage como ferramenta oficial da FIRST."],
};

const cycle: Tone[] = ["primary", "secondary", "accent"];

export default function SupportPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <PageHero
          kicker="APOIE O ROBOSTAGE"
          title="Apoie"
          highlight="mantenha a robótica em movimento."
          description="O RoboStage é um projeto independente, construído para a comunidade de robótica. Seu apoio ajuda a continuar criando ferramentas, experiências e novas possibilidades."
          actions={
            <>
              <ButtonLink href="#como-apoiar" size="lg" iconLeft={<HeartHandshake size={20} aria-hidden />}>
                Quero apoiar
              </ButtonLink>
              <ButtonLink
                href={CONTRIBUTING}
                {...extProps(CONTRIBUTING)}
                tone="ghost"
                size="lg"
                shape="rounded"
                iconRight={<ArrowUpRight size={18} aria-hidden />}
              >
                Guia de contribuição
              </ButtonLink>
            </>
          }
          aside={
            <>
              <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
                <span className="inline-flex items-center gap-2 font-mono text-xs text-base-content/60">
                  <Heart size={13} className="text-primary" aria-hidden /> formas de apoiar
                </span>
                <span className="stage-kicker text-[10px] text-base-content/35">STATUS</span>
              </div>
              <ul className="divide-y divide-base-300">
                {ways.map(({ icon, tag, title, status, tone }) => (
                  <li key={tag} className="flex items-center gap-4 px-5 py-4">
                    <IconTile icon={icon} tone={tone} size="sm" />
                    <span className="min-w-0 flex-1">
                      <ToneLabel tone={tone} className="tracking-[0.15em]">{tag}</ToneLabel>
                      <span className="block truncate font-semibold">{title}</span>
                    </span>
                    <StatusBadge status={status === "aberto" ? "open" : "soon"}>{status}</StatusBadge>
                  </li>
                ))}
              </ul>
              <div className="stage-night px-5 py-3 font-mono text-[11px] leading-6 sm:text-xs">
                <span className="opacity-60">feito</span> pela comunidade <span className="text-accent">·</span>{" "}
                <span className="opacity-60">para</span> a comunidade
              </div>
            </>
          }
        />

        {/* ===================================================== COMO APOIAR */}
        <Section id="como-apoiar" tone="muted" edgeTop="torn">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ COMO APOIAR"
                title="Jeitos de"
                highlight="fazer diferença."
                highlightTone="secondary"
                description="Pequenos apoios geram grandes possibilidades. Mais do que manter um site no ar, queremos um espaço onde equipes, mentores e competidores aprendam, testem e compartilhem."
              />
            </Reveal>
            <div className="mt-14 grid gap-6 lg:grid-cols-2">
              {ways.map(({ icon, tag, title, text, href, cta, status, tone }, i) => {
                const soon = status === "em breve";
                return (
                  <Reveal key={tag} delay={i * 80} className="h-full">
                    <LinkCard href={href} featured={!soon} dashed={soon} cardClassName="p-7">
                      <div className="flex items-center justify-between">
                        <IconTile icon={icon} tone={tone} size="lg" />
                        <span className="font-mono text-xs text-base-content/35">/{String(i + 1).padStart(2, "0")}</span>
                      </div>
                      <ToneLabel tone={tone} className="mt-8">
                        {tag} {soon && <span className="ml-1 text-base-content/45">· EM BREVE</span>}
                      </ToneLabel>
                      <h3 className="stage-display mt-2 text-2xl">{title}</h3>
                      <p className="mt-3 flex-1 text-sm leading-6 text-base-content/60">{text}</p>
                      <span className="mt-6 flex items-center justify-between border-t border-base-300 pt-4 text-sm font-bold">
                        {cta}
                        <LinkArrow href={href} />
                      </span>
                    </LinkCard>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </Section>

        {/* ===================================================== SEM CÓDIGO */}
        <Section>
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.5fr] [&>*]:min-w-0">
            <Reveal>
              <div className="relative lg:sticky lg:top-28">
                <SectionTitle
                  kicker="/ SEM PROGRAMAR"
                  title="Você não precisa"
                  highlight="ser desenvolvedor."
                  highlightTone="accent"
                  description="Usar o RoboStage e contar o que encontrou já ajuda muito: comportamentos inesperados, dificuldades de navegação e necessidades reais das equipes."
                />
                <Mascot size={76} motion="wiggle" rotate={-8} className="mt-8 hidden lg:block" />
              </div>
            </Reveal>
            <ul className="grid gap-4 sm:grid-cols-2">
              {noCode.map(({ icon, title, text, href, label }, i) => (
                <li key={title} className={i === noCode.length - 1 ? "sm:col-span-2" : ""}>
                  <Reveal delay={(i % 2) * 60} className="h-full">
                    <LinkCard href={href} cardClassName="p-5">
                      <IconTile icon={icon} tone={cycle[i % 3]} size="sm" />
                      <h3 className="mt-4 font-bold">{title}</h3>
                      <p className="mt-1.5 flex-1 text-sm leading-6 text-base-content/60">{text}</p>
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-base-content/70 group-hover:text-primary">
                        {label}
                        <LinkArrow href={href} size={14} />
                      </span>
                    </LinkCard>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* ======================================================= COM CÓDIGO */}
        <Section tone="muted" edgeTop="studs" edgeBottom="studs">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionTitle
                  kicker="/ CONTRIBUINDO COM CÓDIGO"
                  title="Do primeiro passo"
                  highlight="ao Pull Request."
                  description="O projeto é aberto no GitHub. O guia de contribuição explica o ambiente, as branches, os commits e os testes."
                />
                <ButtonLink
                  href={CONTRIBUTING}
                  {...extProps(CONTRIBUTING)}
                  tone="outline"
                  iconLeft={<FileText size={16} aria-hidden />}
                  iconRight={<ArrowUpRight size={15} aria-hidden />}
                  className="font-mono font-medium"
                >
                  CONTRIBUTING.md
                </ButtonLink>
              </div>
            </Reveal>
            <div className="relative mt-14">
              <div aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[2.9rem] hidden border-t-2 border-dashed border-base-300 lg:block" />
              <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {steps.map(({ icon, title, text }, i) => (
                  <li key={title}>
                    <Reveal delay={i * 60} className="h-full">
                      <Card corner interactive className="flex h-full flex-col border border-base-300">
                        <div className="flex items-center justify-between">
                          <IconTile icon={icon} tone={(["primary", "secondary", "accent", "primary"] as Tone[])[i]} className="relative z-10" />
                          <span className="stage-kicker text-base-content/40">ETAPA {String(i + 1).padStart(2, "0")}</span>
                        </div>
                        <h3 className="mt-6 text-lg font-black tracking-tight">{title}</h3>
                        <p className="mt-2 text-sm leading-6 text-base-content/60">{text}</p>
                      </Card>
                    </Reveal>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Section>

        {/* ====================================================== COMPARTILHE */}
        <Section id="compartilhe">
          <div className="relative mx-auto max-w-6xl">
            <Flower size={70} tone="accent" motion="spin" className="absolute -right-3 -top-8 z-10" />
            <Reveal effect="pop">
              <Card tone="primary" featured padded={false} className="grid gap-10 overflow-hidden p-8 sm:p-12 lg:grid-cols-[1.2fr_1fr] lg:items-center">
                <div aria-hidden className="absolute -right-16 -top-16 size-56 rounded-full border-[28px] border-primary-content/10" />
                <div className="relative">
                  <p className="stage-kicker text-primary-content/70">/ DIVULGAÇÃO</p>
                  <h2 className="stage-display mt-3 text-3xl sm:text-4xl">Conhece alguém que deveria conhecer o RoboStage?</h2>
                  <p className="mt-4 max-w-xl text-primary-content/80">
                    Compartilhe com sua equipe, mentor, professor ou comunidade. No celular abre o compartilhamento do aparelho; no
                    computador, o link é copiado.
                  </p>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <ShareButton className={buttonClasses({ tone: "outline", size: "lg", className: "border-none stage-shadow stage-press" })} />
                    <CopyLinkButton className={buttonClasses({ tone: "ghost", size: "lg", shape: "rounded", className: "text-primary-content hover:bg-primary-content/10" })} />
                    <ButtonLink
                      href="/assets"
                      tone="ghost"
                      size="lg"
                      shape="rounded"
                      iconRight={<ArrowRight size={18} aria-hidden />}
                      className="text-primary-content hover:bg-primary-content/10"
                    >
                      Logos e cores
                    </ButtonLink>
                  </div>
                </div>
                <div className="relative grid gap-3">
                  <div className="rounded-tl-2xl rounded-br-2xl bg-primary-content/10 p-5">
                    <StickerTag tone="paper" size="sm" shadow={false}>Divulgue assim</StickerTag>
                    <ul className="mt-3 space-y-2 text-sm">
                      {shareRules.do.map((r) => (
                        <li key={r} className="flex gap-2">
                          <Check size={16} className="mt-0.5 shrink-0" aria-hidden /> {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-tl-2xl rounded-br-2xl bg-black/15 p-5">
                    <StickerTag tone="ink" size="sm" shadow={false}>Evite</StickerTag>
                    <ul className="mt-3 space-y-2 text-sm">
                      {shareRules.dont.map((r) => (
                        <li key={r} className="flex gap-2">
                          <X size={16} className="mt-0.5 shrink-0" aria-hidden /> {r}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-primary-content/70">O RoboStage é uma plataforma independente.</p>
                  </div>
                </div>
              </Card>
            </Reveal>
          </div>
        </Section>

        {/* ======================================================= COMUNIDADE */}
        <Section className="pt-0" innerClassName="pt-0">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ COMUNIDADE CONTRIBUINTE"
                title="Quem já ajuda"
                highlight="a construir."
                highlightTone="secondary"
                description="Equipes que testam a plataforma, compartilham experiências e ajudam a definir os próximos passos."
              />
            </Reveal>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {communities.map((c, i) => (
                <li key={c.name}>
                  <Reveal delay={i * 60}>
                    <LinkCard href={c.urlSocial} cardClassName="flex-row items-center gap-4 p-5">
                      <span className="stage-noise grid size-12 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-base-content font-mono text-sm font-bold text-base-100">
                        {c.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{c.name}</span>
                        <span className="block truncate font-mono text-xs text-base-content/50">
                          {new URL(c.urlSocial).hostname.replace(/^www\./, "")}
                        </span>
                      </span>
                      <ArrowUpRight size={17} aria-hidden className={`shrink-0 ${toneText.ink} opacity-35 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5`} />
                    </LinkCard>
                  </Reveal>
                </li>
              ))}
              <li>
                <Reveal delay={120}>
                  <LinkCard href={REPO} dashed cardClassName="flex-row items-center gap-4 bg-transparent p-5 hover:text-primary">
                    <span className="grid size-12 shrink-0 place-items-center rounded-tl-xl rounded-br-xl border border-dashed border-base-content/30 text-2xl font-light">
                      +
                    </span>
                    <span className="font-semibold">Sua equipe aqui</span>
                  </LinkCard>
                </Reveal>
              </li>
            </ul>
          </div>
        </Section>

        <PublicCta
          kicker="OBRIGADO"
          icon={Heart}
          title="Feito pela comunidade. Para a comunidade."
          text="Obrigado por fazer parte do próximo estágio do RoboStage."
          actions={[
            { label: "Contribuir no GitHub", href: REPO, variant: "accent" },
            { label: "Sobre o projeto", href: "/about", variant: "ghost" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}


import { asset } from "@/lib/assets";
import Link from "@/components/stage/core/StageLink";
import Image from "next/image";
import type { ReactNode } from "react";
import Logo from "../stage/layout/Logo";
import { communities } from "@/features/institutional/lib/community";
import { ArrowUpRight, Bug, Heart, LayoutDashboard, LogIn, Mail, SwatchBook, UserPlus } from "lucide-react";

const ASSETS = {
  illustrationFooterLight: asset("/images/illustrations/illustration_footer_light.png"),
  illustrationFooterDark: asset("/images/illustrations/illustration_footer_dark.png"),
};

/* ------------------------------------------------------------------ */
/*  Conteúdo do rodapé — edite aqui, o layout se monta sozinho.        */
/* ------------------------------------------------------------------ */

type FooterLink = { label: string; href: string; icon?: ReactNode; badge?: string };
type FooterGroup = { title: string; links: FooterLink[]; sub?: { title: string; links: FooterLink[] } };

const icon = "inline-block shrink-0 text-base-content/45";

const GROUPS: FooterGroup[] = [
  {
    title: "Ferramentas",
    links: [
      { label: "QuickBrick Studio", href: "/fll/quickbrick" },
      { label: "QuickScout", href: "/ftc/scouting" },
      { label: "QuickDoc", href: "/ftc/docs/quickdoc" },
      { label: "Pontuadores", href: "/fll/score" },
      { label: "Recall", href: "/fll/recall" },
      { label: "LabTest", href: "/labtest" },
      { label: "Anatix", href: "/anatix" },
      { label: "Engrena", href: "/engrena" },
      { label: "ShowLive", href: "/showlive" },
    ],
    sub: {
      title: "Ecossistema",
      links: [{ label: "NECTA", href: "https://necta.robostage.com.br" }],
    },
  },
  {
    title: "Competições",
    links: [
      { label: "FIRST® LEGO® League Challenge", href: "/fll" },
      { label: "FIRST® LEGO® League Future Edition", href: "/fll/future-edition" },
      { label: "FIRST® Tech Challenge (FTC)", href: "/ftc" },
      { label: "Olimpíada Brasileira de Robótica (OBR)", href: "/obr" },
      { label: "FIRST® CANOPY™", href: "/robostage-canopy", badge: "2026/27" },
      { label: "WRO", href: "/wro", badge: "Em breve!" },
    ],
  },
  {
    title: "Projeto",
    links: [
      { label: "Sobre o RoboStage", href: "/about" },
      { label: "Notícias", href: "/news" },
      { label: "Changelog", href: "/changelog" },
      { label: "Roboticar", href: "/roboticar" },
      { label: "Every Stage Matters", href: "/every-stage-matters" },
      { label: "Faz Parte", href: "/faz-parte" },
      { label: "Assets da marca", href: "/assets", icon: <SwatchBook size={15} className={icon} aria-hidden /> },
      { label: "Apoie o projeto", href: "/sponsors", icon: <Heart size={15} className={icon} aria-hidden /> },
    ],
  },
  {
    title: "Ajuda",
    links: [
      { label: "Central de ajuda", href: "/help" },
      { label: "Documentação", href: "https://docs.robostage.com.br" },
      {
        label: "Reportar um bug",
        href: "https://github.com/ohthias/roboStage/issues",
        icon: <Bug size={15} className={icon} aria-hidden />,
      },
      { label: "Contato", href: "mailto:robostage.dev@gmail.com", icon: <Mail size={15} className={icon} aria-hidden /> },
    ],
  },
];

const LEGAL: FooterLink[] = [
  { label: "Termos", href: "/legal/terms" },
  { label: "Privacidade", href: "/legal/privacy" },
  { label: "Licenças", href: "/licences" },
];

const SOCIAL = [
  { label: "GitHub", href: "https://github.com/ohthias/roboStage", icon: "fi-brands-github" },
  { label: "Instagram", href: "https://www.instagram.com/robo.stage", icon: "fi-brands-instagram" },
];

/* ------------------------------------------------------------------ */

const isExternal = (href: string) => /^https?:\/\//.test(href);

function FooterItem({ link }: { link: FooterLink }) {
  const content = (
    <>
      {link.icon}
      <span>{link.label}</span>
      {link.badge && (
        <span className="rounded-tl-md rounded-br-md bg-base-200 px-1.5 py-0.5 font-mono text-[10px] text-base-content/55">
          {link.badge}
        </span>
      )}
      {isExternal(link.href) && (
        <>
          <ArrowUpRight size={13} className="shrink-0 text-base-content/35" aria-hidden />
          <span className="sr-only">(abre em nova aba)</span>
        </>
      )}
    </>
  );
  const cls = "inline-flex items-center gap-1.5 text-base-content/70 transition-colors hover:text-primary";

  if (isExternal(link.href))
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={cls}>
        {content}
      </a>
    );
  if (link.href.startsWith("mailto:"))
    return (
      <a href={link.href} className={cls}>
        {content}
      </a>
    );
  return (
    <Link href={link.href} className={cls}>
      {content}
    </Link>
  );
}

function LinkList({ links }: { links: FooterLink[] }) {
  return (
    <ul className="mt-4 space-y-2.5 text-sm">
      {links.map((l) => (
        <li key={l.href}>
          <FooterItem link={l} />
        </li>
      ))}
    </ul>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-base-300 bg-base-100">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2.7fr]">
          {/* ===================================================== MARCA */}
          <div className="max-w-sm">
            <Link href="/" className="inline-flex items-center gap-3" aria-label="RoboStage, página inicial">
              <Image src={asset("/brand/logo_padrao.png")} alt="" width={40} height={40} className="size-10" />
              <Logo logoSize="sm" />
            </Link>
            <p className="mt-5 text-sm leading-relaxed text-base-content/60">
              O palco onde a robótica acontece. Uma plataforma para equipes planejarem, testarem, aprenderem e evoluírem juntas.
            </p>

            {/* Conta */}
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href="/sign-up"
                className="btn btn-primary btn-sm rounded-tl-lg rounded-br-lg rounded-tr-none rounded-bl-none"
              >
                <UserPlus size={15} aria-hidden />
                Criar conta grátis
              </Link>
              <Link href="/sign-in" className="btn btn-ghost btn-sm">
                <LogIn size={15} aria-hidden />
                Entrar
              </Link>
            </div>
            <Link
              href="/dashboard"
              className="mt-3 inline-flex items-center gap-1.5 text-sm text-base-content/60 transition-colors hover:text-primary"
            >
              <LayoutDashboard size={15} aria-hidden />
              Já tem conta? Ir para minha área
            </Link>

            {/* Social */}
            <ul className="mt-6 flex items-center gap-1" aria-label="Redes sociais">
              {SOCIAL.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${s.label} (abre em nova aba)`}
                    className="btn btn-circle btn-ghost btn-sm text-base-content/60 hover:text-base-content"
                  >
                    <i className={`fi ${s.icon} text-base`} aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* ================================================ NAVEGAÇÃO */}
          <nav aria-label="Rodapé" className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-4">
            {GROUPS.map((g) => (
              <div key={g.title}>
                <h2 className="footer-title">{g.title}</h2>
                <LinkList links={g.links} />
                {g.sub && (
                  <div className="mt-8">
                    <h3 className="text-xs font-medium text-base-content/40">{g.sub.title}</h3>
                    <LinkList links={g.sub.links} />
                  </div>
                )}
                {g.title === "Projeto" && communities.length > 0 && (
                  <div className="mt-8">
                    <h3 className="text-xs font-medium text-base-content/40">Comunidade contribuinte</h3>
                    <LinkList links={communities.map((c) => ({ label: c.name, href: c.urlSocial }))} />
                  </div>
                )}
              </div>
            ))}
          </nav>
        </div>
      </div>

      {/* Ilustração: a clara por padrão, a escura no tema escuro. */}
      <div aria-hidden="true" className="pointer-events-none -mb-3 select-none leading-[0] opacity-5">
        <Image
          src={ASSETS.illustrationFooterLight}
          alt=""
          width={1920}
          height={480}
          sizes="100vw"
          className="block h-auto w-full object-cover [[data-theme=darkScheme]_&]:hidden"
        />
        <Image
          src={ASSETS.illustrationFooterDark}
          alt=""
          width={1920}
          height={480}
          sizes="100vw"
          className="hidden h-auto w-full object-cover [[data-theme=darkScheme]_&]:block"
        />
      </div>

      {/* ================================================== BARRA FINAL */}
      <div className="relative z-10 border-t border-base-300 bg-base-100">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-6 text-xs text-base-content/50 md:flex-row md:items-center md:justify-between">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>© {new Date().getFullYear()} RoboStage</span>
            <span className="hidden text-base-content/20 md:inline" aria-hidden>
              •
            </span>
            <span>Feito para a comunidade de robótica</span>
            <span className="hidden text-base-content/20 md:inline" aria-hidden>
              •
            </span>
            <Link href="/changelog" className="link link-hover font-mono">
              v{process.env.NEXT_PUBLIC_APP_VERSION}
            </Link>
          </p>

          <ul className="flex flex-wrap items-center gap-4" aria-label="Informações legais">
            {LEGAL.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="link link-hover">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
import { Github, Instagram } from "lucide-react";
import { communities } from "@/features/institutional/lib/community";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";
import { LEAGUES, LEAGUE_ENTRIES, leaguePath } from "@/features/home/lib/home-data";

/**
 * Conteúdo do rodapé, em dados puros. O layout se monta sozinho.
 * `tests/footer-links.test.ts` confere se todo endereço do site existe.
 */
export type FooterLink = { label: string; href: string; badge?: string };
/** Ferramenta com uma página por liga: o nome e um link para cada uma. */
export type FooterTool = { label: string; leagues: { label: string; href: string }[] };
export type FooterEntry = FooterLink | FooterTool;
export type FooterGroup = { title: string; links: FooterEntry[] };

const perLeague = (label: string, path: string): FooterTool => ({
  label,
  leagues: LEAGUES.map((l) => ({ label: LEAGUE_ENTRIES[l].short, href: leaguePath(l, path) })),
});

export const FOOTER_GROUPS: FooterGroup[] = [
  {
    title: "Competições",
    links: [
      { label: "FIRST LEGO League", href: "/fll" },
      { label: "FLL Future Edition", href: "/fll/future-edition" },
      { label: "OBR", href: "/obr" },
      { label: "FIRST Tech Challenge", href: "/ftc" },
      { label: "FIRST Canopy", href: "/robostage-canopy" },
      { label: "FIRST Robotics Competition", href: "/frc" },
      { label: "WRO", href: "/wro" },
    ],
  },
  {
    title: "Ferramentas",
    links: [
      perLeague("Pontuador", "score"),
      perLeague("Timers", "timers"),
      perLeague("QuickBrick", "quickbrick"),
      perLeague("Documentos", "docs"),
      { label: "Simulador da OBR", href: "/obr/simulador" },
      { label: "QuickScout", href: "/ftc/scouting" },
      { label: "Torque", href: "/torque" },
    ],
  },
  {
    title: "Plataforma",
    links: [
      { label: "ShowLive", href: "/showlive" },
      { label: "LabTest", href: "/labtest" },
      { label: "Anatix", href: "/anatix" },
      { label: "Engrena", href: "/engrena" },
      { label: "Equipes", href: "/equipe" },
      { label: "NECTA, notícias", href: "/news" },
      { label: "Calendário de eventos", href: "/news?categoria=eventos" },
    ],
  },
  {
    title: "Projeto",
    links: [
      { label: "Sobre", href: "/about" },
      { label: "Roadmap 2027", href: "/roadmap" },
      { label: "Changelog", href: "/changelog" },
      { label: "Every Stage Matters", href: "/every-stage-matters" },
      { label: "Faz Parte", href: "/faz-parte" },
      { label: "Roboticar", href: "/roboticar" },
      { label: "Marca e logos", href: "/assets" },
      { label: "Apoie o projeto", href: "/sponsors" },
    ],
  },
  {
    title: "Ajuda",
    links: [
      { label: "Recursos e como usar", href: "/recursos" },
      { label: "Central de ajuda", href: "/help" },
      { label: "Documentação", href: OUT.docs },
      { label: "Relatar um problema", href: OUT.issues },
      { label: "Publicar no NECTA", href: OUT.necta },
      { label: "Escrever um e-mail", href: OUT.email },
    ],
  },
];

/** As três portas de quem recebeu um código ou link. */
export const FOOTER_ENTRIES: FooterLink[] = [
  { label: "Acessar evento", href: OUT.event },
  { label: "Entrar em uma aula", href: "/aula" },
  { label: "Responder prova", href: "/prova" },
];

export const FOOTER_LEGAL: FooterLink[] = [
  { label: "Termos", href: "/legal/terms" },
  { label: "Privacidade", href: "/legal/privacy" },
  { label: "Cookies", href: "/legal/cookies" },
  { label: "Proteção de menores", href: "/legal/protecao-infantojuvenil" },
  { label: "Segurança", href: "/legal/seguranca" },
  { label: "Denunciar", href: "/denunciar" },
  { label: "Acessibilidade", href: "/legal/acessibilidade" },
  { label: "Licenças", href: "/licences" },
];

export const FOOTER_SOCIAL = [
  { label: "GitHub", href: OUT.github, icon: Github },
  { label: "Instagram", href: OUT.instagram, icon: Instagram },
];

export const FOOTER_COMMUNITY: FooterLink[] = communities.map((c) => ({ label: c.name, href: c.urlSocial }));

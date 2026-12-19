import { CalendarDays, GraduationCap, Newspaper, Rocket, Users, type LucideIcon } from "lucide-react";
import type { Tone } from "../lib";

/* ------------------------------------------------------------------ */
/*  NECTA — Notícias, Eventos, Comunidade, Tutoriais e Atualizações.    */
/*                                                                      */
/*  Cada tipo tem uma letra, um tom e um "objeto" que dá a cara do card: */
/*    N · Notícia      → jornal (cabeçalho com fio duplo, colunas)       */
/*    E · Evento       → ingresso (picote, canhoto com a data)           */
/*    C · Comunidade   → polaroide presa com fita                        */
/*    T · Tutorial     → caderno quadriculado com margem                  */
/*    A · Atualização  → terminal / changelog (fundo noite, mono)         */
/*                                                                      */
/*  A categoria vem livre do editor do NECTA; `nectaKindOf` reconhece    */
/*  os nomes e apelidos (com ou sem acento, singular ou plural) e, se    */
/*  a categoria não disser nada, olha as tags. Sem pista → Notícia.      */
/* ------------------------------------------------------------------ */

export type NectaKind = "noticia" | "evento" | "comunidade" | "tutorial" | "atualizacao";

export const NECTA_ORDER: readonly NectaKind[] = ["noticia", "evento", "comunidade", "tutorial", "atualizacao"];

export type NectaKindInfo = {
  letter: "N" | "E" | "C" | "T" | "A";
  label: string;
  icon: LucideIcon;
  tone: Tone;
};

export const NECTA: Record<NectaKind, NectaKindInfo> = {
  noticia: { letter: "N", label: "Notícia", icon: Newspaper, tone: "primary" },
  evento: { letter: "E", label: "Evento", icon: CalendarDays, tone: "secondary" },
  comunidade: { letter: "C", label: "Comunidade", icon: Users, tone: "accent" },
  tutorial: { letter: "T", label: "Tutorial", icon: GraduationCap, tone: "success" },
  atualizacao: { letter: "A", label: "Atualização", icon: Rocket, tone: "ink" },
};

/** Nomes que o editor costuma usar para cada tipo (já sem acento e em minúsculas). */
const ALIASES: Record<NectaKind, readonly string[]> = {
  noticia: ["noticia", "noticias", "novidade", "novidades", "anuncio", "anuncios", "imprensa", "destaque"],
  evento: ["evento", "eventos", "torneio", "torneios", "competicao", "competicoes", "seletiva", "agenda", "live", "workshop", "oficina"],
  comunidade: ["comunidade", "equipe", "equipes", "relato", "relatos", "voluntarios", "parceiros", "historias"],
  tutorial: ["tutorial", "tutoriais", "guia", "guias", "como-fazer", "passo-a-passo", "dica", "dicas", "aprendizado"],
  atualizacao: [
    "atualizacao",
    "atualizacoes",
    "changelog",
    "desenvolvimento",
    "infraestrutura",
    "lancamento",
    "lancamentos",
    "release",
    "versao",
  ],
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, "-");

function match(value?: string | null): NectaKind | null {
  if (!value) return null;
  const v = normalize(value);
  for (const kind of NECTA_ORDER) if (ALIASES[kind].includes(v)) return kind;
  return null;
}

/** Tipo NECTA de uma publicação, pela categoria e, na falta dela, pelas tags. */
export function nectaKindOf(category?: string | null, tags?: readonly string[] | null): NectaKind {
  return match(category) ?? tags?.map(match).find((k): k is NectaKind => k !== null) ?? "noticia";
}

/** Forma singular e plural do nome de cada tipo (para não repetir "Eventos" ao lado de "Evento"). */
const NAME_FORMS: Record<NectaKind, readonly string[]> = {
  noticia: ["noticia", "noticias"],
  evento: ["evento", "eventos"],
  comunidade: ["comunidade", "comunidades"],
  tutorial: ["tutorial", "tutoriais"],
  atualizacao: ["atualizacao", "atualizacoes"],
};

/** A tag é só o nome do próprio tipo? ("Atualizações" num card de Atualização). */
export function isNectaKindName(tag: string, kind: NectaKind) {
  return NAME_FORMS[kind].includes(normalize(tag));
}

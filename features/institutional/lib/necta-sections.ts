import { NECTA_ORDER, nectaKindOf, type NectaKind } from "@robostage/stageui/platform/necta";

/**
 * As seções da página do NECTA (`/news`), uma por tipo de publicação. A
 * categoria é texto livre no editor; `nectaKindOf` é quem decide o tipo.
 */
export const NECTA_SECTIONS: Record<NectaKind, { slug: string; label: string }> = {
  noticia: { slug: "noticias", label: "Notícias" },
  evento: { slug: "eventos", label: "Eventos" },
  comunidade: { slug: "comunidade", label: "Comunidade" },
  tutorial: { slug: "tutoriais", label: "Tutoriais" },
  atualizacao: { slug: "atualizacoes", label: "Atualizações" },
};
export { NECTA_ORDER, type NectaKind };

export const nectaKindOfNews = (n: { category?: string; tags?: string[] }) => nectaKindOf(n.category, n.tags);

/** `?categoria=`: aceita a seção e também as categorias antigas ("infraestrutura" → Atualizações). */
export const sectionFromParam = (v: string | undefined): NectaKind | null => (v ? nectaKindOf(v) : null);

export const sectionHref = (kind: NectaKind | null) => (kind ? `/news?categoria=${NECTA_SECTIONS[kind].slug}#lista` : "/news#lista");

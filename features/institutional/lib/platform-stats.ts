/**
 * Desempenho da plataforma, mostrado na /about ("Em números").
 *
 * Duas fontes, atualizadas à mão:
 * - Audiência: painel de Web Analytics do site (visitantes, visualizações,
 *   rejeição, páginas, origem, países e aparelhos), comparada ao período
 *   anterior do próprio painel.
 * - Busca: exportação do Google Search Console (web, últimos 3 meses).
 *
 * Para atualizar: troque os números e as datas de `snapshot` e `search.range`.
 */

export const snapshot = {
  /** Dia em que os números foram copiados do painel. */
  date: "20 de dezembro de 2026",
};

export const audience = {
  visitors: { value: 1444, delta: 114 },
  pageViews: { value: 6525, delta: 64 },
  /** Rejeição: só o valor. Subir é ruim, então não mostramos a seta verde. */
  bounceRate: 42,
  brazilShare: 95,
  devices: [
    { label: "Celular", share: 51 },
    { label: "Computador", share: 47 },
    { label: "Tablet", share: 2 },
  ],
};

/** Páginas mais visitadas (visitantes únicos no período). */
export const topPages: { path: string; label: string; visitors: number }[] = [
  { path: "/fll/score/bioglow", label: "Pontuador BIOGLOW", visitors: 719 },
  { path: "/", label: "Página inicial", visitors: 339 },
  { path: "/fll/score", label: "Pontuadores da FLL", visitors: 284 },
  { path: "/fll", label: "FLL", visitors: 272 },
  { path: "/fll/quickbrick", label: "QuickBrick", visitors: 152 },
  { path: "/fll/docs", label: "Documentos da FLL", visitors: 140 },
  { path: "/news/futuro-da-fll", label: "Notícia: o futuro da FLL", visitors: 103 },
];

/** De onde as pessoas chegam (visitantes no período). */
export const referrers: { label: string; visitors: number }[] = [
  { label: "Google", visitors: 761 + 23 }, // busca no navegador + app do Google
  { label: "Bing", visitors: 49 },
  { label: "Instagram", visitors: 39 },
  { label: "ShowLive", visitors: 6 },
];

/** Google Search Console, pesquisa na web. */
export const search = {
  range: "19 de setembro a 18 de dezembro de 2026",
  clicks: 1204,
  impressions: 16453,
  /** Cliques por mês. Setembro e dezembro estão incompletos. */
  monthly: [
    { month: "set", clicks: 45, partial: "a partir do dia 19" },
    { month: "out", clicks: 85 },
    { month: "nov", clicks: 578 },
    { month: "dez", clicks: 496, partial: "até o dia 18" },
  ] as { month: string; clicks: number; partial?: string }[],
  /** Buscas que mais trazem gente, sem contar o nome do site. */
  topQueries: ["rubrica fll", "livro de regras fll bioglow", "calculadora fll bioglow", "contador de pontos fll"],
};

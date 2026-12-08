/**
 * Award Explorer (FTC) — tipos do catálogo de prêmios.
 *
 * Os dados ficam em `data/leagues/ftc/awards/<temporada>.json`, um arquivo por temporada. O
 * conteúdo tem duas origens, e a interface mostra cada uma de um jeito:
 * - **oficial**: o que está no Competition Manual (`criteria`, `rules`,
 *   `recognizes`, `notes`). Texto em português é tradução livre; em caso de
 *   dúvida, vale o manual em inglês.
 * - **sugestão RoboStage**: material educativo (`plain` de cada critério,
 *   `evidence`, `checklist`, `questions`). Não é avaliação oficial.
 *
 * Arquivo sem React: os ícones são chaves (`AwardIconKey`) que a interface
 * troca pelos ícones do Lucide.
 */

export type AwardCategory =
  | "inspire"
  | "mci"
  | "ta"
  | "documentation"
  | "judges"
  | "alliance"
  | "individual"
  | "global";

export type AwardIconKey =
  | "inspire"
  | "think"
  | "connect"
  | "reach"
  | "sustain"
  | "innovate"
  | "control"
  | "design"
  | "judges"
  | "winning"
  | "finalist"
  | "leadership"
  | "compass"
  | "animation";

export type CriterionLevel = "required" | "encouraged";

/** Critério do manual (ex.: Inspire, "Required 2"). */
export type OfficialCriterion = {
  /** Número do critério no manual (1, 2, 3…). */
  number: number;
  level: CriterionLevel;
  /** Texto do critério (tradução livre do manual). */
  text: string;
  /** Subitens A, B, C… quando o manual lista. */
  items?: string[];
  /** Explicação simplificada — sugestão RoboStage, não é texto oficial. */
  plain: string;
};

/** Observação oficial ligada a uma regra (ex.: A213). */
export type OfficialNote = { rule: string; text: string };

export type ChecklistItem = {
  /** Estável: é a chave salva no localStorage. Não renomeie depois de publicado. */
  id: string;
  text: string;
};

export type ManualRef = {
  /** Seção do manual, ex.: "6.3.1". */
  section: string;
  /** Página no PDF da revisão indicada em `AwardSeason.manual.version`. */
  page: number;
};

export type PortfolioNeed = "required" | "not-required" | "not-applicable";

export type Award = {
  /** Slug estável (URL `?premio=` e chave do checklist). */
  id: string;
  /** Nome oficial, em inglês, como aparece no manual. */
  name: string;
  /** Apelido em português, para a busca e o card. */
  ptName: string;
  sponsor?: string;
  category: AwardCategory;
  icon: AwardIconKey;
  /** Resumo do card (1–2 linhas). */
  summary: string;
  /** O que o prêmio reconhece (baseado na descrição oficial). */
  recognizes: string;
  portfolio: PortfolioNeed;
  /** Decidido pelos juízes a partir da entrevista (e do portfólio, quando há). */
  judged: boolean;
  /** Prêmio opcional: nem todo evento entrega. */
  optional?: boolean;
  criteria: OfficialCriterion[];
  /** Quando o prêmio não tem critérios na seção 6 (ex.: Judges' Choice). */
  criteriaNote?: string;
  notes?: OfficialNote[];
  evidence: string[];
  checklist: ChecklistItem[];
  questions: string[];
  manual: ManualRef;
  /** Página oficial com regras próprias (Leadership, Digital Animation). */
  externalInfo?: string;
};

export type AwardRule = { code: string; text: string };

export type AwardSeason = {
  key: string;
  name: string;
  period: string;
  program: string;
  manual: {
    /** Revisão consultada (Team Update), ex.: "TU11". */
    version: string;
    /** Quando a revisão foi conferida para montar este arquivo. */
    checkedAt: string;
    section: string;
    pages: string;
    pdfUrl: string;
    htmlUrl: string;
    teamUpdatesUrl: string;
  };
  awards: Award[];
  /** Regras gerais da seção 6.2 que valem para os prêmios julgados. */
  rules: AwardRule[];
};

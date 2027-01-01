/**
 * Palavras e regras da Central de Segurança (features/trust). Sem dependências
 * de servidor: a tela, as ações e os testes leem daqui.
 */

const labels = <T extends string>(map: Record<T, string>) => ({ map, keys: Object.keys(map) as T[] });

/* ------------------------------------------------------------------ casos */

/** O que dá para denunciar (Diretrizes, seção 4). `zero` = tolerância zero (Proteção, seção 5). */
export const REPORT_CATEGORIES = {
  bullying: { label: "Assédio, ameaça ou humilhação" },
  hate: { label: "Discriminação ou discurso de ódio" },
  minor_abuse: { label: "Conteúdo sexual com menor ou aliciamento", zero: true },
  sexual: { label: "Outro conteúdo sexual" },
  violence: { label: "Violência ou automutilação" },
  exposure: { label: "Exposição de dados ou imagem de alguém" },
  fraud: { label: "Resultado falso ou manipulado" },
  impersonation: { label: "Alguém se passando por outra pessoa" },
  age: { label: "Faixa de idade errada em uma conta" },
  spam: { label: "Spam ou golpe" },
  copyright: { label: "Uso do trabalho de outra pessoa sem autorização" },
  other: { label: "Outro problema" },
} as const satisfies Record<string, { label: string; zero?: boolean }>;
export type ReportCategory = keyof typeof REPORT_CATEGORIES;

/** Pedidos do titular (LGPD, art. 18). Baixar e excluir já têm botão próprio em Configurações → Dados. */
export const DATA_CATEGORIES = {
  access: { label: "Saber quais dados meus existem e com quem são compartilhados" },
  correction: { label: "Corrigir um dado" },
  age_band: { label: "Corrigir a faixa de idade" },
  removal: { label: "Apagar dados pessoais que ficaram em outro lugar" },
  objection: { label: "Parar de usar um dado meu" },
  portability: { label: "Levar meus dados para outro serviço" },
  automated: { label: "Rever uma decisão com apoio automático" },
} as const satisfies Record<string, { label: string }>;
export type DataCategory = keyof typeof DATA_CATEGORIES;

export const SECURITY_CATEGORIES = { vulnerability: { label: "Falha de segurança" }, account_access: { label: "Alguém entrou na minha conta" } } as const;
export const APPEAL_CATEGORIES = { measure: { label: "Contestação de uma medida" }, alert: { label: "Contestação de um alerta" } } as const;

export type CaseKind = "report" | "security" | "data" | "appeal";
export const CASE_KIND_LABEL: Record<CaseKind, string> = { report: "Denúncia", security: "Segurança", data: "Pedido sobre dados", appeal: "Contestação" };
const CATEGORIES: Record<CaseKind, Record<string, { label: string }>> = { report: REPORT_CATEGORIES, data: DATA_CATEGORIES, security: SECURITY_CATEGORIES, appeal: APPEAL_CATEGORIES };
export const isCaseCategory = (kind: CaseKind, category: unknown): category is string => typeof category === "string" && Object.hasOwn(CATEGORIES[kind], category);
export const caseCategoryLabel = (kind: string, category: string) => CATEGORIES[kind as CaseKind]?.[category]?.label ?? category;
export const isZeroTolerance = (category: string) => category === "minor_abuse";

export const CASE_STATUS_LABEL: Record<string, string> = { open: "Recebido", in_review: "Em análise", closed: "Encerrado" };

export const { map: OUTCOME_LABEL, keys: OUTCOMES } = labels({
  no_violation: "Sem violação",
  guidance: "Pessoa orientada",
  content_removed: "Conteúdo retirado",
  measure: "Medida aplicada à conta",
  authorities: "Comunicado às autoridades",
  done: "Pedido atendido",
  denied: "Pedido não atendido",
  upheld: "Decisão mantida",
  overturned: "Decisão revista",
});
export type Outcome = (typeof OUTCOMES)[number];
/** Que respostas fazem sentido para cada tipo de caso. */
export const OUTCOMES_FOR: Record<CaseKind, readonly Outcome[]> = {
  report: ["no_violation", "guidance", "content_removed", "measure", "authorities"],
  security: ["done", "no_violation"],
  data: ["done", "denied"],
  appeal: ["upheld", "overturned"],
};

/** Prazo de resposta aos pedidos sobre dados (Privacidade, seção 12). */
export const DATA_REQUEST_DAYS = 15;
export const CASE_TEXT_MAX = 4000;
export const CASE_TEXT_MIN = 15;

/* --------------------------------------------------------- Stage Integrity */

/** As oito categorias da tabela dos Termos, seção 8.1. */
export const { map: ALERT_CATEGORY_LABEL, keys: ALERT_CATEGORIES } = labels({
  results: "Resultados",
  frequency: "Frequência",
  changes: "Alterações",
  authorship: "Autoria",
  telemetry: "Telemetria",
  competition: "Competição",
  sharing: "Compartilhamento",
  administration: "Administração",
});
export type AlertCategory = (typeof ALERT_CATEGORIES)[number];

export const ALERT_STATUS_LABEL: Record<string, string> = {
  waiting: "Aguardando sua explicação",
  answered: "Explicação enviada, em revisão",
  technical: "Em validação técnica",
  closed: "Encerrado sem problema",
  confirmed: "Problema confirmado",
};
export const { map: LEVEL_LABEL } = labels({ low: "baixa", medium: "média", high: "alta" });

export const { map: ANSWER_LABEL, keys: ANSWER_REASONS } = labels({
  robot: "O robô foi melhorado",
  strategy: "A estratégia ou o programa mudou",
  fix: "Corrigi um dado",
  experiment: "Foi uma execução experimental",
  batch: "Lancei de uma vez o que estava anotado",
  connection: "Houve falha de conexão",
  other: "Outro motivo",
});
export type AnswerReason = (typeof ANSWER_REASONS)[number];

export const DECISION_LABEL: Record<string, string> = {
  closed: "Encerrado sem problema",
  more_info: "Pedido de mais informação",
  technical: "Encaminhado para validação técnica",
  confirmed: "Problema confirmado",
};
/** Sem resposta neste prazo, o alerta pode ser revisado com o que houver. */
export const ALERT_ANSWER_DAYS = 7;

/* ---------------------------------------------------------------- medidas */

export const MEASURE_LABEL = { warning: "Orientação", restriction: "Restrição de recursos", suspension: "Suspensão da conta" } as const;
export type MeasureKind = keyof typeof MEASURE_LABEL;

export const { map: SCOPE_LABEL, keys: MEASURE_SCOPES } = labels({
  publish: "Publicar aulas, provas e relatos",
  comment: "Comentar e pedir revisões",
  invite: "Criar equipes e convidar pessoas",
  upload: "Enviar arquivos",
});
export type MeasureScope = (typeof MEASURE_SCOPES)[number];

/** Regras que justificam uma medida, com a seção dos Termos (versão de dezembro de 2026). */
export const { map: MEASURE_RULES, keys: MEASURE_RULE_KEYS } = labels({
  conduct: "Conduta (Termos, seção 7)",
  integrity: "Integridade de resultados (Termos, seção 8)",
  content: "Conteúdo (Termos, seções 9 e 10)",
  product: "Regras de um produto (Termos, Parte III)",
  data: "Uso indevido de dados (Termos, seção 25)",
  security: "Segurança (Termos, seções 6 e 31)",
  request: "Pedido do titular",
  legal: "Exigência legal",
});
export type MeasureRule = (typeof MEASURE_RULE_KEYS)[number];
/** Prazos oferecidos, em dias. Null = até ser revista. */
export const MEASURE_DAYS = [7, 15, 30, 90, null] as const;

/* -------------------------------------------------- histórico de atividades */

type EventData = Record<string, string | number | null>;
const team = (d: EventData) => (d.team ? ` “${d.team}”` : "");
/** Cada acontecimento em uma frase, para quem é dono da conta. */
export const ACCOUNT_EVENTS = {
  login: () => "Você entrou na conta",
  legal_accepted: (d) => `Você aceitou os Termos e a Privacidade, versão ${d.version}`,
  persona_changed: (d) => `Tipo de conta mudou para ${d.to}`,
  role_changed: (d) => `Seu cargo na equipe${team(d)} passou de ${d.from} para ${d.to}`,
  role_changed_by_me: (d) => `Você mudou o cargo de um membro da equipe${team(d)}: ${d.from} para ${d.to}`,
  team_removed: (d) => `Você foi removido da equipe${team(d)}`,
  member_removed_by_me: (d) => `Você removeu um membro da equipe${team(d)}`,
  team_deleted: (d) => `Você excluiu a equipe${team(d)}`,
  item_deleted: (d) => `Você excluiu ${d.what}${d.name ? ` “${d.name}”` : ""}`,
  transferred: (d) => `Você passou ${d.count} ${d.count === 1 ? "item" : "itens"} para a equipe${team(d)}`,
  exported: (d) => (d.count ? `Você exportou ${d.count} ${d.count === 1 ? "página" : "páginas"}` : `Você exportou ${d.what}`),
  data_downloaded: () => "Você baixou uma cópia dos seus dados",
  personal_cleaned: (d) => `Você limpou o espaço pessoal: ${d.count} itens`,
  published: (d) => `Você publicou ${d.what}${d.name ? ` “${d.name}”` : ""}`,
  preference: (d) => `${d.what}: ${d.value}`,
  test_reopened: (d) => `Você reabriu o teste “${d.name}”`,
  guardian_requested: () => "Pedido de autorização enviado ao seu responsável",
  guardian_approved: () => "Seu responsável autorizou a conta",
  guardian_declined: () => "Seu responsável não autorizou a conta",
  guardian_revoked: () => "Seu responsável retirou a autorização da conta",
  case_sent: (d) => `Você enviou o caso ${d.code}`,
  alert: (d) => `O Stage Integrity pediu uma explicação sobre ${d.name ?? "um registro"}`,
  measure: (d) => `${d.what} aplicada à sua conta`,
  measure_revoked: (d) => `${d.what} retirada da sua conta`,
} as const satisfies Record<string, (d: EventData) => string>;
export type AccountEventKind = keyof typeof ACCOUNT_EVENTS;

export function describeAccountEvent(kind: string, data: EventData): string {
  return Object.hasOwn(ACCOUNT_EVENTS, kind) ? (ACCOUNT_EVENTS[kind as AccountEventKind] as (d: EventData) => string)(data) : "Atividade na conta";
}

/* ------------------------------------------------------------------ rotas */

export const TRUST = {
  report: "/denunciar",
  tab: (tab: "equipes" | "historico" | "termos" | "pedidos" | "seguranca") => `/dashboard/settings?tab=${tab}`,
  status: "/conta/situacao",
  guardian: (token: string) => `/responsavel/${token}`,
  review: "/dashboard/moderacao/seguranca",
  reviewCase: (id: string) => `/dashboard/moderacao/seguranca/caso/${id}`,
  reviewAlert: (id: string) => `/dashboard/moderacao/seguranca/alerta/${id}`,
} as const;
/** Endereço da denúncia já preenchido com a página ou o item. */
export function reportHref(about: { url?: string; comment?: string; story?: string }): string {
  const q = new URLSearchParams(Object.entries(about).filter((e): e is [string, string] => Boolean(e[1])));
  return `${TRUST.report}${q.size ? `?${q}` : ""}`;
}

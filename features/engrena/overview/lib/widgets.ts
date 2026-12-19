/**
 * Widgets da Bancada (navegador e servidor). A ordem e os ocultos ficam em
 * `user_preferences.bancada_layout`; ids desconhecidos são ignorados e
 * widgets novos entram no fim, visíveis.
 */

export const BANCADA_WIDGETS = [
  { id: "continue", label: "Continue de onde parou", description: "Últimos recursos que você abriu, de qualquer ferramenta.", wide: true },
  { id: "quick", label: "Criação rápida", description: "Atalhos para criar sem navegar até cada ferramenta.", wide: true },
  { id: "attention", label: "Precisa de atenção", description: "Tarefas e metas atrasadas e revisões esperando você." },
  { id: "tasks", label: "Minhas tarefas", description: "Cartões abertos atribuídos a você (ou seus, no espaço pessoal)." },
  { id: "agenda", label: "Próximos eventos e prazos", description: "Calendário, prazos de tarefas e de metas dos próximos 14 dias." },
  { id: "projects", label: "Projetos ativos", description: "Projetos em planejamento ou em andamento." },
  { id: "goals", label: "Metas em andamento", description: "Ciclo atual, marcos abertos e o progresso dos critérios." },
  { id: "indicators", label: "Indicadores da semana", description: "Execuções de testes, tarefas concluídas, páginas editadas e conexões criadas nos últimos 7 dias." },
  { id: "documents", label: "Documentos recentes", description: "Páginas editadas por último." },
  { id: "thinklab", label: "Quadros ThinkLab recentes", description: "Ideação e construção visual." },
  { id: "tests", label: "Testes recentes do LabTest", description: "Testes e a última execução de cada um." },
  { id: "pins", label: "Fixados", description: "O que você fixou na barra lateral." },
  { id: "activity", label: "Atividades da equipe", description: "O que aconteceu na equipe (só no espaço de equipe)." },
] as const;

export type WidgetId = (typeof BANCADA_WIDGETS)[number]["id"];

export type BancadaLayout = { order: WidgetId[]; hidden: WidgetId[] };

const IDS = BANCADA_WIDGETS.map((w) => w.id) as WidgetId[];

export const DEFAULT_LAYOUT: BancadaLayout = { order: IDS, hidden: [] };

export function isWidgetId(value: unknown): value is WidgetId {
  return typeof value === "string" && (IDS as string[]).includes(value);
}

/** Normaliza o que veio do banco ou do navegador (nunca confia no formato). */
export function normalizeLayout(value: unknown): BancadaLayout {
  if (!value || typeof value !== "object") return DEFAULT_LAYOUT;
  const v = value as { order?: unknown; hidden?: unknown };
  const order = Array.isArray(v.order) ? v.order.filter(isWidgetId) : [];
  const unique = [...new Set(order)];
  for (const id of IDS) if (!unique.includes(id)) unique.push(id);
  const hidden = Array.isArray(v.hidden) ? [...new Set(v.hidden.filter(isWidgetId))] : [];
  return { order: unique, hidden };
}

export function visibleWidgets(layout: BancadaLayout): WidgetId[] {
  return layout.order.filter((id) => !layout.hidden.includes(id));
}

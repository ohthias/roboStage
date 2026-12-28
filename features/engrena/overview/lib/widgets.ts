/**
 * Widgets da Bancada (navegador e servidor). A ordem e os ocultos ficam em
 * `user_preferences.bancada_layout`; ids desconhecidos são ignorados e
 * widgets novos entram no fim, visíveis.
 */

export const BANCADA_WIDGETS = [
  { id: "continue", label: "Continue de onde parou", description: "Últimos recursos que você abriu, de qualquer ferramenta.", zone: "wide" },
  { id: "quick", label: "Painel de ferramentas", description: "Atalhos para criar sem navegar até cada ferramenta.", zone: "wide" },
  { id: "attention", label: "Precisa de atenção", description: "Tarefas e metas atrasadas e revisões esperando você.", zone: "main" },
  { id: "tasks", label: "Minhas tarefas", description: "Cartões abertos atribuídos a você (ou seus, no espaço pessoal), por prazo.", zone: "main" },
  { id: "agenda", label: "Próximos eventos e prazos", description: "Calendário, prazos de tarefas e de metas dos próximos 14 dias.", zone: "side" },
  { id: "projects", label: "Projetos ativos", description: "Projetos em planejamento ou em andamento.", zone: "main" },
  { id: "goals", label: "Metas em andamento", description: "Ciclo atual, marcos abertos e o progresso dos critérios.", zone: "side" },
  { id: "indicators", label: "Medidores da semana", description: "Execuções de testes, tarefas concluídas, páginas editadas e conexões criadas nos últimos 7 dias.", zone: "side" },
  { id: "documents", label: "Documentos recentes", description: "Páginas editadas por último.", zone: "main" },
  { id: "thinklab", label: "Quadros ThinkLab recentes", description: "Diagramas, gráficos e desenhos, em miniatura.", zone: "side" },
  { id: "tests", label: "Testes recentes do LabTest", description: "Testes e a última execução de cada um.", zone: "main" },
  { id: "pins", label: "Fixados", description: "O que você fixou na barra lateral.", zone: "side" },
  { id: "activity", label: "Atividades da equipe", description: "O que aconteceu na equipe (só no espaço de equipe).", zone: "main" },
] as const;

export type WidgetId = (typeof BANCADA_WIDGETS)[number]["id"];

/**
 * Onde o widget fica na bancada: `wide` ocupa a largura toda (no topo da
 * ordem deles), `main` é a coluna larga e `side` a estreita. A ordem escolhida
 * em "Personalizar" vale dentro de cada zona.
 */
export type WidgetZone = (typeof BANCADA_WIDGETS)[number]["zone"];

export const ZONE_LABEL: Record<WidgetZone, string> = {
  wide: "Largura toda",
  main: "Coluna principal",
  side: "Coluna lateral",
};

const ZONE = new Map<string, WidgetZone>(BANCADA_WIDGETS.map((w) => [w.id, w.zone]));

export function zoneOf(id: WidgetId): WidgetZone {
  return ZONE.get(id) ?? "main";
}

/** Widgets visíveis separados por zona, na ordem escolhida. */
export function splitByZone(visible: readonly WidgetId[]): Record<WidgetZone, WidgetId[]> {
  const out: Record<WidgetZone, WidgetId[]> = { wide: [], main: [], side: [] };
  for (const id of visible) out[zoneOf(id)].push(id);
  return out;
}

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

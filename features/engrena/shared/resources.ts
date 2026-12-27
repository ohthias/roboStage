/**
 * Recursos do Engrena (tipos compartilhados servidor ↔ navegador).
 *
 * Um "recurso" é qualquer coisa que o Engrena sabe listar, buscar, abrir e
 * conectar: páginas, pastas, quadros, cartões, eventos, marcos, ThinkLabs,
 * testes do LabTest, cadernos do QuickBrick, entradas do diário, projetos,
 * registros de decisão, ciclos, arquivos do Acervo, sessões do Anatix, provas,
 * simulados e questões.
 *
 * Ferramenta nova na Trama/busca/Bancada: acrescente o tipo aqui (rótulo e
 * link) e uma fonte em `lib/resources.server.ts`. Nada mais precisa mudar.
 */

export const RESOURCE_KINDS = [
  "project",
  "document",
  "folder",
  "board",
  "card",
  "event",
  "milestone",
  "thinklab",
  "test",
  "quickbrick",
  "journal",
  "decision",
  "cycle",
  "asset",
  "anatix",
  "exam",
  "mock",
  "question",
] as const;

export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export function isResourceKind(value: unknown): value is ResourceKind {
  return typeof value === "string" && (RESOURCE_KINDS as readonly string[]).includes(value);
}

export const RESOURCE_LABEL: Record<ResourceKind, string> = {
  project: "Projeto",
  document: "Documento",
  folder: "Pasta",
  board: "Quadro Kanban",
  card: "Tarefa",
  event: "Evento",
  milestone: "Meta",
  thinklab: "ThinkLab",
  test: "Teste do LabTest",
  quickbrick: "QuickBrick Studio",
  journal: "Diário de bordo",
  decision: "Registro de decisão",
  cycle: "Ciclo",
  asset: "Arquivo",
  anatix: "Sessão do Anatix",
  exam: "Prova",
  mock: "Simulado",
  question: "Questão",
};

export const RESOURCE_PLURAL: Record<ResourceKind, string> = {
  project: "Projetos",
  document: "Documentos",
  folder: "Pastas",
  board: "Quadros Kanban",
  card: "Tarefas",
  event: "Eventos",
  milestone: "Metas",
  thinklab: "Quadros ThinkLab",
  test: "Testes",
  quickbrick: "Criações do QuickBrick",
  journal: "Diário de bordo",
  decision: "Decisões",
  cycle: "Ciclos",
  asset: "Arquivos",
  anatix: "Sessões do Anatix",
  exam: "Provas",
  mock: "Simulados",
  question: "Questões",
};

/** Ferramenta de origem (para filtros e para o Rastro). */
export const RESOURCE_TOOL: Record<ResourceKind, string> = {
  project: "Engrena",
  document: "Documentos",
  folder: "Documentos",
  board: "Kanban",
  card: "Kanban",
  event: "Calendário",
  milestone: "Metas",
  thinklab: "ThinkLab",
  test: "LabTest",
  quickbrick: "QuickBrick",
  journal: "Diário",
  decision: "Rastro",
  cycle: "Metas",
  asset: "Acervo",
  anatix: "Anatix",
  exam: "Ensino",
  mock: "Ensino",
  question: "Ensino",
};

/**
 * Link para abrir o recurso. `parentId` é o contêiner quando o recurso não
 * tem página própria (cartão → quadro). `date` (ISO) leva o evento ao mês.
 */
export function resourceHref(kind: ResourceKind, id: string, extra?: { parentId?: string | null; date?: string | null }): string {
  switch (kind) {
    case "project":
      return `/dashboard/engrena/projetos/${id}`;
    case "document":
      return `/dashboard/documents/${id}`;
    case "folder":
      return `/dashboard/folders/${id}`;
    case "board":
      return `/dashboard/kanban/${id}`;
    case "card":
      return extra?.parentId ? `/dashboard/kanban/${extra.parentId}` : "/dashboard/kanban";
    case "event": {
      const month = extra?.date?.slice(0, 7);
      return month ? `/dashboard/calendar?month=${month}` : "/dashboard/calendar";
    }
    case "milestone":
      return "/dashboard/labels";
    case "thinklab":
      return `/dashboard/thinklab/${id}`;
    case "test":
      return `/dashboard/labtest/${id}`;
    case "quickbrick":
      return `/dashboard/quickbrick/${id}`;
    case "journal":
      return `/dashboard/diario/${id}`;
    case "decision":
      return `/dashboard/engrena/decisoes/${id}`;
    case "cycle":
      return `/dashboard/engrena/ciclos/${id}`;
    case "asset":
      return `/dashboard/engrena/acervo?arquivo=${id}&fonte=acervo`;
    case "anatix":
      return extra?.parentId ? `/dashboard/labtest/anatix/${extra.parentId}` : "/dashboard/labtest/anatix";
    case "exam":
    case "mock":
      return `/dashboard/ensino/provas/${id}`;
    case "question":
      return `/dashboard/ensino/questoes?questao=${id}`;
  }
}

/** Recurso já resolvido (existe e pertence ao espaço de quem pediu). */
export type ResourceRef = {
  kind: ResourceKind;
  id: string;
  title: string;
  icon: string | null;
  href: string;
  /** Contexto curto: quadro do cartão, data do evento, status do teste… */
  context: string | null;
  updatedAt: string;
  /** Só técnico e mentor veem (prova em rascunho, questão): não registre em histórico aberto à equipe. */
  staffOnly?: true;
};

export function refKey(kind: string, id: string) {
  return `${kind}:${id}`;
}

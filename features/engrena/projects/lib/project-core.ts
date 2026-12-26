/**
 * Projetos integrados (sem dependência de servidor: usado pela UI e pelas actions).
 */
import type { ToolTagTone } from "@/components/kit";


export const PROJECT_STATUSES = ["planejamento", "ativo", "pausado", "concluido", "arquivado"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const STATUS_META: Record<ProjectStatus, { label: string; tone: ToolTagTone }> = {
  planejamento: { label: "Planejamento", tone: "info" },
  ativo: { label: "Ativo", tone: "success" },
  pausado: { label: "Pausado", tone: "warning" },
  concluido: { label: "Concluído", tone: "neutral" },
  arquivado: { label: "Arquivado", tone: "paper" },
};

/** Status que contam como "em andamento" na Bancada. */
export const OPEN_STATUSES: ProjectStatus[] = ["planejamento", "ativo"];

export const PROJECT_MODALITIES = ["geral", "fll", "fll-fe", "obr-resgate", "obr-artistica", "ftc"] as const;
export type ProjectModality = (typeof PROJECT_MODALITIES)[number];

export const MODALITY_LABEL: Record<ProjectModality, string> = {
  geral: "Geral",
  fll: "FLL Challenge",
  "fll-fe": "FLL Future Edition",
  "obr-resgate": "OBR Resgate",
  "obr-artistica": "OBR Artística",
  ftc: "FTC",
};

export type ProjectTemplate = {
  id: string;
  name: string;
  description: string;
  icon: string;
  /** Modalidades em que o modelo faz sentido (vazio = todas). */
  modalities: ProjectModality[];
  objectives: string[];
  /** Quadro Kanban criado junto (colunas). */
  board?: { columns: string[]; cards?: string[] };
  /** Página criada junto (título). */
  document?: string;
};

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: "em-branco",
    name: "Em branco",
    description: "Só o projeto. Você conecta o que quiser depois.",
    icon: "📁",
    modalities: [],
    objectives: [],
  },
  {
    id: "design-robo",
    name: "Design do robô",
    description: "Do requisito ao robô validado: mecanismos, protótipos e testes.",
    icon: "🤖",
    modalities: ["fll", "fll-fe", "obr-resgate", "obr-artistica", "ftc", "geral"],
    objectives: ["Levantar requisitos e restrições", "Prototipar mecanismos", "Validar no LabTest", "Congelar a versão de competição"],
    board: { columns: ["Ideias", "Prototipando", "Testando", "Aprovado"], cards: ["Listar requisitos do robô", "Esboçar o chassi"] },
    document: "Caderno de engenharia",
  },
  {
    id: "inovacao",
    name: "Projeto de inovação",
    description: "Problema, pesquisa, solução e validação com especialistas.",
    icon: "💡",
    modalities: ["fll", "fll-fe", "geral"],
    objectives: ["Definir o problema", "Pesquisar e entrevistar especialistas", "Prototipar a solução", "Compartilhar com a comunidade"],
    board: { columns: ["Pesquisa", "Em andamento", "Validação", "Feito"], cards: ["Mapear o problema", "Agendar conversa com especialista"] },
    document: "Pesquisa do projeto de inovação",
  },
  {
    id: "programacao",
    name: "Programação",
    description: "Rotinas, missões e versões do código com resultados medidos.",
    icon: "💻",
    modalities: ["fll", "fll-fe", "obr-resgate", "ftc", "geral"],
    objectives: ["Organizar a base de código", "Calibrar sensores", "Rodar as saídas com consistência"],
    board: { columns: ["A fazer", "Codando", "Testando", "Pronto"], cards: ["Calibrar sensores de cor", "Revisar a rotina de giro"] },
    document: "Diário de programação",
  },
  {
    id: "competicao",
    name: "Preparação para competição",
    description: "Checklists, ensaios, escala da equipe e logística do evento.",
    icon: "🏆",
    modalities: ["fll", "fll-fe", "obr-resgate", "obr-artistica", "ftc"],
    objectives: ["Fechar a estratégia de mesa", "Ensaiar as apresentações", "Preparar a logística"],
    board: { columns: ["Pendente", "Fazendo", "Revisar", "Pronto"], cards: ["Montar a mala de peças", "Ensaiar a apresentação"] },
    document: "Plano da competição",
  },
  {
    id: "pesquisa",
    name: "Pesquisa e desenvolvimento",
    description: "Hipóteses, experimentos e conclusões registradas.",
    icon: "🔬",
    modalities: [],
    objectives: ["Formular hipóteses", "Planejar experimentos", "Registrar conclusões"],
    board: { columns: ["Hipóteses", "Experimentando", "Analisando", "Concluído"] },
    document: "Registro de experimentos",
  },
];

export function templateById(id: unknown): ProjectTemplate {
  return PROJECT_TEMPLATES.find((t) => t.id === id) ?? PROJECT_TEMPLATES[0];
}

export function templatesFor(modality: ProjectModality) {
  return PROJECT_TEMPLATES.filter((t) => !t.modalities.length || t.modalities.includes(modality));
}

/** Abas da página do projeto e os tipos de recurso de cada uma. */
export const PROJECT_TABS = [
  { id: "visao-geral", label: "Visão geral", kinds: [] },
  { id: "documentacao", label: "Documentação", kinds: ["document", "folder", "journal", "decision", "asset"] },
  { id: "tarefas", label: "Tarefas", kinds: ["board", "card"] },
  { id: "experimentacao", label: "Experimentação", kinds: ["test", "thinklab", "quickbrick", "anatix"] },
  { id: "planejamento", label: "Planejamento", kinds: ["event", "milestone", "cycle"] },
  { id: "conexoes", label: "Conexões", kinds: [] },
  { id: "atividades", label: "Atividades", kinds: [] },
] as const;

export type ProjectTabId = (typeof PROJECT_TABS)[number]["id"];

export function isProjectTab(value: unknown): value is ProjectTabId {
  return PROJECT_TABS.some((t) => t.id === value);
}

export const MAX_OBJECTIVES = 20;

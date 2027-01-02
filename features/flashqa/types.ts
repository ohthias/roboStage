export enum Category {
  ALL = 'Todas',
  CORE_VALUES = 'Core Values',
  INNOVATION_PROJECT = 'Projeto de Inovação',
  ROBOT_DESIGN = 'Design do Robô',
  BIOGLOW = 'BIOGLOW',
  // OBR
  OBR_MECHANICS = 'Mecânica e Estrutura',
  OBR_SENSORS = 'Sensores',
  OBR_PROGRAMMING = 'Programação',
  OBR_TRACK = 'Desafios da Pista',
  OBR_RESCUE = 'Área de Resgate',
  OBR_STRATEGY = 'Estratégia de Prova',
  OBR_ARTISTIC = 'Robótica Artística',
  // FTC
  FTC_MECHANICS = 'Mecânica e Estrutura',
  FTC_SENSORS = 'Sensores',
  FTC_PROGRAMMING = 'Programação',
  FTC_STRATEGY = 'Estratégia de Prova',
  // WRO
  WRO_PROJECT = 'Projeto e Pesquisa',
  WRO_ROBOT = 'Robô e Mecanismos',
  WRO_CODE = 'Código e Sensores',
  WRO_STRATEGY = 'Estratégia da Rodada',
  // FRC
  FRC_ROBOT = 'Robô e Fabricação',
  FRC_CODE = 'Controle e Autônomo',
  FRC_STRATEGY = 'Estratégia e Scouting',
  FRC_TEAM = 'Equipe e Impacto',
}

export interface Question {
  id: string;
  category: Category;
  text: string;
  hint?: string; // Static hint from JSON
}

export interface GameSettings {
  category: Category;
  count: number;
  timePerCard: number; // in seconds
}

export interface GameState {
  status: 'setup' | 'playing' | 'finished';
  currentQuestionIndex: number;
  selectedQuestions: Question[];
  answers: { questionId: string; flagged: boolean }[]; // Track which ones were difficult
}

export interface FlashQAMode {
  name: string;
  /** destaque do header (ex.: "Flashcards FLL") */
  highlight?: string;
  description?: string;
  /** pergunta usada no card de exemplo da tela inicial */
  sampleQuestion?: string;
  questions: Question[];
  categories: Category[];
  /** Temas que ficam fora de "Todas" (ex.: outra modalidade da mesma competição). */
  excludeFromAll?: Category[];
  /** Rótulo do botão "Todas" (padrão: o próprio Category.ALL). */
  allLabel?: string;
  defaultSettings: GameSettings;
}

/** Perguntas de um tema, respeitando os temas do modo e o que fica fora de "Todas". */
export function questionsFor(mode: Pick<FlashQAMode, "questions" | "categories" | "excludeFromAll">, category: Category) {
  const allowed = mode.questions.filter((q) => mode.categories.includes(q.category));
  if (category !== Category.ALL) return allowed.filter((q) => q.category === category);
  const excluded = mode.excludeFromAll ?? [];
  return allowed.filter((q) => !excluded.includes(q.category));
}
/** Slug de um tema para a URL (?tema=robotica-artistica). */
export function categorySlug(category: Category) {
  return category
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

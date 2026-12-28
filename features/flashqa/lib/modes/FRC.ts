import { Category, type FlashQAMode, type Question } from "@/features/flashqa/types";

/**
 * Perguntas do RECALL para a FRC. Treino para a conversa com os juízes no pit
 * e nas entrevistas. São de treino: a FIRST não publica uma lista oficial.
 */
export const FRC_QUESTIONS: Question[] = [
  {
    id: "frc-rob-1",
    category: Category.FRC_ROBOT,
    text: "Por que escolheram esse chassi e essa tração?",
    hint: "Swerve ou tanque: custo, tempo de fabricação, defesa e o que o jogo pede.",
  },
  {
    id: "frc-rob-2",
    category: Category.FRC_ROBOT,
    text: "Como a equipe decidiu o que o robô não ia fazer?",
    hint: "Mostre a lista de prioridades e a conta de pontos por ciclo.",
  },
  {
    id: "frc-rob-3",
    category: Category.FRC_ROBOT,
    text: "Como distribuíram os motores entre os mecanismos?",
    hint: "Em 2027 há limite. Diga onde cada motor rende mais.",
  },
  {
    id: "frc-rob-4",
    category: Category.FRC_ROBOT,
    text: "Que protótipo mudou o projeto?",
    hint: "O que testaram, o que mediram e o que descartaram.",
  },
  {
    id: "frc-rob-5",
    category: Category.FRC_ROBOT,
    text: "Como o CAD ajudou antes de cortar a primeira peça?",
    hint: "Interferências, peso, centro de massa e lista de materiais.",
  },
  {
    id: "frc-rob-6",
    category: Category.FRC_ROBOT,
    text: "O que quebrou no último evento e o que mudou depois?",
    hint: "Causa, reparo no pit e solução definitiva.",
  },
  {
    id: "frc-cod-1",
    category: Category.FRC_CODE,
    text: "Como o robô sabe onde está na arena?",
    hint: "Encoders, giroscópio e marcações visuais. Conte o que ele faz quando a câmera perde a marca.",
  },
  {
    id: "frc-cod-2",
    category: Category.FRC_CODE,
    text: "Como escolhem o autônomo de cada partida?",
    hint: "Posição inicial, parceiros de aliança e taxa de acerto.",
  },
  {
    id: "frc-cod-3",
    category: Category.FRC_CODE,
    text: "O que o robô faz sozinho durante o TELEOP?",
    hint: "Mira, altura do mecanismo, proteção contra colisão. Diga o que isso tira do piloto.",
  },
  {
    id: "frc-cod-4",
    category: Category.FRC_CODE,
    text: "Como testam código sem o robô?",
    hint: "Simulação, testes de unidade e revisão entre colegas.",
  },
  {
    id: "frc-cod-5",
    category: Category.FRC_CODE,
    text: "Como descobrem a causa quando algo falha na partida?",
    hint: "Registros, vídeo e uma hipótese por vez.",
  },
  {
    id: "frc-cod-6",
    category: Category.FRC_CODE,
    text: "O que mudou na programação com o Systemcore?",
    hint: "Migração, bibliotecas e o que precisou ser reescrito.",
  },
  {
    id: "frc-est-1",
    category: Category.FRC_STRATEGY,
    text: "Quantos pontos o robô faz sozinho em uma partida comum?",
    hint: "Use a média, não o melhor jogo.",
  },
  {
    id: "frc-est-2",
    category: Category.FRC_STRATEGY,
    text: "Como montam a lista de escolha da seleção de alianças?",
    hint: "Dados de scouting, complementaridade e confiabilidade.",
  },
  {
    id: "frc-est-3",
    category: Category.FRC_STRATEGY,
    text: "Que dado de scouting já mudou uma decisão de vocês?",
    hint: "Conte a decisão e o resultado.",
  },
  {
    id: "frc-est-4",
    category: Category.FRC_STRATEGY,
    text: "Como combinam a partida com parceiros que acabaram de conhecer?",
    hint: "Quem faz o quê em cada período e o plano B.",
  },
  {
    id: "frc-est-5",
    category: Category.FRC_STRATEGY,
    text: "Quando vale mais defender do que pontuar?",
    hint: "Compare os pontos que evita com os que deixa de fazer.",
  },
  {
    id: "frc-est-6",
    category: Category.FRC_STRATEGY,
    text: "Vale buscar o ponto de ranking ou garantir a vitória?",
    hint: "Mostre como olham para a tabela do evento.",
  },
  {
    id: "frc-equ-1",
    category: Category.FRC_TEAM,
    text: "O que mudou na comunidade por causa da equipe?",
    hint: "Um antes e depois, com números e nomes de lugares.",
  },
  {
    id: "frc-equ-2",
    category: Category.FRC_TEAM,
    text: "Como a equipe continua quando os mais velhos se formam?",
    hint: "Documentação, treinamento e quem ensina quem.",
  },
  {
    id: "frc-equ-3",
    category: Category.FRC_TEAM,
    text: "Como quem chega sem experiência aprende?",
    hint: "As primeiras semanas de um novato, passo a passo.",
  },
  {
    id: "frc-equ-4",
    category: Category.FRC_TEAM,
    text: "Como a equipe paga a temporada?",
    hint: "Patrocínio, orçamento e o que oferece em troca.",
  },
  {
    id: "frc-equ-5",
    category: Category.FRC_TEAM,
    text: "Qual é o papel dos mentores e o que só os estudantes fazem?",
    hint: "Dê um exemplo de decisão tomada por estudantes.",
  },
  {
    id: "frc-equ-6",
    category: Category.FRC_TEAM,
    text: "Conte uma vez em que ajudaram um adversário.",
    hint: "Gracious Professionalism na prática: o que emprestaram ou ensinaram.",
  },
];

export const FRC_MODE: FlashQAMode = {
  name: "FRC",
  highlight: "Flashcards FRC",
  description:
    "Treine a equipe para a visita dos juízes ao pit: robô, controle, estratégia, scouting e o trabalho com a comunidade.",
  sampleQuestion: "Como a equipe decidiu o que o robô não ia fazer?",
  questions: FRC_QUESTIONS,
  categories: [Category.ALL, Category.FRC_ROBOT, Category.FRC_CODE, Category.FRC_STRATEGY, Category.FRC_TEAM],
  allLabel: "Todas da FRC",
  defaultSettings: { category: Category.ALL, count: 10, timePerCard: 60 },
};

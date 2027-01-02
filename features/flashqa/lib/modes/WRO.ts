import { Category, type FlashQAMode, type Question } from "@/features/flashqa/types";

/**
 * Perguntas do RECALL para a WRO. Treino para a conversa com os juízes da
 * Future Innovators e da Future Engineers e para a equipe da RoboMission
 * explicar o próprio robô. São de treino: a WRO não publica uma lista oficial.
 */
export const WRO_QUESTIONS: Question[] = [
  {
    id: "wro-rob-1",
    category: Category.WRO_ROBOT,
    text: "Por que o robô tem esse formato e esse tamanho?",
    hint: "Limite da categoria, centro de massa, alcance da garra e espaço para manobrar.",
  },
  {
    id: "wro-rob-2",
    category: Category.WRO_ROBOT,
    text: "Como o robô sabe onde está no campo?",
    hint: "Linhas, paredes, encoders, giroscópio ou câmera. Diga o que acontece quando um deles erra.",
  },
  {
    id: "wro-rob-3",
    category: Category.WRO_ROBOT,
    text: "Como a garra segura e solta um objeto sem derrubar?",
    hint: "Etapas: alinhar, pegar, transportar e soltar. Conte a taxa de acerto.",
  },
  {
    id: "wro-rob-4",
    category: Category.WRO_ROBOT,
    text: "Qual peça mudou mais desde a primeira versão?",
    hint: "Problema, mudança e resultado medido.",
  },
  {
    id: "wro-rob-5",
    category: Category.WRO_ROBOT,
    text: "O que quebra primeiro e quanto tempo vocês levam para consertar?",
    hint: "Peças reserva, acesso fácil e quem faz o quê.",
  },
  {
    id: "wro-rob-6",
    category: Category.WRO_ROBOT,
    text: "Por que escolheram esses motores e sensores?",
    hint: "Compare com pelo menos uma alternativa que descartaram.",
  },
  {
    id: "wro-cod-1",
    category: Category.WRO_CODE,
    text: "Como o programa lida com objetos que mudam de lugar a cada rodada?",
    hint: "Leitura, decisão e ação. Mostre o caso mais difícil.",
  },
  {
    id: "wro-cod-2",
    category: Category.WRO_CODE,
    text: "O que o robô faz quando a leitura do sensor falha?",
    hint: "Nova tentativa, valor padrão ou missão pulada.",
  },
  {
    id: "wro-cod-3",
    category: Category.WRO_CODE,
    text: "Como o código está organizado?",
    hint: "Funções, nomes claros e o que dá para reaproveitar em outra mesa.",
  },
  {
    id: "wro-cod-4",
    category: Category.WRO_CODE,
    text: "Como vocês sabem que uma mudança melhorou o robô?",
    hint: "Mesma rodada repetida, antes e depois, com tempo e pontos.",
  },
  {
    id: "wro-cod-5",
    category: Category.WRO_CODE,
    text: "Vocês usaram IA ou código pronto? Para quê?",
    hint: "Diga a ferramenta, o que ela fez e como conferiram o resultado.",
  },
  {
    id: "wro-cod-6",
    category: Category.WRO_CODE,
    text: "Quem escreveu esta parte e o que ela faz?",
    hint: "Todos precisam explicar o próprio trabalho sem ler.",
  },
  {
    id: "wro-est-1",
    category: Category.WRO_STRATEGY,
    text: "Por que fazem as missões nessa ordem?",
    hint: "Pontos por segundo, risco e distância.",
  },
  {
    id: "wro-est-2",
    category: Category.WRO_STRATEGY,
    text: "Que missão deixariam de fora se faltasse tempo?",
    hint: "Mostre a conta.",
  },
  {
    id: "wro-est-3",
    category: Category.WRO_STRATEGY,
    text: "Como se preparam para a regra surpresa?",
    hint: "Funções prontas, papéis definidos e treino com tarefas novas.",
  },
  {
    id: "wro-est-4",
    category: Category.WRO_STRATEGY,
    text: "O tempo desempata. Onde ganham segundos sem perder precisão?",
    hint: "Compare duas velocidades com a taxa de acerto.",
  },
  {
    id: "wro-est-5",
    category: Category.WRO_STRATEGY,
    text: "O que aprenderam na pior rodada?",
    hint: "Causa, correção e como evitam repetir.",
  },
  {
    id: "wro-est-6",
    category: Category.WRO_STRATEGY,
    text: "Como dividem o trabalho nos minutos de treino do dia?",
    hint: "Quem programa, quem mexe no robô e quem controla o relógio.",
  },
  {
    id: "wro-pro-1",
    category: Category.WRO_PROJECT,
    text: "Que problema do mundo do trabalho o projeto resolve?",
    hint: "Uma pessoa, uma tarefa e a dificuldade dela.",
  },
  {
    id: "wro-pro-2",
    category: Category.WRO_PROJECT,
    text: "Com quem conversaram para entender o problema?",
    hint: "Trabalhadores, empresas ou especialistas, e o que mudou depois da conversa.",
  },
  {
    id: "wro-pro-3",
    category: Category.WRO_PROJECT,
    text: "O que já existe e por que a solução de vocês é diferente?",
    hint: "Cite uma alternativa real.",
  },
  {
    id: "wro-pro-4",
    category: Category.WRO_PROJECT,
    text: "Por que essa solução precisa de um robô?",
    hint: "O que ele percebe, decide e faz sozinho.",
  },
  {
    id: "wro-pro-5",
    category: Category.WRO_PROJECT,
    text: "O que acontece com o trabalho de quem faz essa tarefa hoje?",
    hint: "Benefícios, riscos e o que a pessoa passa a fazer.",
  },
  {
    id: "wro-pro-6",
    category: Category.WRO_PROJECT,
    text: "Quanto custaria fazer isso funcionar de verdade?",
    hint: "Materiais, manutenção e quem pagaria.",
  },
  {
    id: "wro-pro-7",
    category: Category.WRO_PROJECT,
    text: "Qual é o próximo passo do protótipo?",
    hint: "Uma melhoria concreta e como vão testar.",
  },
  {
    id: "wro-pro-8",
    category: Category.WRO_PROJECT,
    text: "Explique o projeto em 30 segundos.",
    hint: "Problema, solução e resultado, nessa ordem.",
  },
];

export const WRO_MODE: FlashQAMode = {
  name: "WRO",
  highlight: "Flashcards WRO",
  description:
    "Treine a equipe para explicar o robô, o código, a estratégia e o projeto. As perguntas de projeto usam o tema de 2027, o futuro do trabalho.",
  sampleQuestion: "Que problema do mundo do trabalho o projeto resolve?",
  questions: WRO_QUESTIONS,
  categories: [Category.ALL, Category.WRO_PROJECT, Category.WRO_ROBOT, Category.WRO_CODE, Category.WRO_STRATEGY],
  allLabel: "Todas da WRO",
  defaultSettings: { category: Category.ALL, count: 10, timePerCard: 60 },
};

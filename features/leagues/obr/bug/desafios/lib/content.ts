/**
 * .BUG: Desafios da Arena — dados editoriais estruturados.
 * Textos de `BUG_Conteudo_Desafios_Arena_OBR.md`; regras do manual OBR Resgate 2026 v1.0.
 */
import type { BugChapter, ProgressItem } from "@/features/leagues/obr/bug/shared/lib/types";

export const DESAFIOS_ROUTE = "/obr/resgate/desafios";
export const SEGUIDOR_ROUTE = "/obr/resgate/seguidor-de-linha";

export const CHAPTERS: BugChapter[] = [
  { id: "arena", n: "01", label: "Um mapa, muitas possibilidades" },
  { id: "autonomia", n: "02", label: "Missão: agir por conta própria" },
  { id: "gap", n: "03", label: "O caminho sumiu! (Gap)" },
  { id: "intersecoes", n: "04", label: "Esquerda, direita ou em frente?" },
  { id: "obstaculos", n: "05", label: "Tem algo no caminho!" },
  { id: "lombadas", n: "06", label: "Nem todo chão é plano" },
  { id: "rampas", n: "07", label: "Contra a gravidade" },
  { id: "gangorra", n: "08", label: "Um chão que se movimenta" },
  { id: "passagens", n: "09", label: "Será que passa?" },
  { id: "resgate", n: "10", label: "Além da linha" },
  { id: "checkpoints", n: "11", label: "Vish, deu BUG!" },
  { id: "chegada", n: "12", label: "A linha vermelha" },
  { id: "pontuacao", n: "13", label: "Cada decisão conta" },
  { id: "estrategia", n: "14", label: "Organize seu robô" },
  { id: "missoes", n: "15", label: "Desbloqueando níveis" },
  { id: "continuar", n: "16", label: "Continue explorando" },
];

export const GAP_TABLE = [
  ["Comprimento máximo", "15 cm", "20 cm"],
  ["Posição", "Linha reta", "Linha reta"],
];

export const INTERSECTION_TABLE = [
  ["Verde à esquerda", "Virar à esquerda"],
  ["Verde à direita", "Virar à direita"],
  ["Nenhuma", "Seguir reto"],
  ["Verde dos dois lados", "Retornar"],
];

export const RESCUE_LEVEL_TABLE = [
  ["Área triangular", "30 × 30 cm (catetos)", "30 × 30 cm (catetos)"],
  ["Barreira na entrada", "5 mm", "6 cm, centro oco"],
];

export const CHECKPOINT_TABLE = [
  ["1ª", 5, 20],
  ["2ª", 3, 12],
  ["3ª", 1, 4],
  ["4ª ou posterior", 0, 0],
];

export const SCORE_TABLE: [string, string][] = [
  ["Obstáculo", "20"],
  ["Gangorra", "20"],
  ["Gap(s) por ladrilho", "10"],
  ["Lombada(s) por ladrilho", "10"],
  ["Rampa por ladrilho", "10"],
  ["Interseção com marcação", "10"],
  ["Interseção sem marcação", "10"],
  ["Beco sem saída", "10"],
  ["Passagem", "0"],
  ["Partida superada", "5"],
  ["Checkpoint", "5, 3, 1 ou 0 por ladrilho, conforme tentativa"],
  ["Chegada válida", "Até 60"],
];

export const TEST_METRICS: [string, string][] = [
  ["Gap", "Percentual de reencontros corretos"],
  ["Interseção", "Decisões corretas por tipo de marcação"],
  ["Obstáculo", "Desvios com retorno à linha correta"],
  ["Lombada", "Travessias sem perda de seguimento"],
  ["Rampa", "Subidas e descidas válidas"],
  ["Gangorra", "Travessias completas"],
  ["Passagem", "Travessias sem interferência"],
  ["Resgate", "Localizações, capturas e entregas válidas"],
  ["Chegada", "Paradas corretas e sustentadas"],
];

export const MISSIONS: ProgressItem[] = [
  { id: "m01", level: "01", title: "Mapeando o desconhecido", criterion: "Identificar partida, percurso, sala de resgate, saída e chegada", href: "#arena" },
  { id: "m02", level: "02", title: "O caminho desapareceu", criterion: "Reencontrar a linha em lacunas de comprimentos variados", href: "#gap" },
  { id: "m03", level: "03", title: "Decifrando o verde", criterion: "Resolver esquerda, direita, reto, verde posterior e retorno", href: "#intersecoes" },
  { id: "m04", level: "04", title: "Desvio inteligente", criterion: "Contornar sem deslocar e retomar a linha correta", href: "#obstaculos" },
  { id: "m05", level: "05", title: "Terrenos difíceis", criterion: "Testar lombada, rampa e gangorra separadamente", href: "#lombadas" },
  { id: "m06", level: "06", title: "Questão de tamanho", criterion: "Verificar a passagem com a estrutura completa", href: "#passagens" },
  { id: "m07", level: "07", title: "Missão de resgate", criterion: "Classificar, transportar e liberar vítimas na área correta e na ordem de pontuação", href: "#resgate" },
  { id: "m08", level: "08", title: "Continue a missão", criterion: "Explicar checkpoints, tentativas e recuperação de falhas", href: "#checkpoints" },
  { id: "m09", level: "09", title: "A linha vermelha", criterion: "Detectar chegada e manter parada por cinco segundos", href: "#chegada" },
  { id: "m10", level: "10", title: "Arena desconhecida", criterion: "Combinar perigos e justificar as decisões autônomas", href: "#estrategia" },
];

export type QuizQuestion = { id: string; prompt: string; options: string[]; answer: number; explanation: string; chapter: string };

export const QUIZ: QuizQuestion[] = [
  { id: "q1", prompt: "A marcação verde aparece apenas depois da interseção. O que fazer?", options: ["Virar para o verde", "Seguir reto", "Retornar"], answer: 1, explanation: "A indicação válida deve preceder o cruzamento.", chapter: "intersecoes" },
  { id: "q2", prompt: "Duas lacunas no mesmo ladrilho valem quanto?", options: ["10", "20", "0"], answer: 0, explanation: "A pontuação é por ladrilho superado, não por lacuna.", chapter: "gap" },
  { id: "q3", prompt: "Uma passagem vale zero. Podemos ignorá-la?", options: ["Sim", "Não"], answer: 1, explanation: "É um perigo obrigatório do percurso.", chapter: "passagens" },
  { id: "q4", prompt: "Depois de desviar, o robô encontra uma linha diferente. O obstáculo foi superado?", options: ["Sim", "Não"], answer: 1, explanation: "Deve retomar o caminho correto.", chapter: "obstaculos" },
  { id: "q5", prompt: "Qual a diferença de barreira na área de resgate?", options: ["5 mm N1 e 6 cm N2", "6 cm N1 e 5 mm N2", "Igual"], answer: 0, explanation: "A diferença modifica a estratégia mecânica de entrega.", chapter: "resgate" },
  { id: "q6", prompt: "A morta foi entregue antes das vivas. Recebe fator por essa entrega?", options: ["Sim", "Não"], answer: 1, explanation: "O fator exige todas as vivas resgatadas anteriormente.", chapter: "resgate" },
  { id: "q7", prompt: "Quatro ladrilhos contabilizados e checkpoint na segunda tentativa dão quantos pontos?", options: ["20", "12", "4"], answer: 1, explanation: "4 × 3 = 12.", chapter: "checkpoints" },
  { id: "q8", prompt: "Chegada válida depois de três falhas vale quanto?", options: ["60", "45", "15"], answer: 1, explanation: "60 − 3 × 5 = 45.", chapter: "chegada" },
  { id: "q9", prompt: "O robô para na faixa por dois segundos e volta a se mover. A chegada foi confirmada?", options: ["Sim", "Não"], answer: 1, explanation: "São necessários ao menos cinco segundos totalmente parado.", chapter: "chegada" },
  { id: "q10", prompt: "Posso memorizar o percurso conhecido para usar na competição?", options: ["Sim", "Não"], answer: 1, explanation: "O pré-mapeamento é proibido; desenvolva uma solução autônoma.", chapter: "autonomia" },
];

export const QUIZ_KEY = "robostage:bug:desafios-arena:quiz:v1";

/** Ferramentas reais do RoboStage (rotas conferidas em features/leagues/shared/lib/routes.ts). */
export const TOOLS = [
  { name: ".BUG — Seguidor de Linha", text: "Aprenda os fundamentos de refletância, calibração, controle dos motores e algoritmos de navegação.", href: SEGUIDOR_ROUTE },
  { name: "Arena Builder", text: "Combine ladrilhos e crie novos cenários de treinamento.", href: "/obr/quickbrick/criador-de-arenas" },
  { name: "Pontuador OBR Resgate", text: "Explore a estrutura da pontuação de uma rodada conforme a versão disponível.", href: "/obr/score" },
  { name: "LabTest", text: "Registre os ensaios da equipe, compare configurações e investigue falhas.", href: "/labtest" },
  { name: "Recall", text: "Revise conceitos e regras por meio de atividades de estudo.", href: "/obr/recall" },
] as const;

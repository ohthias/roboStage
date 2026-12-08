/**
 * .BUG: Seguidor de Linha — dados editoriais estruturados (tabelas, casos e
 * desafios). Textos copiados do documento editorial `BUG_Conteudo_Seguidor_de_Linha.md`.
 */

export const BUG_ROUTE = "/obr/resgate/seguidor-de-linha";

/** Capítulos, na ordem editorial. `id` = âncora estável. */
export const CHAPTERS = [
  { id: "fundamentos", n: "01", label: "Por onde começar?" },
  { id: "refletancia", n: "02", label: "Enxergando o invisível" },
  { id: "montagem", n: "03", label: "Dando vida ao robô" },
  { id: "pwm", n: "04", label: "Nem tudo é preto no branco" },
  { id: "calibracao", n: "04", label: "Calibrando o olhar do robô", depth: 2 as const },
  { id: "algoritmos", n: "05", label: "Decisões em movimento" },
  { id: "controle", n: "06", label: "Além do vai e volta" },
  { id: "obr", n: "07", label: "Quando o caminho complica" },
  { id: "debug", n: "08", label: "Vish, deu BUG!" },
  { id: "desafios", n: "09", label: "Desbloqueando níveis" },
  { id: "continuar", n: "10", label: "Continue explorando" },
] as const;

export const CALIBRATION_TABLE = [
  { surface: "Branco", value: 180 },
  { surface: "Cinza claro", value: 350 },
  { surface: "Cinza escuro", value: 620 },
  { surface: "Preto", value: 840 },
];

export const TWO_SENSOR_TABLE = [
  { left: "Branco", right: "Branco", action: "Avançar se a linha estiver entre os sensores" },
  { left: "Preto", right: "Branco", action: "Corrigir à esquerda" },
  { left: "Branco", right: "Preto", action: "Corrigir à direita" },
  { left: "Preto", right: "Preto", action: "Investigar uma possível região escura ou cruzamento" },
];

export type DebugCase = {
  id: string;
  title: string;
  hint: string;
  correct: string;
  wrong: [string, string];
  /** Linhas do Monitor Serial simulado: [erro, motorE, motorD]. */
  serial: [number, number, number][];
  serialNote: string;
};

export const DEBUG_CASES: DebugCase[] = [
  {
    id: "oscila",
    title: "O robô oscila demais.",
    hint: "Possível causa: velocidade elevada ou correções excessivas. Experimente reduzir a velocidade ou Kp, uma variável por vez.",
    correct: "Ganho de correção ou velocidade base excessiva",
    wrong: ["Alterar a cor do chassi", "Trocar o nome das variáveis"],
    serial: [
      [1.4, 255, 0],
      [-1.6, 0, 255],
      [1.5, 255, 0],
      [-1.7, 0, 255],
      [1.6, 255, 0],
    ],
    serialNote: "O erro troca de sinal a cada leitura e os motores batem no limite.",
  },
  {
    id: "curvas",
    title: "O robô perde a linha nas curvas.",
    hint: "Investigue o posicionamento dos sensores, o campo de leitura e a estratégia de recuperação.",
    correct: "Velocidade, geometria do array e recuperação",
    wrong: ["Aumentar todos os ganhos simultaneamente", "Ignorar leituras laterais"],
    serial: [
      [0.2, 182, 178],
      [1.1, 214, 146],
      [2.6, 255, 75],
      [3.0, 255, 60],
      [0, 0, 0],
    ],
    serialNote: "O erro cresce até o limite do array e a leitura some (0 | 0 | 0 = linha perdida).",
  },
  {
    id: "contraste",
    title: "O sensor não diferencia branco e preto.",
    hint: "Compare as leituras reais, verifique a pinagem, a altura e a interferência luminosa.",
    correct: "Calibração, altura e iluminação",
    wrong: ["Trocar as rodas antes de medir", "Inverter aleatoriamente os motores"],
    serial: [
      [0.1, 180, 180],
      [0.0, 180, 180],
      [0.1, 180, 180],
      [0.0, 180, 180],
      [0.1, 180, 180],
    ],
    serialNote: "O erro quase não muda, mesmo sobre a linha: as leituras de branco e preto estão parecidas.",
  },
  {
    id: "reta",
    title: "O robô desvia na reta.",
    hint: "Verifique rodas, atrito, alinhamento, diferença de velocidade dos motores e distribuição de peso.",
    correct: "Assimetria de rodas, motores ou atrito",
    wrong: ["Alterar a regra de interseções", "Remover o registro de dados"],
    serial: [
      [0.0, 180, 180],
      [0.4, 190, 170],
      [0.6, 195, 165],
      [0.7, 197, 163],
      [0.7, 197, 163],
    ],
    serialNote: "Com comandos iguais o erro cresce sempre para o mesmo lado: há assimetria mecânica.",
  },
  {
    id: "reinicia",
    title: "O Arduino reinicia quando os motores ligam.",
    hint: "Investigue a queda de tensão, o ruído elétrico, o driver e o dimensionamento da alimentação. Desligue o circuito antes de alterar conexões.",
    correct: "Alimentação e ruído elétrico",
    wrong: ["Aumentar Kp", "Mudar o texto do Monitor Serial"],
    serial: [
      [0.0, 0, 0],
      [0.0, 200, 200],
      [NaN, NaN, NaN],
      [0.0, 0, 0],
      [0.0, 200, 200],
    ],
    serialNote: "O registro recomeça do zero sempre que os motores recebem comando.",
  },
];

export const TEST_LOG = [
  { test: "A", base: 100, kp: "0,5", success: 6 },
  { test: "B", base: 100, kp: "1,0", success: 8 },
  { test: "C", base: 100, kp: "1,5", success: 9 },
  { test: "D", base: 100, kp: "2,0", success: 7 },
  { test: "E", base: 100, kp: "2,5", success: 4 },
];

export const CHALLENGES = [
  { id: "n01", level: "01", title: "Primeiros movimentos", criterion: "Controlar os dois motores de forma independente." },
  { id: "n02", level: "02", title: "Enxergando o caminho", criterion: "Registrar leituras e diferenciar branco e preto em testes repetidos." },
  { id: "n03", level: "03", title: "Siga a linha", criterion: "Completar um percurso reto sem intervenção." },
  { id: "n04", level: "04", title: "Que curva é essa?", criterion: "Superar curvas suaves e de 90 graus em tentativas repetidas." },
  { id: "n05", level: "05", title: "Sem perder o controle", criterion: "Comparar pelo menos duas estratégias e justificar a escolha com dados." },
  { id: "n06", level: "06", title: "O caminho desapareceu", criterion: "Reencontrar a continuação da linha após uma lacuna." },
  { id: "n07", level: "07", title: "Escolhendo o caminho", criterion: "Reconhecer marcações anteriores e interseções sem marcações." },
  { id: "n08", level: "08", title: "Missão de resgate", criterion: "Navegar um percurso combinado desconhecido sem intervenção." },
] as const;

export const CHALLENGE_IDS: string[] = CHALLENGES.map((c) => c.id);

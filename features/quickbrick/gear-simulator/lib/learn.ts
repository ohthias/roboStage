/** Conteúdo do modo educacional (explicações contextuais). */
export type LearnTopicId =
  | "gear"
  | "module"
  | "teeth"
  | "diameters"
  | "torque"
  | "idler"
  | "backlash"
  | "direction"
  | "pressure"
  | "undercut"
  | "kinematic";

export interface LearnTopic {
  id: LearnTopicId;
  title: string;
  body: string[];
}

export const LEARN_TOPICS: LearnTopic[] = [
  {
    id: "gear",
    title: "O que é uma engrenagem?",
    body: [
      "Uma engrenagem é uma roda dentada que transmite rotação para outra encaixando os dentes. Quando uma gira, empurra os dentes da outra, que gira junto.",
      "Aqui você cria engrenagens cilíndricas de dentes retos, as mais comuns em robótica educacional. O perfil dos dentes é uma curva evolvente: com ela, a força passa sempre na mesma direção e a rotação é suave.",
    ],
  },
  {
    id: "module",
    title: "O que é o módulo?",
    body: [
      "O módulo (m) é o \"tamanho\" do dente, em milímetros. Diâmetro primitivo = m × número de dentes.",
      "Duas engrenagens só engrenam se tiverem o mesmo módulo (e o mesmo ângulo de pressão). As peças LEGO Technic usam módulo 1.",
      "Módulos maiores dão dentes mais grossos e resistentes; para impressão 3D em FDM, use de preferência m ≥ 1.",
    ],
  },
  {
    id: "teeth",
    title: "Como a quantidade de dentes muda a transmissão?",
    body: [
      "A relação de transmissão é dentes da movida ÷ dentes da motora. Um pinhão de 12 dentes movendo uma coroa de 36 dá relação 3 : 1 — a coroa gira 3 vezes mais devagar.",
      "Ao contrário, uma engrenagem grande movendo uma pequena multiplica a velocidade.",
    ],
  },
  {
    id: "diameters",
    title: "Diâmetro externo × diâmetro primitivo",
    body: [
      "O diâmetro primitivo é o círculo \"imaginário\" em que as duas engrenagens rolam uma sobre a outra, sem escorregar. É ele que define a distância entre os eixos: (d₁ + d₂) ÷ 2.",
      "O diâmetro externo é a medida de ponta a ponta dos dentes (primitivo + 2 módulos). É o que você mede com um paquímetro e o espaço que a peça ocupa.",
      "O diâmetro de raiz é o fundo dos vãos (primitivo − 2,5 módulos) e o de base é onde nasce a curva evolvente.",
    ],
  },
  {
    id: "torque",
    title: "Torque e velocidade",
    body: [
      "Em uma transmissão ideal, a potência se conserva: o que se ganha em torque se perde em velocidade. Reduzir a velocidade 3× multiplica o torque por 3.",
      "Na prática há perdas por atrito (em engrenagens retas impressas, algo entre 5% e 15% por par), então o torque real é menor que o teórico mostrado aqui.",
    ],
  },
  {
    id: "idler",
    title: "Engrenagens intermediárias (loucas)",
    body: [
      "Uma engrenagem entre a motora e a movida não muda a relação total: os dentes dela se cancelam na conta.",
      "Ela serve para aproximar eixos distantes ou para inverter o sentido de rotação da saída.",
    ],
  },
  {
    id: "backlash",
    title: "Folgas de fabricação",
    body: [
      "Folga entre dentes (backlash) é um pequeno espaço para os dentes não travarem. Aqui ela afina cada dente em metade do valor, no círculo primitivo.",
      "Na impressão 3D, as peças saem um pouco maiores ou menores que o modelo. Para FDM, 0,1–0,2 mm de folga entre dentes e 0,2–0,3 mm a mais no furo costumam funcionar; ajuste conforme a sua impressora.",
    ],
  },
  {
    id: "direction",
    title: "Sentido de rotação",
    body: [
      "Duas engrenagens externas engrenadas giram em sentidos opostos. Cada engrenagem a mais no caminho inverte o sentido de novo.",
      "Engrenagens solidárias (no mesmo eixo) giram juntas, no mesmo sentido e na mesma velocidade.",
    ],
  },
  {
    id: "pressure",
    title: "Ângulo de pressão",
    body: [
      "É a inclinação da força entre os dentes. 20° é o padrão atual; 14,5° é antigo e mais silencioso; 25° deixa o dente mais forte na base.",
      "Engrenagens só engrenam com o mesmo ângulo de pressão.",
    ],
  },
  {
    id: "undercut",
    title: "Rebaixo (undercut) e interferência",
    body: [
      "Com poucos dentes, a ponta da outra engrenagem entra abaixo do círculo de base e \"come\" a raiz do dente. Com α = 20°, isso começa abaixo de 17 dentes (14 é o mínimo prático).",
      "O simulador avisa quando há risco. Para evitar: mais dentes, ângulo de pressão maior ou módulo menor para o mesmo diâmetro.",
    ],
  },
  {
    id: "kinematic",
    title: "O que a simulação mostra (e o que não mostra)",
    body: [
      "A simulação é cinemática: mostra posições e velocidades a partir das relações de dentes.",
      "Ela não calcula resistência do material, atrito, deformação, desgaste nem o torque real que o motor consegue entregar.",
    ],
  },
];

export const topicById = (id: LearnTopicId) => LEARN_TOPICS.find((t) => t.id === id)!;

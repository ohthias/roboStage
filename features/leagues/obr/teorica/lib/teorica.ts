// Modalidade Teórica da OBR: níveis, acervo de provas anteriores e links oficiais.
//
// Níveis, duração e nº de questões: Manual de Estudos da Modalidade Teórica 2025
// (v1.0, março/2025), Caderno Azul. Conteúdos de robótica: cadernos de cada nível.
//
// Acervo: só entram links conferidos no site da OBR (obr.robocup.org.br). Os
// gabaritos "finais" trazem a prova inteira com as respostas e a regra de
// correção, por isso basta o gabarito quando a prova em branco não está aqui.
// O acervo completo (2007 em diante) fica em Documentos e Manuais, no site oficial.

export type NivelId = 0 | 1 | 2 | 3 | 4 | 5;

export type Nivel = {
  id: NivelId;
  /** "1º ano do EF" etc. */
  publico: string;
  etapa: "Anos iniciais" | "Anos finais" | "Ensino Médio";
  duracaoMin: number;
  questoes: number;
  fases: 1 | 2;
  /** Cor do caderno do nível no Manual de Estudos. */
  caderno: string;
  /** Conteúdo específico de robótica cobrado no nível (resumo do manual). */
  robotica: string[];
};

export const NIVEIS: Nivel[] = [
  {
    id: 0,
    publico: "1º ano do Ensino Fundamental",
    etapa: "Anos iniciais",
    duracaoMin: 60,
    questoes: 10,
    fases: 1,
    caderno: "Verde",
    robotica: ["Identificar um robô e suas capacidades gerais"],
  },
  {
    id: 1,
    publico: "2º e 3º anos do Ensino Fundamental",
    etapa: "Anos iniciais",
    duracaoMin: 120,
    questoes: 10,
    fases: 2,
    caderno: "Vermelho",
    robotica: ["Identificar um robô e suas capacidades gerais"],
  },
  {
    id: 2,
    publico: "4º e 5º anos do Ensino Fundamental",
    etapa: "Anos iniciais",
    duracaoMin: 120,
    questoes: 15,
    fases: 2,
    caderno: "Cinza",
    robotica: ["Características e funções de robôs", "Interpretação de códigos simples"],
  },
  {
    id: 3,
    publico: "6º e 7º anos do Ensino Fundamental",
    etapa: "Anos finais",
    duracaoMin: 120,
    questoes: 15,
    fases: 2,
    caderno: "Laranja",
    robotica: [
      "Códigos simples em linguagem natural",
      "Memória: byte, KB, MB, GB (potências)",
      "Sensores: encoder, toque, luz, cor, sonar, câmera",
    ],
  },
  {
    id: 4,
    publico: "8º e 9º anos do Ensino Fundamental",
    etapa: "Anos finais",
    duracaoMin: 120,
    questoes: 15,
    fases: 2,
    caderno: "Branco",
    robotica: [
      "Algoritmos em fluxograma, linguagem natural ou código",
      "Sensores e atuadores (motor de passo, motor CC, pneumático)",
      "Mecânica: rodas, engrenagens, alavancas",
    ],
  },
  {
    id: 5,
    publico: "Ensino Médio e Técnico (qualquer ano)",
    etapa: "Ensino Médio",
    duracaoMin: 240,
    questoes: 20,
    fases: 2,
    caderno: "Preto",
    robotica: [
      "Odometria, giroscópio, acelerômetro, roll/pitch/yaw",
      "PWM, ponte H, relés NA/NF, portas analógicas e digitais",
      "Servo, válvula solenoide, microcontroladores",
      "Inteligência artificial: princípios e aplicações",
    ],
  },
];

export function nivelById(id: NivelId): Nivel {
  return NIVEIS.find((n) => n.id === id) ?? NIVEIS[0];
}

/** "2 h", "1 h", "4 h". */
export function formatDuracao(min: number) {
  return min % 60 === 0 ? `${min / 60} h` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

/* =================================================================== ACERVO */

export type ProvaArquivo = {
  /** Nível da prova na numeração daquele ano (antes de 2017 os níveis cobriam outras séries). */
  nivel: NivelId;
  fase?: 1 | 2;
  /** Série indicada na capa da prova, quando difere da numeração atual. */
  serie?: string;
  questoes?: number;
  prova?: string;
  gabarito?: string;
};

export type ProvaAno = {
  ano: number;
  provas: ProvaArquivo[];
};

const UP = "https://obr.robocup.org.br/wp-content/uploads";

/** Do mais recente para o mais antigo. */
export const ACERVO: ProvaAno[] = [
  {
    ano: 2024,
    provas: [
      { nivel: 3, fase: 1, questoes: 15, gabarito: `${UP}/2025/04/OBR2024_MT_N3_F1_Gabarito_Final.pdf` },
      { nivel: 4, fase: 1, questoes: 15, gabarito: `${UP}/2025/04/OBR2024_MT_N4_F1_Gabarito_Final.pdf` },
      { nivel: 5, fase: 1, questoes: 20, gabarito: `${UP}/2025/04/OBR2024_MT_N5_F1_Gabarito_Final.pdf` },
    ],
  },
  {
    ano: 2023,
    provas: [
      { nivel: 1, fase: 1, questoes: 10, gabarito: `${UP}/2024/04/2023-N1-Gabarito-compressed.pdf` },
      { nivel: 2, fase: 1, questoes: 15, gabarito: `${UP}/2024/04/2023-N2-Gabarito-compressed.pdf` },
      { nivel: 3, fase: 1, questoes: 15, gabarito: `${UP}/2024/04/2023-N3-Gabarito-compressed.pdf` },
      { nivel: 4, fase: 1, questoes: 15, gabarito: `${UP}/2024/04/2023-N4-Gabarito-compressed.pdf` },
      { nivel: 5, fase: 1, questoes: 20, gabarito: `${UP}/2024/04/2023-N5-FASE1-Gabarito-compressed.pdf` },
      { nivel: 5, fase: 2, questoes: 20, gabarito: `${UP}/2024/04/2023-N5-FASE2-Gabarito-compressed.pdf` },
    ],
  },
  {
    ano: 2022,
    provas: [
      { nivel: 1, fase: 1, questoes: 10, gabarito: `${UP}/2024/03/OBR2022_MT_NIVEL1_F1-Gabarito.pdf` },
      { nivel: 4, fase: 1, questoes: 15, gabarito: `${UP}/2024/03/OBR2022_MT_NIVEL4_F1-Gabarito.pdf` },
      { nivel: 5, fase: 1, questoes: 20, gabarito: `${UP}/2024/03/OBR2022_MT_NIVEL5_F1-Gabarito.pdf` },
    ],
  },
  {
    ano: 2018,
    provas: [
      { nivel: 3, gabarito: `${UP}/2024/03/OBR2018_GABARITO_N3.pdf` },
      { nivel: 4, gabarito: `${UP}/2024/03/OBR2018_GABARITO_N4.pdf` },
      { nivel: 5, fase: 1, gabarito: `${UP}/2024/03/OBR2018_GABARITO_N5_FASE1.pdf` },
      { nivel: 5, fase: 2, gabarito: `${UP}/2024/03/OBR2018_GABARITO_N5_FASE2.pdf` },
    ],
  },
  {
    ano: 2017,
    provas: [
      { nivel: 1, prova: `${UP}/2024/03/OBR2017_Nivel1.pdf` },
      { nivel: 2, serie: "4º e 5º anos", gabarito: `${UP}/2024/03/OBR2017_GABARITO_N2.pdf` },
    ],
  },
  {
    ano: 2011,
    provas: [{ nivel: 1, serie: "1º ao 3º ano", gabarito: `${UP}/2024/03/2011TeoricaNivel1-Gabarito.pdf` }],
  },
  {
    ano: 2010,
    provas: [
      { nivel: 1, serie: "1º ao 3º ano", gabarito: `${UP}/2024/03/2010Teorica_Nivel1-gabarito.pdf` },
      { nivel: 2, serie: "4º e 5º anos", gabarito: `${UP}/2024/03/2010Teorica_Nivel2-gabarito.pdf` },
      { nivel: 4, serie: "8º e 9º anos", gabarito: `${UP}/2024/03/2010Teorica_Nivel4-gabarito.pdf` },
    ],
  },
  {
    ano: 2009,
    provas: [
      { nivel: 2, serie: "4º e 5º anos", gabarito: `${UP}/2024/03/2009Teorica_Nivel2-gabarito.pdf` },
      { nivel: 4, serie: "8º e 9º anos", gabarito: `${UP}/2024/03/2009Teorica_Nivel4-gabarito.pdf` },
    ],
  },
  {
    ano: 2007,
    provas: [{ nivel: 1, gabarito: `${UP}/2024/03/OBR2007_GABARITO_N1.pdf` }],
  },
];

/** "Nível 5 · Fase 2". */
export function tituloProva(p: Pick<ProvaArquivo, "nivel" | "fase">) {
  return `Nível ${p.nivel}${p.fase ? ` · Fase ${p.fase}` : ""}`;
}

export const ACERVO_TOTAL = ACERVO.reduce((s, a) => s + a.provas.length, 0);

/* ================================================================== OFICIAL */

export const TEORICA_LINKS = {
  documentos: "https://obr.robocup.org.br/documentos-e-manuais/",
  modalidade: "https://obr.robocup.org.br/modalidade-teorica/",
  faq: "https://obr.robocup.org.br/perguntas-frequentes/",
  manualEstudos: `${UP}/2025/03/OBR2025_MT_Manual-de-Estudos.pdf`,
  manualAplicacao: `${UP}/2025/07/OBR2025_MT_Manual-de-Aplicacao_V1.1.pdf`,
} as const;

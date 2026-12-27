/**
 * Regras da OBR Robótica Artística 2026: fonte única da Central da Artística,
 * do cronômetro de palco e do ensaio da entrevista. Conferidas em:
 * - Manual Nacional v1.1 (set/2026) → "N" nas referências de página;
 * - Manual Regional/Estadual v1.0 (mar/2026) → "E";
 * - Fichas de pontuação da Nacional v2 → "F";
 * - "Área de Competição" da Estadual v1.1 (mar/2026).
 */
import { ART_SHOW_MAX_MS, ART_SHOW_MIN_MS, ART_STAGE_MS } from "@/features/timers/lib/artistica";

export type Etapa = "estadual" | "nacional";
export type Nivel = "1" | "2";

export const ETAPA_LABEL: Record<Etapa, string> = { estadual: "Regional / Estadual", nacional: "Nacional" };

export const FEATURE_COUNT = 4;

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export interface Fact {
  label: string;
  value: string;
}

/** Duração da entrevista (N p. 30, E p. 24). */
export const INTERVIEW_MINUTES: Record<Etapa, number> = { nacional: 25, estadual: 10 };

export function stageFacts(etapa: Etapa): Fact[] {
  return [
    { label: "Apresentação", value: `${clock(ART_SHOW_MIN_MS)} a ${clock(ART_SHOW_MAX_MS)}` },
    { label: "Tempo total no palco", value: clock(ART_STAGE_MS) },
    etapa === "nacional"
      ? { label: "Palco", value: "5,0 × 4,0 m" }
      : { label: "Palco", value: "2,70 × 2,70 m" },
    { label: "Entrevista", value: `${INTERVIEW_MINUTES[etapa]} min` },
    { label: "Vale a melhor de", value: "2 apresentações" },
    { label: "Cada ocorrência", value: "−3 pontos" },
  ];
}

export const DOCS = {
  manualNacional:
    "https://obr.robocup.org.br/wp-content/uploads/2026/10/OBR2026_-Manual-de-Regras-e-Instrucoes-_Etapa-Nacional_-Robotica-Artistica.pptx-1.pdf",
  fichasNacional: "https://obr.robocup.org.br/wp-content/uploads/2026/10/Pontuacao-OBR-Pratica-Artisica-NACIONAL-2026_v2-1.pdf",
  manualEstadual:
    "https://obr.robocup.org.br/wp-content/uploads/2026/03/2026-Manual-de-Regras-e-Instrucoes-Regional_Estadual-Robotica-Artistica.pptx.pdf",
  areaEstadual: "https://obr.robocup.org.br/wp-content/uploads/2026/03/OBR2026_Area-de-competicao-_-robotica-artistica.pptx.pdf",
} as const;

export interface CheckItem {
  id: string;
  label: string;
  hint?: string;
  /** Só aparece nesta etapa. */
  only?: Etapa;
}

/** O que a equipe entrega e leva. */
export const PREP_LIST: CheckItem[] = [
  { id: "video", label: "Vídeo técnico enviado", hint: "Até 5 min, robôs sem fantasia, link não listado no YouTube.", only: "nacional" },
  { id: "poster", label: "Pôster enviado em PDF", hint: "Até 10 MB, no modelo oficial da OBR.", only: "nacional" },
  { id: "poster-impresso", label: "Pôster impresso", hint: "Retrato, 120 cm de altura por 90 cm de largura.", only: "nacional" },
  { id: "stand", label: "Stand combinado", hint: "Espaço de 2 × 2 m com mesa e energia. Participar vale 5 pontos.", only: "nacional" },
  { id: "documentacao", label: "Evolução do projeto registrada", hint: "Não é obrigatório nesta etapa, mas a Nacional pede pôster e vídeo.", only: "estadual" },
  { id: "sustentabilidade", label: "Práticas sustentáveis prontas para contar", hint: "Reaproveitar robôs e materiais do dia a dia rende pontos extras." },
  { id: "demonstracao", label: "Cada recurso é uma ação que dá para ver", hint: "Câmera e garra não são recursos; reconhecer um gesto e mover um objeto são." },
  { id: "robos", label: "Robôs, programas e diagramas separados", hint: "Todos vão para a entrevista, com as estruturas usadas no palco." },
  { id: "novidades", label: "O que mudou desde a última apresentação", hint: "Avisem os juízes do que já foi usado antes e mostrem as mudanças." },
  { id: "midia", label: "Pen drive com o nome da equipe", hint: "Só o arquivo da apresentação: MP3 ou, com imagem, um MP4 único. Levem uma cópia." },
  { id: "energia", label: "Tudo a bateria", hint: "Não dá para usar a tomada do local. Até 48 V CC, sem chumbo-ácido, com pontos de medição acessíveis." },
  { id: "seguranca", label: "Nada de voo, líquido, fogo, fumaça ou explosão", hint: "Confiram também bordas, pontos de esmagamento e parada de emergência." },
  { id: "radio", label: "Sem Wi-Fi", hint: "Vale infravermelho, Bluetooth e ZigBee, só entre aparelhos que estão no palco." },
];

/** Combinados do dia, na ordem em que acontecem (N p. 33 e 38 a 40, E p. 33 a 35). */
export const STAGE_DAY = [
  "Estejam na fila do palco 5 minutos antes.",
  "O relógio de 7 minutos começa quando a equipe é chamada.",
  "Na montagem, contem aos juízes quais são os quatro recursos e quando aparecem.",
  "Avisem o início com “3-2-1”.",
  "Para reiniciar, alguém no palco avisa em voz alta.",
  "Marquem o fim: todos à frente, agradecendo.",
  "O relógio só para com o palco totalmente limpo.",
] as const;

/** Montagem da área, a partir do documento da Estadual de 2026. */
export const AREA_LIST: CheckItem[] = [
  { id: "palco", label: "Palco de 2,70 × 2,70 m, plano e branco fosco", hint: "MDF de 15 mm ou lona impressa, sem vãos entre as placas.", only: "estadual" },
  { id: "palco-nac", label: "Palco de 5,0 × 4,0 m, branco e sem brilho", hint: "MDF ou lona.", only: "nacional" },
  { id: "fita", label: "Contorno do palco com fita preta de 5 cm" },
  { id: "separacao", label: "Área separada do público" },
  { id: "som", label: "Caixa de som, microfone e cabo de áudio até o palco" },
  { id: "imagem", label: "Tela, computador e cabo HDMI até o palco" },
  { id: "operador", label: "Operador de som e imagem escalado" },
  { id: "cronometro", label: "Mesa com computador para o cronômetro" },
  { id: "juizes", label: "Área dos juízes com 4 cadeiras" },
  { id: "mesas", label: "Mesa, cadeiras e energia para cada equipe" },
  { id: "publico", label: "Cadeiras para o público" },
];

export const forEtapa = (list: CheckItem[], etapa: Etapa) => list.filter((i) => !i.only || i.only === etapa);

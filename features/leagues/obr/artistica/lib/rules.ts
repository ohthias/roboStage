/**
 * Regras da OBR Robótica Artística 2026: fonte única da Central da Artística,
 * do cronômetro de palco e do ensaio da entrevista.
 *
 * De onde vem cada número:
 * - fichas, pesos, extras e desempate: pontuador oficial da OBR
 *   (github.com/ivanseidel/tournamenter-obr, versão de nov/2026), que cita o
 *   Manual Nacional 2026;
 * - palco e estrutura da Estadual: "Área de Competição", v1.1, mar/2026;
 * - itens com `confirm: true`: só conferidos no Manual Nacional v1.2 (set/2025).
 *   A tela mostra "confirmar" ao lado deles.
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
  /** Não foi possível conferir no manual de 2026. */
  confirm?: boolean;
}

export function stageFacts(etapa: Etapa): Fact[] {
  return [
    { label: "Apresentação", value: `${clock(ART_SHOW_MIN_MS)} a ${clock(ART_SHOW_MAX_MS)}` },
    { label: "Tempo total no palco", value: clock(ART_STAGE_MS), confirm: etapa === "nacional" },
    etapa === "nacional"
      ? { label: "Palco", value: "5,0 × 4,0 m", confirm: true }
      : { label: "Palco", value: "2,70 × 2,70 m" },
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
  confirm?: boolean;
  /** Só aparece nesta etapa. */
  only?: Etapa;
}

/** O que a equipe entrega e leva. */
export const PREP_LIST: CheckItem[] = [
  { id: "video", label: "Vídeo técnico enviado", hint: "Até 5 min, com os quatro recursos funcionando.", confirm: true, only: "nacional" },
  { id: "poster", label: "Pôster enviado", hint: "A3 na horizontal, em PDF. Mostra os quatro recursos.", only: "nacional" },
  { id: "stand", label: "Stand combinado", hint: "Participar e apresentar no stand vale 5 pontos.", only: "nacional" },
  { id: "sustentabilidade", label: "Práticas sustentáveis prontas para contar", hint: "Vale até 10 pontos extras na entrevista." },
  { id: "demonstracao", label: "Cada recurso demonstrado ao vivo", hint: "Os juízes pedem para ver o recurso funcionando." },
  { id: "robos", label: "Robôs, programas e diagramas separados", hint: "Todos vão para a entrevista." },
  { id: "trilha", label: "Trilha e imagens testadas", hint: "No formato pedido pela organização, com uma cópia." },
  { id: "seguranca", label: "Baterias, cabos e parada de emergência conferidos", hint: "Sem chumbo-ácido, fumaça, chamas ou líquidos.", confirm: true },
];

/** Montagem da área, a partir do documento da Estadual de 2026. */
export const AREA_LIST: CheckItem[] = [
  { id: "palco", label: "Palco de 2,70 × 2,70 m, plano e branco fosco", hint: "MDF de 15 mm ou lona impressa, sem vãos entre as placas.", only: "estadual" },
  { id: "palco-nac", label: "Palco de 5,0 × 4,0 m, plano", confirm: true, only: "nacional" },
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

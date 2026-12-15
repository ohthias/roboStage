// ---------------------------------------------------------------------------
// Integrações do LabTest com o ecossistema RoboStage.
//
// "active" = já funciona nesta versão; "contract" = só o contrato interno
// (tipos abaixo), sem nada na interface até a ferramenta oferecer o recurso.
// Nenhuma integração "contract" pode aparecer para o usuário.
// ---------------------------------------------------------------------------

import type { CycleItem, MatchScore } from "@/features/labtest/core/types";

export type IntegrationStatus = "active" | "contract";

export interface IntegrationInfo {
  id: string;
  tool: string;
  purpose: string;
  status: IntegrationStatus;
  /** Onde a integração acontece, quando ativa. */
  where?: string;
}

export const LABTEST_INTEGRATIONS: IntegrationInfo[] = [
  {
    id: "cycle-test",
    tool: "Cycle Test",
    purpose: "Importação de ciclos cronometrados",
    status: "active",
    where: "Protocolos de ciclos: importa sessões salvas neste aparelho e usa o mesmo relógio.",
  },
  {
    id: "scorers",
    tool: "Pontuadores",
    purpose: "Registro de resultados competitivos",
    status: "active",
    where: "FLL, Future Edition e OBR (fluxos existentes) e FTC (regulamento BIOBUZZ do Pontuador).",
  },
  {
    id: "timers",
    tool: "Timers",
    purpose: "Registro de tempos e fases",
    status: "active",
    where: "Fases da partida FTC e faixa válida da apresentação da Artística.",
  },
  {
    id: "calendar",
    tool: "Calendar",
    purpose: "Organização das sessões de treinamento",
    status: "active",
    where: "Execuções entram na sessão de treino em andamento da equipe (já existente).",
  },
  {
    id: "anatix",
    tool: "Anatix",
    purpose: "Importação e associação de telemetria",
    status: "contract",
  },
  { id: "stagebook", tool: "Stagebook", purpose: "Documentação de resultados e conclusões", status: "contract" },
  { id: "stage-data", tool: "Stage.data", purpose: "Consolidação de indicadores", status: "contract" },
  { id: "quickbrick", tool: "QuickBrick Studio", purpose: "Projetos, cenas e mecanismos", status: "contract" },
  { id: "kanban", tool: "Kanban", purpose: "Tarefas a partir das conclusões", status: "contract" },
];

/* ------------------------------------------------------------- contratos */

/** Referência a uma sessão de telemetria do Anatix ligada a uma tentativa. */
export interface TelemetryReference {
  source: "anatix";
  sessionId: string;
  /** Trecho da sessão (ms desde o início), quando só parte interessa. */
  rangeMs?: [number, number];
  channels?: string[];
}

/** Exportação das conclusões de um teste para um documento do Stagebook. */
export interface StagebookConclusionExport {
  testId: string;
  documentId?: string;
  conclusionIds: string[];
}

/** Indicadores consolidados enviados ao Stage.data. */
export interface StageDataIndicator {
  testId: string;
  protocolId: string;
  metric: string;
  value: number | null;
  n: number;
  computedAt: string;
}

/** Projeto/mecanismo/cena do QuickBrick Studio associado a uma versão. */
export interface QuickBrickReference {
  kind: "project" | "mechanism" | "stage-scene";
  projectId: string;
  label: string;
}

/** Tarefa do Kanban criada a partir de uma conclusão "próximo passo". */
export interface KanbanTaskFromConclusion {
  testId: string;
  conclusionId: string;
  title: string;
}

/** Ciclos vindos do Cycle Test, já no formato do motor de ciclos. */
export interface CycleImport {
  sessionId: string;
  sessionName: string;
  cycles: CycleItem[];
}

/** Placar vindo de um pontuador, para o motor de partida. */
export interface ScorerResult {
  ruleset: string;
  elements: Record<string, number | boolean>;
  score: MatchScore;
}

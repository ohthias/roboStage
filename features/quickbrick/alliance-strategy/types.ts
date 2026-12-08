/**
 * Estratégia da Aliança — modelo de dados. Coordenadas sempre normalizadas
 * (0–1) no referencial do campo com a aliança vermelha embaixo; a tela gira a
 * arena para a aliança escolhida sem mexer nos dados.
 */
import type { Alliance } from "@/features/leagues/ftc/lib/arena";
import type { StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import type { Role } from "@/features/leagues/ftc/lib/strategy";

export type { Alliance, Role, StrategyPhaseKey };

export type Vec = { x: number; y: number };
export type Pose = Vec & { theta: number };

export type RobotSide = "ally" | "opponent";

export type RobotEl = {
  id: string;
  side: RobotSide;
  team: string;
  name: string;
  /** cor secundária: faixa no robô e cor das trajetórias */
  color: string;
  /** dimensões em polegadas */
  w: number;
  h: number;
  notes: string;
};

export type PhaseGoals = {
  leave: boolean;
  autoPark: boolean;
  autoTips: number;
  tips: number;
  cell: number;
  flower: number;
  bottomNectar: number;
  garden: number;
  park: boolean;
};

export type PathEl = { id: string; robotId: string; points: Vec[]; /** duração estimada (s) */ duration: number };
export type ObjectiveKind = "score" | "collect" | "park" | "defend" | "custom";
export type ObjectiveEl = { id: string; robotId: string | null; pos: Vec; label: string; kind: ObjectiveKind; priority: 1 | 2 | 3 };
export type CycleEl = { id: string; robotId: string | null; a: Vec; b: Vec; reps: number; label: string };
export type RegionEl = { id: string; robotId: string | null; x: number; y: number; w: number; h: number; label: string };
export type DrawEl = { id: string; points: Vec[]; color: string };
export type NoteEl = { id: string; pos: Vec; text: string };

export type PhaseData = {
  poses: Record<string, Pose>;
  roles: Record<string, Role>;
  duties: Record<string, string>;
  goals: Record<string, PhaseGoals>;
  paths: PathEl[];
  objectives: ObjectiveEl[];
  cycles: CycleEl[];
  regions: RegionEl[];
  drawings: DrawEl[];
  notes: NoteEl[];
};

export type Scenario = {
  id: string;
  name: string;
  robots: RobotEl[];
  phases: Record<StrategyPhaseKey, PhaseData>;
};

export type PlanSource = { event?: string; season?: number; opponents?: number[] };

export type AlliancePlan = {
  v: 1;
  name: string;
  match: string;
  alliance: Alliance;
  scenarios: Scenario[];
  activeScenario: string;
  /** FLOWERS que a aliança pretende possuir no fim (lib/strategy) */
  flowersOwned: number;
  pollenPerFlower: number;
  /** pontos esperados do adversário (opcional) */
  opponent: number | null;
  notes: string;
  source?: PlanSource;
  updatedAt: number;
};

export type ElementKind = "robot" | "path" | "objective" | "cycle" | "region" | "drawing" | "note";
export type Selection = { kind: ElementKind; id: string } | null;

export type ToolKey = "select" | "robot" | "path" | "objective" | "cycle" | "region" | "draw" | "note" | "erase";

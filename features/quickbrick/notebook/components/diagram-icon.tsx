import { BatteryCharging, Boxes, Brush, Cable, Calculator, ChartLine, Clapperboard, ClipboardList, Crosshair, Flame, Grid2X2, LayoutGrid, Gamepad2, ListChecks, ListTodo, Route, Scale, ScanLine, ShieldAlert, SlidersHorizontal, Star, Swords, Table, Timer, Waypoints, Workflow, type LucideProps } from "lucide-react";
import type { DiagramKind } from "@/features/quickbrick/notebook/lib/notebook";

const ICONS = {
  estrategia: Brush,
  "matriz-risco": ShieldAlert,
  swot: Grid2X2,
  "swot-missoes": LayoutGrid,
  "tabela-missoes": Table,
  heatmap: Flame,
  "arena-resgate": Route,
  "mapa-falhas": Crosshair,
  "desafios-resgate": ListChecks,
  "plano-rodada": ClipboardList,
  "nota-nacional": Calculator,
  conexoes: Cable,
  programa: Workflow,
  energia: BatteryCharging,
  pecas: Boxes,
  decisao: Scale,
  evolucao: ChartLine,
  checklist: ListTodo,
  saidas: Timer,
  "autonomo-ftc": Waypoints,
  "partida-ftc": Swords,
  "controles-ftc": Gamepad2,
  "sensores-linha": ScanLine,
  "ajuste-pid": SlidersHorizontal,
  "roteiro-artistica": Clapperboard,
  "nota-artistica": Star,
} satisfies Record<DiagramKind, React.ComponentType<LucideProps>>;

export function DiagramIcon({ kind, ...props }: { kind: DiagramKind } & LucideProps) {
  const Icon = ICONS[kind];
  return <Icon {...props} />;
}

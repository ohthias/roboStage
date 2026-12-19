import {
  Archive,
  FlaskConical,
  KanbanSquare,
  LayoutDashboard,
  Lightbulb,
  Target,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";

/**
 * Abas do workspace da equipe, na ordem em que aparecem. `group` separa o dia a
 * dia, as ferramentas e a memória/pessoas; `hint` é o tooltip de cada aba.
 * Os ids são os de `?tab=` (mantidos por causa dos links já existentes).
 */
export const TEAM_TABS = [
  // O dia a dia
  { id: "geral", label: "Hoje", Icon: LayoutDashboard, group: "dia", hint: "O que está acontecendo, o que é seu e o que vem aí" },
  { id: "treinos", label: "Treinos", Icon: Timer, group: "dia", hint: "Sessões de treino e competição: presença, escala e execuções" },
  { id: "marcos", label: "Metas", Icon: Target, group: "dia", hint: "Objetivos da temporada e o progresso de cada um" },
  // Ferramentas da equipe
  { id: "kanban", label: "Kanban", Icon: KanbanSquare, group: "ferramentas", hint: "Quadros de tarefas da equipe" },
  { id: "thinklab", label: "ThinkLab", Icon: Lightbulb, group: "ferramentas", hint: "Quadros de ideias e estratégia" },
  { id: "labtests", label: "LabTests", Icon: FlaskConical, group: "ferramentas", hint: "Testes de missões e rounds do robô" },
  // Memória e pessoas
  { id: "legado", label: "Legado", Icon: Archive, group: "equipe", hint: "O que a equipe aprendeu, para quem vem depois" },
  { id: "membros", label: "Membros", Icon: Users, group: "equipe", hint: "Quem faz parte, cargos e convites" },
] as const satisfies readonly { id: string; label: string; Icon: LucideIcon; group: string; hint: string }[];

export type TeamTabId = (typeof TEAM_TABS)[number]["id"];

export function parseTab(value: string | string[] | undefined): TeamTabId {
  const raw = Array.isArray(value) ? value[0] : value;
  return TEAM_TABS.find((t) => t.id === raw)?.id ?? "geral";
}

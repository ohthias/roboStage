import { getDashboardData } from "@/features/home/dashboard/lib/data";
import { MentorDashboard } from "@/features/home/dashboard/components/mentor-view";
import { CompetitorDashboard } from "@/features/home/dashboard/components/competitor-view";
import { OrganizerDashboard } from "@/features/home/dashboard/components/organizer-view";
import { EnthusiastDashboard } from "@/features/home/dashboard/components/enthusiast-view";

/**
 * Home do dashboard (Stage UI) — cada tipo de conta (personaType) vê um layout próprio:
 * - mentor_tecnico → pulso da equipe, o que espera decisão, desempenho por teste
 * - competidor     → o que fazer hoje: sessão, função na escala, tarefas e testes
 * - organizador    → o evento: ShowLive, eventos por estado e ferramentas de arena
 * - entusiasta     → descobrir e experimentar: ligas, ferramentas e recentes
 */
export default async function DashboardPage() {
  const data = await getDashboardData();

  switch (data.persona) {
    case "mentor_tecnico":
      return <MentorDashboard data={data} />;
    case "competidor":
      return <CompetitorDashboard data={data} />;
    case "organizador":
      return <OrganizerDashboard data={data} />;
    case "entusiasta":
    default:
      return <EnthusiastDashboard data={data} />;
  }
}

import { Book, CalendarDays, FilePlus2, Gamepad2, GraduationCap, Library, Lightbulb } from "lucide-react";
import { ButtonLink } from "@robostage/stageui/core/Button";
import type { Tool } from "@robostage/stageui/platform/Dashboard";
import type { DashboardData } from "@/features/home/dashboard/lib/data";
import { GoalsPanel, PracticalHome, capped, eventsThisWeek, pickWork } from "./practical-home";
import { TeachingHome } from "@/features/ensino/components/TeachingHome";
import { QuietEmpty, TaskList } from "./shared";

/**
 * Professor: a próxima aula. Provas abertas, respostas, questões com mais
 * erros e planos vêm primeiro (`TeachingHome`); depois eventos, materiais e tarefas.
 */
export function ProfessorDashboard({ data }: { data: DashboardData }) {
  const { recentDocuments, pendingCards, upcomingEvents, milestones, completedMilestones } = data;
  const week = eventsThisWeek(upcomingEvents);

  const tools: Tool[] = [
    { title: "Banco de questões", description: "As suas questões, para usar em várias provas.", href: "/dashboard/ensino/questoes", icon: Library, tone: "primary" },
    { title: "Documentos", description: "Materiais de aula, roteiros e registros da turma.", href: "/dashboard/documents", icon: Book, tone: "secondary" },
    { title: "Calendário", description: "Aulas, encontros e prazos, com lembretes.", href: "/dashboard/calendar", icon: CalendarDays, tone: "primary" },
    { title: "Simulador do Resgate", description: "Programe em blocos ou C++ com a turma, sem robô.", href: "/obr/simulador", icon: Gamepad2, tone: "accent" },
    { title: "Testes da OBR Teórica", description: "Questões por nível, com explicação.", href: "/obr/teorica/testes", icon: GraduationCap, tone: "ink" },
  ];

  return (
    <PracticalHome
      data={data}
      phrase={week > 0 ? `${week === 1 ? "Há 1 evento marcado" : `Há ${week} eventos marcados`} nos próximos 7 dias.` : "Nada marcado nos próximos 7 dias."}
      stats={[
        { label: "Eventos na semana", value: week },
        { label: "Tarefas com prazo", value: pendingCards.length },
        { label: "Páginas recentes", value: capped(recentDocuments.length, 4) },
      ]}
      action={
        <ButtonLink href="/dashboard/ensino/provas?novo=1" tone="primary" size="sm" iconLeft={<FilePlus2 size={14} />}>
          Nova prova
        </ButtonLink>
      }
      lead={<TeachingHome />}
      work={pickWork(data, ["documents"])}
      workEmpty={<QuietEmpty icon={<Lightbulb size={18} />} text="Nenhum material ainda. Comece com uma página para a próxima aula." href="/dashboard/documents" cta="Criar página" />}
      tools={tools}
      aside={
        milestones.length + completedMilestones > 0 ? <GoalsPanel milestones={milestones} completed={completedMilestones} limit={2} /> : undefined
      }
      next={{
        title: "Tarefas com prazo",
        kicker: "Planejamento",
        href: "/dashboard/engrena/tarefas",
        action: "Minhas tarefas",
        content: <TaskList cards={pendingCards.slice(0, 4)} emptyText="Nada com prazo por enquanto." />,
      }}
    />
  );
}

import { CalendarClock, FlaskConical, KanbanSquare, Target, Users } from "lucide-react";
import { ButtonLink } from "@/components/stage/core/Button";
import type { Tool } from "@/components/stage/platform/Dashboard";
import type { DashboardData } from "@/features/home/dashboard/lib/data";
import { GoalsPanel, PerformanceList, PracticalHome, StatGrid, pickWork } from "./practical-home";
import { AttentionList, ModeGauge, NextStepCard, NextUpCard, QuietEmpty, TaskList, WeekBars } from "./shared";

/**
 * Mentor / Técnico — o pulso da equipe em três números, o que continuar
 * (metas primeiro) e o que espera a sua decisão. Sem equipe ativa, os cards
 * viram as equipes do mentor.
 */
export function MentorDashboard({ data }: { data: DashboardData }) {
  const inTeam = data.scope.type === "team";
  const teamId = data.scope.type === "team" ? data.scope.teamId : null;
  const {
    attention,
    weeklyExecutions,
    lastWeekExecutions,
    memberCount,
    milestones,
    completedMilestones,
    myTeams,
    isStaff,
    lastSession,
    totalExecutions,
    testPerformance,
    dailyExecutions,
    testsByMode,
    nextCompetition,
    pendingCards,
  } = data;
  const delta = weeklyExecutions - lastWeekExecutions;
  const attendance = lastSession && memberCount ? Math.round((lastSession.attendees / memberCount) * 100) : null;

  const tools: Tool[] = [
    {
      title: "Treinos e escala",
      description: "Monte a escala e publique quem vai à mesa.",
      href: teamId ? "/dashboard/team?tab=treinos" : "/dashboard/team?view=all",
      icon: CalendarClock,
      tone: "primary",
    },
    { title: "LabTest", description: "Desempenho por teste e por execução.", href: "/dashboard/labtest", icon: FlaskConical, tone: "secondary" },
    { title: "Tags e metas", description: "Critérios e prazos que a equipe persegue.", href: "/dashboard/settings?tab=tags", icon: Target, tone: "success" },
    { title: "Kanban", description: "Quem está com o quê, e o que atrasou.", href: "/dashboard/kanban", icon: KanbanSquare, tone: "accent" },
  ];

  if (!inTeam) {
    return (
      <PracticalHome
        data={data}
        phrase={myTeams.length ? "Escolha uma equipe para ver o pulso da semana." : "Crie a sua primeira equipe para começar."}
        stats={[
          { label: "Equipes", value: myTeams.length },
          { label: "Ao vivo agora", value: myTeams.filter((t) => t.liveSession).length },
          { label: "Eventos marcados", value: myTeams.reduce((s, t) => s + t.upcomingEvents, 0) },
        ]}
        action={
          <ButtonLink href="/dashboard/team?view=all" tone="primary" size="sm" iconLeft={<Users size={14} />}>
            {myTeams.length ? "Todas as equipes" : "Criar equipe"}
          </ButtonLink>
        }
        workTitle="Suas equipes"
        work={pickWork(data, ["teams"])}
        workEmpty={
          <NextStepCard
            tone="accent"
            title="Monte a equipe no RoboStage"
            text="Com a equipe criada, os testes, o Kanban e o calendário passam a ser de todos."
            href="/dashboard/team?view=all"
            cta="Criar equipe"
          />
        }
        tools={tools}
        aside={
          <>
            <StatGrid
              title="Suas equipes"
              items={[
                { label: "Membros no total", value: myTeams.reduce((s, t) => s + t.memberCount, 0) },
                { label: "Execuções", value: totalExecutions },
              ]}
            />
            <GoalsPanel milestones={milestones} completed={completedMilestones} />
            <ModeGauge rows={testsByMode} />
            <NextUpCard event={nextCompetition} />
          </>
        }
        next={{
          title: "Tarefas com prazo",
          kicker: "Kanban",
          href: "/dashboard/kanban",
          content: <TaskList cards={pendingCards.slice(0, 4)} emptyText="Nada com prazo por enquanto." />,
        }}
      />
    );
  }

  return (
    <PracticalHome
      data={data}
      phrase={
        isStaff && attention.length > 0
          ? `${attention.length} ${attention.length === 1 ? "item espera" : "itens esperam"} a sua decisão.`
          : "Nada travado: a equipe está em dia."
      }
      stats={[
        { label: "Execuções na semana", value: weeklyExecutions },
        { label: "Membros", value: memberCount },
        { label: "Metas abertas", value: milestones.length },
      ]}
      action={
        teamId && (
          <ButtonLink href={`/dashboard/team/${teamId}`} tone="primary" size="sm" iconLeft={<Users size={14} />}>
            Abrir equipe
          </ButtonLink>
        )
      }
      work={pickWork(data, ["tests", "documents"])}
      workEmpty={
        <QuietEmpty
          icon={<Target size={18} />}
          text="Sem metas, testes ou páginas ainda. Comece por uma meta da temporada."
          href="/dashboard/settings?tab=tags"
          cta="Criar meta"
        />
      }
      tools={tools}
      aside={
        <>
          <StatGrid
            title="Pulso da semana"
            items={[
              { label: "Execuções na semana", value: weeklyExecutions, delta },
              { label: "Semana passada", value: lastWeekExecutions },
              { label: "Presença", value: attendance != null ? `${attendance}%` : "—" },
              { label: "Execuções", value: totalExecutions },
            ]}
          />
          <GoalsPanel milestones={milestones} completed={completedMilestones} />
          <WeekBars points={dailyExecutions} title="Ritmo da equipe" />
          <PerformanceList rows={testPerformance} />
          <ModeGauge rows={testsByMode} />
        </>
      }
      next={
        isStaff
          ? { title: "Precisa de você", kicker: "Decisões", href: "/dashboard/team", action: "Equipe", content: <AttentionList items={attention} /> }
          : {
              title: "Minhas tarefas",
              kicker: "Kanban",
              href: "/dashboard/kanban",
              content: <TaskList cards={pendingCards.slice(0, 4)} emptyText="Nada com prazo por enquanto." />,
            }
      }
    />
  );
}

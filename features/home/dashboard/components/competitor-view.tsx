import { Cuboid, FlaskConical, Gauge, Lightbulb, Play } from "lucide-react";
import { ButtonLink } from "@robostage/stageui/core/Button";
import type { Tool } from "@robostage/stageui/platform/Dashboard";
import type { DashboardData } from "@/features/home/dashboard/lib/data";
import { GoalsPanel, PerformanceList, PracticalHome, eventsThisWeek, pickWork } from "./practical-home";
import { DutyList, NextUpCard, QuietEmpty, StatRingCard, TaskList, WeekBars, formatDate, primaryLeague } from "./shared";

/**
 * Competidor — direto ao ponto: melhor round, ritmo da semana, o que continuar
 * (testes, metas e páginas) e as ferramentas de treino.
 */
export function CompetitorDashboard({ data }: { data: DashboardData }) {
  const {
    scope,
    myDuties,
    pendingCards,
    testPerformance,
    myWeeklyExecutions,
    weeklyExecutions,
    weeklyGoal,
    totalExecutions,
    dailyExecutions,
    upcomingEvents,
    nextCompetition,
    milestones,
    completedMilestones,
  } = data;
  const remaining = Math.max(0, weeklyGoal - myWeeklyExecutions);
  const teamId = scope.type === "team" ? scope.teamId : null;
  const bests = testPerformance.map((t) => t.best).filter((b): b is number => b != null);
  const bestRound = bests.length ? Math.max(...bests) : "—";
  const trainings = eventsThisWeek(upcomingEvents, "treino");
  const nextDuty = myDuties[0];
  const league = primaryLeague(data);

  const phrase = nextDuty
    ? `Você é ${nextDuty.duties.map((d) => d.label).join(" e ")} em ${nextDuty.sessionTitle}${nextDuty.when ? ` (${formatDate(nextDuty.when)})` : ""}.`
    : trainings > 0
      ? `${teamId ? "A equipe tem" : "Você tem"} ${trainings} ${trainings === 1 ? "treino marcado" : "treinos marcados"} esta semana.`
      : "Nenhum treino marcado esta semana: que tal rodar um teste?";

  const tools: Tool[] = [
    { title: "LabTest", description: "Rode um teste e veja onde o robô perde ponto.", href: "/dashboard/labtest", icon: FlaskConical, tone: "primary" },
    { title: "QuickBrick", description: "Caderno de engenharia e estratégia de mesa.", href: "/dashboard/quickbrick", icon: Cuboid, tone: "secondary" },
    { title: "Pontuador", description: "Conte os pontos de um round na hora.", href: `/${league?.code ?? "fll"}/score`, icon: Gauge, tone: "accent" },
    { title: "ThinkLab", description: "Fluxogramas, gráficos e desenhos do projeto.", href: "/dashboard/thinklab", icon: Lightbulb, tone: "info", tag: "Beta" },
  ];

  return (
    <PracticalHome
      data={data}
      phrase={phrase}
      stats={[
        { label: "Melhor round", value: bestRound },
        { label: "Execuções na semana", value: myWeeklyExecutions },
        { label: "Tarefas com prazo", value: pendingCards.length },
      ]}
      action={
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/dashboard/labtest" tone="primary" size="sm" iconLeft={<Play size={14} />}>
            Rodar um teste
          </ButtonLink>
          {teamId && nextDuty && (
            <ButtonLink href={`/dashboard/team/${teamId}/treinos/${nextDuty.sessionId}`} tone="outline" size="sm">
              Ver escala
            </ButtonLink>
          )}
        </div>
      }
      work={pickWork(data, ["tests", "documents"])}
      workEmpty={
        <QuietEmpty
          icon={<FlaskConical size={18} />}
          text="Nenhum projeto ainda. Crie um teste para começar a medir o robô."
          href="/dashboard/labtest/new"
          cta="Criar teste"
        />
      }
      tools={tools}
      aside={
        <>
          <StatRingCard
            title="Sua semana"
            value={myWeeklyExecutions}
            max={weeklyGoal}
            tone="primary"
            label={`${myWeeklyExecutions}/${weeklyGoal}`}
            caption={
              remaining > 0 ? (
                <>
                  Faltam <b className="text-base-content">{remaining} execuções</b> para a meta da semana.
                </>
              ) : (
                <>
                  <b className="text-base-content">Meta batida!</b> Cada execução extra deixa a média mais confiável.
                </>
              )
            }
            footer={teamId ? `${weeklyExecutions} execuções da equipe nesta semana` : `${totalExecutions} execuções no total`}
          />
          <WeekBars points={dailyExecutions} title={teamId ? "Ritmo da equipe" : "Seu ritmo"} />
          <PerformanceList rows={testPerformance} />
          {milestones.length + completedMilestones > 0 && <GoalsPanel milestones={milestones} completed={completedMilestones} limit={2} />}
          <NextUpCard event={nextCompetition} />
        </>
      }
      next={
        teamId && myDuties.length > 0
          ? { title: "Minhas funções", kicker: "Escala", href: "/dashboard/team?tab=treinos", action: "Treinos", content: <DutyList duties={myDuties.slice(0, 3)} teamId={teamId} /> }
          : {
              title: teamId ? "Minhas tarefas" : "Tarefas com prazo",
              kicker: "Kanban",
              href: "/dashboard/kanban",
              content: <TaskList cards={pendingCards.slice(0, 4)} emptyText="Nada com prazo por enquanto." />,
            }
      }
    />
  );
}

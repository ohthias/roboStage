import { BookOpenCheck, ClipboardList, Gauge, MonitorPlay, Radio, Timer } from "lucide-react";
import { ButtonLink } from "@robostage/stageui/core/Button";
import type { Tool } from "@robostage/stageui/platform/Dashboard";
import type { DashboardData } from "@/features/home/dashboard/lib/data";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import { GoalsPanel, PracticalHome, StatGrid, capped, pickWork } from "./practical-home";
import { NextUpCard, QuietEmpty, StatRingCard, TaskList, primaryLeague } from "./shared";
import { NewTabNote } from "@/components/kit/TextLink";

/** Organizador — o evento: ShowLive em números, eventos para continuar e ferramentas de arena. */
export function OrganizerDashboard({ data }: { data: DashboardData }) {
  const { showlive, pendingCards, upcomingEvents, nextCompetition, milestones, completedMilestones } = data;
  const events = showlive?.events ?? [];
  const live = events.filter((e) => e.status === "live");
  const drafts = events.filter((e) => e.status === "draft").length;
  const finished = events.filter((e) => e.status === "finished").length;
  const teams = events.reduce((s, e) => s + e.teams, 0);
  const scores = events.reduce((s, e) => s + e.scores, 0);
  const league = primaryLeague(data);
  const base = league ? `/${league.code}` : "/fll";

  // /dashboard/showlive não existe nesta versão: o ShowLive abre no app próprio.
  const tools: Tool[] = [
    { title: "ShowLive", description: "Placar ao vivo, telão e chaveamento do evento.", href: SHOWLIVE_URL, icon: MonitorPlay, tone: "ink" },
    { title: "Cronômetros", description: "Tempo de round e de mesa para a arena.", href: `${base}/timers`, icon: Timer, tone: "primary" },
    { title: "Pontuador", description: "Conte os pontos de cada round sem planilha.", href: `${base}/score`, icon: Gauge, tone: "secondary" },
    league?.code === "fll" || !league
      ? { title: "Rubricas", description: "Avaliação de projeto, robô e core values.", href: "/fll/rubric", icon: ClipboardList, tone: "accent" }
      : { title: "Regras", description: "Manual e documentos da liga.", href: `${base}/docs`, icon: BookOpenCheck, tone: "accent" },
  ];

  const phrase = showlive?.error
    ? showlive.error
    : live.length
      ? `"${live[0].name}" está ao vivo agora.`
      : drafts
        ? `${drafts} ${drafts === 1 ? "evento em rascunho espera" : "eventos em rascunho esperam"} a publicação.`
        : "Nenhum evento aberto no ShowLive.";

  return (
    <PracticalHome
      data={data}
      phrase={phrase}
      stats={[
        { label: "Ao vivo", value: live.length },
        { label: "Rascunhos", value: drafts },
        { label: "Próximos eventos", value: capped(upcomingEvents.length, 6) },
      ]}
      action={
        <div className="flex flex-wrap gap-2">
          {live[0]?.liveUrl ? (
            <ButtonLink href={live[0].liveUrl} target="_blank" rel="noreferrer" tone="success" size="sm" iconLeft={<Radio size={14} />}>
              Abrir telão
            <NewTabNote /></ButtonLink>
          ) : (
            <ButtonLink href={SHOWLIVE_URL} target="_blank" rel="noreferrer" tone="primary" size="sm" iconLeft={<MonitorPlay size={14} />}>
              Abrir ShowLive
            <NewTabNote /></ButtonLink>
          )}
        </div>
      }
      workTitle="Seus eventos"
      work={pickWork(data, ["showlive", "documents"])}
      workEmpty={
        <QuietEmpty
          icon={<MonitorPlay size={18} />}
          text="Nenhum evento ainda. Crie o primeiro no ShowLive."
          href={SHOWLIVE_URL}
          cta="Criar evento"
        />
      }
      tools={tools}
      aside={
        <>
          <StatRingCard
            title="Temporada de eventos"
            value={finished}
            max={events.length}
            tone="success"
            label={`${finished}/${events.length}`}
            caption={
              events.length ? (
                <>
                  <b className="text-base-content">{finished} {finished === 1 ? "encerrado" : "encerrados"}</b> de {events.length} eventos no ShowLive.
                </>
              ) : (
                "Seus eventos do ShowLive aparecem aqui."
              )
            }
          />
          <StatGrid
            title="ShowLive em números"
            items={[
              { label: "Equipes inscritas", value: teams },
              { label: "Notas lançadas", value: scores },
              { label: "Eventos", value: events.length },
              { label: "Tarefas abertas", value: pendingCards.length },
            ]}
          />
          {milestones.length + completedMilestones > 0 && <GoalsPanel milestones={milestones} completed={completedMilestones} limit={2} />}
          <NextUpCard event={nextCompetition} />
        </>
      }
      next={{
        title: "Tarefas do evento",
        kicker: "Kanban",
        href: "/dashboard/kanban",
        content: <TaskList cards={pendingCards.slice(0, 4)} emptyText="Nada com prazo por enquanto." />,
      }}
    />
  );
}

import { ToolFact, ToolHeader } from "@/components/kit/ToolPage";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { eq } from "drizzle-orm";
import { calendarEvents } from "@/db/schema";
import { getEventWithDocuments, listEventsInRange } from "@/features/stagebook/calendar/actions";
import { CalendarView } from "@/features/stagebook/calendar/components/calendar-view";
import { upcomingEvents, type Occurrence } from "@/features/stagebook/calendar/lib/events.server";
import { onDay, itemsOf, spanOf } from "@/features/stagebook/calendar/lib/layout";
import { categoriesOf, deadlinesInRange } from "@/features/stagebook/calendar/lib/planning.server";
import { cleanEventRecurrence, occurrencesBetween } from "@/features/stagebook/calendar/lib/recurrence";
import { leagueEventsInRange } from "@/features/events/lib/calendar.server";
import { listMyTeams } from "@/features/stagebook/actions/teams";
import { listMilestones } from "@/features/stagebook/actions/milestones";
import { getResourcesTags, listTags } from "@/features/stagebook/actions/tags";
import { scopeWhere } from "@/features/stagebook/lib/permissions";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { isUuid } from "@/features/stagebook/lib/validation";
import { addDays, dayKey, daysBetween, formatDay, isDayKey, monthOf, startOfDay, weekStart } from "@/lib/day";

type Search = { date?: string; month?: string; teams?: string; evento?: string };

/** O dia de um evento apontado por um link. Numa série, a próxima vez (ou a primeira, se já acabou). */
async function dayOfEvent(id: string): Promise<string | null> {
  const event = await getEventWithDocuments(id);
  if (!event) return null;
  const rule = cleanEventRecurrence(event.recurrence);
  const now = new Date();
  const [next] = rule ? occurrencesBetween(event.startAt, rule, now, new Date(now.getTime() + 366 * 86_400_000), event.allDay) : [];
  return spanOf({ startAt: (next ?? event.startAt).toISOString(), endAt: null, allDay: event.allDay }).from;
}

export const metadata = { title: "Calendário" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { date, month, teams: teamsParam, evento } = await searchParams;
  const selectedTeamIds = teamsParam ? teamsParam.split(",").filter(isUuid).slice(0, 100) : [];
  const now = new Date();
  const today = dayKey(now);
  const anchor =
    (isDayKey(date) && date) ||
    (isUuid(evento) && (await dayOfEvent(evento))) ||
    // `?month=` é o formato antigo: avisos já enviados ainda apontam para ele.
    (isDayKey(`${month}-01`) && (month === monthOf(today) ? today : `${month}-01`)) ||
    today;
  const gridStart = weekStart(`${monthOf(anchor)}-01`);
  const gridEnd = addDays(gridStart, 42);
  // Do primeiro minuto do dia inteiro (meia-noite UTC) ao último do dia em Brasília.
  const [from, to] = [new Date(`${gridStart}T00:00:00Z`), startOfDay(gridEnd)];

  const [teams, events, todays, scope, milestones, tags] = await Promise.all([
    listMyTeams(),
    listEventsInRange(from, to, selectedTeamIds),
    listEventsInRange(new Date(`${today}T00:00:00Z`), startOfDay(addDays(today, 1))),
    resolveStagebookScope(),
    listMilestones(),
    listTags(),
  ]);
  const [tagsByEvent, deadlines, categories, leagueEvents, [nextCompetition]] = await Promise.all([
    getResourcesTags("calendar-event", [...new Set(events.map((e) => e.id))]),
    deadlinesInRange(scope, from, to),
    categoriesOf(scope),
    leagueEventsInRange(scope.userId, gridStart, gridEnd),
    upcomingEvents(scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }), { limit: 1, extra: eq(calendarEvents.type, "competicao") }),
  ]);
  const teamNames = new Map(teams.map((team) => [team.id, team.name]));
  const milestoneById = new Map(milestones.map((m) => [m.id, m]));
  const toClient = (e: Occurrence) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    startAt: e.startAt.toISOString(),
    endAt: e.endAt?.toISOString() ?? null,
    allDay: e.allDay,
    type: e.type,
    status: e.status,
    color: e.color,
    icon: e.icon,
    location: e.location,
    teamId: e.teamId,
    // O nome só ajuda quando o evento é de outro espaço.
    teamName: e.teamId && !(scope.type === "team" && scope.teamId === e.teamId) ? (teamNames.get(e.teamId) ?? "Equipe") : null,
    recurrence: e.recurrence,
    reminderMinutes: e.reminderMinutes,
    categoryId: e.categoryId,
    nectaSlug: e.nectaSlug,
    tags: tagsByEvent[e.id] ?? [],
    milestone: e.milestoneId ? (milestoneById.get(e.milestoneId) ?? null) : null,
  });

  const todayCount = onDay(itemsOf(todays.map(toClient), []), today).length;
  const until = nextCompetition ? daysBetween(today, spanOf(toClient(nextCompetition)).from) : 0;
  const openGoals = deadlines.filter((d) => d.kind === "milestone" && monthOf(d.at) === monthOf(anchor)).length;

  return (
    <PageShell width="full">
      <ToolHeader title="Calendário" description="Treinos, reuniões e competições, com os prazos das tarefas e das metas no mesmo lugar.">
        <ToolFact value={todayCount} label={todayCount === 1 ? "evento hoje" : "eventos hoje"} />
        <ToolFact value={openGoals} label={`${openGoals === 1 ? "meta vence" : "metas vencem"} em ${formatDay(anchor, { month: "long" })}`} />
        {nextCompetition && <ToolFact value={until <= 0 ? "Hoje" : until === 1 ? "Amanhã" : `${until} dias`} label={until <= 1 ? `: ${nextCompetition.title}` : `para ${nextCompetition.title}`} />}
      </ToolHeader>

      <CalendarView
        anchor={anchor}
        gridStart={gridStart}
        now={now.toISOString()}
        events={events.map(toClient)}
        teams={teams.filter((t) => !(scope.type === "team" && scope.teamId === t.id)).map(({ id, name }) => ({ id, name }))}
        selectedTeamIds={selectedTeamIds}
        activeTeamId={scope.type === "team" ? scope.teamId : null}
        deadlines={deadlines}
        leagueEvents={leagueEvents}
        categories={categories}
        tags={tags}
        milestones={milestones}
      />
    </PageShell>
  );
}

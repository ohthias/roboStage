import { categoriesOf, deadlinesInRange } from "@/features/stagebook/calendar/lib/planning.server";
import { leagueEventsInRange } from "@/features/events/lib/calendar.server";
import { HeaderStat, PageHeader, PageShell } from "@robostage/stageui/platform/PageHeader";
import { listEventsInRange } from "@/features/stagebook/calendar/actions";
import { CalendarView } from "@/features/stagebook/calendar/components/calendar-view";
import { listMyTeams } from "@/features/stagebook/actions/teams";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { getResourcesTags } from "@/features/stagebook/actions/tags";
import { listMilestones } from "@/features/stagebook/actions/milestones";

function parseMonthParam(month?: string) {
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const [year, m] = month.split("-").map(Number);
    return new Date(year, m - 1, 1);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function monthGridRange(monthStart: Date) {
  const gridStart = new Date(monthStart);
  const startWeekday = gridStart.getDay();
  gridStart.setDate(gridStart.getDate() - startWeekday);
  gridStart.setHours(0, 0, 0, 0);

  const gridEnd = new Date(gridStart);
  gridEnd.setDate(gridEnd.getDate() + 41); // 6 semanas
  gridEnd.setHours(23, 59, 59, 999);

  return { gridStart, gridEnd };
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; teams?: string }>;
}) {
  const { month, teams: teamsParam } = await searchParams;
  const selectedTeamIds = teamsParam
    ? teamsParam.split(",").filter((teamId) => /^[0-9a-f-]{36}$/i.test(teamId))
    : [];
  const monthStart = parseMonthParam(month);
  const { gridStart, gridEnd } = monthGridRange(monthStart);

  const [teams, events, scope] = await Promise.all([
    listMyTeams(),
    listEventsInRange(gridStart, gridEnd, selectedTeamIds),
    resolveStagebookScope(),
  ]);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart);
  todayEnd.setHours(23, 59, 59, 999);
  const todayEvents = await listEventsInRange(
    todayStart,
    todayEnd,
    selectedTeamIds,
  );
  const teamNames = new Map(teams.map((team) => [team.id, team.name]));

  // Tags e milestones universais dos eventos exibidos.
  const allIds = [...new Set([...events, ...todayEvents].map((e) => e.id))];
  const [tagsByEvent, milestoneList] = await Promise.all([
    getResourcesTags("calendar-event", allIds),
    listMilestones(),
  ]);
  const milestoneById = new Map(milestoneList.map((m) => [m.id, m]));
  const [deadlines, categories, leagueEvents] = await Promise.all([
    deadlinesInRange(scope, gridStart, gridEnd),
    categoriesOf(scope),
    leagueEventsInRange(scope.userId, dateKey(gridStart), dateKey(gridEnd)),
  ]);
  const labelsFor = (e: (typeof events)[number]) => ({
    tags: tagsByEvent[e.id] ?? [],
    milestone: e.milestoneId ? (milestoneById.get(e.milestoneId) ?? null) : null,
  });

  // Números do cabeçalho: eventos do mês exibido, de hoje e a próxima competição.
  const monthKey = dateKey(monthStart).slice(0, 7);
  const monthCount = events.filter((e) => dateKey(e.startAt).slice(0, 7) === monthKey).length;
  const nextCompetition = nextOfType(events, "competicao");

  return (
    <PageShell width="full">
      <PageHeader
        kicker={scope.type === "team" ? "Organizar · equipe" : "Organizar · espaço pessoal"}
        title="Calendário"
        sticker="flower"
        description="Treinos, reuniões, prazos e competições do mês. Clique num dia para ver a agenda; dois cliques criam um evento."
      >
        <div className="flex flex-wrap gap-3">
          <HeaderStat filled label={monthCount === 1 ? "evento no mês" : "eventos no mês"} value={monthCount} />
          <HeaderStat label="hoje" value={todayEvents.length} />
          <HeaderStat
            label={nextCompetition ? `competição · ${clip(nextCompetition.title, 22)}` : "sem competição no período"}
            value={nextCompetition ? fmtShort(nextCompetition.startAt) : "—"}
          />
        </div>
      </PageHeader>

      <CalendarView
        monthStart={dateKey(monthStart)}
        gridStart={dateKey(gridStart)}
        events={events.map((e) => ({
          ...e,
          teamName: e.teamId ? (teamNames.get(e.teamId) ?? "Equipe") : null,
          startAt: e.startAt.toISOString(),
          endAt: e.endAt ? e.endAt.toISOString() : null,
          seriesStartAt: e.seriesStartAt.toISOString(),
          seriesEndAt: e.seriesEndAt ? e.seriesEndAt.toISOString() : null,
          ...labelsFor(e),
        })) }
        todayEvents={todayEvents.map((e) => ({
          ...e,
          teamName: e.teamId ? (teamNames.get(e.teamId) ?? "Equipe") : null,
          startAt: e.startAt.toISOString(),
          endAt: e.endAt ? e.endAt.toISOString() : null,
          seriesStartAt: e.seriesStartAt.toISOString(),
          seriesEndAt: e.seriesEndAt ? e.seriesEndAt.toISOString() : null,
          ...labelsFor(e),
        })) }
        teams={teams.map(({ id, name }) => ({ id, name }))}
        selectedTeamIds={selectedTeamIds}
        activeTeamId={scope.type === "team" ? scope.teamId : null}
        deadlines={deadlines}
        leagueEvents={leagueEvents}
        categories={categories}
      />
    </PageShell>
  );
}

function nextOfType<T extends { type: string; startAt: Date }>(list: T[], type: string) {
  const now = Date.now();
  return list
    .filter((e) => e.type === type && e.startAt.getTime() >= now)
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0];
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const fmtShort = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

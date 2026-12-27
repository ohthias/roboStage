"use client";

import { storeFlag, useStoredFlag } from "../lib/use-stored-flag";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  MapPin,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Users,
  X,
  List as ListIcon,
  Repeat,
  Bell,
  Flag,
} from "lucide-react";
import { EventModal } from "./event-modal";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import { EVENT_TYPES, EVENT_TYPE_COLOR } from "../lib/constants";
import { TagList } from "@/features/stagebook/components/labels/tag-chip";
import { MilestoneChip } from "@/features/stagebook/components/labels/milestone-chip";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import { IconButton, Segmented, ToolBadge, ToolButton, ToolEmpty, cn } from "@robostage/stageui";
import { ToolCheckbox } from "@/components/kit";

export type CalendarEventClient = {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string | null;
  allDay: boolean;
  type: string;
  status: string;
  color: string | null;
  /** Ícone escolhido pelo usuário (formato do DocIcon). */
  icon?: string | null;
  location: string | null;
  teamId: string | null;
  teamName?: string | null;
  /** Tags e milestone universais (mesmo catálogo de todas as ferramentas). */
  tags?: TagDTO[];
  milestone?: MilestoneDTO | null;
  /** Engrena: série recorrente (início/fim da série), lembrete e categoria. */
  recurrence?: unknown;
  reminderMinutes?: number | null;
  categoryId?: string | null;
  /** Veio do calendário público do NECTA. */
  nectaSlug?: string | null;
  seriesStartAt?: string;
  seriesEndAt?: string | null;
  occurrence?: boolean;
};

/** Prazo de outra ferramenta (tarefa, meta, ciclo): só aparece, não se edita aqui. */
export type CalendarDeadline = { id: string; kind: "card" | "milestone" | "cycle" | "exam" | "necta"; title: string; at: string; href: string; context: string | null };

type View = "month" | "week" | "day" | "agenda";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const TYPE_COLOR = EVENT_TYPE_COLOR;

const colorOf = (event: CalendarEventClient) => event.color || TYPE_COLOR[event.type] || TYPE_COLOR.outro;

function toDateKey(iso: string) {
  return iso.slice(0, 10);
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function dateFromKey(key: string) {
  return new Date(`${key}T00:00:00Z`);
}

const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function timeLabel(event: CalendarEventClient) {
  if (event.allDay) return "Dia inteiro";
  return event.endAt ? `${fmtTime(event.startAt)} – ${fmtTime(event.endAt)}` : fmtTime(event.startAt);
}

function formatMonthLabel(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

export function CalendarView({
  monthStart,
  gridStart,
  events,
  todayEvents,
  teams,
  selectedTeamIds,
  activeTeamId,
  deadlines: ownDeadlines = [],
  leagueEvents = [],
  categories = [],
}: {
  monthStart: string;
  gridStart: string;
  events: CalendarEventClient[];
  todayEvents: CalendarEventClient[];
  teams: { id: string; name: string }[];
  selectedTeamIds: string[];
  activeTeamId: string | null;
  deadlines?: CalendarDeadline[];
  /** Eventos do NECTA das ligas da pessoa: só leitura, ligados por ela. */
  leagueEvents?: CalendarDeadline[];
  categories?: Array<{ id: string; name: string; color: string }>;
}) {
  const router = useRouter();
  const month = dateFromKey(monthStart);
  const [modalState, setModalState] = useState<
    { mode: "create"; date: string } | { mode: "edit"; event: CalendarEventClient } | null
  >(null);
  const [isAgendaOpen, setIsAgendaOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarView, setCalendarView] = useState<View>("month");
  const teamsDropdownRef = useRef<HTMLDetailsElement>(null);
  const todayKey = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    function closeTeamsDropdown(event: PointerEvent) {
      if (!teamsDropdownRef.current?.contains(event.target as Node)) {
        teamsDropdownRef.current?.removeAttribute("open");
      }
    }
    document.addEventListener("pointerdown", closeTeamsDropdown);
    return () => document.removeEventListener("pointerdown", closeTeamsDropdown);
  }, []);

  // Filtros por tipo/categoria e prazos de outras ferramentas (só na tela).
  const [hidden, setHidden] = useState<string[]>([]);
  const [showDeadlines, setShowDeadlines] = useState(true);
  const catColor = useMemo(() => new Map(categories.map((c) => [c.id, c.color])), [categories]);
  const colorFor = (event: CalendarEventClient) =>
    event.color || (event.categoryId ? catColor.get(event.categoryId) : undefined) || TYPE_COLOR[event.type] || TYPE_COLOR.outro;
  const shows = (event: CalendarEventClient) => !hidden.includes(`type:${event.type}`) && !(event.categoryId && hidden.includes(`cat:${event.categoryId}`));
  const shownEvents = useMemo(
    () => events.filter((e) => !hidden.includes(`type:${e.type}`) && !(e.categoryId && hidden.includes(`cat:${e.categoryId}`))),
    [events, hidden],
  );
  const showLeagues = useStoredFlag("robostage:calendar-leagues");
  const deadlines = useMemo(() => [...(showDeadlines ? ownDeadlines : []), ...(showLeagues ? leagueEvents : [])], [ownDeadlines, leagueEvents, showDeadlines, showLeagues]);
  const deadlinesByDay = useMemo(() => {
    const map = new Map<string, CalendarDeadline[]>();
    for (const d of deadlines) {
      const key = toDateKey(d.at);
      map.set(key, [...(map.get(key) ?? []), d]);
    }
    return map;
  }, [deadlines]);
  const toggleHidden = (key: string) => setHidden((h) => (h.includes(key) ? h.filter((k) => k !== key) : [...h, key]));
  /** Editar uma ocorrência edita a série: o modal recebe o início/fim da série. */
  const seriesOf = (event: CalendarEventClient): CalendarEventClient =>
    event.seriesStartAt ? { ...event, startAt: event.seriesStartAt, endAt: event.seriesEndAt ?? null } : event;

  const days = useMemo(() => {
    const start = dateFromKey(gridStart);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setUTCDate(d.getUTCDate() + i);
      return d;
    });
  }, [gridStart]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEventClient[]>();
    for (const event of shownEvents) {
      const startKey = toDateKey(event.startAt);
      const endKey = event.endAt ? toDateKey(event.endAt) : startKey;
      for (const day of days) {
        const key = dateKey(day);
        if (key < startKey || key > endKey) continue;
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(event);
      }
    }
    return map;
  }, [days, shownEvents]);

  const agendaDateKey = selectedDate ?? todayKey;
  const agendaEvents = selectedDate ? (eventsByDay.get(selectedDate) ?? []) : todayEvents.filter(shows);
  const viewAnchor = new Date(`${selectedDate ?? dateKey(month)}T12:00:00Z`);
  const weekStart = new Date(viewAnchor);
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart);
    day.setUTCDate(day.getUTCDate() + index);
    return day;
  });

  /** Evento de outra equipe (não a ativa) só é visto, não editado. */
  const canEdit = (event: CalendarEventClient) => !event.teamId || event.teamId === activeTeamId;

  function openEvent(event: CalendarEventClient) {
    if (canEdit(event)) setModalState({ mode: "edit", event: seriesOf(event) });
  }

  function selectDay(key: string) {
    setSelectedDate(key);
    setIsAgendaOpen(true);
  }

  function toggleTeam(teamId: string) {
    const nextTeamIds = selectedTeamIds.includes(teamId)
      ? selectedTeamIds.filter((id) => id !== teamId)
      : [...selectedTeamIds, teamId];
    const params = new URLSearchParams();
    const currentMonth = `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, "0")}`;
    params.set("month", currentMonth);
    if (nextTeamIds.length > 0) params.set("teams", nextTeamIds.join(","));
    router.push(`/dashboard/calendar?${params.toString()}`);
  }

  function navigate(offset: number) {
    const current = calendarView === "month" ? month : viewAnchor;
    const next = new Date(current);
    if (calendarView === "month") {
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + offset);
    } else if (calendarView === "week") {
      next.setUTCDate(next.getUTCDate() + offset * 7);
    } else if (calendarView === "agenda") {
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + offset);
    } else {
      next.setUTCDate(next.getUTCDate() + offset);
    }
    const param = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
    setSelectedDate(calendarView === "month" ? null : dateKey(next));
    const params = new URLSearchParams({ month: param });
    if (selectedTeamIds.length > 0) params.set("teams", selectedTeamIds.join(","));
    router.push(`/dashboard/calendar?${params.toString()}`);
  }

  function goToday() {
    setSelectedDate(calendarView === "month" ? null : todayKey);
    const params = new URLSearchParams();
    if (selectedTeamIds.length > 0) params.set("teams", selectedTeamIds.join(","));
    router.push(`/dashboard/calendar${params.size ? `?${params.toString()}` : ""}`);
  }

  const periodLabel =
    calendarView === "month" || calendarView === "agenda"
      ? formatMonthLabel(month)
      : calendarView === "week"
        ? `${weekDays[0].getUTCDate()} – ${weekDays[6].getUTCDate()} de ${new Intl.DateTimeFormat("pt-BR", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(weekDays[6])}`
        : new Intl.DateTimeFormat("pt-BR", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(viewAnchor);

  return (
    <div className="space-y-5">
      {/* Barra: período, navegação, visão, equipes e ações */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-1">
          <IconButton label="Período anterior" icon={<ChevronLeft />} onClick={() => navigate(-1)} />
          <h2 className="min-w-0 px-1 text-xl font-black leading-tight first-letter:uppercase tracking-tight sm:min-w-56 sm:text-center">
            {periodLabel}
          </h2>
          <IconButton label="Próximo período" icon={<ChevronRight />} onClick={() => navigate(1)} />
          <ToolButton size="sm" className="ml-1" onClick={goToday}>
            Hoje
          </ToolButton>
        </div>

        <Segmented<View>
          label="Visualização"
          value={calendarView}
          onChange={setCalendarView}
          options={[
            { value: "month", label: "Mês", icon: <CalendarDays /> },
            { value: "week", label: "Semana", icon: <CalendarRange /> },
            { value: "day", label: "Dia", icon: <CalendarClock /> },
            { value: "agenda", label: "Agenda", icon: <ListIcon /> },
          ]}
        />

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {teams.length > 0 && (
            <details ref={teamsDropdownRef} className="relative">
              <summary
                className="inline-flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-md border border-base-300 bg-base-100 px-2.5 text-[13px] font-semibold transition-colors hover:bg-base-200/60 [&::-webkit-details-marker]:hidden"
                title="Mostrar também os eventos das suas equipes"
              >
                <Users size={15} />
                Equipes
                {selectedTeamIds.length > 0 && <ToolBadge tone="primary">{selectedTeamIds.length}</ToolBadge>}
                <ChevronDown size={14} className="opacity-60" />
              </summary>
              <div className="absolute right-0 top-full z-30 mt-1 w-72 rounded-lg border border-base-300 bg-base-100 p-3 shadow-xl">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Incluir eventos das equipes</p>
                <p className="mt-1 text-[11px] leading-4 text-base-content/50">
                  Eventos de outra equipe aparecem só para leitura. Para editar, troque para o espaço dela.
                </p>
                <div className="mt-2 flex flex-col">
                  {teams.map((team) => (
                    <label
                      key={team.id}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-[13px] hover:bg-base-200/60"
                    >
                      <ToolCheckbox
                        size="xs"
                        checked={selectedTeamIds.includes(team.id)}
                        onChange={() => toggleTeam(team.id)}
                      />
                      <span className="truncate">{team.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </details>
          )}
          <ToolButton
            icon={isAgendaOpen ? <PanelRightClose /> : <PanelRightOpen />}
            onClick={() => {
              setSelectedDate(null);
              setIsAgendaOpen((open) => !open);
            }}
            aria-expanded={isAgendaOpen}
            aria-controls="calendar-agenda"
          >
            Agenda
          </ToolButton>
          <ToolButton
            variant="primary"
            icon={<Plus />}
            onClick={() => setModalState({ mode: "create", date: new Date().toISOString() })}
          >
            Novo evento
          </ToolButton>
        </div>
      </div>

      <div className={cn("flex items-start gap-5", isAgendaOpen && "flex-col xl:flex-row")}>
        <div className="min-w-0 flex-1">
          {calendarView === "agenda" ? (
            <AgendaList
              events={shownEvents}
              deadlines={deadlines}
              colorFor={colorFor}
              canEdit={canEdit}
              onOpen={openEvent}
            />
          ) : calendarView === "month" ? (
            <div className="overflow-hidden rounded-tl-2xl rounded-br-2xl rounded-tr-md rounded-bl-md border border-base-300 bg-base-100">
              <div className="grid grid-cols-7">
                {WEEKDAYS.map((day) => (
                  <div
                    key={day}
                    className="border-b border-base-300 bg-base-200/50 px-2 py-2 text-center font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-base-content/50"
                  >
                    {day}
                  </div>
                ))}

                {days.map((day, index) => {
                  const key = dateKey(day);
                  const dayEvents = eventsByDay.get(key) ?? [];
                  const inMonth = day.getUTCMonth() === month.getUTCMonth();
                  const isToday = key === todayKey;
                  const isSelected = key === selectedDate;

                  return (
                    <div
                      key={key}
                      className={cn(
                        "group/day flex min-h-[104px] cursor-pointer flex-col gap-1 border-b border-r border-base-300 p-1.5 transition-colors",
                        (index + 1) % 7 === 0 && "border-r-0",
                        index >= 35 && "border-b-0",
                        inMonth ? "bg-base-100 hover:bg-base-200/40" : "bg-base-200/30 text-base-content/40",
                        isSelected && "bg-primary/[0.06] ring-2 ring-inset ring-primary",
                      )}
                      onClick={() => selectDay(key)}
                      onDoubleClick={() => setModalState({ mode: "create", date: `${key}T12:00:00` })}
                    >
                      <div className="flex items-center justify-between">
                        {/* O dia é o botão; o resto da casa só aumenta a área do clique. */}
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          aria-current={isToday ? "date" : undefined}
                          aria-label={`${day.toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" })}, ${dayEvents.length} ${dayEvents.length === 1 ? "evento" : "eventos"}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            selectDay(key);
                          }}
                          className={cn(
                            "cursor-pointer focus-visible:outline-2 focus-visible:outline-primary",
                            "grid h-6 min-w-6 place-items-center px-1 text-xs font-bold",
                            isToday
                              ? "stage-noise rounded-tl-md rounded-br-md bg-primary text-primary-content"
                              : inMonth
                                ? "text-base-content/70"
                                : "text-base-content/30",
                          )}
                        >
                          {day.getUTCDate()}
                        </button>
                        <button
                          type="button"
                          aria-label={`Novo evento em ${day.toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" })}`}
                          title="Novo evento neste dia"
                          className="grid size-6 place-items-center rounded text-base-content/40 opacity-0 transition-opacity hover:bg-base-content/10 hover:text-base-content focus-visible:opacity-100 group-hover/day:opacity-100"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModalState({ mode: "create", date: `${key}T12:00:00` });
                          }}
                        >
                          <Plus size={12} />
                        </button>
                      </div>

                      <div className="flex flex-col gap-0.5">
                        {dayEvents.slice(0, 3).map((event) => {
                          const eventStartKey = toDateKey(event.startAt);
                          const eventEndKey = event.endAt ? toDateKey(event.endAt) : eventStartKey;
                          const isFirstSegment = key === eventStartKey || key === dateKey(days[0]);
                          const isLastSegment = key >= eventEndKey;

                          return (
                            <button
                              key={`${event.id}:${event.startAt}`}
                              type="button"
                              title={`${event.title} · ${timeLabel(event)}${canEdit(event) ? "" : " · só leitura"}`}
                              className={cn(
                                "-mx-1.5 w-[calc(100%+0.75rem)] min-h-6 truncate px-1.5 py-0.5 text-left text-[11px] font-semibold text-white",
                                isFirstSegment ? "rounded-l-[4px]" : "rounded-l-none",
                                isLastSegment ? "rounded-r-[4px]" : "rounded-r-none",
                                !canEdit(event) && "cursor-default opacity-80",
                              )}
                              style={{ backgroundColor: colorFor(event) }}
                              onClick={(e) => {
                                e.stopPropagation();
                                openEvent(event);
                              }}
                            >
                              {isFirstSegment && !event.allDay ? `${fmtTime(event.startAt)} ` : ""}
                              {event.icon && (
                                <DocIcon value={event.icon} size={12} fallback={null} className="mr-1 inline-flex align-[-2px]" />
                              )}
                              {event.title}
                            </button>
                          );
                        })}
                        {dayEvents.length > 3 && (
                          <span className="px-1 font-mono text-[10px] text-base-content/50">+{dayEvents.length - 3} mais</span>
                        )}
                        {(deadlinesByDay.get(key) ?? []).slice(0, 2).map((d) => (
                          <a
                            key={`${d.kind}:${d.id}`}
                            href={d.href}
                            onClick={(e) => e.stopPropagation()}
                            title={`${d.context ?? "Prazo"}: ${d.title}`}
                            className="-mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-1 truncate rounded-[4px] border border-dashed border-base-content/30 px-1.5 py-0.5 text-[10px] font-medium text-base-content/70 hover:border-primary hover:text-primary"
                          >
                            <Flag size={9} className="shrink-0" /> {d.title}
                          </a>
                        ))}
                        {(deadlinesByDay.get(key)?.length ?? 0) > 2 && (
                          <span className="px-1 font-mono text-[10px] text-base-content/45">+{(deadlinesByDay.get(key)?.length ?? 0) - 2} prazos</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-tl-2xl rounded-br-2xl rounded-tr-md rounded-bl-md border border-base-300 bg-base-100">
              <div className={cn("grid", calendarView === "week" ? "min-w-[720px] grid-cols-7" : "grid-cols-1")}>
                {(calendarView === "week" ? weekDays : [viewAnchor]).map((day) => {
                  const key = dateKey(day);
                  const selected = key === selectedDate;
                  const isToday = key === todayKey;
                  const dayEvents = eventsByDay.get(key) ?? [];

                  return (
                    <div
                      key={key}
                      className={cn(
                        "min-h-[360px] p-3",
                        calendarView === "week" && "border-r border-base-300 last:border-r-0",
                        selected ? "bg-primary/[0.05]" : "bg-base-100",
                      )}
                      onClick={() => selectDay(key)}
                      onDoubleClick={() => setModalState({ mode: "create", date: `${key}T12:00:00` })}
                    >
                      <div className="mb-3 flex items-center justify-between gap-2 border-b border-base-300 pb-2">
                        <span
                          className={cn(
                            "block truncate text-sm font-black tracking-tight first-letter:uppercase",
                            isToday && "stage-noise rounded-tl-md rounded-br-md bg-primary px-1.5 text-primary-content",
                          )}
                        >
                          {new Intl.DateTimeFormat("pt-BR", {
                            weekday: "short",
                            day: "numeric",
                            month: calendarView === "day" ? "long" : "short",
                            timeZone: "UTC",
                          }).format(day)}
                        </span>
                        <IconButton
                          size="xs"
                          label="Novo evento neste dia"
                          icon={<Plus />}
                          onClick={(event) => {
                            event.stopPropagation();
                            setModalState({ mode: "create", date: `${key}T12:00:00` });
                          }}
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        {dayEvents.length === 0 && !(deadlinesByDay.get(key)?.length) ? (
                          <p className="py-8 text-center text-xs text-base-content/40">Nenhum evento</p>
                        ) : (
                          [...dayEvents.map((event) => (
                            <button
                              key={`${event.id}:${event.startAt}`}
                              type="button"
                              className={cn(
                                "rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm p-2 text-left text-xs font-semibold text-white",
                                !canEdit(event) && "cursor-default opacity-85",
                              )}
                              style={{ backgroundColor: colorFor(event) }}
                              onClick={(clickEvent) => {
                                clickEvent.stopPropagation();
                                openEvent(event);
                              }}
                            >
                              <span className="flex items-center gap-1 truncate">
                                {event.icon && <DocIcon value={event.icon} size={13} fallback={null} />}
                                <span className="truncate">{event.title}</span>
                                {Boolean(event.recurrence) && <Repeat size={10} className="shrink-0 opacity-80" aria-label="repete" />}
                                {event.reminderMinutes != null && <Bell size={10} className="shrink-0 opacity-80" aria-label="com lembrete" />}
                              </span>
                              <span className="mt-1 block text-[10px] font-medium opacity-85">{timeLabel(event)}</span>
                            </button>
                          )),
                          ...(deadlinesByDay.get(key) ?? []).map((d) => (
                            <a
                              key={`${d.kind}:${d.id}`}
                              href={d.href}
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1.5 rounded-lg border border-dashed border-base-content/30 p-2 text-xs font-medium text-base-content/75 hover:border-primary hover:text-primary"
                            >
                              <Flag size={12} className="shrink-0" />
                              <span className="min-w-0">
                                <span className="block truncate">{d.title}</span>
                                <span className="block text-[10px] opacity-70">{d.context}</span>
                              </span>
                            </a>
                          ))]
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Legenda e filtros: clique num tipo ou categoria para esconder/mostrar. */}
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2" role="group" aria-label="Filtrar por tipo e categoria">
            <span className="stage-kicker mr-1 text-base-content/40">/ Filtros</span>
            {EVENT_TYPES.map((t) => {
              const off = hidden.includes(`type:${t.value}`);
              return (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={!off}
                  onClick={() => toggleHidden(`type:${t.value}`)}
                  className={cn("flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs transition-opacity hover:bg-base-200", off ? "text-base-content/35 line-through" : "text-base-content/65")}
                >
                  <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: TYPE_COLOR[t.value] }} />
                  {t.label}
                </button>
              );
            })}
            {categories.map((c) => {
              const off = hidden.includes(`cat:${c.id}`);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={!off}
                  onClick={() => toggleHidden(`cat:${c.id}`)}
                  className={cn("flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs hover:bg-base-200", off ? "text-base-content/35 line-through" : "text-base-content/65")}
                >
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}
                </button>
              );
            })}
            <label className="ml-2 flex cursor-pointer items-center gap-1.5 text-xs text-base-content/65">
              <ToolCheckbox size="xs" checked={showDeadlines} onChange={(e) => setShowDeadlines(e.target.checked)} />
              Prazos de tarefas, metas, ciclos e provas
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-base-content/65">
              <ToolCheckbox size="xs" checked={showLeagues} onChange={(e) => storeFlag("robostage:calendar-leagues", e.target.checked)} />
              Eventos das minhas ligas
            </label>
            <span className="text-[11px] text-base-content/45">· Dois cliques num dia criam um evento.</span>
          </div>
        </div>

        {isAgendaOpen && (
          <aside
            id="calendar-agenda"
            className="flex w-full shrink-0 flex-col overflow-hidden rounded-tl-2xl rounded-br-2xl rounded-tr-md rounded-bl-md border border-base-300 bg-base-100 xl:sticky xl:top-6 xl:w-96"
            aria-labelledby="calendar-agenda-title"
          >
            <div className="flex items-start justify-between gap-4 border-b border-base-300 bg-base-200/30 px-5 py-4">
              <div className="min-w-0">
                <p className="stage-kicker text-base-content/45">/ Agenda {agendaDateKey === todayKey ? "de hoje" : "do dia"}</p>
                <h2 id="calendar-agenda-title" className="mt-1 text-lg font-black leading-tight first-letter:uppercase tracking-tight">
                  {new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(
                    new Date(`${agendaDateKey}T12:00:00`),
                  )}
                </h2>
              </div>
              <IconButton label="Fechar agenda" icon={<X />} onClick={() => setIsAgendaOpen(false)} />
            </div>

            <div className="flex max-h-[calc(100vh-13rem)] flex-col gap-2 overflow-y-auto p-4">
              {agendaEvents.length === 0 ? (
                <ToolEmpty
                  icon={<CalendarClock />}
                  title="Nada agendado para este dia"
                  description="Crie um evento com dois cliques na data ou pelo botão abaixo."
                  action={
                    <ToolButton
                      size="xs"
                      icon={<Plus />}
                      onClick={() => setModalState({ mode: "create", date: `${agendaDateKey}T12:00:00` })}
                    >
                      Novo evento
                    </ToolButton>
                  }
                />
              ) : (
                agendaEvents.map((event) => {
                  const editable = canEdit(event);
                  return (
                    <button
                      key={`${event.id}:${event.startAt}`}
                      type="button"
                      className={cn(
                        "relative overflow-hidden rounded-tl-xl rounded-br-xl border border-base-300 p-3 pl-4 text-left transition-colors",
                        editable ? "hover:border-base-content/25 hover:bg-base-200/40" : "cursor-default",
                      )}
                      onClick={() => {
                        if (editable) {
                          setIsAgendaOpen(false);
                          setModalState({ mode: "edit", event: seriesOf(event) });
                        }
                      }}
                    >
                      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: colorFor(event) }} />
                      <div className="flex items-start gap-3">
                        {event.icon && <DocIcon value={event.icon} size={20} fallback={null} className="shrink-0" />}
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-bold">{event.title}</span>
                            {!editable && <Lock size={12} className="shrink-0 text-base-content/40" aria-label="Só leitura" />}
                          </span>
                          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-base-content/55">
                            <span className="inline-flex items-center gap-1">
                              <Clock size={12} />
                              {timeLabel(event)}
                            </span>
                            {event.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={12} />
                                {event.location}
                              </span>
                            )}
                          </span>
                          {event.description && (
                            <span className="mt-2 line-clamp-2 block text-xs text-base-content/65">{event.description}</span>
                          )}
                          {((event.tags?.length ?? 0) > 0 || event.milestone) && (
                            <span className="mt-2 flex flex-wrap items-center gap-1">
                              {event.milestone && <MilestoneChip milestone={event.milestone} size="xs" />}
                              <TagList tags={event.tags ?? []} />
                            </span>
                          )}
                          {event.teamName && (
                            <span className="mt-2 inline-flex">
                              <ToolBadge tone="primary">{event.teamName}</ToolBadge>
                            </span>
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {modalState && (
        <EventModal
          mode={modalState.mode}
          initialDate={modalState.mode === "create" ? modalState.date : undefined}
          event={modalState.mode === "edit" ? modalState.event : undefined}
          onClose={() => setModalState(null)}
          onSaved={() => {
            setModalState(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}


/** Visão "Agenda": lista contínua por dia, eventos e prazos juntos. */
function AgendaList({
  events,
  deadlines,
  colorFor,
  canEdit,
  onOpen,
}: {
  events: CalendarEventClient[];
  deadlines: CalendarDeadline[];
  colorFor: (e: CalendarEventClient) => string;
  canEdit: (e: CalendarEventClient) => boolean;
  onOpen: (e: CalendarEventClient) => void;
}) {
  const todayKey = new Date().toISOString().slice(0, 10);
  type Item = { key: string; at: string; event?: CalendarEventClient; deadline?: CalendarDeadline };
  const items: Item[] = [
    ...events.map((e) => ({ key: `e:${e.id}:${e.startAt}`, at: e.startAt, event: e })),
    ...deadlines.map((d) => ({ key: `d:${d.kind}:${d.id}`, at: d.at, deadline: d })),
  ]
    .filter((i) => i.at.slice(0, 10) >= todayKey)
    .sort((a, b) => a.at.localeCompare(b.at));
  const groups = new Map<string, Item[]>();
  for (const i of items) groups.set(i.at.slice(0, 10), [...(groups.get(i.at.slice(0, 10)) ?? []), i]);
  if (!items.length) {
    return <ToolEmpty icon={<CalendarClock />} title="Nada daqui para a frente neste período" description="Avance o mês ou crie um evento." />;
  }
  return (
    <div className="space-y-4 rounded-tl-2xl rounded-br-2xl rounded-tr-md rounded-bl-md border border-base-300 bg-base-100 p-4">
      {[...groups.entries()].map(([day, list]) => (
        <section key={day} aria-label={day}>
          <h3 className={cn("mb-1.5 text-xs font-bold uppercase tracking-[0.1em]", day === todayKey ? "text-primary" : "text-base-content/50")}>
            {new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${day}T12:00:00`))}
          </h3>
          <ul className="space-y-1">
            {list.map((i) =>
              i.event ? (
                <li key={i.key}>
                  <button
                    type="button"
                    onClick={() => onOpen(i.event!)}
                    className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-base-200", !canEdit(i.event) && "cursor-default")}
                  >
                    <span className="h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: colorFor(i.event) }} />
                    <span className="w-24 shrink-0 text-xs text-base-content/55">{timeLabel(i.event)}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{i.event.title}</span>
                    {Boolean(i.event.recurrence) && <Repeat size={12} className="text-base-content/40" aria-label="repete" />}
                    {i.event.location && <span className="hidden truncate text-xs text-base-content/50 sm:inline">{i.event.location}</span>}
                  </button>
                </li>
              ) : (
                <li key={i.key}>
                  <a href={i.deadline!.href} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-base-200">
                    <span className="h-8 w-1 shrink-0 rounded-full border border-dashed border-base-content/40" />
                    <span className="w-24 shrink-0 text-xs text-base-content/55">Prazo</span>
                    <span className="min-w-0 flex-1 truncate">{i.deadline!.title}</span>
                    <span className="text-xs text-base-content/45">{i.deadline!.context}</span>
                  </a>
                </li>
              ),
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}

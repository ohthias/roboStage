"use client";

import { startTransition, useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Download, List as ListIcon, Plus, Search } from "lucide-react";
import { IconButton, Segmented, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { useToast } from "@robostage/stageui";
import { areShortcutsEnabled } from "@robostage/stageui/core/a11y-prefs";
import { isTyping } from "@robostage/stageui/tool/Shortcuts";
import { cn } from "@robostage/stageui/lib";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import { BRASILIA_TZ, addDays, addMonths, dayKey, daysBetween, formatDay, formatTime, isDayKey, minutesOfDay, monthOf, toField, weekStart } from "@/lib/day";
import { exportCalendar, moveEvent } from "../actions";
import { isStrip, itemsOf, spanOf } from "../lib/layout";
import { storeFlag, storeList, useStoredFlag, useStoredList } from "../lib/use-stored-flag";
import type { CalendarCategory, CalendarDeadline, CalendarEventClient, CalendarViewMode } from "../types";
import { CalendarFilters } from "./calendar-filters";
import { CategoriesDialog, EventDetails, SeriesDialog, type SeriesScope } from "./calendar-dialogs";
import { AgendaList, DayPanel } from "./day-list";
import { EventModal, type EventDraft } from "./event-modal";
import { colorOf } from "./event-parts";
import { MonthGrid } from "./month-grid";
import { TimeGrid } from "./time-grid";

const VIEWS: { value: CalendarViewMode; label: string; icon: React.ReactNode; key: string }[] = [
  { value: "month", label: "Mês", icon: <CalendarDays />, key: "m" },
  { value: "week", label: "Semana", icon: <CalendarRange />, key: "s" },
  { value: "day", label: "Dia", icon: <CalendarClock />, key: "d" },
  { value: "agenda", label: "Lista", icon: <ListIcon />, key: "l" },
];
const HIDDEN = "robostage:calendar-hidden";
const LEAGUES = "robostage:calendar-leagues";
const NO_DEADLINES = "robostage:calendar-no-deadlines";

type Modal = { mode: "create"; draft: EventDraft } | { mode: "edit"; event: CalendarEventClient } | { mode: "read"; event: CalendarEventClient };
type Move = { event: CalendarEventClient; startAt: string; endAt: string | null; allDay: boolean };

/** Hoje, a próxima hora cheia; em outro dia, o começo da tarde. */
function newDraft(day: string, now: Date, time?: string): EventDraft {
  const hour = day === dayKey(now) ? Math.min(23, Math.floor(minutesOfDay(now) / 60) + 1) : 14;
  return { startAt: `${day}T${time ?? `${String(hour).padStart(2, "0")}:00`}`, allDay: false };
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const isMove = (e: CalendarEventClient, m: Move) => e.id === m.event.id && e.startAt === m.event.startAt;

export function CalendarView({
  anchor,
  gridStart,
  events: saved,
  now: serverNow,
  teams,
  selectedTeamIds,
  activeTeamId,
  deadlines,
  leagueEvents,
  categories,
  tags,
  milestones,
}: {
  /** Dia que o servidor abriu (AAAA-MM-DD). */
  anchor: string;
  /** Domingo do primeiro quadrado carregado; são 42 dias. */
  gridStart: string;
  events: CalendarEventClient[];
  now: string;
  teams: { id: string; name: string }[];
  selectedTeamIds: string[];
  activeTeamId: string | null;
  deadlines: CalendarDeadline[];
  /** Eventos do NECTA das ligas da pessoa: só leitura, ligados por ela. */
  leagueEvents: CalendarDeadline[];
  categories: CalendarCategory[];
  tags: TagDTO[];
  milestones: MilestoneDTO[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  const { toast } = useToast();
  const [loading, startNav] = useTransition();
  const [events, applyMove] = useOptimistic(saved, (list, m: Move) => list.map((e) => (isMove(e, m) ? { ...e, startAt: m.startAt, endAt: m.endAt, allDay: m.allDay } : e)));

  // O relógio começa com a hora do servidor, para a primeira pintura ser igual nos dois lados.
  const [now, setNow] = useState(() => new Date(serverNow));
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  const today = dayKey(now);

  const view = VIEWS.find((v) => v.value === params.get("view"))?.value ?? "month";
  const asked = params.get("date");
  const date = isDayKey(asked) ? asked : anchor;
  const month = monthOf(date);
  const tag = tags.find((t) => t.id === params.get("tag")) ?? null;
  const milestone = milestones.find((m) => m.id === params.get("meta")) ?? null;

  const find = (id: string | null): Modal | null => {
    const event = id && (events.find((e) => e.id === id && spanOf(e).from <= date && spanOf(e).to >= date) ?? events.find((e) => e.id === id));
    return event ? { mode: canEdit(event) ? "edit" : "read", event } : null;
  };
  /** Evento de outra equipe (não a ativa) só é visto, não editado. */
  const canEdit = (event: CalendarEventClient) => !event.teamId || event.teamId === activeTeamId;

  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(isDayKey(asked) ? asked : null);
  const [modal, setModal] = useState<Modal | null>(() => find(params.get("evento")));
  const [seen, setSeen] = useState(params.get("evento"));
  // Aviso ou busca apontou para um evento com o calendário já aberto.
  if (params.get("evento") !== seen) {
    setSeen(params.get("evento"));
    const next = find(params.get("evento"));
    if (next) setModal(next);
  }
  // "Criar → Novo evento" chega com ?novo=1.
  const [asking, setAsking] = useState(false);
  if ((params.get("novo") === "1") !== asking) {
    setAsking(!asking);
    if (!asking) setModal({ mode: "create", draft: newDraft(today, now) });
  }
  const [editingCategories, setEditingCategories] = useState(false);
  const [pendingMove, setPendingMove] = useState<Move | null>(null);

  /** Vista, dia e filtros ficam no endereço: recarregar, voltar e compartilhar abrem o mesmo lugar. */
  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    next.delete("month");
    next.delete("evento");
    next.delete("novo");
    next.set("date", date);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const url = `/dashboard/calendar${next.size ? `?${next}` : ""}`;
    const target = next.get("date") ?? date;
    // Mesmo mês e mesmas equipes: já está tudo carregado, não precisa do servidor.
    if (monthOf(target) === monthOf(addDays(gridStart, 14)) && !("teams" in patch)) window.history.pushState(null, "", url);
    else startNav(() => router.push(url));
  };
  const openDay = (day: string) => {
    setSelected(day);
    go({ date: day });
  };
  const goToday = () => {
    setSelected(null);
    go({ date: today });
  };
  const step = (n: 1 | -1) => {
    const next = view === "week" ? addDays(date, 7 * n) : view === "day" ? addDays(date, n) : addMonths(`${month}-01`, n);
    setSelected(null);
    go({ date: next });
  };

  /* ------------------------------------------------------------- filtros */
  const hidden = useStoredList(HIDDEN);
  const showDeadlines = !useStoredFlag(NO_DEADLINES);
  const showLeagues = useStoredFlag(LEAGUES);
  const items = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    const has = (...text: (string | null | undefined)[]) => {
      const all = plain(text.filter(Boolean).join(" "));
      return words.every((w) => all.includes(w));
    };
    return itemsOf(
      events.filter(
        (e) =>
          !hidden.includes(`type:${e.type}`) &&
          !(e.categoryId && hidden.includes(`cat:${e.categoryId}`)) &&
          (!tag || e.tags?.some((t) => t.id === tag.id)) &&
          (!milestone || e.milestone?.id === milestone.id) &&
          has(e.title, e.location, e.description, e.teamName, ...(e.tags ?? []).map((t) => t.name)),
      ),
      [...(showDeadlines ? deadlines : []), ...(showLeagues ? leagueEvents : [])].filter(
        (d) => (!tag || d.tagIds?.includes(tag.id)) && (!milestone || d.milestoneId === milestone.id) && has(d.title, d.context),
      ),
    );
  }, [events, deadlines, leagueEvents, hidden, showDeadlines, showLeagues, tag, milestone, query]);
  const known = hidden.filter((k) => k.startsWith("type:") || categories.some((c) => k === `cat:${c.id}`));
  const filters = known.length + Number(!!tag) + Number(!!milestone) + Number(!showDeadlines);
  const clear = () => {
    storeList(HIDDEN, []);
    storeFlag(NO_DEADLINES, false);
    setQuery("");
    go({ tag: null, meta: null });
  };

  /* --------------------------------------------------------------- ações */
  const create = (day?: string, time?: string) => {
    const at = day ?? (view === "month" ? (selected ?? (month === monthOf(today) ? today : `${month}-01`)) : date);
    setModal({ mode: "create", draft: newDraft(at, now, time) });
  };
  const open = (event: CalendarEventClient) => setModal({ mode: canEdit(event) ? "edit" : "read", event });
  const close = () => {
    setModal(null);
    if (params.get("evento") || params.get("novo")) go({});
  };

  const runMove = (move: Move, scope?: SeriesScope) => {
    setPendingMove(null);
    startTransition(async () => {
      applyMove(move);
      const r = await moveEvent(move.event.id, toField(move.startAt, move.allDay), { allDay: move.allDay, occurrence: scope && move.event.startAt, scope }).catch(() => null);
      if (!r?.ok) {
        toast({ type: "error", title: r?.error ?? "Sem conexão. O evento voltou para onde estava." });
        return;
      }
      const day = formatDay(spanOf(move).from, { weekday: "long", day: "numeric", month: "long" });
      const back = !scope && move.allDay === move.event.allDay;
      toast({
        type: "success",
        title: `“${move.event.title}” agora é ${day}${move.allDay ? "" : `, ${formatTime(move.startAt)}`}.`,
        action: back
          ? {
              label: "Desfazer",
              onClick: () => runMove({ event: { ...move.event, startAt: move.startAt, endAt: move.endAt }, startAt: move.event.startAt, endAt: move.event.endAt, allDay: move.allDay }),
            }
          : undefined,
      });
      startTransition(() => router.refresh());
    });
  };
  const requestMove = (event: CalendarEventClient, startAt: Date, allDay: boolean) => {
    if (startAt.toISOString() === event.startAt && allDay === event.allDay) return;
    const length = event.endAt && allDay === event.allDay ? new Date(event.endAt).getTime() - new Date(event.startAt).getTime() : null;
    const move: Move = { event, startAt: startAt.toISOString(), endAt: length === null ? null : new Date(startAt.getTime() + length).toISOString(), allDay };
    if (event.recurrence) setPendingMove(move);
    else runMove(move);
  };

  const download = async () => {
    const r = await exportCalendar().catch(() => null);
    if (!r?.ok) return toast({ type: "error", title: r?.error ?? "Sem conexão. Tente de novo." });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([r.data], { type: "text/calendar" }));
    a.download = "calendario-robostage.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTyping(e.target) || !areShortcutsEnabled()) return;
      if (document.querySelector('[role="dialog"],dialog[open]')) return;
      const k = e.key.toLowerCase();
      const v = VIEWS.find((x) => x.key === k);
      if (v) go({ view: v.value === "month" ? null : v.value });
      else if (k === "t") goToday();
      else if (k === "n") create();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handlers = { colorFor: (e: CalendarEventClient) => colorOf(e, categories), canEdit, onOpen: open };
  const week = weekStart(date);
  const label =
    view === "week"
      ? `${monthOf(week) === monthOf(addDays(week, 6)) ? Number(week.slice(8)) : formatDay(week, { day: "numeric", month: "short" }).replace(".", "")} a ${formatDay(addDays(week, 6), { day: "numeric", month: "long", year: "numeric" })}`
      : view === "day"
        ? formatDay(date, { weekday: "long", day: "numeric", month: "long" })
        : formatDay(date, { month: "long", year: "numeric" });
  const unit = { month: "mês", agenda: "mês", week: "semana", day: "dia" }[view];
  const elsewhere = useElsewhere();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-1 max-sm:w-full">
          <IconButton label={`Voltar um ${unit}`.replace("um semana", "uma semana")} icon={<ChevronLeft />} onClick={() => step(-1)} />
          <IconButton label={`Avançar um ${unit}`.replace("um semana", "uma semana")} icon={<ChevronRight />} onClick={() => step(1)} />
          <h2 aria-live="polite" className={cn("min-w-0 px-1.5 text-xl font-black leading-tight tracking-tight first-letter:uppercase", loading && "opacity-60")}>
            {label}
          </h2>
          <ToolButton size="sm" className="ml-1 max-sm:ml-auto" onClick={goToday}>
            Hoje
          </ToolButton>
        </div>
        <Segmented<CalendarViewMode> label="Visualização" value={view} onChange={(v) => go({ view: v === "month" ? null : v })} options={VIEWS} />
        <ToolButton variant="primary" icon={<Plus />} className="ml-auto" onClick={() => create()}>
          Novo evento
        </ToolButton>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ToolInput icon={<Search />} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar neste período" aria-label="Buscar neste período" className="w-full sm:w-56" />
        <CalendarFilters
          count={filters}
          hidden={hidden}
          onToggle={(k) => storeList(HIDDEN, hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k])}
          categories={categories}
          onEditCategories={() => setEditingCategories(true)}
          tags={tags}
          tag={tag?.id ?? null}
          onTag={(id) => go({ tag: id })}
          milestones={milestones}
          milestone={milestone?.id ?? null}
          onMilestone={(id) => go({ meta: id })}
          deadlines={showDeadlines}
          onDeadlines={(on) => storeFlag(NO_DEADLINES, !on)}
          leagues={showLeagues}
          onLeagues={(on) => storeFlag(LEAGUES, on)}
          teams={teams}
          selectedTeams={selectedTeamIds}
          onTeam={(id) => go({ teams: (selectedTeamIds.includes(id) ? selectedTeamIds.filter((t) => t !== id) : [...selectedTeamIds, id]).join(",") || null })}
        />
        {(filters > 0 || query) && (
          <>
            <ToolButton size="sm" variant="ghost" onClick={clear}>
              Mostrar tudo
            </ToolButton>
            <p className="text-[13px] text-base-content/80">{[tag && `Tag ${tag.name}`, milestone && `meta ${milestone.name}`, known.length > 0 && `${known.length} ${known.length === 1 ? "tipo escondido" : "tipos escondidos"}`, !showDeadlines && "sem prazos"].filter(Boolean).join(", ")}</p>
          </>
        )}
        <ToolButton size="sm" variant="ghost" icon={<Download />} className="ml-auto" onClick={download} title="Para o Google Agenda, Outlook ou Apple">
          Baixar .ics
        </ToolButton>
      </div>

      <div className={cn("flex flex-col items-stretch gap-5 lg:flex-row lg:items-start", loading && "opacity-70 transition-opacity")} aria-busy={loading}>
        <div className="min-w-0 flex-1">
          {view === "agenda" ? (
            <AgendaList {...handlers} items={items} from={`${month}-01`} to={addDays(addMonths(`${month}-01`, 1), -1)} today={today} onCreate={() => create()} />
          ) : view === "month" ? (
            <MonthGrid
              {...handlers}
              first={weekStart(`${month}-01`)}
              month={month}
              items={items}
              today={today}
              selected={selected}
              onSelect={(day) => (monthOf(day) === month ? setSelected(day) : openDay(day))}
              onCreate={(day) => create(day)}
              onLeave={openDay}
              onMove={(event, days) => requestMove(event, new Date(new Date(event.startAt).getTime() + days * 86_400_000), event.allDay)}
            />
          ) : (
            <TimeGrid
              {...handlers}
              first={view === "week" ? week : date}
              days={view === "week" ? 7 : 1}
              items={items}
              now={now}
              today={today}
              onCreate={create}
              onOpenDay={(day) => go({ date: day, view: "day" })}
              onMoveTo={(event, day, time) => {
                // Hora só muda para quem já tem hora: soltar na grade marca, soltar na faixa vira dia inteiro.
                if (time) requestMove(event, new Date(`${day}T${time}:00-03:00`), false);
                else if (isStrip(event) && !event.allDay) requestMove(event, new Date(new Date(event.startAt).getTime() + daysBetween(spanOf(event).from, day) * 86_400_000), false);
                else requestMove(event, new Date(`${day}T00:00:00Z`), true);
              }}
            />
          )}
        </div>
        {view === "month" && (
          <DayPanel {...handlers} className={selected ? undefined : "sm:hidden"} day={selected ?? (month === monthOf(today) ? today : `${month}-01`)} today={today} items={items} onCreate={() => create(selected ?? undefined)} onClose={() => setSelected(null)} />
        )}
      </div>

      <p className="text-[13px] text-base-content/75">
        {elsewhere && "Os horários são de Brasília. "}
        Arraste um evento para mudar a data. Atalhos: <kbd className="font-sans font-semibold">N</kbd> cria, <kbd className="font-sans font-semibold">T</kbd> volta para hoje, <kbd className="font-sans font-semibold">M</kbd>, <kbd className="font-sans font-semibold">S</kbd>, <kbd className="font-sans font-semibold">D</kbd> e <kbd className="font-sans font-semibold">L</kbd> trocam a visualização.
      </p>

      {modal?.mode === "read" ? (
        <EventDetails event={modal.event} onClose={close} />
      ) : (
        modal && (
          <EventModal
            key={modal.mode === "edit" ? `${modal.event.id}:${modal.event.startAt}` : `novo:${modal.draft.startAt}:${modal.draft.title ?? ""}`}
            mode={modal.mode}
            event={modal.mode === "edit" ? modal.event : undefined}
            draft={modal.mode === "create" ? modal.draft : undefined}
            categories={categories}
            onEditCategories={() => setEditingCategories(true)}
            onDuplicate={(draft) => setModal({ mode: "create", draft })}
            onClose={close}
            onSaved={(day) => {
              close();
              // Salvou em outro mês: leva até lá, para não parecer que sumiu.
              if (day && monthOf(day) !== month) openDay(day);
              else router.refresh();
            }}
          />
        )
      )}
      {editingCategories && <CategoriesDialog categories={categories} onClose={() => setEditingCategories(false)} onChanged={() => router.refresh()} />}
      {pendingMove && <SeriesDialog verb="Mudar" day={spanOf(pendingMove.event).from} onPick={(scope) => runMove(pendingMove, scope)} onClose={() => setPendingMove(null)} />}
    </div>
  );
}

/** O aparelho está em outro fuso? Só se sabe no navegador. */
function useElsewhere() {
  const [elsewhere, setElsewhere] = useState(false);
  useEffect(() => {
    const here = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const id = setTimeout(() => setElsewhere(here !== new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: BRASILIA_TZ })));
    return () => clearTimeout(id);
  }, []);
  return elsewhere;
}

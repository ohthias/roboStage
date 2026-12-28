import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlarmClock,
  Activity,
  ArrowRight,
  CalendarDays,
  FileText,
  Flag,
  FlaskConical,
  FolderKanban,
  Gauge,
  History,
  Lightbulb,
  ListTodo,
  Pin,
  Sparkles,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { ActivityItem } from "@/features/stagebook/team/components/activity-item";
import type { PersonaType } from "@/features/stagebook/lib/persona";
import { RESOURCE_LABEL } from "../../shared/resources";
import { ResourceIcon } from "../../shared/components/resource-icon";
import { EmptyHint, ItemRow, relativeDay, timeOf } from "../../shared/components/ui";
import { QuickCreateGrid } from "../../shared/components/quick-create";
import { MODALITY_LABEL, STATUS_META } from "../../projects/lib/project-core";
import { splitByZone, type WidgetId } from "../lib/widgets";
import type { AgendaItem, BancadaData, BancadaTask } from "../lib/bancada.server";
import "./bancada.css";
import { ToolProgress, toolButton, ToolTag } from "@/components/kit";
import { BoardPreview } from "@/features/thinklab/components/BoardPreview";
import { cn } from "@robostage/stageui/lib";

/* ------------------------------------------------------------------ */
/*  Peças da bancada                                                   */
/* ------------------------------------------------------------------ */

const PRIORITY_DOT: Record<string, string> = { urgente: "bg-error", alta: "bg-warning", media: "bg-info/70", baixa: "bg-base-content/25" };

const anchor = (id: WidgetId) => `gaveta-${id}`;

/**
 * Gaveta: a caixa de cada widget. Etiqueta numerada (a posição na bancada),
 * título black, contador e o atalho para a ferramenta.
 */
function Drawer({
  id,
  n,
  title,
  Icon,
  count,
  countTone = "neutral",
  href,
  hrefLabel = "Abrir",
  children,
  surface = "plain",
}: {
  id: WidgetId;
  n: number;
  title: string;
  Icon: LucideIcon;
  count?: number;
  countTone?: "neutral" | "error";
  href?: string;
  hrefLabel?: string;
  children: ReactNode;
  surface?: "plain" | "pegboard";
}) {
  return (
    <section
      id={anchor(id)}
      aria-labelledby={`${anchor(id)}-title`}
      className="bench-drawer stage-paper flex h-full min-w-0 scroll-mt-20 flex-col overflow-hidden border border-base-300 bg-base-100"
    >
      <header className="flex items-center gap-2 border-b border-dashed border-base-300 px-4 py-2.5 sm:px-5">
        <span className="bench-label shrink-0" aria-hidden="true">
          Nº {String(n).padStart(2, "0")}
        </span>
        <Icon size={15} className="ml-1 shrink-0 text-[#D96936]" strokeWidth={2.3} aria-hidden="true" />
        <h2 id={`${anchor(id)}-title`} className="min-w-0 flex-1 truncate text-sm font-black tracking-tight">
          {title}
        </h2>
        {count !== undefined && count > 0 && (
          <span
            className={`stage-label rounded-sm px-1.5 py-0.5 ${countTone === "error" ? "bg-error text-error-content" : "bg-base-200 text-base-content/60"}`}
          >
            {count}
          </span>
        )}
        {href && (
          <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-base-content/50 hover:text-primary">
            {hrefLabel} <ArrowRight size={12} />
          </Link>
        )}
      </header>
      <div className={`min-w-0 flex-1 p-4 sm:p-5 ${surface === "pegboard" ? "bench-pegboard" : ""}`}>{children}</div>
    </section>
  );
}

/** Cabeçalho de grupo dentro de uma gaveta ("Atrasadas", "Hoje"…). */
function GroupLabel({ children, tone = "muted", count }: { children: ReactNode; tone?: "muted" | "error" | "primary"; count?: number }) {
  const color = tone === "error" ? "text-error" : tone === "primary" ? "text-primary" : "text-base-content/45";
  return (
    <p className={`stage-label mb-1 flex items-center gap-2 px-2 ${color}`}>
      {children}
      {count !== undefined && <span className="text-base-content/35">· {count}</span>}
      <span aria-hidden="true" className="h-px flex-1 bg-current opacity-20" />
    </p>
  );
}

/* ------------------------------------------------------------------ */
/*  Datas                                                              */
/* ------------------------------------------------------------------ */

/** Relógio isolado: o lint (`react-hooks/purity`) barra `Date.now()` direto no render. */
function nowMs() {
  return new Date().getTime();
}

function dayStart(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const daysFromToday = (iso: string, now = nowMs()) => Math.round((dayStart(new Date(iso).getTime()) - dayStart(now)) / 86_400_000);

type TaskBucket = "atrasadas" | "hoje" | "semana" | "depois" | "sem-prazo";

const BUCKETS: { id: TaskBucket; label: string; tone: "muted" | "error" | "primary" }[] = [
  { id: "atrasadas", label: "Atrasadas", tone: "error" },
  { id: "hoje", label: "Para hoje", tone: "primary" },
  { id: "semana", label: "Próximos 7 dias", tone: "muted" },
  { id: "depois", label: "Depois", tone: "muted" },
  { id: "sem-prazo", label: "Sem prazo", tone: "muted" },
];

export function taskBucket(task: Pick<BancadaTask, "dueAt" | "overdue">, now = nowMs()): TaskBucket {
  if (!task.dueAt) return "sem-prazo";
  if (task.overdue) return "atrasadas";
  const d = daysFromToday(task.dueAt, now);
  if (d <= 0) return "hoje";
  if (d <= 7) return "semana";
  return "depois";
}

/* ------------------------------------------------------------------ */
/*  Turno: o resumo do dia no cabeçalho                                */
/* ------------------------------------------------------------------ */

function Meter({ value, max = 10, className }: { value: number; max?: number; className: string }) {
  const on = Math.min(10, Math.round((Math.min(value, max) / max) * 10));
  return (
    <span className={`bench-meter mt-2 ${className}`} aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} data-on={i < on ? "" : undefined} />
      ))}
    </span>
  );
}

/**
 * Turno: quatro medidores com o que importa agora (atrasado, hoje, próximos
 * dias e o ritmo de testes da semana). Cada um leva à gaveta correspondente.
 * Um medidor só aparece se a gaveta de origem estiver visível.
 */
export function ShiftBar({ data }: { data: BancadaData }) {
  const now = nowMs();
  const overdue = (data.attention ?? []).filter((a) => !a.context?.startsWith("Revisão")).length;
  const reviews = (data.attention ?? []).length - overdue;
  const tasksToday = (data.tasks ?? []).filter((t) => taskBucket(t, now) === "hoje").length;
  const eventsToday = (data.agenda ?? []).filter((a) => daysFromToday(a.at, now) === 0).length;

  const gauges: { key: string; href: string; label: string; value: number; status: string; tone: string; filled?: boolean }[] = [];
  if (data.attention) {
    gauges.push({
      key: "atrasado",
      href: `#${anchor("attention")}`,
      label: "Atrasado",
      value: overdue,
      status: overdue ? (reviews ? `${reviews} ${reviews === 1 ? "revisão esperando" : "revisões esperando"}` : "resolva primeiro") : reviews ? `${reviews} ${reviews === 1 ? "revisão esperando" : "revisões esperando"}` : "tudo em dia",
      tone: overdue ? "text-error" : "text-success",
      filled: overdue > 0,
    });
  }
  if (data.tasks || data.agenda) {
    gauges.push({
      key: "hoje",
      href: `#${anchor(data.tasks ? "tasks" : "agenda")}`,
      label: "Para hoje",
      value: tasksToday + eventsToday,
      status: [tasksToday && `${tasksToday} ${tasksToday === 1 ? "tarefa" : "tarefas"}`, eventsToday && `${eventsToday} ${eventsToday === 1 ? "evento" : "eventos"}`].filter(Boolean).join(" · ") || "dia livre",
      tone: "text-primary",
    });
  }
  if (data.agenda) {
    gauges.push({
      key: "proximos",
      href: `#${anchor("agenda")}`,
      label: "Próximos 14 dias",
      value: data.agenda.length,
      status: data.agenda[0] ? `próximo: ${relativeDay(data.agenda[0].at)}` : "agenda vazia",
      tone: "text-info",
    });
  }
  if (data.indicators) {
    gauges.push({
      key: "ritmo",
      href: `#${anchor("indicators")}`,
      ...(data.indicators.executions === null
        ? { label: "Tarefas concluídas na semana", value: data.indicators.cardsDone, status: `${data.indicators.docsEdited} ${data.indicators.docsEdited === 1 ? "página editada" : "páginas editadas"}` }
        : {
            label: "Execuções na semana",
            value: data.indicators.executions,
            status: `${data.indicators.cardsDone} ${data.indicators.cardsDone === 1 ? "tarefa concluída" : "tarefas concluídas"}`,
          }),
      tone: "text-secondary",
    });
  }
  if (!gauges.length) return null;

  return (
    <nav aria-label="Turno de hoje" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {gauges.map((g) => (
        <a
          key={g.key}
          href={g.href}
          className={`group rounded-tl-xl rounded-br-xl border px-4 py-3 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:hover:translate-y-0 ${
            g.filled ? "stage-noise stage-shadow border-transparent bg-error text-error-content" : "border-base-300 bg-base-100"
          }`}
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-3xl font-black leading-none tracking-tight">{g.value}</span>
            <ArrowRight size={14} className="opacity-0 transition-opacity group-hover:opacity-60" aria-hidden="true" />
          </span>
          <span className="stage-label mt-1 block opacity-75">{g.label}</span>
          <Meter value={g.value} className={g.filled ? "text-error-content" : g.tone} />
          <span className={`mt-1.5 block truncate text-xs ${g.filled ? "opacity-90" : "text-base-content/55"}`}>{g.status}</span>
        </a>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/*  Gavetas                                                            */
/* ------------------------------------------------------------------ */

type DrawerProps = { data: BancadaData; n: number; team: boolean; persona: PersonaType | null };

function ContinueDrawer({ data, n }: DrawerProps) {
  const items = data.continue ?? [];
  return (
    <Drawer id="continue" n={n} title="Continue de onde parou" Icon={History} count={items.length}>
      {items.length === 0 ? (
        <EmptyHint>
          Os últimos projetos, páginas, quadros e testes que você abrir neste espaço ficam aqui na bancada, de qualquer ferramenta.
        </EmptyHint>
      ) : (
        <ul className="-mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-4">
          {items.map((item, i) => (
            <li key={`${item.kind}:${item.id}`} className="w-60 shrink-0 snap-start sm:w-auto">
              <Link
                href={item.href}
                className="group relative flex h-full items-center gap-3 overflow-hidden rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 py-2.5 pl-4 pr-3 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-[#D96936]/50 motion-reduce:hover:translate-y-0"
              >
                {/* O primeiro é "o que está na bancada agora". */}
                <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${i === 0 ? "bg-[#D96936]" : "bg-base-300"}`} />
                <ResourceIcon kind={item.kind} emoji={item.icon} size="size-9" iconSize={16} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold group-hover:text-primary">{item.title}</span>
                  <span className="block truncate text-xs text-base-content/50">
                    {RESOURCE_LABEL[item.kind]} · {relativeDay(item.visitedAt)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}

function QuickDrawer({ n, persona }: DrawerProps) {
  return (
    <Drawer id="quick" n={n} title="Painel de ferramentas" Icon={Wrench} surface="pegboard">
      <p className="sr-only">Cada ferramenta cria um item novo no espaço ativo e abre em seguida.</p>
      <QuickCreateGrid persona={persona} variant="pegboard" />
    </Drawer>
  );
}

function AttentionDrawer({ data, n }: DrawerProps) {
  const items = data.attention ?? [];
  const reviews = items.filter((e) => e.context?.startsWith("Revisão"));
  const late = items.filter((e) => !e.context?.startsWith("Revisão"));
  return (
    <Drawer id="attention" n={n} title="Precisa de atenção" Icon={AlarmClock} count={items.length} countTone={late.length ? "error" : "neutral"}>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 rounded-tl-xl rounded-br-xl bg-success/10 px-3 py-3 text-sm text-success">
          <Sparkles size={14} /> Nada atrasado e nenhuma revisão esperando você.
        </p>
      ) : (
        <ul className="space-y-3">
          {[
            { label: "Atrasado", tone: "error" as const, items: late, trailing: (e: AgendaItem) => <span className="font-semibold text-error">{relativeDay(e.at)}</span> },
            { label: "Revisões", tone: "muted" as const, items: reviews, trailing: () => <span className="text-secondary">revisar</span> },
          ]
            .filter((g) => g.items.length)
            .map((g) => (
              <li key={g.label} className="list-none">
                <GroupLabel tone={g.tone} count={g.items.length}>
                  {g.label}
                </GroupLabel>
                <ul className="space-y-0.5">
                  {g.items.map((e) => (
                    <ItemRow
                      key={`${e.kind}:${e.id}`}
                      href={e.href}
                      leading={<ResourceIcon kind={e.kind} />}
                      title={e.title}
                      context={e.context}
                      trailing={g.trailing(e)}
                    />
                  ))}
                </ul>
              </li>
            ))}
        </ul>
      )}
    </Drawer>
  );
}

function TasksDrawer({ data, n, team }: DrawerProps) {
  const items = data.tasks ?? [];
  const now = nowMs();
  const groups = BUCKETS.map((b) => ({ ...b, items: items.filter((t) => taskBucket(t, now) === b.id) })).filter((g) => g.items.length);
  const late = groups.find((g) => g.id === "atrasadas")?.items.length ?? 0;
  return (
    <Drawer id="tasks" n={n} title="Minhas tarefas" Icon={ListTodo} count={items.length} countTone={late ? "error" : "neutral"} href="/dashboard/engrena/tarefas" hrefLabel="Todas">
      {items.length === 0 ? (
        <EmptyHint
          action={
            <Link href="/dashboard/kanban" className={toolButton({ size: "xs" })}>
              Abrir o Kanban
            </Link>
          }
        >
          {team ? "Nenhum cartão aberto atribuído a você nesta equipe." : "Nenhum cartão aberto nos seus quadros."}
        </EmptyHint>
      ) : (
        <ul className="space-y-3">
          {groups.map((g) => (
            <li key={g.id} className="list-none">
              <GroupLabel tone={g.tone} count={g.items.length}>
                {g.label}
              </GroupLabel>
              <ul className="space-y-0.5">
                {g.items.map((t) => (
                  <ItemRow
                    key={t.id}
                    href={t.href}
                    leading={
                      <span className="relative">
                        <ResourceIcon kind="card" />
                        <span
                          aria-hidden="true"
                          className={`absolute -right-0.5 -top-0.5 size-2 rounded-full ring-2 ring-base-100 ${PRIORITY_DOT[t.priority] ?? "bg-base-content/25"}`}
                        />
                      </span>
                    }
                    title={t.title}
                    context={`${t.boardName} · ${t.columnName}${t.priority === "urgente" || t.priority === "alta" ? ` · prioridade ${t.priority}` : ""}`}
                    trailing={t.dueAt ? <span className={t.overdue ? "font-semibold text-error" : ""}>{relativeDay(t.dueAt)}</span> : null}
                  />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}

function AgendaDrawer({ data, n }: DrawerProps) {
  const items = data.agenda ?? [];
  const days = new Map<string, AgendaItem[]>();
  for (const e of items) {
    const label = relativeDay(e.at);
    days.set(label, [...(days.get(label) ?? []), e]);
  }
  return (
    <Drawer id="agenda" n={n} title="Próximos 14 dias" Icon={CalendarDays} count={items.length} href="/dashboard/calendar" hrefLabel="Calendário">
      {items.length === 0 ? (
        <EmptyHint
          action={
            <Link href="/dashboard/calendar" className={toolButton({ size: "xs" })}>
              Marcar um evento
            </Link>
          }
        >
          Nada nos próximos 14 dias: nem eventos do calendário, nem prazos de tarefas ou metas.
        </EmptyHint>
      ) : (
        <ol className="relative space-y-3 border-l border-dashed border-base-300 pl-4">
          {[...days.entries()].map(([label, events]) => (
            <li key={label}>
              <span aria-hidden="true" className={`absolute -left-[5px] mt-1 size-2.5 rounded-full border-2 border-base-100 ${label === "hoje" ? "bg-primary" : "bg-base-300"}`} />
              <p className={`stage-label ${label === "hoje" ? "text-primary" : "text-base-content/45"}`}>{label}</p>
              <ul className="mt-1 space-y-0.5">
                {events.map((e) => (
                  <ItemRow
                    key={`${e.kind}:${e.id}`}
                    href={e.href}
                    leading={<ResourceIcon kind={e.kind} />}
                    title={e.title}
                    context={e.context}
                    trailing={e.allDay ? "dia todo" : timeOf(e.at)}
                  />
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </Drawer>
  );
}

function ProjectsDrawer({ data, n }: DrawerProps) {
  const items = data.projects ?? [];
  return (
    <Drawer id="projects" n={n} title="Projetos ativos" Icon={FolderKanban} count={items.length} href="/dashboard/engrena/projetos" hrefLabel="Projetos">
      {items.length === 0 ? (
        <EmptyHint
          action={
            <Link href="/dashboard/engrena/projetos?novo=1" className={toolButton({ size: "xs" })}>
              Criar um projeto
            </Link>
          }
        >
          Um projeto junta páginas, quadros, testes e eventos de uma mesma iniciativa sem copiar nada.
        </EmptyHint>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {items.map((p) => {
            const done = p.objectives.filter((o) => o.done).length;
            const pct = p.objectives.length ? Math.round((done / p.objectives.length) * 100) : null;
            return (
              <li key={p.id}>
                <Link
                  href={`/dashboard/engrena/projetos/${p.id}`}
                  className="group flex h-full flex-col gap-2 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-[#D96936]/45 motion-reduce:hover:translate-y-0"
                >
                  <span className="flex items-center gap-2.5">
                    <ResourceIcon kind="project" emoji={p.icon} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold group-hover:text-primary">{p.name}</span>
                      <span className="block truncate text-xs text-base-content/50">
                        {[MODALITY_LABEL[p.modality], p.season, `${p.total} ${p.total === 1 ? "recurso" : "recursos"}`].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <ToolTag tone={STATUS_META[p.status].tone} className="h-4 px-1 text-[10px] shrink-0">{STATUS_META[p.status].label}</ToolTag>
                  </span>
                  {pct !== null && (
                    <span className="flex items-center gap-2">
                      <ToolProgress tone="success" className="h-1.5 flex-1" value={pct} max={100} aria-label={`${p.name}: ${done} de ${p.objectives.length} objetivos`} />
                      <span className="text-[11px] text-base-content/50">
                        {done}/{p.objectives.length}
                      </span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}

function GoalsDrawer({ data, n }: DrawerProps) {
  const items = data.goals ?? [];
  return (
    <Drawer id="goals" n={n} title="Metas em andamento" Icon={Flag} count={items.length} href="/dashboard/labels" hrefLabel="Metas">
      {(data.cycles ?? []).map((c) => (
        <Link
          key={c.id}
          href={`/dashboard/engrena/ciclos/${c.id}`}
          className="mb-3 block rounded-tl-xl rounded-br-xl border border-info/30 bg-info/10 px-3 py-2 text-sm hover:bg-info/15"
        >
          <span className="stage-label text-info">Ciclo atual</span>
          <span className="block font-bold">{c.name}</span>
          <span className="block text-xs text-base-content/55">
            até {new Date(`${c.endsOn}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
            {c.total ? ` · ${c.done}/${c.total} tarefas` : ""}
          </span>
        </Link>
      ))}
      {items.length === 0 ? (
        <EmptyHint>Nenhuma meta aberta. Metas com critérios mostram o progresso aqui.</EmptyHint>
      ) : (
        <ul className="space-y-3">
          {items.map((g) => {
            const pct = g.total ? Math.round((g.done / g.total) * 100) : null;
            return (
              <li key={g.id}>
                <Link href="/dashboard/labels" className="group block">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="size-2.5 shrink-0 rotate-45 rounded-[2px]" style={{ background: g.color ?? "#82927D" }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-semibold group-hover:text-primary">{g.name}</span>
                    {g.dueAt && <span className={`text-xs ${g.overdue ? "font-semibold text-error" : "text-base-content/45"}`}>{relativeDay(g.dueAt)}</span>}
                  </div>
                  {pct !== null ? (
                    <div className="mt-1.5 flex items-center gap-2">
                      <ToolProgress tone="success" className="h-1.5 flex-1" value={pct} max={100} aria-label={`${g.name}: ${pct}%`} />
                      <span className="w-16 text-right text-[11px] text-base-content/50">
                        {g.done}/{g.total} critérios
                      </span>
                    </div>
                  ) : (
                    <p className="mt-1 text-[11px] text-base-content/45">Sem critérios definidos</p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}

function IndicatorsDrawer({ data, n }: DrawerProps) {
  const i = data.indicators;
  if (!i) return null;
  const tiles = [
    ...(i.executions === null ? [] : [{ label: "execuções de testes", value: i.executions, href: "/dashboard/labtest" }]),
    { label: "tarefas concluídas", value: i.cardsDone, href: "/dashboard/engrena/tarefas" },
    { label: "páginas editadas", value: i.docsEdited, href: "/dashboard/documents" },
    { label: "conexões na Trama", value: i.connections, href: "/dashboard/engrena/trama" },
  ];
  const max = Math.max(1, ...tiles.map((t) => t.value));
  return (
    <Drawer id="indicators" n={n} title="Medidores da semana" Icon={Gauge} href="/dashboard/engrena/rastro" hrefLabel="Rastro">
      <ul className="space-y-2.5">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link href={t.href} className="group flex items-baseline gap-2">
              <span className="w-9 text-xl font-black leading-none tracking-tight">{t.value}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-base-content/60 group-hover:text-primary">{t.label}</span>
            </Link>
            <Meter value={t.value} max={max} className="text-[#D96936]" />
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t border-dashed border-base-300 pt-2 text-xs text-base-content/45">
        Últimos 7 dias · {i.openProjects} {i.openProjects === 1 ? "projeto em andamento" : "projetos em andamento"}
      </p>
    </Drawer>
  );
}

function ListDrawer({
  id,
  n,
  title,
  Icon,
  href,
  hrefLabel,
  kind,
  items,
  empty,
}: {
  id: WidgetId;
  n: number;
  title: string;
  Icon: LucideIcon;
  href: string;
  hrefLabel: string;
  kind: "document" | "test";
  items: BancadaData["documents"];
  empty: string;
}) {
  return (
    <Drawer id={id} n={n} title={title} Icon={Icon} count={items?.length} href={href} hrefLabel={hrefLabel}>
      {!items?.length ? (
        <EmptyHint>{empty}</EmptyHint>
      ) : (
        <ul className="space-y-0.5">
          {items.map((d) => (
            <ItemRow
              key={d.id}
              href={d.href}
              leading={<ResourceIcon kind={kind} emoji={d.icon} />}
              title={d.title}
              context={d.context ?? undefined}
              trailing={relativeDay(d.updatedAt)}
            />
          ))}
        </ul>
      )}
    </Drawer>
  );
}

/** Quadros pelo desenho, não pelo nome: é assim que se acha um diagrama. */
function ThinkLabDrawer({ data, n }: DrawerProps) {
  const boards = data.thinklab ?? [];
  return (
    <Drawer id="thinklab" n={n} title="Quadros ThinkLab" Icon={Lightbulb} count={data.thinklab?.length} href="/dashboard/thinklab" hrefLabel="ThinkLab">
      {boards.length === 0 ? (
        <EmptyHint>Nenhum quadro ainda. Um fluxograma ou um gráfico do LabTest começa aqui.</EmptyHint>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {boards.slice(0, 4).map((b) => (
            <li key={b.id} className="min-w-0">
              <Link href={b.href} className="block overflow-hidden rounded-lg border border-base-300 hover:border-base-content/40 focus-visible:outline-2 focus-visible:outline-primary">
                <BoardPreview board={b.board} name={b.title} className="aspect-video w-full" />
                <span className="block truncate border-t border-base-300 px-2 py-1.5 text-xs font-semibold">{b.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}

function PinsDrawer({ data, n }: DrawerProps) {
  const pins = data.pins ?? [];
  return (
    <Drawer id="pins" n={n} title="Fixados" Icon={Pin} count={pins.length}>
      {pins.length === 0 ? (
        <EmptyHint>Fixe projetos, páginas e ferramentas pelo “+” em Fixados, na barra lateral.</EmptyHint>
      ) : (
        <ul className="space-y-0.5">
          {pins.map((p) => (
            <ItemRow
              key={p.id}
              href={p.href}
              leading={<ResourceIcon kind={p.kind === "stagebook" ? "document" : p.kind === "labtest" ? "test" : p.kind} emoji={p.icon} />}
              title={p.title}
            />
          ))}
        </ul>
      )}
    </Drawer>
  );
}

function ActivityDrawer({ data, n }: DrawerProps) {
  const activity = data.activity;
  return (
    <Drawer id="activity" n={n} title="Atividades da equipe" Icon={Activity} href={activity ? "/dashboard/engrena/rastro" : undefined} hrefLabel="Rastro">
      {!activity ? (
        <EmptyHint>No espaço pessoal não há feed de equipe. Entre numa equipe pelo seletor de espaço para acompanhar o que ela faz.</EmptyHint>
      ) : activity.items.length === 0 ? (
        <EmptyHint>Nada aconteceu na equipe ainda.</EmptyHint>
      ) : (
        <ul className="divide-y divide-base-300/60">
          {activity.items.map((item) => (
            <ActivityItem key={item.id} teamId={activity.teamId} item={item} compact />
          ))}
        </ul>
      )}
    </Drawer>
  );
}

function renderDrawer(id: WidgetId, props: DrawerProps): ReactNode {
  switch (id) {
    case "continue":
      return <ContinueDrawer {...props} />;
    case "quick":
      return <QuickDrawer {...props} />;
    case "attention":
      return <AttentionDrawer {...props} />;
    case "tasks":
      return <TasksDrawer {...props} />;
    case "agenda":
      return <AgendaDrawer {...props} />;
    case "projects":
      return <ProjectsDrawer {...props} />;
    case "goals":
      return <GoalsDrawer {...props} />;
    case "indicators":
      return <IndicatorsDrawer {...props} />;
    case "documents":
      return <ListDrawer id="documents" n={props.n} title="Documentos recentes" Icon={FileText} href="/dashboard/documents" hrefLabel="Documentos" kind="document" items={props.data.documents} empty="Nenhuma página ainda. Crie a primeira pelo painel de ferramentas." />;
    case "thinklab":
      return <ThinkLabDrawer {...props} />;
    case "tests":
      return <ListDrawer id="tests" n={props.n} title="Testes recentes do LabTest" Icon={FlaskConical} href="/dashboard/labtest" hrefLabel="LabTest" kind="test" items={props.data.tests} empty="Nenhum teste do LabTest neste espaço." />;
    case "pins":
      return <PinsDrawer {...props} />;
    case "activity":
      return <ActivityDrawer {...props} />;
  }
}

/**
 * A bancada: gavetas de largura toda em cima, depois a coluna principal
 * (o trabalho) e a lateral (agenda, metas, medidores). A ordem escolhida em
 * "Personalizar" vale dentro de cada parte; a etiqueta Nº segue a ordem geral.
 */
export function BancadaGrid({ data, team, persona = null }: { data: BancadaData; team: boolean; persona?: PersonaType | null }) {
  if (!data.visible.length) {
    return <EmptyHint>Todos os widgets estão ocultos. Use “Personalizar” para escolher o que aparece na sua Bancada.</EmptyHint>;
  }
  const zones = splitByZone(data.visible);
  const n = (id: WidgetId) => data.visible.indexOf(id) + 1;
  const render = (id: WidgetId) => <div key={id}>{renderDrawer(id, { data, n: n(id), team, persona })}</div>;
  const columns = zones.main.length > 0 && zones.side.length > 0;

  return (
    <div className="space-y-5">
      {zones.wide.map(render)}
      {columns ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="min-w-0 space-y-5">{zones.main.map(render)}</div>
          <div className="min-w-0 space-y-5">{zones.side.map(render)}</div>
        </div>
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-2">{[...zones.main, ...zones.side].map(render)}</div>
      )}
    </div>
  );
}

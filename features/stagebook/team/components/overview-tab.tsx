import { isLate } from "@/lib/day";
import { dayLabel, dueLabel } from "@/features/bench/lib/time";
import {
  CalendarDays,
  ChevronRight,
  FileText,
  Flag,
  FlaskConical,
  KanbanSquare,
  Lightbulb,
  ListChecks,
  Play,
  Plus,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { TeamOverview } from "@/features/stagebook/lib/team-queries";
import { roleCan, type TeamRole } from "@/features/stagebook/lib/team-permissions";
import type { TeamMemberSummary } from "@/features/stagebook/types/team-workspace";
import {
  sessionKindLabel,
  type ActiveSessionRef,
  type TeamActivityItem,
  type TrainingSessionListItem,
  type UpcomingDuty,
} from "@/features/stagebook/types/training";
import { ActivityItem } from "./activity-item";
import { PersonAvatar } from "./team-avatar";
import { QuickStart } from "./quick-start";
import { NavLink } from "./nav-link";
import { teamToolHref } from "../lib/team-links";
import { EVENT_TYPES } from "@/features/stagebook/calendar/lib/constants";
import { Panel, PanelEmpty, PanelRow } from "./team-ui";
import { toolButton } from "@/components/kit";

// ---------------------------------------------------------------------------
// Datas
// ---------------------------------------------------------------------------

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysUntil = (iso: string, now = new Date()) => Math.round((startOfDay(new Date(iso)) - startOfDay(now)) / DAY);

function relDay(iso: string): string {
  const n = daysUntil(iso);
  if (n === 0) return "hoje";
  if (n === 1) return "amanhã";
  if (n === -1) return "ontem";
  if (n > 1 && n < 7) return new Date(iso).toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "");
  if (n < -1) return `há ${-n} dias`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(/\./g, "");
}

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const minutesSince = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const PRIORITY: Record<string, string> = { baixa: "Baixa", media: "Média", alta: "Alta", urgente: "Urgente" };

const eventTypeLabel = (type: string) => EVENT_TYPES.find((t) => t.value === type)?.label ?? type;

function roundsText(rounds: (number | null)[]) {
  const specific = rounds.filter((r): r is number => r !== null).sort((a, b) => a - b);
  if (rounds.includes(null) || specific.length === 0) return "";
  return ` (${specific.map((r) => `R${r}`).join(", ")})`;
}

/** Bloquinho de data das linhas da agenda: dia do mês + mês abreviado. */
function DateChip({ iso }: { iso: string }) {
  const d = new Date(iso);
  return (
    <span className="flex flex-col items-center leading-none" suppressHydrationWarning>
      <span className="text-sm font-bold text-base-content">{d.getDate()}</span>
      <span className="mt-0.5 text-[9px] uppercase tracking-wide">
        {d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
      </span>
    </span>
  );
}

type AgendaItem = { key: string; when: string; title: string; meta: string; href: string; Icon: LucideIcon };

// ---------------------------------------------------------------------------

/**
 * Aba "Hoje" — o painel do dia a dia, em quatro perguntas:
 *   1. O que está acontecendo agora? (treino em andamento, ou começar um)
 *   2. O que é meu? (funções na escala + cards atribuídos)
 *   3. O que vem aí? (treinos planejados, eventos e a próxima meta, em ordem)
 *   4. O que aconteceu? (atividade recente)
 * Ao lado: criar algo na equipe e quem faz parte dela.
 */
export function OverviewTab({
  teamId,
  overview,
  role,
  viewerId,
  members,
  activity,
  activeSession,
  presentIds,
  sessions,
  upcomingDuties,
}: {
  teamId: string;
  overview: TeamOverview;
  role: TeamRole;
  viewerId: string;
  members: TeamMemberSummary[];
  activity: TeamActivityItem[];
  activeSession: ActiveSessionRef | null;
  presentIds: string[];
  sessions: TrainingSessionListItem[];
  upcomingDuties: UpcomingDuty[];
}) {
  const base = `/dashboard/team/${teamId}`;
  /** Ferramentas do RoboStage abertas já no espaço desta equipe. */
  const tool = (path: string) => teamToolHref(teamId, path);
  const canCreate = roleCan(role, "tool.create");
  const present = new Set(presentIds);

  const nextPlanned = sessions
    .filter((s) => s.status === "planejada" && s.scheduledFor)
    .sort((a, b) => a.scheduledFor!.localeCompare(b.scheduledFor!));
  const lastDone = sessions.find((s) => s.status === "encerrada") ?? null;

  // Agenda: treinos planejados, eventos e a próxima meta, numa linha do tempo só.
  const agenda: AgendaItem[] = [
    ...nextPlanned.map((s) => ({
      key: `s-${s.id}`,
      when: s.scheduledFor!,
      title: s.title,
      meta: [sessionKindLabel(s.kind), s.location].filter(Boolean).join(" · "),
      href: `${base}/treinos/${s.id}`,
      Icon: Timer,
    })),
    ...overview.upcomingEvents.map((e) => ({
      key: `e-${e.id}`,
      when: e.startAt,
      title: e.title,
      meta: [eventTypeLabel(e.type), e.location].filter(Boolean).join(" · "),
      href: tool(`/dashboard/calendar?evento=${e.id}`),
      Icon: CalendarDays,
      dateOnly: e.allDay,
    })),
    ...(overview.nextMilestone
      ? [
          {
            key: `m-${overview.nextMilestone.id}`,
            when: overview.nextMilestone.dueAt,
            title: overview.nextMilestone.name,
            meta: "Prazo da meta",
            href: `${base}?tab=marcos`,
            Icon: Flag,
            dateOnly: true,
          },
        ]
      : []),
  ]
    .sort((a, b) => a.when.localeCompare(b.when))
    .slice(0, 6);

  const mine = upcomingDuties.length + overview.myCards.length;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-5">
        {/* 1. Agora */}
        {activeSession ? (
          <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-success/30 bg-success/5 p-4">
            <span className="relative flex size-2.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-success" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-success">Treino em andamento</p>
              <p className="truncate font-semibold">{activeSession.title}</p>
              <p className="text-xs text-base-content/55" suppressHydrationWarning>
                {activeSession.startedAt && `há ${fmtMin(minutesSince(activeSession.startedAt))} · `}
                {present.size} de {plural(members.length, "pessoa", "pessoas")} presentes
              </p>
            </div>
            {present.size > 0 && (
              <div className="flex -space-x-2" aria-hidden="true">
                {members
                  .filter((m) => present.has(m.userId))
                  .slice(0, 6)
                  .map((m) => (
                    <span key={m.userId} className="rounded-full ring-2 ring-base-100">
                      <PersonAvatar name={m.name} imageUrl={m.avatarUrl} size="size-7" />
                    </span>
                  ))}
              </div>
            )}
            <NavLink href={`${base}/treinos/${activeSession.id}`} className={toolButton({ className: "border-success/40 text-success hover:border-success hover:bg-success hover:text-success-content gap-1.5" })}>
              <Play size={13} /> Entrar na sessão
            </NavLink>
          </section>
        ) : (
          <section className="rounded-xl border border-base-300/80 bg-base-100 p-4">
            <div className="mb-3">
              <h3 className="text-sm font-semibold">Começar um treino</h3>
              <p className="text-xs text-base-content/55">
                Presença e execuções do LabTest e do Anatix ficam registradas na sessão enquanto ela estiver aberta.
              </p>
            </div>
            <QuickStart teamId={teamId} />
            {(nextPlanned[0] || lastDone) && (
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-base-200 pt-3 text-xs text-base-content/55">
                {nextPlanned[0] && (
                  <NavLink href={`${base}/treinos/${nextPlanned[0].id}`} className="hover:text-primary" suppressHydrationWarning>
                    Próximo: <span className="font-medium text-base-content">{nextPlanned[0].title}</span> ·{" "}
                    {relDay(nextPlanned[0].scheduledFor!)} às {hhmm(nextPlanned[0].scheduledFor!)}
                  </NavLink>
                )}
                {lastDone && (
                  <NavLink href={`${base}/treinos/${lastDone.id}`} className="hover:text-primary" suppressHydrationWarning>
                    Último: <span className="font-medium text-base-content">{lastDone.title}</span>
                    {lastDone.endedAt && ` · ${relDay(lastDone.endedAt)}`}
                    {` · ${plural(lastDone.summary.executions ?? lastDone.executionCount, "execução", "execuções")}`}
                  </NavLink>
                )}
              </div>
            )}
          </section>
        )}

        {/* 2. Para você */}
        <Panel title={mine > 0 ? `Para você · ${mine}` : "Para você"} href={`${base}?tab=kanban`} linkLabel="Kanban">
          {mine === 0 ? (
            <PanelEmpty>Nada com você agora. Funções na escala e cards em que você for responsável aparecem aqui.</PanelEmpty>
          ) : (
            <ul className="divide-y divide-base-200 pb-1">
              {upcomingDuties.map((u) => (
                <PanelRow
                  key={`d-${u.sessionId}`}
                  href={`${base}/treinos/${u.sessionId}`}
                  lead={<ListChecks size={16} className="text-primary" />}
                  title={u.duties.map((d) => `${d.label}${roundsText(d.rounds)}`).join(" · ")}
                  meta={`Sua função em ${u.sessionTitle}${u.when ? ` · ${relDay(u.when)}` : ""}`}
                  trailing={<ChevronRight size={15} className="text-base-content/30" />}
                />
              ))}
              {overview.myCards.map((card) => {
                const overdue = isLate(card.dueAt);
                return (
                  <PanelRow
                    key={card.id}
                    href={tool(`/dashboard/kanban/${card.boardId}`)}
                    lead={<KanbanSquare size={16} />}
                    title={card.title}
                    meta={[card.boardName, card.columnName, PRIORITY[card.priority] ?? card.priority].join(" · ")}
                    trailing={
                      card.dueAt ? (
                        <span
                          suppressHydrationWarning
                          className={`shrink-0 text-xs ${overdue ? "font-semibold text-error" : "text-base-content/50"}`}
                        >
                          {overdue ? "atrasado" : dueLabel(card.dueAt)}
                        </span>
                      ) : (
                        <ChevronRight size={15} className="text-base-content/30" />
                      )
                    }
                  />
                );
              })}
            </ul>
          )}
        </Panel>

        {/* 3. Próximos dias */}
        <Panel title="Vem por aí" href={tool("/dashboard/calendar")} linkLabel="Agenda">
          {agenda.length === 0 ? (
            <PanelEmpty>Nenhum treino, evento ou prazo marcado. Planeje pelo calendário ou pela aba Treinos.</PanelEmpty>
          ) : (
            <ul className="divide-y divide-base-200 pb-1">
              {agenda.map((a) => (
                <PanelRow
                  key={a.key}
                  href={a.href}
                  lead={<DateChip iso={a.when} />}
                  title={a.title}
                  meta={`${"dateOnly" in a && a.dateOnly ? dayLabel(a.when, undefined, true) : `${relDay(a.when)} às ${hhmm(a.when)}`} · ${a.meta}`}
                  trailing={<a.Icon size={15} className="shrink-0 text-base-content/35" aria-hidden="true" />}
                />
              ))}
            </ul>
          )}
        </Panel>

        {/* 4. Atividade */}
        <Panel title="Atividade recente" href={`${base}?tab=geral&feed=all`}>
          {activity.length === 0 ? (
            <PanelEmpty>Quando a equipe criar, testar ou treinar, aparece aqui.</PanelEmpty>
          ) : (
            <ul className="divide-y divide-base-200 px-4 pb-1">
              {activity.map((item) => (
                <ActivityItem key={item.id} teamId={teamId} item={item} compact />
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <aside className="space-y-5">
        {/* Criar: tudo abre DENTRO desta equipe (ver team-links.ts) */}
        <Panel title={<span className="flex items-center gap-1.5"><Plus size={14} className="text-primary" /> Criar na equipe</span>}>
          <ul className="grid grid-cols-2 gap-1.5 px-3 pb-3 pt-1">
            {[
              ...(canCreate
                ? [
                    { href: `${base}?tab=kanban&novo=1`, Icon: KanbanSquare, label: "Kanban" },
                    { href: `${base}?tab=thinklab&novo=1`, Icon: Lightbulb, label: "ThinkLab" },
                    { href: `${base}?tab=labtests&novo=1`, Icon: FlaskConical, label: "LabTest" },
                  ]
                : []),
              { href: `${base}?tab=treinos`, Icon: Timer, label: "Treino" },
              { href: tool("/dashboard/documents"), Icon: FileText, label: "Documento" },
              { href: tool("/dashboard/calendar"), Icon: CalendarDays, label: "Evento" },
            ].map(({ href, Icon, label }) => (
              <li key={label}>
                <NavLink
                  href={href}
                  title={`Novo ${label} da equipe`}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-base-content/75 transition-colors hover:bg-base-200 hover:text-base-content"
                >
                  <Icon size={15} className="shrink-0 text-base-content/45" />
                  <span className="truncate">{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </Panel>

        {/* Quem faz parte */}
        <Panel title={`Equipe · ${members.length}`} href={`${base}?tab=membros`} linkLabel="Membros">
          <ul className="flex flex-wrap gap-1.5 px-4 pb-4 pt-1">
            {[...members]
              .sort((a, b) => Number(b.userId === viewerId) - Number(a.userId === viewerId))
              .slice(0, 18)
              .map((m) => {
                const here = present.has(m.userId);
                return (
                  <li key={m.userId}>
                    <span
                      className="tooltip tooltip-bottom"
                      data-tip={`${m.name ?? "Sem nome"}${m.userId === viewerId ? " (você)" : ""}${here ? " · presente" : ""}`}
                    >
                      <span className={`block rounded-full ${here ? "ring-2 ring-success ring-offset-2 ring-offset-base-100" : ""}`}>
                        <PersonAvatar name={m.name} imageUrl={m.avatarUrl} size="size-8" />
                      </span>
                    </span>
                  </li>
                );
              })}
            {members.length > 18 && (
              <li className="flex size-8 items-center justify-center rounded-full bg-base-200 text-[11px] font-medium text-base-content/60">
                +{members.length - 18}
              </li>
            )}
          </ul>
        </Panel>
      </aside>
    </div>
  );
}

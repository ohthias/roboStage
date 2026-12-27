import type { ReactNode } from "react";
import { inlineEmojiOf } from "@/features/stagebook/lib/doc-icon";
import { DashboardBanner, ProjectCard, ToolCard, type Tool } from "@robostage/stageui/platform/Dashboard";
import { GoalCard, ProgressRing } from "@robostage/stageui/platform/MoreCards";
import { Target } from "lucide-react";
import Link from "next/link";
import { cn, type Tone } from "@robostage/stageui/lib";
import type { DashboardData, TestPerformance } from "@/features/home/dashboard/lib/data";
import {
  AgendaRail,
  Block,
  Delta,
  LiveSessionStrip,
  MODE_META,
  Panel,
  QuietEmpty,
  firstName,
  formatDate,
  greeting,
  nowMs,
  personalizedGreeting,
} from "./shared";

/* ------------------------------------------------------------------ */
/*  Home prática: banner, "continue de onde parou", ferramentas e uma  */
/*  linha curta com o que vem a seguir. Cada persona só troca o texto, */
/*  os números, a ordem dos projetos e as ferramentas.                 */
/* ------------------------------------------------------------------ */

const TZ = "America/Sao_Paulo";

/** "há 2 horas", "ontem", "há 3 dias" — ou a data, se passar de duas semanas. */
export function timeAgo(value: string | Date | null) {
  if (!value) return "há pouco";
  const diff = nowMs() - new Date(value).getTime();
  const min = Math.round(diff / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? "há 1 hora" : `há ${h} horas`;
  const d = Math.round(h / 24);
  if (d === 1) return "ontem";
  if (d < 14) return `há ${d} dias`;
  return `em ${formatDate(value)}`;
}

/** Mostra "6+" quando a consulta foi cortada no limite. */
export function capped(n: number, limit: number) {
  return n >= limit ? `${limit}+` : n;
}

/** Quantos eventos de um tipo caem nos próximos 7 dias. */
export function eventsThisWeek(events: DashboardData["upcomingEvents"], type?: string) {
  const until = nowMs() + 7 * 86_400_000;
  return events.filter((e) => (!type || e.type === type) && new Date(e.startAt).getTime() <= until).length;
}

/* ---------- Projetos ---------- */

export type WorkItem = {
  key: string;
  title: string;
  kind: string;
  href: string;
  tone: Tone;
  updated?: string;
  subtitle?: string;
  progress?: number | null;
  progressLabel?: string;
  meta?: ReactNode;
};

export type WorkSource = "tests" | "documents" | "showlive" | "teams";

/** Transforma os dados da home em cards de projeto, por fonte. */
function itemsFrom(source: WorkSource, data: DashboardData): WorkItem[] {
  switch (source) {
    case "tests": {
      const best = new Map(data.testPerformance.map((t) => [t.testId, t.best]));
      return data.recentTests.map((t) => {
        const mode = MODE_META[t.type] ?? MODE_META.custom;
        const top = best.get(t.id);
        return {
          key: `test-${t.id}`,
          title: t.name,
          kind: `LabTest · ${mode.label}`,
          href: `/dashboard/labtest/${t.id}`,
          tone: mode.tone,
          updated: timeAgo(t.updatedAt),
          progress: Math.min(100, t.executionCount * 10),
          progressLabel: `${Math.min(10, t.executionCount)} de 10 execuções`,
          meta: top != null ? `melhor ${top} pts` : undefined,
        };
      });
    }
    case "documents":
      return data.recentDocuments.map((d) => ({
        key: `doc-${d.id}`,
        title: `${inlineEmojiOf(d.icon) ? `${inlineEmojiOf(d.icon)} ` : ""}${d.title || "Sem título"}`,
        kind: "Documentos",
        href: `/dashboard/documents/${d.id}`,
        tone: "secondary" as const,
        updated: timeAgo(d.updatedAt),
      }));
    case "showlive": {
      const label = {
        live: "Ao vivo",
        draft: "Rascunho",
        finished: "Encerrado",
      } as const;
      const tone = {
        live: "success",
        draft: "accent",
        finished: "ink",
      } as const;
      return (data.showlive?.events ?? []).map((e) => ({
        key: `showlive-${e.id}`,
        title: e.name,
        kind: `ShowLive · ${label[e.status]}`,
        href: e.hubUrl,
        tone: tone[e.status],
        updated: timeAgo(e.updatedAt),
        meta: `${e.teams} equipes · ${e.kind}`,
      }));
    }
    case "teams":
      return data.myTeams.map((t) => ({
        key: `team-${t.id}`,
        title: t.name,
        kind: t.liveSession ? "Equipe · ao vivo" : "Equipe",
        href: `/dashboard/team/${t.id}`,
        tone: t.liveSession ? ("success" as const) : ("primary" as const),
        subtitle: t.subtitle || "Sem liga definida",
        meta: `${t.memberCount} membros · ${t.upcomingEvents} eventos`,
      }));
  }
}

/** Intercala as fontes na ordem da persona, para a fileira misturar tipos de projeto. */
export function pickWork(data: DashboardData, order: WorkSource[], limit = 3) {
  const lists = order.map((s) => itemsFrom(s, data));
  const out: WorkItem[] = [];
  for (let i = 0; out.length < limit && lists.some((l) => i < l.length); i++) {
    for (const list of lists) {
      if (list[i] && out.length < limit) out.push(list[i]);
    }
  }
  return out;
}

/* ---------- Layout ---------- */

export function PracticalHome({
  data,
  phrase,
  stats,
  action,
  work,
  workTitle = "Continue de onde parou",
  workEmpty,
  tools,
  next,
  aside,
  lead,
}: {
  data: DashboardData;
  /** Complemento da saudação ("A equipe tem 2 treinos marcados esta semana."). */
  phrase?: ReactNode;
  stats: { label: string; value: ReactNode }[];
  action?: ReactNode;
  work: WorkItem[];
  workTitle?: string;
  workEmpty: ReactNode;
  tools: Tool[];
  /** Painel da esquerda na última linha (tarefas, decisões, eventos…). Agenda fica à direita. */
  next: {
    title: string;
    kicker: string;
    href: string;
    action?: string;
    content: ReactNode;
  };
  /** Coluna de estatísticas à direita (a partir de xl; abaixo do conteúdo em telas menores). */
  aside?: ReactNode;
  /** Seções próprias da persona, logo depois do banner. */
  lead?: ReactNode;
}) {
  const teamId = data.scope.type === "team" ? data.scope.teamId : null;
  const members = teamId ? data.teamMembers.map((m) => m.name ?? "Membro") : [data.currentUser.name ?? "Você"];
  const today = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TZ,
  });

  return (
    <div
      className={cn(
        "mx-auto grid w-full gap-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8",
        aside ? "max-w-[1440px] xl:grid-cols-[minmax(0,1fr)_340px]" : "max-w-6xl",
      )}
    >
      <div className="min-w-0 space-y-8">
        <DashboardBanner
          date={today}
          greeting={greeting()}
          name={firstName(data.currentUser.name)}
          phrase={
            <>
              {personalizedGreeting(data.persona)}
              {phrase && <> {phrase}</>}
            </>
          }
          stats={stats}
          action={action}
        />

        {data.activeSession && teamId && <LiveSessionStrip session={data.activeSession} teamId={teamId} />}

        {lead}

        <Block title={workTitle} kicker={data.activeTeamName ?? "Espaço pessoal"}>
          {work.length === 0 ? (
            workEmpty
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {work.map(({ key, ...item }) => (
                <ProjectCard key={key} {...item} members={item.kind.startsWith("Equipe") ? undefined : members} />
              ))}
            </div>
          )}
        </Block>

        <Block title="Ferramentas" kicker="Atalhos">
          <div className="grid gap-4 md:grid-cols-2">
            {tools.map((t) => (
              <ToolCard key={t.title} tool={t} />
            ))}
          </div>
        </Block>

        <div className="grid gap-6 lg:grid-cols-2">
          <Block title={next.title} kicker={next.kicker} href={next.href} action={next.action}>
            {next.content}
          </Block>
          <Block title="Agenda" kicker="Próximos dias" href="/dashboard/calendar" action="Calendário">
            <Panel>
              <AgendaRail events={data.upcomingEvents} limit={4} />
            </Panel>
          </Block>
        </div>
      </div>
      {aside && (
        <aside className="min-w-0 space-y-5" aria-label="Estatísticas">
          <div className="hidden xl:block">
            <p className="stage-kicker text-base-content/40">/ Números</p>
            <h2 className="text-lg font-black tracking-tight">Estatísticas</h2>
          </div>
          <h2 className="text-lg font-black tracking-tight xl:hidden">Estatísticas</h2>
          {aside}
        </aside>
      )}
    </div>
  );
}

/* ---------- Peças da coluna de estatísticas ---------- */

/** Grade de números pequenos (2 colunas), com variação opcional. */
export function StatGrid({
  title,
  items,
}: {
  title: string;
  items: {
    label: string;
    value: ReactNode;
    delta?: number | null;
    suffix?: string;
  }[];
}) {
  return (
    <Panel>
      <p className="stage-kicker text-base-content/40">/ {title}</p>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        {items.map((i) => (
          <div key={i.label} className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 px-3 py-2.5">
            <dd className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black leading-none tracking-tight">{i.value}</span>
              {i.delta !== undefined && (
                <span className="text-[11px]">
                  <Delta value={i.delta} suffix={i.suffix} />
                </span>
              )}
            </dd>
            <dt className="stage-label mt-1 text-base-content/50">{i.label}</dt>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

/** Desempenho por teste em lista compacta: média sobre o melhor, e tendência. */
export function PerformanceList({ rows, limit = 4 }: { rows: TestPerformance[]; limit?: number }) {
  const scored = rows.filter((r) => r.best != null).slice(0, limit);
  return (
    <Panel>
      <div className="flex items-baseline justify-between gap-2">
        <p className="stage-kicker text-base-content/40">/ Desempenho · 30 dias</p>
        <Link href="/dashboard/labtest" className="text-[11px] font-semibold text-base-content/50 hover:text-primary">
          LabTest
        </Link>
      </div>
      {scored.length === 0 ? (
        <p className="mt-3 text-sm text-base-content/55">Rode testes com pontuação para ver a média e a tendência.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {scored.map((r) => {
            const pct = r.best && r.avg != null ? Math.round((r.avg / r.best) * 100) : 0;
            return (
              <li key={r.testId}>
                <Link href={`/dashboard/labtest/${r.testId}`} className="group block">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-semibold group-hover:text-primary">{r.name}</span>
                    <span className="shrink-0 text-[11px]">
                      <Delta value={r.trend} />
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-base-300">
                    <div className="h-full rounded-full bg-secondary" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-base-content/50">
                    média {r.avg ?? "—"} · melhor {r.best} · {r.runs} runs
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/**
 * Metas da temporada: anel geral (concluídas × total) e as próximas metas
 * abertas em GoalCard, cada uma com o próprio anel de critérios.
 */
export function GoalsPanel({
  milestones,
  completed,
  limit = 3,
}: {
  milestones: DashboardData["milestones"];
  completed: number;
  limit?: number;
}) {
  const total = completed + milestones.length;
  const withCriteria = milestones.filter((m) => m.total > 0).slice(0, limit);
  return (
    <section className="space-y-3" aria-label="Metas">
      <Panel>
        <div className="flex items-baseline justify-between gap-2">
          <p className="stage-kicker text-base-content/40">/ Metas da temporada</p>
          <Link href="/dashboard/labels" className="text-[11px] font-semibold text-base-content/50 hover:text-primary">
            Tags e metas
          </Link>
        </div>
        {total === 0 ? (
          <div className="mt-3">
            <QuietEmpty icon={<Target size={18} />} text="Nenhuma meta criada." href="/dashboard/labels" cta="Criar meta" />
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-4">
            <ProgressRing value={completed} max={Math.max(1, total)} size={76} stroke={8} tone="success" label={`${completed}/${total}`} />
            <p className="min-w-0 text-sm leading-relaxed text-base-content/65">
              <b className="text-base-content">
                {completed} {completed === 1 ? "concluída" : "concluídas"}
              </b>{" "}
              e {milestones.length} {milestones.length === 1 ? "aberta" : "abertas"}.
            </p>
          </div>
        )}
      </Panel>
      {withCriteria.map((m) => (
        <Link key={m.id} href="/dashboard/labels" className="block transition-transform duration-300 hover:-translate-y-0.5">
          <GoalCard
            title={m.name}
            value={m.done}
            max={m.total}
            unit={m.total === 1 ? "critério" : "critérios"}
            deadline={m.dueAt ? formatDate(m.dueAt) : undefined}
            tone="secondary"
          />
        </Link>
      ))}
    </section>
  );
}

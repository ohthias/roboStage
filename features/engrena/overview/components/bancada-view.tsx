import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlarmClock,
  Activity,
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
} from "lucide-react";
import { ActivityItem } from "@/features/stagebook/team/components/activity-item";
import { RESOURCE_LABEL } from "../../shared/resources";
import { ResourceIcon } from "../../shared/components/resource-icon";
import { EmptyHint, ItemRow, Widget, relativeDay, timeOf } from "../../shared/components/ui";
import { QuickCreateGrid } from "../../shared/components/quick-create";
import { MODALITY_LABEL, STATUS_META } from "../../projects/lib/project-core";
import { BANCADA_WIDGETS, type WidgetId } from "../lib/widgets";
import type { BancadaData } from "../lib/bancada.server";

const PRIORITY: Record<string, string> = { urgente: "text-error", alta: "text-warning" };

function Count({ children }: { children: ReactNode }) {
  return <span className="badge badge-ghost badge-sm">{children}</span>;
}

function ContinueWidget({ data }: { data: BancadaData }) {
  const items = data.continue ?? [];
  return (
    <Widget title="Continue de onde parou" Icon={History}>
      {items.length === 0 ? (
        <EmptyHint>
          Os últimos projetos, páginas, quadros e testes que você abrir neste espaço aparecem aqui, de qualquer ferramenta.
        </EmptyHint>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => (
            <li key={`${item.kind}:${item.id}`}>
              <Link
                href={item.href}
                className="group flex h-full items-center gap-3 rounded-xl border border-base-300 bg-base-100 px-3 py-2.5 transition-all hover:-translate-y-0.5 hover:border-[#D96936]/50 motion-reduce:hover:translate-y-0"
              >
                <ResourceIcon kind={item.kind} emoji={item.icon} size="size-9" iconSize={16} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold group-hover:text-primary">{item.title}</span>
                  <span className="block truncate text-xs text-base-content/50">
                    {RESOURCE_LABEL[item.kind]} · {relativeDay(item.visitedAt)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Widget>
  );
}

function ProjectsWidget({ data }: { data: BancadaData }) {
  const items = data.projects ?? [];
  return (
    <Widget title="Projetos ativos" Icon={FolderKanban} href="/dashboard/engrena/projetos">
      {items.length === 0 ? (
        <EmptyHint
          action={
            <Link href="/dashboard/engrena/projetos?novo=1" className="btn btn-xs btn-outline">
              Criar um projeto
            </Link>
          }
        >
          Um projeto junta páginas, quadros, testes e eventos de uma mesma iniciativa sem copiar nada.
        </EmptyHint>
      ) : (
        <ul className="space-y-0.5">
          {items.map((p) => {
            const done = p.objectives.filter((o) => o.done).length;
            return (
              <ItemRow
                key={p.id}
                href={`/dashboard/engrena/projetos/${p.id}`}
                leading={<ResourceIcon kind="project" emoji={p.icon} />}
                title={p.name}
                context={[MODALITY_LABEL[p.modality], p.season, `${p.total} ${p.total === 1 ? "recurso" : "recursos"}`].filter(Boolean).join(" · ")}
                trailing={
                  p.objectives.length ? (
                    <span title="Objetivos concluídos">
                      {done}/{p.objectives.length}
                    </span>
                  ) : (
                    <span className={`badge badge-xs ${STATUS_META[p.status].tone}`}>{STATUS_META[p.status].label}</span>
                  )
                }
              />
            );
          })}
        </ul>
      )}
    </Widget>
  );
}

function TasksWidget({ data, team }: { data: BancadaData; team: boolean }) {
  const items = data.tasks ?? [];
  return (
    <Widget title="Minhas tarefas" Icon={ListTodo} href="/dashboard/kanban">
      {items.length === 0 ? (
        <EmptyHint>{team ? "Nenhum cartão aberto atribuído a você nesta equipe." : "Nenhum cartão aberto nos seus quadros."}</EmptyHint>
      ) : (
        <ul className="space-y-0.5">
          {items.map((t) => (
            <ItemRow
              key={t.id}
              href={t.href}
              leading={<ResourceIcon kind="card" />}
              title={<span className={PRIORITY[t.priority] ?? ""}>{t.title}</span>}
              context={`${t.boardName} · ${t.columnName}`}
              trailing={t.dueAt ? <span className={t.overdue ? "font-semibold text-error" : ""}>{relativeDay(t.dueAt)}</span> : null}
            />
          ))}
        </ul>
      )}
    </Widget>
  );
}

function AgendaWidget({ data }: { data: BancadaData }) {
  const items = data.agenda ?? [];
  return (
    <Widget title="Próximos eventos e prazos" Icon={CalendarDays} href="/dashboard/calendar">
      {items.length === 0 ? (
        <EmptyHint>Nada nos próximos 14 dias: nem eventos do calendário, nem prazos de tarefas ou metas.</EmptyHint>
      ) : (
        <ul className="space-y-0.5">
          {items.map((e) => (
            <ItemRow
              key={`${e.kind}:${e.id}`}
              href={e.href}
              leading={<ResourceIcon kind={e.kind} />}
              title={e.title}
              context={e.context}
              trailing={`${relativeDay(e.at)}${e.allDay ? "" : ` · ${timeOf(e.at)}`}`}
            />
          ))}
        </ul>
      )}
    </Widget>
  );
}

function GoalsWidget({ data }: { data: BancadaData }) {
  const items = data.goals ?? [];
  return (
    <Widget title="Metas em andamento" Icon={Flag} href="/dashboard/labels">
      {(data.cycles ?? []).map((c) => (
        <Link key={c.id} href={`/dashboard/engrena/ciclos/${c.id}`} className="mb-3 block rounded-xl bg-info/10 px-3 py-2 text-sm hover:bg-info/15">
          <span className="font-semibold">Ciclo: {c.name}</span>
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
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: g.color ?? "#82927D" }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-medium group-hover:text-primary">{g.name}</span>
                    {g.dueAt && <span className={`text-xs ${g.overdue ? "font-semibold text-error" : "text-base-content/45"}`}>{relativeDay(g.dueAt)}</span>}
                  </div>
                  {pct !== null ? (
                    <div className="mt-1.5 flex items-center gap-2">
                      <progress className="progress progress-success h-1.5 flex-1" value={pct} max={100} aria-label={`${g.name}: ${pct}%`} />
                      <span className="w-14 text-right text-[11px] text-base-content/50">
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
    </Widget>
  );
}

function IndicatorsWidget({ data }: { data: BancadaData }) {
  const i = data.indicators;
  if (!i) return null;
  const tiles = [
    { label: "execuções de testes", value: i.executions },
    { label: "tarefas concluídas", value: i.cardsDone },
    { label: "páginas editadas", value: i.docsEdited },
    { label: "conexões na Trama", value: i.connections },
  ];
  return (
    <Widget title="Últimos 7 dias" Icon={Gauge}>
      <dl className="grid grid-cols-2 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-tl-xl rounded-br-xl border border-base-300 px-3 py-2">
            <dd className="text-2xl font-black leading-none tracking-tight">{t.value}</dd>
            <dt className="stage-label mt-1 text-base-content/55">{t.label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-base-content/45">
        {i.openProjects} {i.openProjects === 1 ? "projeto em andamento" : "projetos em andamento"}
      </p>
    </Widget>
  );
}

function SimpleListWidget({
  title,
  Icon,
  href,
  kind,
  items,
  empty,
}: {
  title: string;
  Icon: typeof FileText;
  href: string;
  kind: "document" | "thinklab" | "test";
  items: BancadaData["documents"];
  empty: string;
}) {
  return (
    <Widget title={title} Icon={Icon} href={href}>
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
    </Widget>
  );
}

function PinsWidget({ data }: { data: BancadaData }) {
  const pins = data.pins ?? [];
  return (
    <Widget title="Fixados" Icon={Pin}>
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
    </Widget>
  );
}

function ActivityWidget({ data }: { data: BancadaData }) {
  const activity = data.activity;
  return (
    <Widget title="Atividades da equipe" Icon={Activity} href={activity ? "/dashboard/engrena/rastro" : undefined} hrefLabel="Ver no Rastro">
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
    </Widget>
  );
}

function AttentionWidget({ data }: { data: BancadaData }) {
  const items = data.attention ?? [];
  return (
    <Widget title="Precisa de atenção" Icon={AlarmClock}>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-3 text-sm text-success">
          <Sparkles size={14} /> Nada atrasado e nenhuma revisão esperando você.
        </p>
      ) : (
        <ul className="space-y-0.5">
          {items.map((e) => (
            <ItemRow
              key={`${e.kind}:${e.id}`}
              href={e.href}
              leading={<ResourceIcon kind={e.kind} />}
              title={e.title}
              context={e.context}
              trailing={e.context?.startsWith("Revisão") ? <span className="text-secondary">revisar</span> : <span className="font-semibold text-error">{relativeDay(e.at)}</span>}
            />
          ))}
        </ul>
      )}
    </Widget>
  );
}

function renderWidget(id: WidgetId, data: BancadaData, team: boolean): ReactNode {
  switch (id) {
    case "continue":
      return <ContinueWidget data={data} />;
    case "quick":
      return (
        <Widget title="Criação rápida" Icon={Sparkles}>
          <QuickCreateGrid />
        </Widget>
      );
    case "attention":
      return <AttentionWidget data={data} />;
    case "tasks":
      return <TasksWidget data={data} team={team} />;
    case "agenda":
      return <AgendaWidget data={data} />;
    case "projects":
      return <ProjectsWidget data={data} />;
    case "goals":
      return <GoalsWidget data={data} />;
    case "indicators":
      return <IndicatorsWidget data={data} />;
    case "documents":
      return <SimpleListWidget title="Documentos recentes" Icon={FileText} href="/dashboard/documents" kind="document" items={data.documents} empty="Nenhuma página ainda. Crie a primeira pela criação rápida." />;
    case "thinklab":
      return <SimpleListWidget title="Quadros ThinkLab recentes" Icon={Lightbulb} href="/dashboard/thinklab" kind="thinklab" items={data.thinklab} empty="Nenhum quadro do ThinkLab neste espaço." />;
    case "tests":
      return <SimpleListWidget title="Testes recentes do LabTest" Icon={FlaskConical} href="/dashboard/labtest" kind="test" items={data.tests} empty="Nenhum teste do LabTest neste espaço." />;
    case "pins":
      return <PinsWidget data={data} />;
    case "activity":
      return <ActivityWidget data={data} />;
  }
}

const WIDE = new Set<string>(BANCADA_WIDGETS.filter((w) => "wide" in w && w.wide).map((w) => w.id));

/** Grade da Bancada na ordem escolhida. Widgets largos ocupam a linha toda. */
export function BancadaGrid({ data, team }: { data: BancadaData; team: boolean }) {
  if (!data.visible.length) {
    return <EmptyHint>Todos os widgets estão ocultos. Use “Personalizar” para escolher o que aparece na sua Bancada.</EmptyHint>;
  }
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {data.visible.map((id) => (
        <div key={id} className={WIDE.has(id) ? "md:col-span-2 xl:col-span-3" : ""}>
          {renderWidget(id, data, team)}
        </div>
      ))}
    </div>
  );
}

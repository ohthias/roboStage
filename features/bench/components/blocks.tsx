import type { ReactNode } from "react";
import Link from "next/link";
import { TextLink } from "@/components/kit/TextLink";
import { ToolTable, ToolTag, toolButton } from "@/components/kit";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";
import { RESOURCE_LABEL } from "@/features/engrena/shared/resources";
import { teachingOverview } from "@/features/ensino/lib/exams.server";
import { listTeachingDocs, type TeachingDoc } from "@/features/ensino/lib/lessons.server";
import { dayKey } from "@/lib/day";
import { PhaseTag } from "@/features/ensino/components/ui";
import { showCode } from "@/features/ensino/lib/exam-core";
import { TYPE_LABEL, brasiliaToday, dateLabel, daysUntil, placeLabel } from "@/features/events/lib/event-core";
import { getLatestNews, newsHref } from "@/features/institutional/lib/news";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import type { ShowLiveEvent } from "@/features/showlive/lib/types";
import { ActivityItem } from "@/features/stagebook/team/components/activity-item";
import { getTeamActivity } from "@/features/stagebook/lib/team-queries";
import { roleLabel } from "@/features/stagebook/lib/team-permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { attempt, loadCompetitions, loadDecisions, loadGoals, loadLeagues, loadMembers, loadRecent, loadTelemetry, type loadAgenda, type loadTasks } from "../lib/blocks.server";
import { byVersion, type Focus } from "../lib/focus.server";
import { BLOCKS, type BlockId } from "../lib/profile";
import { dayLabel, dayNumber, dueLabel, shortDate, timeLabel } from "../lib/time";
import { ShareButton } from "./share-button";
import { TasksBlock } from "./tasks-block";

/** O que a página já começou a buscar e os blocos dividem, sem repetir consulta. */
export type BenchLoads = {
  scope: StagebookScope;
  tasks: Promise<Awaited<ReturnType<typeof loadTasks>> | null>;
  agenda: Promise<Awaited<ReturnType<typeof loadAgenda>> | null>;
  focus: Promise<Focus | null>;
  showlive: Promise<ShowLiveEvent[] | null>;
};

/* -------------------------------------------------------------------- peças */

export function BlockFrame({ id, more, children }: { id: BlockId; more?: { href: string; label: string }; children: ReactNode }) {
  return (
    <section aria-labelledby={`bloco-${id}`} className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={`bloco-${id}`} className="text-lg font-black tracking-tight">
          {BLOCKS[id].label}
        </h2>
        {more && (
          <TextLink href={more.href} variant="quiet" className="shrink-0 text-[13px] font-semibold">
            {more.label}
          </TextLink>
        )}
      </div>
      {children}
    </section>
  );
}

const Rows = ({ children }: { children: ReactNode }) => <ul className="divide-y divide-base-300 border-y border-base-300">{children}</ul>;
const Empty = ({ children, action }: { children: ReactNode; action?: { href: string; label: string } }) => (
  <div className="border-y border-base-300 py-4 text-sm leading-relaxed text-base-content/75">
    <p>{children}</p>
    {action && (
      <Link href={action.href} className={toolButton({ className: "mt-3" })}>
        {action.label}
      </Link>
    )}
  </div>
);
const Failed = () => <Empty>Não deu para carregar esta parte agora. Recarregue a página para tentar de novo.</Empty>;
const rowLink = "block text-[15px] font-medium leading-snug hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const sub = "text-[13px] leading-snug text-base-content/70";

/* ------------------------------------------------------------------- blocos */

async function Tasks({ tasks }: BenchLoads) {
  const data = await tasks;
  return (
    <BlockFrame id="fazer" more={{ href: "/dashboard/engrena/tarefas", label: data && data.total > data.items.length ? `Ver as ${data.total}` : "Minhas tarefas" }}>
      {data ? <TasksBlock items={data.items} now={new Date().toISOString()} /> : <Failed />}
    </BlockFrame>
  );
}

async function Agenda({ agenda }: BenchLoads) {
  const data = await agenda;
  const days = new Map<number, NonNullable<typeof data>["rows"]>();
  for (const row of data?.rows ?? []) days.set(dayNumber(row.at, row.allDay), [...(days.get(dayNumber(row.at, row.allDay)) ?? []), row]);
  return (
    <BlockFrame id="agenda" more={{ href: "/dashboard/calendar", label: "Calendário" }}>
      {!data ? (
        <Failed />
      ) : !data.rows.length && !data.far ? (
        <Empty action={{ href: "/dashboard/calendar?novo=1", label: "Marcar algo" }}>Nada marcado nos próximos 14 dias.</Empty>
      ) : (
        <Rows>
          {[...days].map(([day, rows]) => (
            <li key={day} className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-3 py-3">
              <p className="text-[13px] font-bold leading-snug first-letter:uppercase">{dayLabel(rows[0].at, undefined, rows[0].allDay)}</p>
              <ul className="space-y-2.5">
                {rows.map((r) => (
                  <li key={`${r.kind}-${r.id}`}>
                    <Link href={r.href} className={rowLink}>
                      {r.title}
                    </Link>
                    <p className={sub}>{[!r.allDay && timeLabel(r.at), r.detail].filter(Boolean).join(", ")}</p>
                  </li>
                ))}
              </ul>
            </li>
          ))}
          {data.far && (
            <li className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-3 py-3">
              <p className="text-[13px] font-bold leading-snug">{shortDate(data.far.at, data.far.allDay)}</p>
              <div>
                <Link href={data.far.href} className={rowLink}>
                  {data.far.title}
                </Link>
                <p className={sub}>Próxima competição, em {dayNumber(data.far.at, data.far.allDay) - dayNumber(new Date())} dias</p>
              </div>
            </li>
          )}
        </Rows>
      )}
    </BlockFrame>
  );
}

async function Decisions({ scope }: BenchLoads) {
  const rows = await attempt("decisões", () => loadDecisions(scope));
  return (
    <BlockFrame id="decidir">
      {!rows ? (
        <Failed />
      ) : !rows.length ? (
        <Empty>Nenhuma decisão parada. Revisões pedidas, escalas em rascunho e metas perto do prazo aparecem aqui.</Empty>
      ) : (
        <Rows>
          {rows.map((r) => (
            <li key={r.id} className="py-3">
              <Link href={r.href} className={rowLink}>
                {r.title}
              </Link>
              <p className={`mt-0.5 ${sub}`}>{r.detail}</p>
            </li>
          ))}
        </Rows>
      )}
    </BlockFrame>
  );
}

/** Placares iguais se empilham em vez de um esconder o outro. */
const stack = (same: number) => [0, -9, 9][same % 3];
const points = (n: number) => Math.round(n).toLocaleString("pt-BR");

async function Compare({ focus: load }: BenchLoads) {
  const data = await load;
  const focus = data?.focus ?? null;
  const rows = focus ? byVersion(focus) : [];
  const scores = rows.flatMap((r) => r.runs.map((x) => x.score!));
  // O eixo começa onde os dados começam: aqui interessa a diferença entre as versões.
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const at = (n: number) => (max === min ? 50 : ((n - min) / (max - min)) * 100);
  const test = focus ? `/dashboard/labtest/${focus.id}` : "/dashboard/labtest";
  return (
    <BlockFrame id="comparar" more={{ href: test, label: focus ? "Abrir o teste" : "LabTest" }}>
      {!data ? (
        <Failed />
      ) : !focus ? (
        <Empty action={{ href: "/dashboard/labtest/new", label: "Criar um teste" }}>Rode o mesmo teste com duas versões do robô e veja aqui qual rende mais.</Empty>
      ) : !rows.length ? (
        <Empty action={{ href: test, label: "Ver os gráficos do teste" }}>“{focus.name}” ainda não tem execuções com placar. Leituras de sensor e motor se comparam na página do teste.</Empty>
      ) : (
        <div className="border-y border-base-300 py-4">
          <p className="mb-3 text-sm text-base-content/75">
            <span className="font-semibold text-base-content">{focus.name}</span>, em pontos. Cada ponto é uma execução; o traço é a média.
          </p>
          <ul className="space-y-4">
            {rows.map((r, i) => (
              <li key={r.id ?? "sem"} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-1 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_5.5rem] sm:items-center">
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug">{r.label}</p>
                  {r.changes.length > 0 && <p className={`${sub} line-clamp-2`}>{r.changes.join("; ")}</p>}
                </div>
                <div className="bench-strip max-sm:order-last max-sm:col-span-2" data-current={i === rows.length - 1 || undefined} aria-hidden="true">
                  {r.runs.map((x, n) => (
                    <span key={x.id} className="bench-dot" style={{ left: `${at(x.score!)}%`, translate: `0 ${stack(r.runs.slice(0, n).filter((y) => y.score === x.score).length)}px` }} title={`Execução ${x.number}: ${points(x.score!)} pts, ${dayLabel(x.at)}`} />
                  ))}
                  <span className="bench-mean" style={{ left: `${at(r.mean)}%` }} title={`Média: ${points(r.mean)} pts`} />
                </div>
                <p className="text-right text-sm tabular-nums">
                  <span className="text-lg font-black">{points(r.mean)}</span>
                  {r.delta !== null && Math.round(r.delta) !== 0 && <span className={`block ${sub}`}>{r.delta > 0 ? "+" : "−"}{points(Math.abs(r.delta))} na média</span>}
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-1 grid gap-x-5 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_5.5rem]" aria-hidden="true">
            <p className={`flex justify-between tabular-nums sm:col-start-2 ${sub}`}>
              <span>{points(min)}</span>
              <span>{points(max)}</span>
            </p>
          </div>
          {rows.length === 1 && <p className="mt-3 text-sm leading-relaxed text-base-content/75">Só uma configuração tem execuções. Registre uma nova versão no teste quando mudar o robô para comparar as duas.</p>}
          <details className="mt-3 text-sm">
            <summary className="w-fit cursor-pointer rounded-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Ver em tabela</summary>
            <div className="mt-2 overflow-x-auto">
              <ToolTable>
                <thead>
                  <tr>
                    <th>Versão</th>
                    <th className="text-right">Execuções</th>
                    <th className="text-right">Menor</th>
                    <th className="text-right">Média</th>
                    <th className="text-right">Maior</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id ?? "sem"}>
                      <td>{r.label}</td>
                      <td className="text-right">{r.runs.length}</td>
                      <td className="text-right">{points(Math.min(...r.runs.map((x) => x.score!)))}</td>
                      <td className="text-right">{points(r.mean)}</td>
                      <td className="text-right">{points(Math.max(...r.runs.map((x) => x.score!)))}</td>
                    </tr>
                  ))}
                </tbody>
              </ToolTable>
            </div>
          </details>
        </div>
      )}
    </BlockFrame>
  );
}

async function Members({ scope }: BenchLoads) {
  if (scope.type !== "team") return null;
  const data = await attempt("integrantes", () => loadMembers(scope.teamId));
  return (
    <BlockFrame id="integrantes" more={{ href: `/dashboard/team/${scope.teamId}`, label: "Abrir a equipe" }}>
      {!data ? (
        <Failed />
      ) : (
        // `relative`: o texto só para leitor de tela não pode escapar da caixa que rola.
        <div className="relative overflow-x-auto border-y border-base-300">
          <ToolTable className="min-w-[34rem]">
            <thead>
              <tr>
                <th>Pessoa</th>
                <th className="text-right">Em aberto</th>
                <th className="text-right">Atrasadas</th>
                <th className="text-right">Feitas em 7 dias</th>
                <th className="text-right">Execuções em 7 dias</th>
                <th>{data.lastSession ? <span title={data.lastSession}>Último treino</span> : "Treino"}</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((m) => (
                <tr key={m.id}>
                  <td>
                    <span className="font-semibold">{m.name}</span>
                    <span className="block text-base-content/70">{roleLabel(m.role)}</span>
                  </td>
                  <td className="text-right">{m.open}</td>
                  <td className={`text-right ${m.late ? "font-bold text-error" : ""}`}>{m.late}</td>
                  <td className="text-right">{m.done}</td>
                  <td className="text-right">{m.runs}</td>
                  <td>{m.present === null ? "Sem registro" : m.present ? "Presente" : "Faltou"}</td>
                </tr>
              ))}
            </tbody>
          </ToolTable>
        </div>
      )}
    </BlockFrame>
  );
}

const minutes = (a: Date, b: Date | null) => (b ? Math.max(1, Math.round((b.getTime() - a.getTime()) / 60_000)) : null);

async function Telemetry({ scope }: BenchLoads) {
  const rows = await attempt("telemetria", () => loadTelemetry(scope));
  return (
    <BlockFrame id="telemetria" more={{ href: "/dashboard/labtest/anatix", label: "Anatix" }}>
      {!rows ? (
        <Failed />
      ) : !rows.length ? (
        <Empty action={{ href: "/dashboard/labtest/anatix", label: "Conectar o robô" }}>Com o robô conectado, sensores, motores e estados ficam gravados para você abrir ao lado do teste.</Empty>
      ) : (
        <Rows>
          {rows.map((s) => {
            const min = minutes(s.startedAt, s.endedAt);
            return (
              <li key={s.id} className="py-3">
                <Link href={`/dashboard/labtest/anatix/${s.labId}`} className={rowLink}>
                  {s.lab}
                </Link>
                <p className={`mt-0.5 ${sub}`}>
                  {[dayLabel(s.startedAt), min && `${min} min`, `${s.frames.toLocaleString("pt-BR")} leituras`].filter(Boolean).join(", ")}
                  {s.dropped > 0 && `. ${s.dropped} perdidas`}
                </p>
              </li>
            );
          })}
        </Rows>
      )}
    </BlockFrame>
  );
}

async function Goals({ scope }: BenchLoads) {
  const rows = await attempt("metas", () => loadGoals(scope));
  return (
    <BlockFrame id="metas" more={{ href: "/dashboard/labels?aba=metas", label: "Tags e metas" }}>
      {!rows ? (
        <Failed />
      ) : !rows.length ? (
        <Empty action={{ href: "/dashboard/labels?aba=metas&nova=1", label: "Criar meta" }}>Uma meta junta critérios e prazo. Testes, tarefas e páginas podem apontar para ela.</Empty>
      ) : (
        <Rows>
          {rows.map((m) => (
            <li key={m.id} className="py-3">
              <Link href={`/dashboard/labels/meta/${m.id}`} className={rowLink}>
                {m.name}
              </Link>
              <p className={`mt-0.5 ${sub}`}>
                {m.total ? `${m.done} de ${m.total} critérios` : "Sem critérios"}
                {m.dueAt && `, prazo ${dueLabel(m.dueAt)}`}
              </p>
              {m.total > 0 && (
                <div className="mt-2 flex gap-1" aria-hidden="true">
                  {Array.from({ length: Math.min(m.total, 20) }, (_, i) => (
                    <span key={i} className={`h-2 max-w-8 flex-1 rounded-sm border ${i < m.done ? "border-success bg-success" : "border-base-content/35"}`} />
                  ))}
                </div>
              )}
            </li>
          ))}
        </Rows>
      )}
    </BlockFrame>
  );
}

async function ClassRoom({ scope }: BenchLoads) {
  const data = await attempt("turma", () => teachingOverview(scope));
  const hardest = data?.hardest?.items.length ? data.hardest : null;
  return (
    <BlockFrame id="turma" more={{ href: "/dashboard/ensino/provas", label: "Provas" }}>
      {!data ? (
        <Failed />
      ) : !data.open.length && !data.recent.length ? (
        <Empty action={{ href: "/dashboard/ensino/provas?novo=1", label: "Montar uma prova" }}>Abra uma prova e passe o código para a turma. As entregas e as questões mais erradas chegam aqui.</Empty>
      ) : (
        <div className="space-y-6">
          {data.open.length > 0 && (
            <Rows>
              {data.open.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <Link href={`/dashboard/ensino/provas/${e.id}`} className={rowLink}>
                      {e.title}
                    </Link>
                    <p className={`mt-0.5 ${sub}`}>
                      {e.answered} {e.answered === 1 ? "entrega" : "entregas"}
                      {e.code && (
                        <>
                          , código <strong className="font-mono text-base-content">{showCode(e.code)}</strong>
                        </>
                      )}
                    </p>
                  </div>
                  <PhaseTag phase={e.phase} />
                </li>
              ))}
            </Rows>
          )}
          {hardest && (
            <div>
              <h3 className="mb-1.5 text-sm font-bold">Questões mais erradas em {hardest.title}</h3>
              <Rows>
                {hardest.items.map((q, i) => (
                  <li key={i} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                    <span className="line-clamp-2">{q.statement}</span>
                    <span className="shrink-0 tabular-nums text-base-content/75">
                      {q.wrong} de {q.answered} erraram
                    </span>
                  </li>
                ))}
              </Rows>
            </div>
          )}
          {data.recent.length > 0 && (
            <div>
              <h3 className="mb-1.5 text-sm font-bold">Últimas entregas</h3>
              <Rows>
                {data.recent.map((r) => (
                  <li key={r.id} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
                    <Link href={`/dashboard/ensino/provas/${r.examId}`} className="min-w-0 truncate hover:text-primary">
                      <strong>{r.name}</strong>, {dayLabel(r.at)}
                    </Link>
                    <span className="shrink-0 font-semibold tabular-nums">{r.pct}%</span>
                  </li>
                ))}
              </Rows>
            </div>
          )}
        </div>
      )}
    </BlockFrame>
  );
}

/** A aula de hoje vem antes do que foi editado por último. */
function todayFirst(docs: TeachingDoc[]) {
  const today = dayKey(new Date());
  const now = docs.filter((d) => d.scheduledOn === today && !d.taughtAt && d.kind === "aula");
  return [...now, ...docs.filter((d) => !now.includes(d))].slice(0, 5);
}

async function Lessons({ scope }: BenchLoads) {
  const docs = await attempt("aulas", () => listTeachingDocs(scope));
  return (
    <BlockFrame id="aulas" more={{ href: "/dashboard/ensino/planos", label: "Planos" }}>
      {!docs ? (
        <Failed />
      ) : !docs.length ? (
        <Empty action={{ href: "/dashboard/ensino/montar", label: "Montar aula" }}>Planos ficam só com você. Aulas podem ser publicadas para a turma por link.</Empty>
      ) : (
        <Rows>
          {todayFirst(docs).map((d) => (
            <li key={d.id} className="py-3">
              <Link href={`/dashboard/documents/${d.id}`} className={rowLink}>
                {d.title || "Sem título"}
              </Link>
              {d.kind === "aula" && d.scheduledOn === dayKey(new Date()) && !d.taughtAt && (
                <Link href={`/apresentar/${d.id}`} className="mt-1 block w-fit text-sm font-semibold underline underline-offset-4">
                  Dar aula{d.className && `, ${d.className}`}
                </Link>
              )}
              <p className={`mt-0.5 ${sub}`}>
                {d.kind === "plano" ? "Plano" : d.slug ? (d.changed ? "Aula publicada, com mudanças por publicar" : "Aula publicada") : "Aula em rascunho"}, {dayLabel(d.updatedAt)}
              </p>
            </li>
          ))}
        </Rows>
      )}
    </BlockFrame>
  );
}

const LIVE = { live: { label: "Ao vivo", tone: "success" }, draft: { label: "Rascunho", tone: "outline" }, finished: { label: "Encerrado", tone: "paper" } } as const;

async function ShowLive({ showlive }: BenchLoads) {
  const events = await showlive;
  return (
    <BlockFrame id="showlive" more={{ href: SHOWLIVE_URL, label: "ShowLive" }}>
      {!events ? (
        <Empty>Não deu para falar com o ShowLive agora. O placar e o telão continuam funcionando por lá.</Empty>
      ) : !events.length ? (
        <Empty action={{ href: SHOWLIVE_URL, label: "Criar no ShowLive" }}>Você ainda não participa de nenhum evento no ShowLive.</Empty>
      ) : (
        <Rows>
          {events.slice(0, 5).map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1 basis-56">
                <p className="flex flex-wrap items-center gap-2">
                  <TextLink href={e.hubUrl} variant="quiet" className="text-[15px] font-medium">
                    {e.name}
                  </TextLink>
                  <ToolTag tone={LIVE[e.status].tone}>{LIVE[e.status].label}</ToolTag>
                </p>
                <p className={`mt-0.5 ${sub}`}>
                  {e.kind}, {e.teams} {e.teams === 1 ? "equipe" : "equipes"}, {e.scores} {e.scores === 1 ? "nota" : "notas"}
                  {e.code && (
                    <>
                      , código <strong className="font-mono text-base-content">{e.code}</strong>
                    </>
                  )}
                </p>
              </div>
              {e.liveUrl && (
                <div className="flex gap-1.5">
                  <a href={e.liveUrl} target="_blank" rel="noopener noreferrer" className={toolButton()}>
                    Abrir telão
                    <span className="sr-only"> de {e.name} (abre em nova aba)</span>
                  </a>
                  <ShareButton title={e.name} url={e.liveUrl} />
                </div>
              )}
            </li>
          ))}
        </Rows>
      )}
    </BlockFrame>
  );
}

async function Competitions({ scope }: BenchLoads) {
  const data = await attempt("competições", () => loadCompetitions(scope.userId));
  const today = brasiliaToday();
  return (
    <BlockFrame id="competicoes" more={{ href: "/news?categoria=eventos#lista", label: "Todos os eventos" }}>
      {!data ? (
        <Failed />
      ) : !data.events.length ? (
        <Empty action={{ href: "/news", label: "Abrir o NECTA" }}>Nenhum evento publicado por enquanto. Quando a organização divulgar as datas, elas aparecem aqui.</Empty>
      ) : (
        <Rows>
          {data.events.map((e) => {
            const left = e.registrationDeadline ? daysUntil(e.registrationDeadline, today) : -1;
            return (
              <li key={e.slug} className="py-3">
                <Link href={`/news/${encodeURIComponent(e.slug)}`} className={rowLink}>
                  {e.title}
                </Link>
                <p className={`mt-0.5 ${sub}`}>
                  {dateLabel(e)}. {[e.league, TYPE_LABEL[e.type], placeLabel(e)].filter(Boolean).join(", ")}
                </p>
                {(e.mine || (left >= 0 && left <= 21)) && (
                  <p className="mt-1 text-[13px] font-semibold first-letter:uppercase">
                    {[e.mine && "Da sua liga", left >= 0 && left <= 21 && (left === 0 ? "inscrição termina hoje" : `inscrição termina em ${left} ${left === 1 ? "dia" : "dias"}`)].filter(Boolean).join(", ")}
                  </p>
                )}
              </li>
            );
          })}
        </Rows>
      )}
    </BlockFrame>
  );
}

async function Leagues({ scope }: BenchLoads) {
  const rows = await attempt("ligas", () => loadLeagues(scope.userId));
  return (
    <BlockFrame id="ligas" more={{ href: "/dashboard/leagues", label: "Gerenciar" }}>
      {!rows ? (
        <Failed />
      ) : !rows.length ? (
        <Empty action={{ href: "/dashboard/leagues", label: "Escolher ligas" }}>Marque as ligas de que você gosta para ver regras, pontuador e eventos aqui.</Empty>
      ) : (
        <Rows>
          {rows.map((l) => (
            <li key={l.id} className="py-3">
              {l.key ? (
                <Link href={`/${l.key}`} className={rowLink}>
                  {l.name}
                </Link>
              ) : (
                <p className="text-[15px] font-medium leading-snug">{l.name}</p>
              )}
              <p className={`mt-0.5 ${sub}`}>{[l.relation, l.season].filter(Boolean).join(", ")}</p>
              {l.key && (
                <p className="mt-1.5 flex gap-4 text-[13px] font-semibold">
                  <TextLink href={`/${l.key}/score`} variant="inline" aria-label={`Pontuador da ${l.label}`}>
                    Pontuador
                  </TextLink>
                  <TextLink href={`/${l.key}/docs`} variant="inline" aria-label={`Regras da ${l.label}`}>
                    Regras
                  </TextLink>
                </p>
              )}
            </li>
          ))}
        </Rows>
      )}
    </BlockFrame>
  );
}

/** Funcionam sem equipe e sem robô na mesa. */
const TRY = [
  { href: "/obr/simulador", title: "Simulador do Resgate", detail: "Programe em blocos ou C++ e veja o robô na arena." },
  { href: "/fll/quickbrick", title: "QuickBrick da FLL", detail: "Desenhe a trajetória e a estratégia por cima da mesa." },
  { href: "/obr/teorica/testes", title: "Testes da OBR Teórica", detail: "Questões por nível, com explicação." },
];

async function Learn() {
  const news = (await attempt("tutoriais", () => getLatestNews(3))) ?? [];
  return (
    <BlockFrame id="aprender" more={{ href: "/recursos", label: "Todos os recursos" }}>
      <Rows>
        {TRY.map((t) => (
          <li key={t.href} className="py-3">
            <Link href={t.href} className={rowLink}>
              {t.title}
            </Link>
            <p className={`mt-0.5 ${sub}`}>{t.detail}</p>
          </li>
        ))}
        {news.map((n) => (
          <li key={n.slug} className="py-3">
            <Link href={newsHref(n.slug)} className={rowLink}>
              {n.title}
            </Link>
            <p className={`mt-0.5 ${sub}`}>{n.category ?? "NECTA"}, no NECTA</p>
          </li>
        ))}
      </Rows>
    </BlockFrame>
  );
}

async function Recent({ scope }: BenchLoads) {
  const items = await attempt("recentes", () => loadRecent(scope));
  return (
    <BlockFrame id="continuar">
      {!items ? (
        <Failed />
      ) : !items.length ? (
        <Empty>Páginas, testes, quadros e projetos que você abrir ficam aqui para voltar com um toque.</Empty>
      ) : (
        <Rows>
          {items.map((r) => (
            <li key={`${r.kind}-${r.id}`} className="flex items-center gap-3 py-2.5">
              <ResourceIcon kind={r.kind} emoji={r.icon} />
              <div className="min-w-0 flex-1">
                <Link href={r.href} className={`${rowLink} truncate`}>
                  {r.title}
                </Link>
                <p className={sub}>
                  {RESOURCE_LABEL[r.kind]}, {dayLabel(r.visitedAt)}
                </p>
              </div>
            </li>
          ))}
        </Rows>
      )}
    </BlockFrame>
  );
}

async function TeamFeed({ scope }: BenchLoads) {
  if (scope.type !== "team") return null;
  const items = await attempt("equipe", () => getTeamActivity(scope.teamId, { limit: 5 }));
  return (
    <BlockFrame id="equipe" more={{ href: `/dashboard/team/${scope.teamId}?tab=feed`, label: "Ver tudo" }}>
      {!items ? (
        <Failed />
      ) : !items.length ? (
        <Empty>O que a equipe criar, testar e concluir aparece aqui.</Empty>
      ) : (
        <Rows>
          {items.map((item) => (
            <ActivityItem key={item.id} teamId={scope.teamId} item={item} compact />
          ))}
        </Rows>
      )}
    </BlockFrame>
  );
}

export const BLOCK_VIEW: Record<BlockId, (loads: BenchLoads) => Promise<ReactNode>> = {
  fazer: Tasks,
  agenda: Agenda,
  decidir: Decisions,
  comparar: Compare,
  integrantes: Members,
  telemetria: Telemetry,
  metas: Goals,
  turma: ClassRoom,
  aulas: Lessons,
  showlive: ShowLive,
  competicoes: Competitions,
  ligas: Leagues,
  aprender: Learn,
  continuar: Recent,
  equipe: TeamFeed,
};

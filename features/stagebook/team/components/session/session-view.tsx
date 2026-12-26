"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CircleStop,
  Clock,
  Cpu,
  FlaskConical,
  Link2,
  Loader2,
  MapPin,
  NotebookPen,
  Pencil,
  Play,
  Trash2,
  Trophy,
  Unlink,
  UserCheck,
  Users,
} from "lucide-react";
import {
  checkIn,
  deleteTrainingSession,
  endTrainingSession,
  linkExecution,
  removeAttendee,
  startTrainingSession,
  unlinkAnatixSession,
  unlinkExecution,
  updateTrainingSession,
} from "@/features/stagebook/actions/training";
import type { TrainingSessionDetail } from "@/features/stagebook/lib/training-queries";
import {
  SESSION_KINDS,
  SESSION_KIND_LABEL,
  sessionKindLabel,
  sessionStatusLabel,
  type SessionExecutionDTO,
  type SessionKind,
} from "@/features/stagebook/types/training";
import { ConfirmDialog, Modal } from "@/features/stagebook/components/modal";
import { PersonAvatar } from "../team-avatar";
import { RosterGrid } from "./roster-grid";
import { useActionRunner } from "./use-action";
import { teamToolHref } from "@/features/stagebook/team/lib/team-links";
import { ToolBadge, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolActions, ToolCheckbox, ToolTable, ToolTag, ToolTextarea, toolGroup } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";

type Member = { userId: string; name: string | null; avatarUrl: string | null };

const STATUS_BADGE: Record<string, string> = {
  planejada: "badge-ghost",
  em_andamento: "badge-success",
  encerrada: "badge-neutral",
};

const fmtNum = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const fmtDateTime = (iso: string) =>
  new Date(iso)
    .toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
    .replace(/\./g, "");
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function fmtDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}

/** Cronômetro da sessão em andamento (atualiza a cada 30 s). */
function useElapsedMinutes(startedAt: string | null, running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [running]);
  if (!startedAt) return null;
  return Math.max(0, Math.round((now - new Date(startedAt).getTime()) / 60_000));
}

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SessionView({
  detail,
  members,
  viewerId,
  canDelete,
  canEditRoster,
  canChangeKindToCompetition,
}: {
  detail: TrainingSessionDetail;
  members: Member[];
  viewerId: string;
  canDelete: boolean;
  canEditRoster: boolean;
  canChangeKindToCompetition: boolean;
}) {
  const { session, attendees, executions, anatix } = detail;
  const summary = session.summary;
  const teamId = session.teamId;
  const { run, isPending, router } = useActionRunner();

  const running = session.status === "em_andamento";
  const ended = session.status === "encerrada";
  const elapsed = useElapsedMinutes(session.startedAt, running);
  const attendeeIds = new Set(attendees.map((a) => a.userId));
  const memberById = new Map(members.map((m) => [m.userId, m]));
  const checkedIn = attendeeIds.has(viewerId);

  const [confirm, setConfirm] = useState<"end" | "delete" | null>(null);
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);

  // Execuções agrupadas por teste, na ordem em que aconteceram.
  const byTest = new Map<string, { name: string; items: SessionExecutionDTO[] }>();
  for (const e of executions) {
    const g = byTest.get(e.testId) ?? { name: e.testName, items: [] };
    g.items.push(e);
    byTest.set(e.testId, g);
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <header className="rounded-lg border border-base-300 bg-base-100">
        <div className="flex flex-col gap-2 gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <ToolBadge className={STATUS_BADGE[session.status] ?? "badge-ghost"}>
                  {running && <span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-current" />}
                  {sessionStatusLabel(session.status)}
                </ToolBadge>
                <ToolTag tone="outline">{sessionKindLabel(session.kind)}</ToolTag>
              </div>
              <h1 className="truncate text-xl font-bold">{session.title}</h1>
              <p
                className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-base-content/55"
                suppressHydrationWarning
              >
                {session.status === "planejada" && session.scheduledFor && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock size={12} /> {fmtDateTime(session.scheduledFor)}
                  </span>
                )}
                {session.startedAt && (
                  <span className="inline-flex items-center gap-1">
                    <Play size={12} /> {fmtDateTime(session.startedAt)}
                    {session.endedAt && ` – ${fmtTime(session.endedAt)}`}
                  </span>
                )}
                {running && elapsed !== null && (
                  <span className="inline-flex items-center gap-1 font-medium text-success">
                    <Clock size={12} /> {fmtDuration(elapsed)}
                  </span>
                )}
                {ended && typeof summary.durationMin === "number" && (
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} /> {fmtDuration(summary.durationMin)}
                  </span>
                )}
                {session.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} /> {session.location}
                  </span>
                )}
                {session.creatorName && <span>criada por {session.creatorName}</span>}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!ended && (
                <ToolButton
                  type="button"
                  variant="ghost" className="size-8 px-0"
                  title="Editar"
                  aria-label="Editar sessão"
                  onClick={() => setEditing(true)}
                >
                  <Pencil size={15} />
                </ToolButton>
              )}
              {canDelete && (
                <ToolButton
                  type="button"
                  variant="ghost" className="size-8 px-0 text-base-content/50 hover:bg-error/10 hover:text-error"
                  title="Excluir"
                  aria-label="Excluir sessão"
                  onClick={() => setConfirm("delete")}
                >
                  <Trash2 size={15} />
                </ToolButton>
              )}
              {session.status === "planejada" && (
                <ToolButton
                  type="button"
                  className="border-success/40 text-success hover:border-success hover:bg-success hover:text-success-content gap-1.5"
                  disabled={isPending}
                  onClick={() => run(() => startTrainingSession(teamId, session.id), { success: "Sessão iniciada." })}
                >
                  {isPending ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                  Iniciar
                </ToolButton>
              )}
              {running && (
                <ToolButton
                  type="button"
                  variant="danger" className="gap-1.5"
                  disabled={isPending}
                  onClick={() => setConfirm("end")}
                >
                  <CircleStop size={14} /> Encerrar
                </ToolButton>
              )}
            </div>
          </div>

          {running && (
            <p className="rounded-lg bg-success/10 px-3 py-2 text-xs text-base-content/70">
              Execuções lançadas nos LabTests da equipe e conexões do Anatix estão sendo registradas aqui. Sem
              atividade por 6 h, a sessão é encerrada automaticamente.
            </p>
          )}
        </div>
      </header>

      {/* Resumo (encerrada) */}
      {ended && <SummaryCard teamId={teamId} summary={summary} memberById={memberById} />}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <RosterGrid
            teamId={teamId}
            sessionId={session.id}
            status={session.status}
            kind={session.kind}
            roundCount={session.roundCount}
            currentRound={session.currentRound}
            rosterPublishedAt={session.rosterPublishedAt}
            rosterDirty={session.rosterDirty}
            dutyRoles={detail.dutyRoles}
            assignments={detail.assignments}
            members={members}
            attendeeIds={attendeeIds}
            canEdit={canEditRoster}
          />

          {/* Execuções */}
          <section className="rounded-lg border border-base-300 bg-base-100">
            <div className="flex flex-col gap-2 gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <FlaskConical size={15} className="text-primary" /> Execuções
                  <ToolBadge tone="paper">{executions.length}</ToolBadge>
                </h3>
                {detail.unlinkedExecutions.length > 0 && (
                  <ToolButton type="button" variant="ghost" size="xs" className="gap-1" onClick={() => setLinking(true)}>
                    <Link2 size={12} /> Vincular execuções
                  </ToolButton>
                )}
              </div>
              {executions.length === 0 ? (
                <p className="py-4 text-sm text-base-content/50">
                  {running
                    ? "Lance execuções em qualquer LabTest da equipe e elas aparecem aqui."
                    : "Nenhuma execução registrada nesta sessão."}
                </p>
              ) : (
                <div className="space-y-4">
                  {[...byTest.entries()].map(([testId, g]) => (
                    <div key={testId}>
                      <a
                        href={teamToolHref(teamId, `/dashboard/labtest/${testId}`)}
                        className="mb-1 inline-flex items-center gap-1.5 text-sm font-medium hover:text-primary"
                      >
                        {g.name} <ToolBadge tone="paper" className="h-4 px-1 text-[10px]">{g.items.length}</ToolBadge>
                      </a>
                      <ul className="divide-y divide-base-200 rounded-lg border border-base-200">
                        {g.items.map((e) => (
                          <li key={e.id} className="flex items-center gap-3 px-3 py-1.5 text-sm">
                            <span className="w-10 text-xs text-base-content/45">#{e.executionNumber}</span>
                            <span className="w-20 font-semibold tabular-nums">
                              {e.score !== null ? `${fmtNum(e.score)} pts` : "—"}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-xs text-base-content/60">
                              {e.operatorId ? (e.operatorName ?? "Membro") : "Autor desconhecido"}
                            </span>
                            <span className="text-xs text-base-content/45" suppressHydrationWarning>
                              {fmtTime(e.createdAt)}
                            </span>
                            <ToolButton
                              type="button"
                              variant="ghost" size="xs" className="size-7 px-0 text-base-content/35 hover:text-error"
                              title="Desvincular desta sessão"
                              aria-label={`Desvincular execução ${e.executionNumber}`}
                              disabled={isPending}
                              onClick={() => run(() => unlinkExecution(teamId, session.id, e.id))}
                            >
                              <Unlink size={12} />
                            </ToolButton>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Anatix */}
          {anatix.length > 0 && (
            <section className="rounded-lg border border-base-300 bg-base-100">
              <div className="flex flex-col gap-2 p-4">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <Cpu size={15} className="text-primary" /> Sessões Anatix
                  <ToolBadge tone="paper">{anatix.length}</ToolBadge>
                </h3>
                <ul className="divide-y divide-base-200">
                  {anatix.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-2 text-sm">
                      <a href={teamToolHref(teamId, `/dashboard/labtest/anatix/${a.labId}`)} className="min-w-0 flex-1 hover:text-primary">
                        <p className="truncate font-medium">{a.labName}</p>
                        <p className="text-xs text-base-content/50" suppressHydrationWarning>
                          {[a.robotName, `${fmtNum(a.frameCount)} frames`, fmtTime(a.startedAt)]
                            .filter(Boolean)
                            .join(" · ")}
                          {!a.endedAt && " · conectado"}
                        </p>
                      </a>
                      <ToolButton
                        type="button"
                        variant="ghost" size="xs" className="size-7 px-0 text-base-content/35 hover:text-error"
                        title="Desvincular desta sessão"
                        aria-label="Desvincular sessão Anatix"
                        disabled={isPending}
                        onClick={() => run(() => unlinkAnatixSession(teamId, session.id, a.id))}
                      >
                        <Unlink size={12} />
                      </ToolButton>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>

        <div className="space-y-5">
          {/* Presença */}
          <section className="rounded-lg border border-base-300 bg-base-100">
            <div className="flex flex-col gap-2 gap-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <Users size={15} className="text-primary" /> Presença
                  <ToolBadge tone="paper">
                    {attendees.length}/{members.length}
                  </ToolBadge>
                </h3>
                {!ended && !checkedIn && (
                  <ToolButton
                    type="button"
                    size="xs" className="border-success/40 text-success hover:border-success hover:bg-success hover:text-success-content gap-1"
                    disabled={isPending}
                    onClick={() => run(() => checkIn(teamId, session.id), { success: "Presença marcada." })}
                  >
                    <UserCheck size={12} /> Estou aqui
                  </ToolButton>
                )}
              </div>
              <ul className="space-y-1">
                {members.map((m) => {
                  const present = attendeeIds.has(m.userId);
                  return (
                    <li key={m.userId}>
                      <button
                        type="button"
                        className={`flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-sm transition-colors ${
                          ended ? "cursor-default" : "hover:bg-base-200"
                        } ${present ? "" : "opacity-45"}`}
                        disabled={ended || isPending}
                        title={ended ? undefined : present ? "Tirar presença" : "Marcar presença"}
                        onClick={() =>
                          run(() =>
                            present ? removeAttendee(teamId, session.id, m.userId) : checkIn(teamId, session.id, m.userId),
                          )
                        }
                      >
                        <PersonAvatar name={m.name} imageUrl={m.avatarUrl} size="size-7" />
                        <span className="min-w-0 flex-1 truncate">
                          {m.name ?? "Sem nome"}
                          {m.userId === viewerId && <span className="ml-1 text-xs text-base-content/40">(você)</span>}
                        </span>
                        {present && <UserCheck size={14} className="shrink-0 text-success" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          <NotesCard
            key={session.notes ?? ""}
            initial={session.notes ?? ""}
            onSave={(notes) => run(() => updateTrainingSession(teamId, session.id, { notes }), { success: "Notas salvas." })}
            pending={isPending}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirm === "end"}
        title="Encerrar a sessão?"
        description="O resumo é calculado agora, e novas execuções deixam de ser registradas nela."
        confirmLabel="Encerrar"
        pending={isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          run(() => endTrainingSession(teamId, session.id), {
            success: "Sessão encerrada.",
            onDone: () => setConfirm(null),
          })
        }
      />
      <ConfirmDialog
        open={confirm === "delete"}
        title={`Excluir “${session.title}”?`}
        description="As execuções e sessões Anatix continuam existindo, só deixam de estar agrupadas. Não pode ser desfeito."
        pending={isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          run(() => deleteTrainingSession(teamId, session.id), {
            success: "Sessão excluída.",
            onDone: () => router.push(`/dashboard/team/${teamId}?tab=treinos`),
          })
        }
      />

      {editing && (
        <EditModal
          session={session}
          canChooseCompetition={canChangeKindToCompetition}
          pending={isPending}
          onClose={() => setEditing(false)}
          onSave={(input) =>
            run(() => updateTrainingSession(teamId, session.id, input), {
              success: "Sessão atualizada.",
              onDone: () => setEditing(false),
            })
          }
        />
      )}

      {linking && (
        <LinkModal
          executions={detail.unlinkedExecutions}
          pending={isPending}
          onClose={() => setLinking(false)}
          onLink={(ids) =>
            run(() => linkExecution(teamId, session.id, ids), {
              success: ids.length === 1 ? "Execução vinculada." : `${ids.length} execuções vinculadas.`,
              onDone: () => setLinking(false),
            })
          }
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function SummaryCard({
  teamId,
  summary,
  memberById,
}: {
  teamId: string;
  summary: TrainingSessionDetail["session"]["summary"];
  memberById: Map<string, Member>;
}) {
  const name = (id: string | null) => (id ? (memberById.get(id)?.name ?? "Ex-membro") : "Autor desconhecido");
  const stats = [
    { label: "Duração", value: typeof summary.durationMin === "number" ? fmtDuration(summary.durationMin) : "—" },
    { label: "Presentes", value: String(summary.attendees ?? 0) },
    { label: "Execuções", value: String(summary.executions ?? 0) },
    { label: "Sessões Anatix", value: String(summary.anatix?.length ?? 0) },
  ];

  return (
    <section className="rounded-lg border border-base-300 bg-base-100">
      <div className="flex flex-col gap-2 gap-4 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Trophy size={15} className="text-primary" /> Resumo
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl bg-base-200/60 px-3 py-2">
              <p className="text-lg font-bold leading-tight">{s.value}</p>
              <p className="text-xs text-base-content/55">{s.label}</p>
            </div>
          ))}
        </div>

        {!!summary.tests?.length && (
          <div className="overflow-x-auto">
            <ToolTable>
              <thead>
                <tr>
                  <th>Teste</th>
                  <th className="text-right">Rodadas</th>
                  <th className="text-right">Melhor</th>
                  <th className="text-right">Média</th>
                  <th className="text-right">vs. sessão anterior</th>
                </tr>
              </thead>
              <tbody>
                {summary.tests.map((t) => {
                  const delta = t.avg !== null && t.prevAvg !== null ? t.avg - t.prevAvg : null;
                  return (
                    <tr key={t.testId}>
                      <td>
                        <a href={teamToolHref(teamId, `/dashboard/labtest/${t.testId}`)} className="hover:text-primary">
                          {t.name}
                        </a>
                      </td>
                      <td className="text-right tabular-nums">{t.runs}</td>
                      <td className="text-right tabular-nums">{t.best !== null ? fmtNum(t.best) : "—"}</td>
                      <td className="text-right tabular-nums">{t.avg !== null ? fmtNum(t.avg) : "—"}</td>
                      <td className="text-right tabular-nums">
                        {delta === null ? (
                          <span className="text-base-content/35">—</span>
                        ) : (
                          <span className={`inline-flex items-center gap-0.5 ${delta >= 0 ? "text-success" : "text-error"}`}>
                            {delta >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                            {delta >= 0 ? "+" : ""}
                            {fmtNum(delta)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </ToolTable>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {!!summary.byOperator?.length && (
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-base-content/45">
                <Activity size={12} /> Por operador
              </p>
              <ul className="space-y-1 text-sm">
                {summary.byOperator.map((o) => (
                  <li key={o.userId ?? "?"} className="flex justify-between gap-3">
                    <span className="truncate">{name(o.userId)}</span>
                    <span className="tabular-nums text-base-content/60">
                      {o.runs} {o.runs === 1 ? "rodada" : "rodadas"}
                      {o.avg !== null && ` · média ${fmtNum(o.avg)}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!!summary.byDuty?.length && (
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-base-content/45">
                <Users size={12} /> Por função
              </p>
              <ul className="space-y-1 text-sm">
                {summary.byDuty.map((d) => (
                  <li key={`${d.dutyRoleId}:${d.userId}`} className="flex justify-between gap-3">
                    <span className="truncate">
                      {d.label}: {name(d.userId)}
                      {d.rounds.length > 0 && (
                        <span className="text-base-content/45"> ({d.rounds.map((r) => `R${r}`).join(", ")})</span>
                      )}
                    </span>
                    <span className="shrink-0 tabular-nums text-base-content/60">
                      {d.runs ? `${d.runs} · ${d.avg !== null ? `média ${fmtNum(d.avg)}` : "—"}` : "sem execuções"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function NotesCard({ initial, onSave, pending }: { initial: string; onSave: (notes: string) => void; pending: boolean }) {
  const [value, setValue] = useState(initial);
  const dirty = value !== initial;
  return (
    <section className="rounded-lg border border-base-300 bg-base-100">
      <div className="flex flex-col gap-2 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <NotebookPen size={15} className="text-primary" /> Notas
        </h3>
        <ToolTextarea aria-label="O que funcionou, o que ajustar no próximo treino"
          className="h-28 w-full text-sm"
          maxLength={4000}
          placeholder="O que funcionou, o que ajustar no próximo treino..."
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        {dirty && (
          <div className="flex justify-end gap-2">
            <ToolButton type="button" variant="ghost" size="xs" onClick={() => setValue(initial)} disabled={pending}>
              Descartar
            </ToolButton>
            <ToolButton type="button" variant="primary" size="xs" onClick={() => onSave(value)} disabled={pending}>
              Salvar notas
            </ToolButton>
          </div>
        )}
      </div>
    </section>
  );
}

function EditModal({
  session,
  canChooseCompetition,
  pending,
  onClose,
  onSave,
}: {
  session: TrainingSessionDetail["session"];
  canChooseCompetition: boolean;
  pending: boolean;
  onClose: () => void;
  onSave: (input: { title: string; kind: string; scheduledFor: string | null; location: string | null }) => void;
}) {
  const [title, setTitle] = useState(session.title);
  const [kind, setKind] = useState<SessionKind>(session.kind as SessionKind);
  const [scheduledFor, setScheduledFor] = useState(toLocalInput(session.scheduledFor));
  const [location, setLocation] = useState(session.location ?? "");
  // Entrar ou sair de "competição" muda quem edita a escala: só staff.
  const kindLocked = !canChooseCompetition && session.kind === "competicao";

  return (
    <Modal open onClose={onClose} title="Editar sessão">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            title,
            kind,
            scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : null,
            location: location || null,
          });
        }}
      >
        <label className="flex min-w-0 flex-col">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Título</span>
          <ToolInput className="h-9 text-sm w-full" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Tipo</span>
          <div className={cn(toolGroup, "w-full")}>
            {SESSION_KINDS.map((k) => (
              <ToolButton
                key={k}
                type="button"
                variant="ghost" active={kind === k} className="flex-1"
                disabled={kindLocked || (k === "competicao" && !canChooseCompetition)}
                onClick={() => setKind(k)}
              >
                {SESSION_KIND_LABEL[k]}
              </ToolButton>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex min-w-0 flex-col">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Quando</span>
            <ToolInput
              type="datetime-local"
              className="h-9 text-sm w-full"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
            />
          </label>
          <label className="flex min-w-0 flex-col">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Local</span>
            <ToolInput className="h-9 text-sm w-full" maxLength={120} value={location} onChange={(e) => setLocation(e.target.value)} />
          </label>
        </div>
        <ToolActions>
          <ToolButton type="button" variant="ghost" onClick={onClose} disabled={pending}>
            Cancelar
          </ToolButton>
          <ToolButton type="submit" variant="primary" disabled={pending || !title.trim()}>
            {pending && <Loader2 size={14} className="animate-spin" />}
            Salvar
          </ToolButton>
        </ToolActions>
      </form>
    </Modal>
  );
}

function LinkModal({
  executions,
  pending,
  onClose,
  onLink,
}: {
  executions: SessionExecutionDTO[];
  pending: boolean;
  onClose: () => void;
  onLink: (ids: string[]) => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Modal
      open
      onClose={onClose}
      title="Vincular execuções"
      description="Execuções recentes dos testes da equipe que não estão em nenhuma sessão."
      size="lg"
    >
      <ul className="max-h-80 divide-y divide-base-200 overflow-y-auto rounded-lg border border-base-200">
        {executions.map((e) => (
          <li key={e.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-base-200/50">
              <ToolCheckbox
                checked={selected.has(e.id)}
                onChange={() => toggle(e.id)}
              />
              <span className="min-w-0 flex-1 truncate">
                {e.testName} <span className="text-base-content/45">#{e.executionNumber}</span>
              </span>
              <span className="tabular-nums">{e.score !== null ? `${fmtNum(e.score)} pts` : "—"}</span>
              <span className="w-36 text-right text-xs text-base-content/45" suppressHydrationWarning>
                {fmtDateTime(e.createdAt)}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <ToolActions>
        <ToolButton type="button" variant="ghost" onClick={onClose} disabled={pending}>
          Cancelar
        </ToolButton>
        <ToolButton
          type="button"
          variant="primary"
          disabled={pending || selected.size === 0}
          onClick={() => onLink([...selected])}
        >
          {pending && <Loader2 size={14} className="animate-spin" />}
          Vincular {selected.size > 0 ? selected.size : ""}
        </ToolButton>
      </ToolActions>
    </Modal>
  );
}

"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, ChevronRight, ListChecks, Loader2, Play, Plus, Timer } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { createTrainingSession } from "@/features/stagebook/actions/training";
import type { TeamRole } from "@/features/stagebook/lib/team-permissions";
import {
  SESSION_KINDS,
  SESSION_KIND_LABEL,
  sessionKindLabel,
  type SessionKind,
  type TrainingSessionListItem,
} from "@/features/stagebook/types/training";
import { Modal } from "@/features/stagebook/components/modal";
import { useClientToday } from "@/features/stagebook/journal/hooks/use-client-value";
import { InlineAlert, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolActions, ToolTextarea, toolButton, toolGroup } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";

/** Cor do tipo de sessão (pontinho e rótulo). */
const KIND_TONE: Record<string, string> = {
  treino: "bg-base-content/40",
  simulado: "bg-info",
  competicao: "bg-secondary",
};

const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const fmtNum = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const monthKey = (iso: string) => iso.slice(0, 7);
const monthLabel = (iso: string) => {
  const label = new Date(iso).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "hoje", "amanhã", "sábado", "24 dez"… */
function relDay(iso: string): string {
  const n = Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / DAY);
  if (n === 0) return "hoje";
  if (n === 1) return "amanhã";
  if (n === -1) return "ontem";
  if (n > 1 && n < 7) return new Date(iso).toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "");
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(/\./g, "");
}

const fmtDuration = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${min} min`);
const plural = (n: number, one: string, many: string) => `${fmtNum(n)} ${n === 1 ? one : many}`;

/** Resumo de uma linha de uma sessão encerrada. */
function summaryLine(s: TrainingSessionListItem): string {
  const sum = s.summary;
  const parts: string[] = [];
  if (typeof sum.durationMin === "number") parts.push(fmtDuration(sum.durationMin));
  parts.push(plural(sum.attendees ?? s.attendeeCount, "presente", "presentes"));
  parts.push(plural(sum.executions ?? s.executionCount, "execução", "execuções"));
  const top = sum.tests?.find((t) => t.best !== null);
  if (top && top.best !== null) parts.push(`${top.name}: melhor ${fmtNum(top.best)}`);
  return parts.join(" · ");
}

/** Bloquinho de data: dia do mês + mês abreviado (ou um ícone, sem data). */
function DateChip({ iso, tone = "neutral" }: { iso: string | null; tone?: "neutral" | "live" }) {
  if (!iso) {
    return (
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-base-200 text-base-content/40">
        <CalendarClock size={16} />
      </span>
    );
  }
  const d = new Date(iso);
  return (
    <span
      suppressHydrationWarning
      className={`flex size-11 shrink-0 flex-col items-center justify-center rounded-lg leading-none ${
        tone === "live" ? "bg-success/15 text-success" : "bg-base-200 text-base-content/55"
      }`}
    >
      <span className="text-[15px] font-bold text-base-content">{d.getDate()}</span>
      <span className="mt-0.5 text-[9px] uppercase tracking-wide">
        {d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
      </span>
    </span>
  );
}

/** Tipo da sessão: pontinho colorido + rótulo. */
function KindTag({ kind }: { kind: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-base-content/55">
      <span className={`size-1.5 rounded-full ${KIND_TONE[kind] ?? KIND_TONE.treino}`} />
      {sessionKindLabel(kind as SessionKind)}
    </span>
  );
}

type Draft = { title: string; kind: SessionKind; scheduledFor: string; location: string; notes: string };
const EMPTY: Draft = { title: "", kind: "treino", scheduledFor: "", location: "", notes: "" };

/**
 * Aba "Treinos", numa linha do tempo: a sessão em andamento em destaque, o
 * ritmo dos últimos 30 dias, as próximas (por data) e o histórico por mês.
 * Qualquer membro cria e conduz.
 */
export function TrainingTab({
  teamId,
  sessions,
}: {
  teamId: string;
  viewerId: string;
  viewerRole: TeamRole;
  sessions: TrainingSessionListItem[];
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const today = useClientToday();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const active = sessions.filter((s) => s.status === "em_andamento");
  const planned = sessions.filter((s) => s.status === "planejada");
  const ended = sessions.filter((s) => s.status === "encerrada");
  const base = `/dashboard/team/${teamId}/treinos`;

  function close() {
    setDraft(null);
    setError(null);
  }

  function save(startNow: boolean) {
    if (!draft) return;
    setError(null);
    startTransition(async () => {
      const result = await createTrainingSession(teamId, {
        title: draft.title,
        kind: draft.kind,
        // datetime-local vem sem fuso: o navegador interpreta no fuso local.
        scheduledFor: draft.scheduledFor ? new Date(draft.scheduledFor).toISOString() : null,
        location: draft.location || null,
        notes: draft.notes || null,
        startNow,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.data.warning) addToast(`Sessão planejada. ${result.data.warning}`, "warning");
      else addToast(result.data.started ? "Sessão iniciada." : "Sessão planejada.", "success");
      close();
      router.push(`${base}/${result.data.id}`);
    });
  }

  // Últimos 30 dias (sessões encerradas): o ritmo da equipe numa faixa.
  // `today` só existe no navegador (no servidor a faixa sai vazia e se completa ao hidratar).
  const since = today ? new Date(`${today}T00:00:00`).getTime() - 29 * DAY : Infinity;
  const recent = ended.filter((s) => new Date(s.endedAt ?? s.startedAt ?? 0).getTime() >= since);
  const minutes = recent.reduce((n, s) => n + (s.summary.durationMin ?? 0), 0);
  const execs = recent.reduce((n, s) => n + (s.summary.executions ?? s.executionCount), 0);
  const avgPresent = recent.length ? recent.reduce((n, s) => n + (s.summary.attendees ?? s.attendeeCount), 0) / recent.length : 0;
  const stats = [
    { label: "Sessões", value: fmtNum(recent.length) },
    { label: "Tempo treinado", value: minutes ? fmtDuration(minutes) : "—" },
    { label: "Execuções", value: fmtNum(execs) },
    { label: "Presentes por sessão", value: recent.length ? fmtNum(Math.round(avgPresent * 10) / 10) : "—" },
  ];

  // Próximas por data (as sem data por último); histórico por mês, mais recente primeiro.
  const upcoming = [...planned].sort((a, b) => (a.scheduledFor ?? "9999").localeCompare(b.scheduledFor ?? "9999"));
  const history = [...ended].sort((a, b) => (b.startedAt ?? b.endedAt ?? "").localeCompare(a.startedAt ?? a.endedAt ?? ""));
  const months: { key: string; label: string; items: TrainingSessionListItem[] }[] = [];
  for (const s of history) {
    const when = s.startedAt ?? s.endedAt;
    const key = when ? monthKey(when) : "sem-data";
    let m = months.find((x) => x.key === key);
    if (!m) months.push((m = { key, label: when ? monthLabel(when) : "Sem data", items: [] }));
    m.items.push(s);
  }

  function row(s: TrainingSessionListItem) {
    const when = s.status === "planejada" ? s.scheduledFor : (s.startedAt ?? s.endedAt ?? s.scheduledFor);
    return (
      <li key={s.id}>
        <Link href={`${base}/${s.id}`} className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-base-200/50">
          <DateChip iso={when} />
          <div className="min-w-0 flex-1">
            <p className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-semibold">{s.title}</span>
              <KindTag kind={s.kind} />
            </p>
            <p className="mt-0.5 truncate text-xs text-base-content/50" suppressHydrationWarning>
              {s.status === "encerrada"
                ? summaryLine(s)
                : [when ? `${relDay(when)} às ${fmtTime(when)}` : "Sem data marcada", s.location].filter(Boolean).join(" · ")}
            </p>
          </div>
          {s.status === "planejada" && s.rosterPublishedAt && (
            <span className="hidden shrink-0 items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success sm:inline-flex">
              <ListChecks size={11} /> Escala publicada
            </span>
          )}
          <ChevronRight size={15} className="shrink-0 text-base-content/30 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </li>
    );
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Treinos</h2>
          <p className="max-w-xl text-sm text-base-content/55">
            Enquanto uma sessão está aberta, a presença, as execuções do LabTest e as conexões do Anatix da equipe ficam
            registradas nela.
          </p>
        </div>
        <ToolButton type="button" variant="primary" className="gap-1.5" onClick={() => setDraft({ ...EMPTY })}>
          <Plus size={15} /> Nova sessão
        </ToolButton>
      </div>

      {sessions.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-base-300 bg-base-100 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary">
            <Timer size={22} />
          </span>
          <h3 className="mt-3 font-semibold">Nenhuma sessão ainda</h3>
          <p className="mt-1 max-w-sm text-sm text-base-content/55">
            Inicie um treino agora para registrar presença e execuções, ou planeje um simulado ou competição e monte a
            escala antes do dia.
          </p>
          <ToolButton type="button" variant="primary" className="mt-5 gap-1.5" onClick={() => setDraft({ ...EMPTY })}>
            <Plus size={15} /> Criar a primeira sessão
          </ToolButton>
        </div>
      ) : (
        <>
          {/* Em andamento */}
          {active.map((s) => (
            <Link
              key={s.id}
              href={`${base}/${s.id}`}
              className="group flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-success/30 bg-success/5 p-4 transition-colors hover:bg-success/10"
            >
              <span className="relative flex size-2.5 shrink-0">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-success" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-success">{sessionKindLabel(s.kind)} em andamento</p>
                <p className="truncate font-semibold">{s.title}</p>
                <p className="text-xs text-base-content/55" suppressHydrationWarning>
                  {[
                    s.startedAt ? `desde ${fmtTime(s.startedAt)}` : null,
                    plural(s.attendeeCount, "presente", "presentes"),
                    plural(s.executionCount, "execução", "execuções"),
                    s.location,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <span className={toolButton({ className: "border-success/40 text-success hover:border-success hover:bg-success hover:text-success-content gap-1.5" })}>
                <Play size={13} /> Entrar na sessão
              </span>
            </Link>
          ))}

          {/* Ritmo dos últimos 30 dias */}
          {ended.length > 0 && (
            <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-base-300/80 bg-base-100 sm:grid-cols-4">
              {stats.map((st, i) => (
                <div
                  key={st.label}
                  className={`border-base-200 px-4 py-3 ${i % 2 === 0 ? "border-r" : ""} ${i < 2 ? "max-sm:border-b" : ""} sm:border-r sm:last:border-r-0`}
                >
                  <dt className="truncate text-[11px] text-base-content/50">{st.label}</dt>
                  <dd className="mt-0.5 text-lg font-bold tabular-nums">{st.value}</dd>
                </div>
              ))}
              <p className="col-span-full border-t border-base-200 px-4 py-1.5 text-[11px] text-base-content/40">Últimos 30 dias</p>
            </dl>
          )}

          {/* Próximas */}
          <section className="overflow-hidden rounded-xl border border-base-300/80 bg-base-100">
            <h3 className="px-4 pb-1.5 pt-3.5 text-sm font-semibold">
              Próximas{upcoming.length ? <span className="font-normal text-base-content/45"> · {upcoming.length}</span> : null}
            </h3>
            {upcoming.length === 0 ? (
              <p className="px-4 pb-4 text-sm text-base-content/50">
                Nada planejado. Use “Nova sessão” para marcar um treino, simulado ou competição e montar a escala com antecedência.
              </p>
            ) : (
              <ul className="divide-y divide-base-200 pb-1">{upcoming.map(row)}</ul>
            )}
          </section>

          {/* Histórico por mês */}
          {months.length > 0 && (
            <section className="overflow-hidden rounded-xl border border-base-300/80 bg-base-100">
              <h3 className="px-4 pb-1 pt-3.5 text-sm font-semibold">
                Histórico<span className="font-normal text-base-content/45"> · {ended.length}</span>
              </h3>
              {months.map((m) => (
                <div key={m.key}>
                  <p className="px-4 pb-1 pt-3 text-[11px] font-medium text-base-content/45">
                    {m.label} · {m.items.length}
                  </p>
                  <ul className="divide-y divide-base-200">{m.items.map(row)}</ul>
                </div>
              ))}
              <div className="h-1" />
            </section>
          )}
        </>
      )}

      <Modal open={draft !== null} onClose={close} title="Nova sessão" description="Visível para toda a equipe.">
        {draft && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              save(false);
            }}
          >
            <label className="flex min-w-0 flex-col">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Título</span>
              <ToolInput
                autoFocus
                className="h-9 text-sm w-full"
                maxLength={100}
                placeholder="Ex.: Treino de sábado"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>

            <div>
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Tipo</span>
              <div className={cn(toolGroup, "w-full")} role="radiogroup" aria-label="Tipo de sessão">
                {SESSION_KINDS.map((k) => (
                  <ToolButton
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={draft.kind === k}
                    variant={draft.kind === k ? "primary" : "ghost"} className="flex-1"
                    onClick={() => setDraft({ ...draft, kind: k })}
                  >
                    {SESSION_KIND_LABEL[k]}
                  </ToolButton>
                ))}
              </div>
              {draft.kind === "competicao" && (
                <p className="mt-1 text-xs text-base-content/50">Em competições, só técnicos e mentores montam a escala.</p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex min-w-0 flex-col">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Quando (opcional)</span>
                <ToolInput
                  type="datetime-local"
                  className="h-9 text-sm w-full"
                  value={draft.scheduledFor}
                  onChange={(e) => setDraft({ ...draft, scheduledFor: e.target.value })}
                />
              </label>
              <label className="flex min-w-0 flex-col">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Local (opcional)</span>
                <ToolInput
                  className="h-9 text-sm w-full"
                  maxLength={120}
                  placeholder="Ex.: Laboratório"
                  value={draft.location}
                  onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                />
              </label>
            </div>

            <label className="flex min-w-0 flex-col">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Notas (opcional)</span>
              <ToolTextarea
                className="h-20 w-full"
                maxLength={4000}
                placeholder="Objetivo do treino, o que testar..."
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </label>

            {error && (
              <InlineAlert type="error">
                {error}
              </InlineAlert>
            )}

            <ToolActions className="flex-wrap">
              <ToolButton type="button" variant="ghost" onClick={close} disabled={isPending}>
                Cancelar
              </ToolButton>
              <ToolButton type="submit" disabled={isPending || !draft.title.trim()}>
                Planejar
              </ToolButton>
              <ToolButton
                type="button"
                className="border-success/40 text-success hover:border-success hover:bg-success hover:text-success-content gap-1.5"
                disabled={isPending || !draft.title.trim()}
                onClick={() => save(true)}
              >
                {isPending ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                Iniciar agora
              </ToolButton>
            </ToolActions>
          </form>
        )}
      </Modal>
    </section>
  );
}

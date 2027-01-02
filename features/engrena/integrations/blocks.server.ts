import { dayKey, floatingDay, formatDay, formatDue, formatTime } from "@/lib/day";
import "server-only";

import { and, count, desc, eq, isNotNull, max, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  anatixSessions,
  boardCardSubtasks,
  boardCards,
  boardColumns,
  calendarEvents,
  documents,
  engrenaAssets,
  examQuestions,
  exams,
  milestones,
  testConclusions,
  testExecutions,
} from "@/db/schema";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { PHASE_LABEL, examPhase } from "@/features/ensino/lib/exam-core";
import { roleCan } from "@/features/stagebook/lib/team-permissions";
import { isR2Configured } from "@/lib/r2";
import { createFileLink } from "@/lib/security/file-links";
import { RESOURCE_LABEL, isResourceKind, type ResourceKind, type ResourceRef } from "../shared/resources";
import { resolveRef } from "../shared/lib/resources.server";
import { getProject } from "../projects/lib/projects.server";
import { getDecision } from "../decisions/lib/decisions.server";
import { DECISION_STATUS_META } from "../decisions/lib/decision-core";
import { getCycle } from "../cycles/lib/cycles.server";
import { CYCLE_STATUS_META } from "../cycles/lib/cycle-core";
import { MODALITY_LABEL, STATUS_META } from "../projects/lib/project-core";
import { CATEGORY_LABEL, formatBytes, previewKind, type AssetCategory } from "../assets/lib/asset-core";
import { BLOCK_CONTRACT_VERSION, type EngrenaBlock } from "./blocks";

/**
 * Monta o bloco (foto atual) de um recurso do espaço. A autorização vem de
 * `resolveRef`: recurso de outro espaço devolve null, nunca dados parciais.
 */

const day = (d: Date | string | null | undefined) =>
  d ? new Date(typeof d === "string" && d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : null;

function base(ref: ResourceRef): EngrenaBlock {
  return {
    version: BLOCK_CONTRACT_VERSION,
    kind: ref.kind,
    id: ref.id,
    title: ref.title,
    label: RESOURCE_LABEL[ref.kind],
    href: ref.href,
    subtitle: ref.context,
    status: null,
    updatedAt: ref.updatedAt,
    body: null,
    fields: [],
    progress: null,
    items: [],
    image: null,
  };
}

const field = (label: string, value: string | number | null | undefined) =>
  value === null || value === undefined || value === "" ? [] : [{ label, value: String(value) }];

export async function getBlock(scope: StagebookScope, kind: string, id: string): Promise<EngrenaBlock | null> {
  if (!isResourceKind(kind)) return null;
  const ref = await resolveRef(scope, kind as ResourceKind, id);
  if (!ref) return null;
  const b = base(ref);

  switch (ref.kind) {
    case "milestone": {
      const [m] = await db.select().from(milestones).where(eq(milestones.id, id)).limit(1);
      const criteria = m?.criteria ?? [];
      b.body = m?.description ?? null;
      b.status = m?.completedAt ? "Concluída" : "Em andamento";
      b.fields = [...field("Prazo", m?.dueAt && formatDue(m.dueAt))];
      b.items = criteria.map((c) => ({ title: c.text, done: Boolean(c.done) }));
      b.progress = criteria.length ? { done: criteria.filter((c) => c.done).length, total: criteria.length, label: "critérios" } : null;
      return b;
    }
    case "project": {
      const p = await getProject(scope, id);
      if (!p) return null;
      b.body = p.description;
      b.status = STATUS_META[p.status].label;
      b.fields = [...field("Modalidade", MODALITY_LABEL[p.modality]), ...field("Temporada", p.season), ...field("Recursos", p.total), ...field("Responsáveis", p.members.filter((m) => m.role === "responsavel").map((m) => m.name ?? "?").join(", "))];
      b.items = p.objectives.map((o) => ({ title: o.text, done: o.done }));
      b.progress = p.objectives.length ? { done: p.objectives.filter((o) => o.done).length, total: p.objectives.length, label: "objetivos" } : null;
      return b;
    }
    case "decision": {
      const d = await getDecision(scope, id);
      if (!d) return null;
      b.status = DECISION_STATUS_META[d.status].label;
      b.body = d.decision;
      b.fields = [...field("Problema", d.problem), ...field("Justificativa", d.justification), ...field("Data", day(d.decidedOn)), ...field("Participantes", d.people.map((p) => p.name ?? "?").join(", "))];
      b.items = d.alternatives.map((a) => ({ title: a.title, done: a.chosen, note: a.chosen ? "escolhida" : undefined }));
      return b;
    }
    case "cycle": {
      const c = await getCycle(scope, id);
      if (!c) return null;
      b.status = CYCLE_STATUS_META[c.status].label;
      b.body = c.goal;
      b.fields = [...field("Período", `${day(c.startsOn)} – ${day(c.endsOn)}`), ...field("Recursos", c.total)];
      b.progress = c.cards.total ? { done: c.cards.done, total: c.cards.total, label: "tarefas" } : null;
      b.items = c.resources.slice(0, 8).map((r) => ({ title: r.title, href: r.href, note: RESOURCE_LABEL[r.kind] }));
      return b;
    }
    case "asset": {
      const [a] = await db.select().from(engrenaAssets).where(eq(engrenaAssets.id, id)).limit(1);
      if (!a) return null;
      b.body = a.description;
      b.fields = [...field("Arquivo", a.fileName), ...field("Tamanho", formatBytes(a.size)), ...field("Categoria", CATEGORY_LABEL[a.category as AssetCategory] ?? a.category), ...field("Temporada", a.season)];
      if (isR2Configured() && previewKind(a.contentType, a.fileName) === "image") b.image = await createFileLink(a.objectKey, { expiresIn: 1800 });
      return b;
    }
    case "test": {
      const [[stats], conclusions] = await Promise.all([
        db.select({ runs: count(), last: max(testExecutions.createdAt) }).from(testExecutions).where(eq(testExecutions.testId, id)),
        db.select().from(testConclusions).where(eq(testConclusions.testId, id)).orderBy(desc(testConclusions.createdAt)).limit(5),
      ]);
      b.fields = [...field("Execuções", stats?.runs ?? 0), ...field("Última execução", day(stats?.last ?? null))];
      b.items = conclusions.map((c) => ({ title: c.body.slice(0, 160), note: c.kind === "decisao" ? "decisão" : c.kind === "proximo_passo" ? "próximo passo" : "descoberta" }));
      return b;
    }
    case "anatix": {
      const [s] = await db.select().from(anatixSessions).where(eq(anatixSessions.id, id)).limit(1);
      if (!s) return null;
      const minutes = s.endedAt ? Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 60_000) : null;
      b.status = s.endedAt ? "Encerrada" : "Em andamento";
      b.fields = [...field("Robô", s.robotName), ...field("Placa", s.board), ...field("Quadros recebidos", s.frameCount), ...field("Quadros inválidos", s.invalidFrames), ...field("Duração", minutes !== null ? `${minutes} min` : null), ...field("Início", day(s.startedAt))];
      return b;
    }
    case "card": {
      const [c] = await db
        .select({ card: boardCards, column: boardColumns.name })
        .from(boardCards)
        .innerJoin(boardColumns, eq(boardColumns.id, boardCards.columnId))
        .where(eq(boardCards.id, id))
        .limit(1);
      if (!c) return null;
      const subs = await db.select({ title: boardCardSubtasks.title, done: boardCardSubtasks.done }).from(boardCardSubtasks).where(eq(boardCardSubtasks.cardId, id)).orderBy(boardCardSubtasks.position);
      b.status = c.card.completedAt ? "Concluída" : c.column;
      b.body = c.card.description;
      b.fields = [...field("Coluna", c.column), ...field("Prazo", c.card.dueAt && formatDue(c.card.dueAt)), ...field("Prioridade", c.card.priority), ...field("Estimativa", c.card.estimate !== null ? `${c.card.estimate} h` : null)];
      b.items = subs.map((x) => ({ title: x.title, done: x.done }));
      b.progress = subs.length ? { done: subs.filter((x) => x.done).length, total: subs.length, label: "subtarefas" } : null;
      return b;
    }
    case "board": {
      const [stats] = await db
        .select({ total: count(), done: sql<number>`count(*) filter (where ${boardCards.completedAt} is not null)`.mapWith(Number) })
        .from(boardCards)
        .where(eq(boardCards.boardId, id));
      b.progress = stats?.total ? { done: stats.done, total: stats.total, label: "tarefas" } : null;
      return b;
    }
    case "event": {
      const [e] = await db.select().from(calendarEvents).where(eq(calendarEvents.id, id)).limit(1);
      if (!e) return null;
      b.body = e.description;
      b.fields = [...field("Quando", `${formatDay(e.allDay ? floatingDay(e.startAt) : dayKey(e.startAt), { day: "2-digit", month: "short", year: "numeric" })}${e.allDay ? "" : ` às ${formatTime(e.startAt)}`}`), ...field("Local", e.location), ...field("Tipo", e.type)];
      return b;
    }
    case "document": {
      const [d] = await db.select({ description: documents.description }).from(documents).where(and(eq(documents.id, id), isNotNull(documents.id))).limit(1);
      b.body = d?.description ?? null;
      return b;
    }
    // Prova e simulado: situação e tamanho. Código, nota e gabarito nunca entram num bloco,
    // porque a página pode ser lida por quem vai responder.
    case "exam":
    case "mock": {
      const [e] = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
      if (!e) return null;
      b.status = PHASE_LABEL[examPhase(e, new Date())];
      b.body = e.description;
      if (scope.type === "team" && !roleCan(scope.role, "exam.manage")) b.href = `/dashboard/minhas-provas/${id}`;
      const when = (d: Date | null) => d?.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
      b.fields = [...field("Questões", e.items.length), ...field("Duração", e.durationMinutes ? `${e.durationMinutes} min` : "Sem limite"), ...field("Abre", when(e.opensAt)), ...field("Encerra", when(e.closesAt))];
      return b;
    }
    // Só chega aqui quem pode ver a questão; mesmo assim, sem marcar a correta.
    case "question": {
      const [q] = await db.select().from(examQuestions).where(eq(examQuestions.id, id)).limit(1);
      if (!q) return null;
      b.title = q.statement;
      b.body = q.code;
      b.fields = field("Tema", q.theme);
      b.items = q.options.map((o, i) => ({ title: `${"ABCDE"[i]}) ${o}` }));
      return b;
    }
    default:
      return b;
  }
}

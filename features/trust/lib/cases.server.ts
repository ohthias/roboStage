import "server-only";

import { randomInt } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { accountMeasures, eetStories, engrenaComments, integrityEvents, safetyCases, teamMembers, users } from "@/db/schema";
import { DELETED_USER_ID } from "@/features/stagebook/lib/deleted-user";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { describeError } from "@/lib/security/log";
import { reviewerIds } from "./access.server";
import { CASE_KIND_LABEL, DATA_REQUEST_DAYS, TRUST, isZeroTolerance, type CaseKind } from "./catalog";
import { notifyImportant } from "./records.server";

/** Sem letras e números que se confundem ao ditar (0/O, 1/I/L). */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const newCaseCode = () => `RS-${Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

export type ReportedItem = { subjectId: string | null; snapshot: string };

/** Relato publicado ou comentário que quem denuncia consegue ver. Null se não consegue. */
export async function resolveReportedItem(reporterId: string | null, item: { story?: string | null; comment?: string | null }): Promise<ReportedItem | null> {
  if (item.story) {
    const [row] = await db
      .select({ author: eetStories.authorId, title: eetStories.title, body: eetStories.body })
      .from(eetStories)
      .where(and(eq(eetStories.slug, item.story), eq(eetStories.status, "published")))
      .limit(1);
    return row ? { subjectId: row.author, snapshot: `${row.title}\n\n${row.body}`.slice(0, 4000) } : null;
  }
  if (item.comment && reporterId) {
    const [row] = await db.select().from(engrenaComments).where(eq(engrenaComments.id, item.comment)).limit(1);
    if (!row) return null;
    if (row.teamId) {
      const [member] = await db.select({ id: teamMembers.id }).from(teamMembers).where(and(eq(teamMembers.teamId, row.teamId), eq(teamMembers.userId, reporterId))).limit(1);
      if (!member) return null;
    } else if (row.userId !== reporterId) return null;
    return { subjectId: row.createdBy === DELETED_USER_ID ? null : row.createdBy, snapshot: row.body.slice(0, 4000) };
  }
  return null;
}

/** A pessoa só contesta medida ou alerta que é dela. */
export async function ownsRelated(userId: string, kind: "measure" | "alert", id: string): Promise<boolean> {
  const table = kind === "measure" ? accountMeasures : integrityEvents;
  const [row] = await db.select({ id: table.id }).from(table).where(and(eq(table.id, id), eq(table.userId, userId))).limit(1);
  return Boolean(row);
}

export type NewCase = {
  kind: CaseKind;
  category: string;
  description: string;
  reporterId: string | null;
  contactEmail?: string | null;
  involvesMinor?: boolean;
  pageUrl?: string | null;
  snapshot?: string | null;
  subjectId?: string | null;
  related?: string | null;
};

export async function openCase(input: NewCase): Promise<{ id: string; code: string }> {
  const involvesMinor = Boolean(input.involvesMinor) || isZeroTolerance(input.category);
  const [row] = await db
    .insert(safetyCases)
    .values({
      ...input,
      code: newCaseCode(),
      involvesMinor,
      priority: involvesMinor || input.kind === "security" ? "urgent" : "normal",
      dueAt: input.kind === "data" ? new Date(Date.now() + DATA_REQUEST_DAYS * 86_400_000) : null,
    })
    .returning({ id: safetyCases.id, code: safetyCases.code, priority: safetyCases.priority });
  await alertReviewers(row, input.kind);
  return { id: row.id, code: row.code };
}

/** Avisa a equipe de revisão. O e-mail leva só o protocolo, nunca o conteúdo. */
async function alertReviewers(row: { id: string; code: string; priority: string }, kind: CaseKind) {
  const urgent = row.priority === "urgent";
  const ids = reviewerIds();
  const team = ids.length ? await db.select({ id: users.id }).from(users).where(inArray(users.id, ids)) : [];
  for (const { id } of team) {
    await notifyImportant(id, `${urgent ? "Urgente: " : ""}${CASE_KIND_LABEL[kind]} ${row.code}`, "Um caso novo entrou na fila de revisão.", TRUST.reviewCase(row.id));
  }
  const inbox = process.env.TRUST_INBOX_EMAIL;
  if (!urgent || !inbox || !isEmailConfigured()) return;
  try {
    await sendEmail({ to: inbox, subject: `Caso urgente ${row.code} no RoboStage`, text: `Entrou um caso urgente (${CASE_KIND_LABEL[kind].toLowerCase()}) na fila de revisão: ${row.code}.\n\nAbra o painel, em Moderação → Segurança.` });
  } catch (error) {
    console.error("[central] e-mail de caso urgente falhou:", describeError(error));
  }
}

/** Leva a resposta a quem enviou: aviso no painel ou, sem conta, o e-mail que a pessoa deixou. */
export async function answerReporter(row: { code: string; reporterId: string | null; contactEmail: string | null }, message: string): Promise<void> {
  if (row.reporterId && row.reporterId !== DELETED_USER_ID) {
    await notifyImportant(row.reporterId, `Resposta ao caso ${row.code}`, message.slice(0, 300), TRUST.tab("pedidos"));
    return;
  }
  if (!row.contactEmail || !isEmailConfigured()) return;
  try {
    await sendEmail({ to: row.contactEmail, subject: `Resposta ao caso ${row.code} no RoboStage`, text: [`Olá!`, "", `Analisamos o que você enviou (protocolo ${row.code}):`, "", message, "", "Se quiser acrescentar algo, responda para robostage.dev@gmail.com e informe o protocolo.", "", "RoboStage"].join("\n") });
  } catch (error) {
    console.error("[central] resposta por e-mail falhou:", describeError(error));
  }
}

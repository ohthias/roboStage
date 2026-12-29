"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { accountMeasures, integrityDecisions, integrityEvents, integrityResponses, safetyCases, users } from "@/db/schema";
import { DELETED_USER_ID } from "@/features/stagebook/lib/deleted-user";
import { ValidationError, optionalText, requireEmail, requireOneOf, requireUuid, uniqueKinds } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { isStaffAccount, requireTrustReviewer } from "../lib/access.server";
import { ALERT_ANSWER_DAYS, MEASURE_DAYS, MEASURE_LABEL, MEASURE_RULE_KEYS, MEASURE_SCOPES, OUTCOMES_FOR, TRUST, type MeasureKind, type MeasureRule, type MeasureScope, type Outcome } from "../lib/catalog";
import { answerReporter } from "../lib/cases.server";
import { notifyImportant, recordAccountEvent, recordAudit } from "../lib/records.server";

/**
 * Ações da equipe de revisão. Três regras valem em todas: exige o papel de
 * revisão, ninguém decide sobre si mesmo, e o registro de auditoria é gravado
 * ANTES da mudança (se ele falhar, nada acontece).
 */

const MIN_REASON = 15;
function requireReason(value: unknown, label: string): string {
  const text = optionalText(value, 2000) ?? "";
  if (text.length < MIN_REASON) throw new ValidationError(`${label}: escreva pelo menos ${MIN_REASON} letras.`);
  return text;
}
const refresh = () => revalidatePath(TRUST.review, "layout");

async function loadCase(id: unknown) {
  const [row] = await db.select().from(safetyCases).where(eq(safetyCases.id, requireUuid(id, "Caso"))).limit(1);
  if (!row) throw new ValidationError("Caso não encontrado.");
  return row;
}

export async function startCase(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const actorId = await requireTrustReviewer();
    const row = await loadCase(id);
    if (row.status !== "open") throw new ValidationError("Este caso já está em análise.");
    await recordAudit({ actorId, action: "case.start", target: `case:${row.id}`, subjectId: row.subjectId });
    await db.update(safetyCases).set({ status: "in_review", updatedAt: new Date() }).where(and(eq(safetyCases.id, row.id), eq(safetyCases.status, "open")));
    refresh();
  });
}

/** Liga o caso à conta envolvida, pelo e-mail exato. Não lista nem sugere contas. */
export async function setCaseSubject(id: string, email: string): Promise<ActionResult> {
  return runAction(async () => {
    const actorId = await requireTrustReviewer();
    const row = await loadCase(id);
    if (row.kind !== "report" && row.kind !== "security") throw new ValidationError("Só denúncias têm conta envolvida.");
    const clean = requireEmail(email);
    const [person] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${clean}`).limit(1);
    if (!person) throw new ValidationError("Nenhuma conta usa este e-mail.");
    await recordAudit({ actorId, action: "case.subject", target: `case:${row.id}`, subjectId: person.id });
    await db.update(safetyCases).set({ subjectId: person.id, updatedAt: new Date() }).where(eq(safetyCases.id, row.id));
    refresh();
  });
}

export async function closeCase(input: { id: string; outcome: Outcome; response: string; note?: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actorId = await requireTrustReviewer();
    const row = await loadCase(input?.id);
    if (row.status === "closed") throw new ValidationError("Este caso já foi encerrado.");
    if (row.subjectId === actorId || row.reporterId === actorId) throw new ValidationError("Você não pode decidir um caso em que está envolvido. Peça para outra pessoa da equipe.");
    const outcome = requireOneOf(input.outcome, OUTCOMES_FOR[row.kind], "Resultado");
    const response = requireReason(input.response, "Resposta a quem enviou");
    await recordAudit({ actorId, action: `case.close.${outcome}`, target: `case:${row.id}`, subjectId: row.subjectId, note: optionalText(input.note, 1000) });
    const now = new Date();
    const [saved] = await db
      .update(safetyCases)
      .set({ status: "closed", outcome, response, closedAt: now, updatedAt: now })
      .where(and(eq(safetyCases.id, row.id), eq(safetyCases.status, row.status)))
      .returning({ id: safetyCases.id });
    if (!saved) throw new ValidationError("O caso mudou enquanto você respondia. Recarregue a página.");
    await answerReporter(row, response);
    refresh();
  });
}

/* ---------------------------------------------------------------- medidas */

export type MeasureInput = {
  userId: string;
  kind: MeasureKind;
  scopes: MeasureScope[];
  rule: MeasureRule;
  reason: string;
  days: number | null;
  /** `case:<uuid>` ou `alert:<uuid>`: de onde veio a decisão. */
  source: string;
  /** Risco imediato: dispensa esperar a explicação de um alerta (Termos, 33). */
  immediateRisk?: string;
};

/** Um alerta só vira restrição depois da explicação, ou do prazo dela, salvo risco imediato. */
async function requireClarification(alertId: string, userId: string, immediateRisk: string | null) {
  const [alert] = await db.select().from(integrityEvents).where(and(eq(integrityEvents.id, alertId), eq(integrityEvents.userId, userId))).limit(1);
  if (!alert) throw new ValidationError("O alerta não é desta conta.");
  if (immediateRisk) return;
  const [answer] = await db.select({ id: integrityResponses.id }).from(integrityResponses).where(eq(integrityResponses.eventId, alert.id)).orderBy(asc(integrityResponses.createdAt)).limit(1);
  const expired = alert.createdAt.getTime() + ALERT_ANSWER_DAYS * 86_400_000 < Date.now();
  if (!answer && !expired) throw new ValidationError(`A pessoa ainda pode explicar: espere a resposta ou ${ALERT_ANSWER_DAYS} dias. Só risco imediato dispensa isso.`);
  if (alert.status !== "confirmed") throw new ValidationError("Confirme o problema no alerta antes de aplicar uma medida.");
}

export async function applyMeasure(input: MeasureInput): Promise<ActionResult> {
  return runAction(async () => {
    const actorId = await requireTrustReviewer();
    if (!input || typeof input.userId !== "string") throw new ValidationError("Conta inválida.");
    const kind = requireOneOf(input.kind, Object.keys(MEASURE_LABEL) as MeasureKind[], "Medida");
    const rule = requireOneOf(input.rule, MEASURE_RULE_KEYS, "Regra");
    const reason = requireReason(input.reason, "Motivo para a pessoa");
    const scopes = kind === "restriction" ? uniqueKinds(input.scopes, (v): v is MeasureScope => MEASURE_SCOPES.some((s) => s === v)) : [];
    if (kind === "restriction" && !scopes.length) throw new ValidationError("Escolha o que fica restrito.");
    if (!MEASURE_DAYS.some((d) => d === input.days)) throw new ValidationError("Prazo inválido.");
    const [sourceKind, sourceId] = String(input.source ?? "").split(":");
    requireOneOf(sourceKind, ["case", "alert"] as const, "Origem");
    requireUuid(sourceId, "Origem");
    const immediateRisk = input.immediateRisk ? requireReason(input.immediateRisk, "Risco imediato") : null;

    if (input.userId === actorId) throw new ValidationError("Você não pode aplicar uma medida a si mesmo.");
    const [person] = await db.select({ id: users.id }).from(users).where(eq(users.id, input.userId)).limit(1);
    if (!person || person.id === DELETED_USER_ID) throw new ValidationError("Esta conta não existe mais.");
    if (sourceKind === "case") {
      const row = await loadCase(sourceId);
      if (row.subjectId !== person.id) throw new ValidationError("Esta conta não é a envolvida no caso.");
      if (row.reporterId === actorId) throw new ValidationError("Você enviou este caso. Peça para outra pessoa da equipe decidir.");
    } else if (kind !== "warning") await requireClarification(sourceId, person.id, immediateRisk);
    if (await isStaffAccount(person.id)) throw new ValidationError("Medidas sobre a própria equipe do RoboStage não saem por aqui.");

    await recordAudit({ actorId, action: `measure.${kind}`, target: input.source, subjectId: person.id, note: immediateRisk ? `Risco imediato: ${immediateRisk}` : null });
    await db.insert(accountMeasures).values({
      userId: person.id,
      kind,
      scopes,
      rule,
      reason,
      endsAt: kind === "warning" || input.days === null ? null : new Date(Date.now() + input.days * 86_400_000),
      decidedBy: actorId,
    });
    // O aviso não diz que houve denúncia nem de quem.
    await notifyImportant(person.id, `${MEASURE_LABEL[kind]}: veja o motivo`, reason.slice(0, 300), kind === "suspension" ? TRUST.status : TRUST.tab("pedidos"));
    await recordAccountEvent(person.id, "measure", { what: MEASURE_LABEL[kind] });
    refresh();
  });
}

export async function revokeMeasure(id: string, note: string): Promise<ActionResult> {
  return runAction(async () => {
    const actorId = await requireTrustReviewer();
    const text = requireReason(note, "Por que a medida foi retirada");
    const [row] = await db.select().from(accountMeasures).where(eq(accountMeasures.id, requireUuid(id, "Medida"))).limit(1);
    if (!row) throw new ValidationError("Medida não encontrada.");
    if (row.userId === actorId) throw new ValidationError("Você não pode retirar uma medida da própria conta.");
    if (row.revokedAt) throw new ValidationError("Esta medida já foi retirada.");
    await recordAudit({ actorId, action: "measure.revoke", target: `measure:${row.id}`, subjectId: row.userId, note: text });
    await db.update(accountMeasures).set({ revokedAt: new Date(), revokedBy: actorId }).where(and(eq(accountMeasures.id, row.id), isNull(accountMeasures.revokedAt)));
    await notifyImportant(row.userId, `${MEASURE_LABEL[row.kind]} retirada`, "A medida sobre a sua conta não vale mais.", TRUST.tab("pedidos"));
    await recordAccountEvent(row.userId, "measure_revoked", { what: MEASURE_LABEL[row.kind] });
    refresh();
  });
}

/* ----------------------------------------------------------------- alertas */

const NEXT = { closed: "closed", more_info: "waiting", technical: "technical", confirmed: "confirmed" } as const;
const NOTICE = {
  closed: "Alerta encerrado sem problema",
  more_info: "Precisamos de mais uma informação",
  technical: "Seu registro foi para validação técnica",
  confirmed: "Revisão do alerta concluída",
} as const;

export async function decideAlert(input: { id: string; decision: keyof typeof NEXT; message: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actorId = await requireTrustReviewer();
    const id = requireUuid(input?.id, "Alerta");
    const decision = requireOneOf(input.decision, ["closed", "more_info", "technical", "confirmed"] as const, "Decisão");
    const message = requireReason(input.message, "Mensagem para a pessoa");
    const [alert] = await db.select().from(integrityEvents).where(eq(integrityEvents.id, id)).limit(1);
    if (!alert) throw new ValidationError("Alerta não encontrado.");
    if (alert.userId === actorId) throw new ValidationError("Você não pode revisar um alerta da própria conta.");
    if (alert.status === "closed") throw new ValidationError("Este alerta já foi encerrado.");
    // Confirmar encerra a chance de explicar: vale a mesma espera de uma medida.
    if (decision === "confirmed" && alert.status === "waiting" && alert.createdAt.getTime() + ALERT_ANSWER_DAYS * 86_400_000 > Date.now()) {
      throw new ValidationError(`A pessoa ainda pode explicar: espere a resposta ou ${ALERT_ANSWER_DAYS} dias.`);
    }
    await recordAudit({ actorId, action: `alert.${decision}`, target: `alert:${id}`, subjectId: alert.userId });
    const [saved] = await db.update(integrityEvents).set({ status: NEXT[decision], updatedAt: new Date() }).where(and(eq(integrityEvents.id, id), eq(integrityEvents.status, alert.status))).returning({ id: integrityEvents.id });
    if (!saved) throw new ValidationError("O alerta mudou enquanto você analisava. Recarregue a página.");
    await db.insert(integrityDecisions).values({ eventId: id, reviewerId: actorId, decision, message });
    await notifyImportant(alert.userId, NOTICE[decision], message.slice(0, 300), TRUST.tab("pedidos"));
    refresh();
  });
}

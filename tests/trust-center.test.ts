import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as client from "@/db/client";
import {
  accountEvents, accountGuardians, accountMeasures, anatixFrames, anatixLabs, anatixSessions, documents, eetStories, engrenaComments, integrityEvents, integrityResponses,
  notifications, quickscoutRateLimits, safetyCases, testExecutions, trustAuditLog, users,
} from "@/db/schema";
import { applyRetention } from "@/features/account/lib/retention.server";
import { exportUserData } from "@/features/account/lib/export.server";
import { submitStory, withdrawStory } from "@/features/emotions/actions/stories";
import { postComment } from "@/features/engrena/collaboration/actions";
import { createTest, createTestExecution } from "@/features/labtest/actions/create";
import { endAnatixSession } from "@/features/labtest/anatix/actions";
import { requireOnboardingComplete } from "@/features/onboarding/lib/status";
import { resetMemoryLimiter } from "@/features/quickscout/lib/server/rate-limit";
import { getDocumentsForExport } from "@/features/stagebook/documents/actions/export";
import { eraseUser } from "@/features/stagebook/lib/account-erasure";
import { requireAuthenticatedUser, requireSignedInUser } from "@/features/stagebook/lib/scope";
import { answerAlert, sendAppeal, sendDataRequest, sendReport, type ReportInput } from "@/features/trust/actions/cases";
import { answerAccountGuardian, askGuardian, requestChildErasure } from "@/features/trust/actions/guardian";
import { scanLesson, scanTransfer } from "@/features/trust/actions/guard";
import { applyMeasure, closeCase, decideAlert, revokeMeasure, setCaseSubject, startCase, type MeasureInput } from "@/features/trust/actions/review";
import { getAccountGuardianView } from "@/features/trust/lib/account-guardian.server";
import { getAccessOverview, getHistory, getMyAlerts, getMyCases, getMyMeasures } from "@/features/trust/lib/center.server";
import { ACCOUNT_EVENTS, ALERT_CATEGORIES, REPORT_CATEGORIES } from "@/features/trust/lib/catalog";
import { recordAudit } from "@/features/trust/lib/records.server";
import { auditOpen, listCases, loadAlertForReview, loadCaseForReview, reviewCounts } from "@/features/trust/lib/review.server";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const { mails, mail } = vi.hoisted(() => ({ mails: [] as { to: string; subject: string; text: string }[], mail: { on: true } }));
vi.mock("@/lib/email", () => ({ isEmailConfigured: () => mail.on, sendEmail: async (m: (typeof mails)[number]) => void mails.push(m) }));
vi.mock("@/lib/r2", async (original) => ({ ...(await original<object>()), isR2Configured: () => false }));
vi.mock("@clerk/nextjs/server", async () => {
  const { requestContext } = await import("./helpers/context");
  return {
    auth: async () => ({ userId: requestContext.userId }),
    currentUser: async () => (requestContext.userId ? { id: requestContext.userId, emailAddresses: [], publicMetadata: {} } : null),
    clerkClient: async () => ({ users: { getUser: async (id: string) => ({ publicMetadata: id === "outra_admin" ? { role: "admin" } : {} }) } }),
  };
});

const { db } = client;
const { pglite } = client as never as { pglite: { exec(s: string): Promise<unknown> } };
const migration = readFileSync("drizzle/0030_central_de_seguranca.sql", "utf8");
const REV = "zz_revisora";
const REV2 = "zz_revisor_dois";
const TEXT = "Aconteceu ontem no quadro da equipe, com todo mundo vendo.";
const report = (over: Partial<ReportInput> = {}): ReportInput => ({ kind: "report", category: "bullying", description: TEXT, involvesMinor: false, ...over });
const measure = (over: Partial<MeasureInput>): MeasureInput => ({ userId: "", kind: "warning", scopes: [], rule: "conduct", reason: "Comentários ofensivos repetidos.", days: 7, source: "", ...over });
const reason = async (p: Promise<unknown>) => p.then(() => null, (e) => String((e as { cause?: unknown }).cause ?? e));
let n = 0;
const person = async (name: string, band: string | null = "18_plus") => {
  const id = await createUser(`${name}_${++n}`);
  if (band) await db.update(users).set({ ageBand: band }).where(eq(users.id, id));
  return id;
};
const caseByCode = async (code: string) => (await db.select().from(safetyCases).where(eq(safetyCases.code, code)))[0];
const kinds = async (userId: string) => (await db.select({ k: accountEvents.kind }).from(accountEvents).where(eq(accountEvents.userId, userId))).map((r) => r.k);

beforeAll(async () => {
  vi.stubEnv("TRUST_REVIEWER_IDS", `${REV}, ${REV2}`);
  await applySchema();
  await db.insert(users).values({ id: "deleted_user", email: "", name: "Desconhecido" }).onConflictDoNothing();
  await createUser(REV);
  await createUser(REV2);
  // A migração pode ser repetida e só acrescenta as travas ao que o schema criou.
  await pglite.exec(migration);
  await pglite.exec(migration);
});
beforeEach(async () => {
  await db.delete(quickscoutRateLimits);
  resetMemoryLimiter();
  mails.length = 0;
  mail.on = true;
});

/* ------------------------------------------------------------- denúncias */

describe("denúncia", () => {
  it("sem conta: vale, leva protocolo, e a resposta vai para o e-mail deixado", async () => {
    actAs(null);
    const { code, tracked } = await call(sendReport(report({ contactEmail: "Mae@Exemplo.com" })));
    expect(code).toMatch(/^RS-[2-9A-Z]{8}$/);
    expect(tracked).toBe(false);
    const row = await caseByCode(code);
    expect(row).toMatchObject({ reporterId: null, contactEmail: "mae@exemplo.com", priority: "normal", status: "open" });
    actAs(REV);
    await call(closeCase({ id: row.id, outcome: "guidance", response: "Conversamos com a pessoa envolvida." }));
    expect(mails).toEqual([expect.objectContaining({ to: "mae@exemplo.com", text: expect.stringContaining("Conversamos com a pessoa") })]);
  });

  it("sem conta tem limite; texto curto e categoria inventada são recusados", async () => {
    actAs(null);
    await expect(call(sendReport(report({ description: "oi" })))).rejects.toThrow(/pelo menos/);
    await expect(call(sendReport(report({ category: "constructor" })))).rejects.toThrow(/Escolha/);
    for (let i = 0; i < 5; i++) await call(sendReport(report()));
    await expect(call(sendReport(report()))).rejects.toThrow(/Muitos envios/);
  });

  it("caso com menor é urgente, vai para o começo da fila e avisa a revisão sem contar o conteúdo", async () => {
    vi.stubEnv("TRUST_INBOX_EMAIL", "alerta@robostage.com.br");
    const ana = await person("ana");
    actAs(ana);
    await call(sendReport(report({ category: "spam" })));
    const { code } = await call(sendReport(report({ category: "minor_abuse", description: "SEGREDO da denúncia, com detalhes." })));
    expect(await caseByCode(code)).toMatchObject({ involvesMinor: true, priority: "urgent" });
    expect((await listCases("report"))[0].code).toBe(code);
    expect(mails[0].text).not.toContain("SEGREDO");
    const notes = await db.select().from(notifications).where(eq(notifications.userId, REV));
    expect(notes.some((x) => x.title.includes(code))).toBe(true);
    expect(JSON.stringify(notes)).not.toContain("SEGREDO");
    vi.stubEnv("TRUST_INBOX_EMAIL", "");
  });

  it("comentário: guarda a cópia e o autor só se quem denuncia consegue ver", async () => {
    const [bia, caio, fora] = [await person("bia"), await person("caio"), await person("fora")];
    const t = await createTeam("T", [{ userId: bia, role: "owner" }, { userId: caio, role: "competidor" }]);
    const [c] = await db.insert(engrenaComments).values({ teamId: t, resourceKind: "document", resourceId: crypto.randomUUID(), body: "texto ofensivo", createdBy: caio, mentions: [] }).returning();
    actAs(bia);
    expect(await caseByCode((await call(sendReport(report({ comment: c.id })))).code)).toMatchObject({ subjectId: caio, snapshot: "texto ofensivo" });
    actAs(fora);
    expect(await caseByCode((await call(sendReport(report({ comment: c.id })))).code)).toMatchObject({ subjectId: null, snapshot: null });
    actAs(null);
    expect(await caseByCode((await call(sendReport(report({ comment: c.id })))).code)).toMatchObject({ subjectId: null, snapshot: null });
  });

  it("quem enviou acompanha só o que é seu", async () => {
    const [ana, leo] = [await person("ana"), await person("leo")];
    actAs(ana);
    const { code } = await call(sendDataRequest({ category: "correction", description: "Meu nome está escrito errado na equipe." }));
    const mine = await getMyCases(ana);
    expect(mine.map((c) => c.code)).toEqual([code]);
    expect(Math.round((mine[0].dueAt!.getTime() - Date.now()) / 86_400_000)).toBe(15);
    expect(await getMyCases(leo)).toEqual([]);
    expect(await kinds(ana)).toContain("case_sent");
  });
});

/* --------------------------------------------------------------- revisão */

describe("revisão", () => {
  it("quem não é da equipe não faz nada", async () => {
    const ana = await person("ana");
    const id = crypto.randomUUID();
    for (const who of [null, ana]) {
      actAs(who);
      for (const action of [() => startCase(id), () => setCaseSubject(id, "a@b.co"), () => closeCase({ id, outcome: "done", response: TEXT }), () => applyMeasure(measure({ userId: REV, source: `case:${id}` })), () => revokeMeasure(id, TEXT), () => decideAlert({ id, decision: "closed", message: TEXT })])
        expect((await action()).ok).toBe(false);
    }
    expect(await db.select().from(accountMeasures).where(eq(accountMeasures.userId, REV))).toEqual([]);
  });

  it("denúncia → conta ligada → restrição → recurso bloqueado → contestação → retirada", async () => {
    const [ana, mau] = [await person("ana"), await person("mau")];
    const t = await createTeam("R", [{ userId: ana, role: "owner" }, { userId: mau, role: "competidor" }]);
    actAs(ana);
    const { code } = await call(sendReport(report()));
    const row = await caseByCode(code);

    actAs(REV);
    await call(startCase(row.id));
    await expect(call(applyMeasure(measure({ userId: mau, source: `case:${row.id}` })))).rejects.toThrow(/não é a envolvida/);
    await expect(call(setCaseSubject(row.id, "ninguem@example.com"))).rejects.toThrow(/Nenhuma conta/);
    await call(setCaseSubject(row.id, `${mau.toUpperCase()}@example.com`));
    await expect(call(applyMeasure(measure({ userId: mau, kind: "restriction", source: `case:${row.id}` })))).rejects.toThrow(/restrito/);
    await call(applyMeasure(measure({ userId: mau, kind: "restriction", scopes: ["comment"], source: `case:${row.id}` })));

    actAs(mau, t);
    await expect(call(postComment("document", crypto.randomUUID(), "oi", []))).rejects.toThrow(/restrito na sua conta/);
    const [m] = await getMyMeasures(mau);
    expect(m).toMatchObject({ kind: "restriction", reason: "Comentários ofensivos repetidos." });
    // A pessoa nunca fica sabendo que houve denúncia, de quem, nem quem decidiu.
    const seen = JSON.stringify([m, await db.select().from(notifications).where(eq(notifications.userId, mau)), await exportUserData(mau)]);
    for (const secret of [ana, REV, code]) expect(seen).not.toContain(secret);

    // Ninguém contesta a medida de outra pessoa.
    actAs(ana);
    await expect(call(sendAppeal({ about: "measure", id: m.id, description: TEXT }))).rejects.toThrow(/Não encontramos/);
    actAs(mau);
    const appeal = await caseByCode((await call(sendAppeal({ about: "measure", id: m.id, description: TEXT }))).code);
    expect(appeal).toMatchObject({ kind: "appeal", related: `measure:${m.id}`, subjectId: mau });

    actAs(REV2);
    await call(revokeMeasure(m.id, "A contestação mostrou o contexto."));
    await call(closeCase({ id: appeal.id, outcome: "overturned", response: "Você tinha razão. Retiramos a restrição." }));
    actAs(mau, t);
    expect((await postComment("document", crypto.randomUUID(), "oi", [])) as { error?: string }).not.toMatchObject({ error: expect.stringMatching(/restrito/) });
    expect(await kinds(mau)).toEqual(expect.arrayContaining(["measure", "case_sent", "measure_revoked"]));

    const trail = (await loadCaseForReview(row.id))!.trail.map((x) => x.action);
    expect(trail).toEqual(expect.arrayContaining(["case.start", "case.subject", "measure.restriction"]));
  });

  it("ninguém decide sobre si, sobre a equipe do RoboStage, nem o próprio caso", async () => {
    actAs(REV);
    const { code } = await call(sendReport(report()));
    const row = await caseByCode(code);
    await expect(call(closeCase({ id: row.id, outcome: "no_violation", response: TEXT }))).rejects.toThrow(/está envolvido/);
    await db.update(safetyCases).set({ subjectId: REV2 }).where(eq(safetyCases.id, row.id));
    await expect(call(applyMeasure(measure({ userId: REV2, source: `case:${row.id}` })))).rejects.toThrow(/Você enviou este caso/);
    actAs(REV2);
    await expect(call(applyMeasure(measure({ userId: REV2, source: `case:${row.id}` })))).rejects.toThrow(/si mesmo/);
    const admin = await createUser("outra_admin");
    await db.update(safetyCases).set({ subjectId: admin }).where(eq(safetyCases.id, row.id));
    await expect(call(applyMeasure(measure({ userId: admin, source: `case:${row.id}` })))).rejects.toThrow(/própria equipe/);
  });

  it("contagem das filas e registro de abertura, uma vez por hora", async () => {
    const [c] = await listCases("report");
    await auditOpen(REV, `case:${c.id}`, null);
    await auditOpen(REV, `case:${c.id}`, null);
    expect((await db.select().from(trustAuditLog).where(eq(trustAuditLog.target, `case:${c.id}`))).filter((x) => x.action === "open")).toHaveLength(1);
    expect((await reviewCounts()).denuncias).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------- suspensão */

it("conta suspensa: painel fechado, mas contesta, baixa dados e retira relato; vence sozinha", async () => {
  const [ana, mau] = [await person("ana"), await person("mau")];
  const [story] = await db.insert(eetStories).values({ authorId: mau, title: "R", status: "pending" }).returning();
  actAs(ana);
  const row = await caseByCode((await call(sendReport(report()))).code);
  await db.update(safetyCases).set({ subjectId: mau }).where(eq(safetyCases.id, row.id));
  actAs(REV);
  await call(applyMeasure(measure({ userId: mau, kind: "suspension", days: 30, source: `case:${row.id}` })));

  actAs(mau);
  await expect(requireAuthenticatedUser()).rejects.toThrow(/suspensa/);
  expect(await requireSignedInUser()).toBe(mau);
  await expect(call(submitStory(null, {}))).rejects.toThrow(/suspensa/);
  const [m] = await getMyMeasures(mau);
  await call(sendAppeal({ about: "measure", id: m.id, description: TEXT }));
  await call(withdrawStory(story.id));
  expect(await exportUserData(mau)).toBeTruthy();

  await db.update(accountMeasures).set({ endsAt: new Date(Date.now() - 1000) }).where(eq(accountMeasures.id, m.id));
  expect(await requireAuthenticatedUser()).toBe(mau);
});

/* ----------------------------------------------------------- responsável */

describe("menor de 12 anos", () => {
  const tokenOf = (text: string) => text.match(/\/responsavel\/([\w-]{43})/)![1];

  it("painel só abre com o sim do responsável, e ele pode voltar atrás", async () => {
    const kid = await person("kid", "under_12");
    actAs(kid);
    await expect(requireAuthenticatedUser()).rejects.toThrow(/responsável/);
    await expect(call(askGuardian({ name: "Mãe", email: `${kid}@example.com` }))).rejects.toThrow(/não o da sua conta/);
    await call(askGuardian({ name: "Mãe", email: "mae@exemplo.com" }));
    await call(askGuardian({ name: "Mãe", email: "mae.certa@exemplo.com" }));
    expect(mails.map((m) => m.to)).toEqual(["mae@exemplo.com", "mae.certa@exemplo.com"]);
    // O e-mail pode ter ido para a pessoa errada: não diz quem é a criança.
    expect(mails[0].text).not.toContain(kid);
    const [old, token] = mails.map((m) => tokenOf(m.text));

    actAs(null);
    expect(await getAccountGuardianView(old)).toBeNull();
    expect(await getAccountGuardianView("x".repeat(43))).toBeNull();
    expect(await getAccountGuardianView(token)).toMatchObject({ state: "waiting", childName: kid });
    await expect(call(requestChildErasure(token))).rejects.toThrow(/não vale mais/);
    await call(answerAccountGuardian(token, "approve"));
    await expect(call(answerAccountGuardian(token, "approve"))).rejects.toThrow(/não vale mais/);

    actAs(kid);
    expect(await requireAuthenticatedUser()).toBe(kid);
    await expect(call(askGuardian({ name: "Mãe", email: "x@exemplo.com" }))).rejects.toThrow(/já autorizou/);

    actAs(null);
    const erase = await caseByCode((await call(requestChildErasure(token))).code);
    expect(erase).toMatchObject({ kind: "data", priority: "urgent", subjectId: kid, contactEmail: "mae.certa@exemplo.com" });
    await call(answerAccountGuardian(token, "revoke"));
    actAs(kid);
    await expect(requireAuthenticatedUser()).rejects.toThrow(/responsável/);
    expect(await kinds(kid)).toEqual(expect.arrayContaining(["guardian_requested", "guardian_approved", "guardian_revoked"]));
  });

  it("sem e-mail configurado recusa em vez de liberar; outras idades não passam por isto", async () => {
    const kid = await person("kid", "under_12");
    actAs(kid);
    mail.on = false;
    await expect(call(askGuardian({ name: "Pai", email: "pai@exemplo.com" }))).rejects.toThrow(/Não conseguimos enviar/);
    await expect(requireAuthenticatedUser()).rejects.toThrow(/responsável/);
    for (const band of ["12_17", "18_plus", null]) {
      const id = await person("ok", band);
      actAs(id);
      expect(await requireAuthenticatedUser()).toBe(id);
    }
  });

  it("a guarda das páginas leva para a situação da conta", async () => {
    const src = readFileSync("features/onboarding/lib/status.ts", "utf8");
    expect(src).toMatch(/getAccountState\(userId\)\) !== "active"\) redirect\(TRUST\.status\)/);
    actAs(null);
    await expect(requireOnboardingComplete()).rejects.toThrow(/sign-in/);
  });
});

/* ------------------------------------------------------- Stage Integrity */

describe("Stage Integrity", () => {
  const labTest = () => call(createTest({ mode: "custom", name: "Garra", params: [{ id: "p1", name: "leitura", type: "number" }] } as never));
  const alertsOf = (userId: string) => db.select().from(integrityEvents).where(eq(integrityEvents.userId, userId));

  it("muitas execuções seguidas geram UM pedido, sem impedir nada, e a pessoa explica", async () => {
    const ana = await person("ana");
    actAs(ana);
    const t = await labTest();
    for (let i = 0; i < 20; i++) await call(createTestExecution({ testId: t.id, results: { leitura: i } }));
    expect(await db.select().from(testExecutions).where(eq(testExecutions.testId, t.id))).toHaveLength(20);
    const [alert, ...rest] = await alertsOf(ana);
    expect(rest).toEqual([]);
    expect(alert).toMatchObject({ category: "frequency", status: "waiting", resourceId: t.id });

    const other = await person("outra");
    actAs(other);
    expect(await getMyAlerts(other)).toEqual([]);
    await expect(call(answerAlert({ id: alert.id, reason: "batch", body: TEXT }))).rejects.toThrow(/Não encontramos/);

    // Sem explicação nem prazo vencido, não dá para confirmar nem restringir.
    actAs(REV);
    await expect(call(decideAlert({ id: alert.id, decision: "confirmed", message: TEXT }))).rejects.toThrow(/ainda pode explicar/);
    const restrict = measure({ userId: ana, kind: "suspension", rule: "integrity", source: `alert:${alert.id}` });
    await expect(call(applyMeasure(restrict))).rejects.toThrow(/ainda pode explicar/);

    actAs(ana);
    await call(answerAlert({ id: alert.id, reason: "batch", body: "Lancei o que estava no caderno." }));
    actAs(REV);
    await expect(call(applyMeasure(restrict))).rejects.toThrow(/Confirme o problema/);
    expect(await getMyMeasures(ana)).toEqual([]);
    await call(decideAlert({ id: alert.id, decision: "more_info", message: "De que dia eram as anotações?" }));
    actAs(ana);
    await call(answerAlert({ id: alert.id, reason: "batch", body: "Eram do treino de sábado." }));
    actAs(REV);
    await call(decideAlert({ id: alert.id, decision: "closed", message: "Obrigado, está tudo certo." }));
    const [mine] = await getMyAlerts(ana);
    expect(mine.status).toBe("closed");
    expect(mine.answers).toHaveLength(2);
    expect(mine.decisions.map((d) => d.decision)).toEqual(["more_info", "closed"]);
    expect(JSON.stringify(mine)).not.toContain(REV);
    expect((await loadAlertForReview(alert.id))!.trail.length).toBeGreaterThan(1);
    actAs(ana);
    await expect(call(answerAlert({ id: alert.id, reason: "batch", body: TEXT }))).rejects.toThrow(/já foi encerrado/);
  });

  it("telemetria com relógio voltando muitas vezes; sessão normal com um reinício não", async () => {
    const ana = await person("ana");
    actAs(ana);
    const [lab] = await db.insert(anatixLabs).values({ userId: ana, name: "Lab" }).returning();
    const session = async (resets: number) => {
      const [s] = await db.insert(anatixSessions).values({ labId: lab.id, userId: ana }).returning();
      for (let b = 0; b <= resets; b++) await db.insert(anatixFrames).values({ sessionId: s.id, batch: b, frames: Array.from({ length: 60 }, (_, t) => ({ k: "V", t, name: "luz", value: 1 })) });
      await call(endAnatixSession({ sessionId: s.id, frameCount: 60, invalidFrames: 0, droppedFrames: 0, summary: {} as never }));
    };
    await session(1);
    expect(await alertsOf(ana)).toEqual([]);
    await session(6);
    expect(await alertsOf(ana)).toEqual([expect.objectContaining({ category: "telemetry", product: "Anatix" })]);
  });

  it("exportar muitas páginas de uma vez entra no histórico e pede explicação", async () => {
    const ana = await person("ana");
    actAs(ana);
    const rows = await db.insert(documents).values(Array.from({ length: 150 }, (_, i) => ({ userId: ana, title: `P${i}`, createdBy: ana }))).returning({ id: documents.id });
    const ids = rows.map((r) => r.id);
    await call(getDocumentsForExport(ids));
    expect(await alertsOf(ana)).toEqual([]);
    await call(getDocumentsForExport(ids));
    expect(await alertsOf(ana)).toEqual([expect.objectContaining({ category: "sharing" })]);
    expect((await getHistory(ana, 1)).rows.filter((r) => r.kind === "exported")).toHaveLength(2);
  });
});

/* -------------------------------------------------------- travas do banco */

describe("travas do banco", () => {
  it("auditoria: não muda, não apaga e não esvazia; depois de 5 anos, apaga", async () => {
    await recordAudit({ actorId: REV, action: "open", target: "case:x", note: "original" });
    const where = eq(trustAuditLog.target, "case:x");
    expect(await reason(db.update(trustAuditLog).set({ note: "outra" }).where(where))).toMatch(/só aceita inclusões/);
    expect(await reason(db.update(trustAuditLog).set({ actorId: REV2 }).where(where))).toMatch(/só aceita inclusões/);
    expect(await reason(db.delete(trustAuditLog).where(where))).toMatch(/só aceita inclusões/);
    expect(await reason(db.execute(sql`truncate trust_audit_log`))).toMatch(/só aceita inclusões/);
    await db.insert(trustAuditLog).values({ actorId: REV, action: "open", target: "case:velho", createdAt: new Date(Date.now() - 6 * 366 * 86_400_000) });
    expect((await applyRetention()).auditoria).toBe(1);
  });
  it("Stage Integrity: evidência e explicação não mudam", async () => {
    const [event] = await db.select().from(integrityEvents).limit(1);
    expect(await reason(db.update(integrityEvents).set({ evidence: {} }).where(eq(integrityEvents.id, event.id)))).toMatch(/original não pode/);
    await db.update(integrityEvents).set({ updatedAt: new Date() }).where(eq(integrityEvents.id, event.id));
    expect(await reason(db.update(integrityResponses).set({ body: "x" }))).toMatch(/original não pode/);
  });
});

/* -------------------------------------------------- exclusão e retenção */

it("excluir a conta: denúncia e auditoria ficam sem a pessoa; o resto sai", async () => {
  const ana = await person("ana");
  actAs(ana);
  const kept = await caseByCode((await call(sendReport(report()))).code);
  await call(sendDataRequest({ category: "access", description: "Quero saber o que vocês guardam." }));
  await db.insert(safetyCases).values({ code: "RS-SOBREANA", kind: "report", category: "spam", description: "x", subjectId: ana });
  await recordAudit({ actorId: REV, action: "open", target: "case:ana", subjectId: ana });
  // O arquivo da pessoa traz o que ela enviou, e nunca que ela é investigada.
  const file = JSON.stringify(await exportUserData(ana));
  expect(file).toContain(kept.code);
  expect(file).not.toContain("RS-SOBREANA");
  await eraseUser(ana);
  expect((await caseByCode(kept.code)).reporterId).toBe("deleted_user");
  expect((await caseByCode("RS-SOBREANA")).subjectId).toBe("deleted_user");
  for (const table of [safetyCases, trustAuditLog, accountEvents, integrityEvents, accountMeasures, accountGuardians]) {
    const { rows } = (await db.execute(sql`select count(*)::int as n from ${table} t where strpos(t::text, ${ana}) > 0`)) as unknown as { rows: { n: number }[] };
    expect(rows[0].n).toBe(0);
  }
});

it("prazos de guarda: histórico 1 ano, alertas 180 dias, casos 2 anos, responsável sem resposta sai", async () => {
  const ana = await person("ana");
  const ago = (d: number) => new Date(Date.now() - d * 86_400_000);
  await db.insert(accountEvents).values([{ userId: ana, kind: "login", createdAt: ago(400) }, { userId: ana, kind: "login", createdAt: ago(10) }]);
  const base = { userId: ana, category: "results", rule: "score_outlier", product: "LabTest", severity: "low", legitChance: "high" } as const;
  await db.insert(integrityEvents).values([{ ...base, status: "closed", updatedAt: ago(200) }, { ...base, status: "confirmed", updatedAt: ago(200) }, { ...base, status: "waiting", updatedAt: ago(900) }]);
  await db.insert(safetyCases).values([{ code: "RS-VELHO", kind: "report", category: "spam", description: "x", status: "closed", closedAt: ago(800) }, { code: "RS-ABERTO", kind: "report", category: "spam", description: "x", createdAt: ago(800) }]);
  await db.insert(accountGuardians).values({ userId: ana, guardianName: "M", guardianEmail: "m@x.co", tokenHash: "h", expiresAt: ago(1) });
  await applyRetention();
  expect(await db.select().from(accountEvents).where(eq(accountEvents.userId, ana))).toHaveLength(1);
  expect((await db.select().from(integrityEvents).where(eq(integrityEvents.userId, ana))).map((a) => a.status).sort()).toEqual(["confirmed", "waiting"]);
  expect(await caseByCode("RS-VELHO")).toBeUndefined();
  expect(await caseByCode("RS-ABERTO")).toBeDefined();
  expect(await db.select().from(accountGuardians).where(eq(accountGuardians.userId, ana))).toEqual([]);
});

/* ---------------------------------------------------------------- resto */

it("Data Guard no servidor só confere o que é da pessoa", async () => {
  const [ana, leo] = [await person("ana"), await person("leo")];
  const content = { root: { children: [{ type: "paragraph", children: [{ type: "text", text: "Ligue para (11) 98765-4321" }] }] } };
  const [doc] = await db.insert(documents).values({ userId: ana, title: "Aula", content, createdBy: ana }).returning();
  actAs(ana);
  expect(await call(scanLesson(doc.id))).toEqual([{ kind: "phone", sample: "(••) •••••-4321" }]);
  expect(await call(scanTransfer([doc.id]))).toHaveLength(1);
  actAs(leo);
  expect(await call(scanLesson(doc.id))).toEqual([]);
  expect(await call(scanTransfer([doc.id]))).toEqual([]);
});

it("quem vê o quê: conta as pessoas da equipe certa e lista o que está público", async () => {
  const [ana, leo, z] = [await person("ana"), await person("leo"), await person("z")];
  await createTeam("Sozinha", [{ userId: ana, role: "owner" }]);
  await createTeam("Tripla", [{ userId: ana, role: "competidor" }, { userId: leo, role: "owner" }, { userId: z, role: "mentor" }]);
  await db.insert(eetStories).values([{ authorId: ana, title: "No ar", slug: `s-${ana}`, status: "published" }, { authorId: ana, title: "Rascunho" }]);
  const o = await getAccessOverview(ana);
  expect(o.teams.map((t) => [t.name, t.members, t.staff])).toEqual([["Sozinha", 1, 1], ["Tripla", 3, 2]]);
  expect(o.open.map((x) => x.title)).toEqual(["No ar"]);
});

it("textos e catálogo andam juntos", () => {
  const terms = readFileSync("content/legal/terms.md", "utf8");
  const table = terms.slice(terms.indexOf("### 8.1"), terms.indexOf("**Um alerta não é"));
  expect(table.match(/^\| (?!Categoria|---)/gm)).toHaveLength(ALERT_CATEGORIES.length);
  expect(Object.keys(REPORT_CATEGORIES).length).toBeGreaterThan(8);
  for (const describe of Object.values(ACCOUNT_EVENTS)) expect((describe as (d: object) => string)({})).toBeTruthy();
});

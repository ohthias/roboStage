import "server-only";

import { eq, getTableName, inArray, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import * as s from "@/db/schema";
import { AUTHOR_COLUMNS, CHILD_CREATOR_COLUMNS, CREATOR_COLUMNS, OWNED_COLUMNS } from "@/features/stagebook/lib/person-columns";
import { SITE_URL } from "@/features/leagues/shared/lib/site";
import { feedbackFor } from "@/features/ensino/lib/exam-core";
import { isR2Configured } from "@/lib/r2";
import { createFileLink } from "@/lib/security/file-links";

/**
 * Cópia dos dados da pessoa (LGPD, art. 18, II e V). Sai das mesmas listas da
 * exclusão, então uma tabela nova entra nos dois lugares de uma vez.
 *
 * - Espaço pessoal: linhas completas, com o conteúdo que fica em tabelas filhas.
 * - Equipes: o que a pessoa ESCREVEU (diário, comentários, decisões) vai
 *   completo; o resto vai só como registro de autoria, porque o conteúdo é da
 *   equipe e pode ter dados de outras pessoas.
 */
type Row = Record<string, unknown>;

/** Observações internas de terceiros que não são dados fornecidos pela pessoa. */
const HIDDEN = new Set(["moderatorNote", "reviewerId", "tokenHash", "searchText", "decidedBy", "revokedBy", "subjectId", "snapshot"]);
const clean = (row: Row): Row => Object.fromEntries(Object.entries(row).filter(([k]) => !HIDDEN.has(k)));

/** Conteúdo guardado em tabelas filhas de um item pessoal. */
const CHILDREN: readonly { parent: PgTable; table: PgTable; fk: PgColumn }[] = [
  { parent: s.boards, table: s.boardColumns, fk: s.boardColumns.boardId },
  { parent: s.boards, table: s.boardCards, fk: s.boardCards.boardId },
  { parent: s.tests, table: s.testExecutions, fk: s.testExecutions.testId },
  { parent: s.tests, table: s.testVersions, fk: s.testVersions.testId },
  { parent: s.tests, table: s.testConclusions, fk: s.testConclusions.testId },
  { parent: s.quickbrickNotebooks, table: s.quickbrickPhotos, fk: s.quickbrickPhotos.notebookId },
  { parent: s.quickbrickNotebooks, table: s.quickbrickDiagrams, fk: s.quickbrickDiagrams.notebookId },
  { parent: s.anatixLabs, table: s.anatixSessions, fk: s.anatixSessions.labId },
  { parent: s.integrityEvents, table: s.integrityResponses, fk: s.integrityResponses.eventId },
  { parent: s.integrityEvents, table: s.integrityDecisions, fk: s.integrityDecisions.eventId },
];

/** Autoria em que o texto é da própria pessoa. */
const WRITTEN_BY_ME = new Set<PgTable>([s.journalEntries, s.engrenaComments, s.engrenaDecisions, s.safetyCases]);

const add = (out: Record<string, Row[]>, table: PgTable, rows: Row[]) => {
  if (rows.length) (out[getTableName(table)] ??= []).push(...rows.map(clean));
};

export async function exportUserData(userId: string) {
  const [profile] = await db.select().from(s.users).where(eq(s.users.id, userId));
  if (!profile) return null;

  const personal: Record<string, Row[]> = {};
  for (const { table, column } of OWNED_COLUMNS) {
    add(personal, table, (await db.select().from(table).where(eq(column, userId))) as Row[]);
  }
  for (const { table, column, teamId } of CREATOR_COLUMNS) {
    add(personal, table, (await db.select().from(table).where(sql`${column} = ${userId} and ${teamId} is null`)) as Row[]);
  }
  for (const { parent, table, fk } of CHILDREN) {
    const ids = (personal[getTableName(parent)] ?? []).map((r) => r.id as string);
    if (ids.length) add(personal, table, (await db.select().from(table).where(inArray(fk, ids))) as Row[]);
  }

  // Nota de prova que ainda não foi liberada não sai por aqui antes da hora.
  for (const row of personal.exam_attempts ?? []) {
    const [exam] = await db.select().from(s.exams).where(eq(s.exams.id, String(row.examId))).limit(1);
    const sent = (personal.exam_attempts ?? []).filter((r) => r.examId === row.examId && r.submittedAt).length;
    if (!exam || !row.submittedAt || !feedbackFor(exam, sent, new Date()).score) for (const k of ["correct", "byTheme"]) delete row[k];
    row.exam = exam?.title ?? null;
  }

  // Em equipes. As linhas pessoais já saíram acima.
  const already = new Set(Object.values(personal).flatMap((rows) => rows.map((r) => r.id)));
  const teams: Record<string, Row[]> = {};
  const seen = new Set<string>();
  for (const { table, column } of [...AUTHOR_COLUMNS, ...CREATOR_COLUMNS, ...CHILD_CREATOR_COLUMNS]) {
    const rows = (await db.select().from(table).where(eq(column, userId))) as Row[];
    const name = getTableName(table);
    for (const row of rows) {
      const key = `${name}:${String(row.id)}`;
      if (already.has(row.id) || seen.has(key)) continue;
      seen.add(key);
      add(teams, table, [
        WRITTEN_BY_ME.has(table) ? row : { id: row.id, teamId: row.teamId ?? null, title: row.title ?? row.name ?? null, createdAt: row.createdAt ?? null },
      ]);
    }
  }

  const files: { arquivo: string; link: string }[] = [];
  if (isR2Configured()) {
    for (const rows of Object.values(personal)) {
      for (const row of rows) {
        for (const field of ["objectKey", "studioKey", "coverKey"]) {
          const key = row[field];
          if (typeof key !== "string") continue;
          const name = String(row.fileName ?? row.studioFileName ?? key.split("/").at(-1));
          files.push({ arquivo: name, link: SITE_URL + (await createFileLink(key, { fileName: name, expiresIn: 3600 })) });
        }
      }
    }
  }

  return {
    sobre: "Cópia dos seus dados no RoboStage. Dúvidas ou correções: robostage.dev@gmail.com",
    geradoEm: new Date().toISOString(),
    perfil: profile,
    espacoPessoal: personal,
    criadoEmEquipes: teams,
    arquivos: files,
    foraDesteArquivo: [
      "Login, sessões e métodos de acesso ficam no Clerk e aparecem em Configurações.",
      "Eventos do ShowLive ficam em outro serviço. Peça pelo e-mail acima.",
      "Trabalhos salvos só no seu navegador não chegam ao RoboStage.",
      "Leituras brutas do Anatix não entram pelo tamanho; o resumo de cada sessão está aqui.",
    ],
  };
}

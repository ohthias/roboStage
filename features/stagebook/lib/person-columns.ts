import "server-only";

import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import * as s from "@/db/schema";

/**
 * Mapa de TODAS as colunas que guardam o id de uma pessoa, e o que acontece
 * com cada uma quando a conta é excluída (LGPD, art. 18). Também é a fonte da
 * exportação de dados.
 *
 * Coluna nova com id de pessoa? Coloque aqui: `tests/account-erasure.test.ts`
 * compara esta lista com o schema e falha se faltar alguma.
 */
export type PersonColumn = { table: PgTable; column: PgColumn };

const col = (table: PgTable, column: PgColumn): PersonColumn => ({ table, column });

/** Autoria: o registro fica, e o autor vira "Desconhecido". */
export const AUTHOR_COLUMNS: readonly PersonColumn[] = [
  col(s.teams, s.teams.createdBy),
  col(s.folders, s.folders.createdBy),
  col(s.documents, s.documents.createdBy),
  col(s.documents, s.documents.updatedBy),
  col(s.documentVersions, s.documentVersions.createdBy),
  col(s.syncedBlocks, s.syncedBlocks.createdBy),
  col(s.syncedBlocks, s.syncedBlocks.updatedBy),
  col(s.boards, s.boards.createdBy),
  col(s.boardCards, s.boardCards.createdBy),
  col(s.boardCards, s.boardCards.updatedBy),
  col(s.boardCards, s.boardCards.completedBy),
  col(s.boardCardSubtasks, s.boardCardSubtasks.createdBy),
  col(s.boardCardSubtasks, s.boardCardSubtasks.doneBy),
  col(s.boardCardDependencies, s.boardCardDependencies.createdBy),
  col(s.boardCardHistory, s.boardCardHistory.actorId),
  col(s.calendarEvents, s.calendarEvents.createdBy),
  col(s.calendarEvents, s.calendarEvents.updatedBy),
  col(s.calendarCategories, s.calendarCategories.createdBy),
  col(s.milestones, s.milestones.createdBy),
  col(s.milestones, s.milestones.completedBy),
  col(s.journalEntries, s.journalEntries.authorId),
  col(s.journalTemplates, s.journalTemplates.createdBy),
  col(s.journalEntryLinks, s.journalEntryLinks.createdBy),
  col(s.testVersions, s.testVersions.createdBy),
  col(s.testConclusions, s.testConclusions.createdBy),
  col(s.testExecutions, s.testExecutions.createdBy),
  col(s.testLinks, s.testLinks.createdBy),
  col(s.trainingSessions, s.trainingSessions.createdBy),
  col(s.sessionDutyAssignments, s.sessionDutyAssignments.assignedBy),
  col(s.teamLegacyChapters, s.teamLegacyChapters.createdBy),
  col(s.teamLegacyChapters, s.teamLegacyChapters.updatedBy),
  col(s.teamLegacyItems, s.teamLegacyItems.createdBy),
  col(s.teamActivity, s.teamActivity.actorId),
  col(s.engrenaProjects, s.engrenaProjects.createdBy),
  col(s.engrenaProjects, s.engrenaProjects.updatedBy),
  col(s.engrenaLinks, s.engrenaLinks.createdBy),
  col(s.engrenaAssets, s.engrenaAssets.createdBy),
  col(s.engrenaDecisions, s.engrenaDecisions.createdBy),
  col(s.engrenaDecisions, s.engrenaDecisions.updatedBy),
  col(s.engrenaCycles, s.engrenaCycles.createdBy),
  col(s.engrenaComments, s.engrenaComments.createdBy),
  col(s.engrenaReviewRequests, s.engrenaReviewRequests.requestedBy),
  col(s.engrenaReviewRequests, s.engrenaReviewRequests.reviewerId),
  col(s.exams, s.exams.createdBy),
  col(s.examQuestions, s.examQuestions.createdBy),
  col(s.robotRooms, s.robotRooms.createdBy),
  // Quem modera o Faz Parte.
  col(s.eetStories, s.eetStories.reviewerId),
  col(s.eetStoryEvents, s.eetStoryEvents.actorId),
  col(s.eetStoryRequests, s.eetStoryRequests.resolvedBy),
  // Central de Segurança: a denúncia e a auditoria sobrevivem à conta, sem o autor.
  col(s.safetyCases, s.safetyCases.reporterId),
  col(s.integrityDecisions, s.integrityDecisions.reviewerId),
  col(s.accountMeasures, s.accountMeasures.decidedBy),
  col(s.accountMeasures, s.accountMeasures.revokedBy),
  col(s.trustAuditLog, s.trustAuditLog.actorId),
];

/**
 * Registros da revisão SOBRE a pessoa. Também viram "Desconhecido" na exclusão,
 * mas não saem em "Baixar meus dados": o arquivo revelaria uma investigação de
 * tolerância zero antes da hora (Proteção de Crianças, seção 5).
 */
export const SUBJECT_COLUMNS: readonly PersonColumn[] = [
  col(s.safetyCases, s.safetyCases.subjectId),
  col(s.trustAuditLog, s.trustAuditLog.subjectId),
];

/**
 * `user_id` guarda o criador mesmo quando o item é da equipe. No espaço
 * pessoal a linha é apagada com a conta; no de equipe, vira autoria.
 */
export const CREATOR_COLUMNS: readonly (PersonColumn & { teamId: PgColumn })[] = [
  { ...col(s.tests, s.tests.userId), teamId: s.tests.teamId },
  { ...col(s.thinklab, s.thinklab.userId), teamId: s.thinklab.teamId },
  { ...col(s.quickbrickNotebooks, s.quickbrickNotebooks.userId), teamId: s.quickbrickNotebooks.teamId },
  { ...col(s.anatixLabs, s.anatixLabs.userId), teamId: s.anatixLabs.teamId },
];

/** Criador de um item cujo espaço está na tabela pai (caderno, laboratório). */
export const CHILD_CREATOR_COLUMNS: readonly PersonColumn[] = [
  col(s.quickbrickPhotos, s.quickbrickPhotos.userId),
  col(s.anatixSessions, s.anatixSessions.userId),
];

/** Dados da própria pessoa: apagados com a conta (cascata do banco). */
export const OWNED_COLUMNS: readonly PersonColumn[] = [
  col(s.userPreferences, s.userPreferences.userId),
  col(s.userLeagueInterests, s.userLeagueInterests.userId),
  col(s.userPins, s.userPins.userId),
  col(s.teachingTrails, s.teachingTrails.userId),
  col(s.notifications, s.notifications.userId),
  col(s.teamMembers, s.teamMembers.userId),
  col(s.folders, s.folders.userId),
  col(s.documents, s.documents.userId),
  col(s.syncedBlocks, s.syncedBlocks.userId),
  col(s.boards, s.boards.userId),
  col(s.boardCardAssignees, s.boardCardAssignees.userId),
  col(s.calendarEvents, s.calendarEvents.userId),
  col(s.calendarCategories, s.calendarCategories.userId),
  col(s.calendarRemindersSent, s.calendarRemindersSent.userId),
  col(s.milestones, s.milestones.userId),
  col(s.tags, s.tags.userId),
  col(s.journalEntries, s.journalEntries.userId),
  col(s.journalTemplates, s.journalTemplates.userId),
  col(s.trainingSessionAttendees, s.trainingSessionAttendees.userId),
  col(s.sessionDutyAssignments, s.sessionDutyAssignments.userId),
  col(s.engrenaProjects, s.engrenaProjects.userId),
  col(s.engrenaProjectMembers, s.engrenaProjectMembers.userId),
  col(s.engrenaLinks, s.engrenaLinks.userId),
  col(s.engrenaRecentItems, s.engrenaRecentItems.userId),
  col(s.engrenaAssets, s.engrenaAssets.userId),
  col(s.engrenaDecisions, s.engrenaDecisions.userId),
  col(s.engrenaCycles, s.engrenaCycles.userId),
  col(s.engrenaComments, s.engrenaComments.userId),
  col(s.engrenaReviewRequests, s.engrenaReviewRequests.userId),
  col(s.eetStories, s.eetStories.authorId),
  col(s.eetStoryRequests, s.eetStoryRequests.requesterId),
  col(s.eetReflections, s.eetReflections.userId),
  col(s.quizAttempts, s.quizAttempts.userId),
  col(s.exams, s.exams.userId),
  col(s.examQuestions, s.examQuestions.userId),
  col(s.examAttempts, s.examAttempts.userId),
  col(s.legalAcceptances, s.legalAcceptances.userId),
  col(s.accountEvents, s.accountEvents.userId),
  col(s.accountGuardians, s.accountGuardians.userId),
  col(s.integrityEvents, s.integrityEvents.userId),
  col(s.accountMeasures, s.accountMeasures.userId),
];

/** Colunas JSON que podem citar o id de uma pessoa (participantes, menções, escala…). */
export const JSON_WITH_PEOPLE: readonly PersonColumn[] = [
  col(s.teamActivity, s.teamActivity.data),
  col(s.trainingSessions, s.trainingSessions.rosterSnapshot),
  col(s.trainingSessions, s.trainingSessions.summary),
  col(s.milestones, s.milestones.criteria),
  col(s.engrenaDecisions, s.engrenaDecisions.participants),
  col(s.engrenaComments, s.engrenaComments.mentions),
  col(s.boardCardHistory, s.boardCardHistory.data),
  col(s.boardCards, s.boardCards.customFields),
  col(s.boardColumns, s.boardColumns.rules),
  col(s.testExecutions, s.testExecutions.results),
  col(s.tests, s.tests.config),
  col(s.notifications, s.notifications.data),
  col(s.robotRooms, s.robotRooms.seats),
];

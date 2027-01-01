import "server-only";

import { cache } from "react";
import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { accountMeasures, users, type AccountMeasureRow } from "@/db/schema";
import { StagebookAuthError } from "@/features/stagebook/lib/scope-errors";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { SCOPE_LABEL, TRUST, type MeasureScope } from "./catalog";

/**
 * A conta pode usar o painel agora? Uma consulta por requisição.
 *
 * - `suspended`: suspensão em vigor, decidida por uma pessoa (Termos, 33).
 * - `guardian`: menor de 12 anos sem autorização do responsável (LGPD, art. 14).
 *
 * Nos dois casos a pessoa continua vendo o motivo, contestando, baixando os
 * dados e excluindo a conta: essas ações usam `requireSignedInUser`.
 */
export type AccountState = "active" | "suspended" | "guardian";

export const getAccountState = cache(async (userId: string): Promise<AccountState> => {
  const [row] = await db
    .select({
      band: users.ageBand,
      suspended: sql<boolean>`exists (select 1 from account_measures m where m.user_id = "users"."id" and m.kind = 'suspension' and m.revoked_at is null and (m.ends_at is null or m.ends_at > now()))`,
      authorized: sql<boolean>`exists (select 1 from account_guardians g where g.user_id = "users"."id" and g.decision = 'approved')`,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (row?.suspended) return "suspended";
  if (row?.band === "under_12" && !row.authorized) return "guardian";
  return "active";
});

/** Barreira de todas as ações e páginas com login. Chamada por `requireAuthenticatedUser`. */
export async function requireActiveAccount(userId: string): Promise<void> {
  const state = await getAccountState(userId);
  if (state === "suspended") throw new StagebookAuthError(`Sua conta está suspensa. Veja o motivo e como contestar em ${TRUST.status}.`);
  if (state === "guardian") throw new StagebookAuthError(`Falta a autorização do seu responsável. Veja como pedir em ${TRUST.status}.`);
}

const inForce = () => and(isNull(accountMeasures.revokedAt), or(isNull(accountMeasures.endsAt), gt(accountMeasures.endsAt, new Date())));

export async function activeMeasures(userId: string): Promise<AccountMeasureRow[]> {
  return db.select().from(accountMeasures).where(and(eq(accountMeasures.userId, userId), inForce())).orderBy(desc(accountMeasures.createdAt));
}

/** Recusa o que uma restrição em vigor cobre. */
export async function assertNotRestricted(userId: string, scope: MeasureScope): Promise<void> {
  const [hit] = await db
    .select({ endsAt: accountMeasures.endsAt })
    .from(accountMeasures)
    .where(and(eq(accountMeasures.userId, userId), eq(accountMeasures.kind, "restriction"), sql`${scope} = any(${accountMeasures.scopes})`, inForce()))
    .limit(1);
  if (!hit) return;
  const until = hit.endsAt ? ` até ${hit.endsAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "";
  throw new ValidationError(`Este recurso está restrito na sua conta${until} (${SCOPE_LABEL[scope].toLowerCase()}). Veja o motivo em Configurações → Denúncias e pedidos.`);
}

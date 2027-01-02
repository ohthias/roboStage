import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { isMinorBand } from "./age";

/** Só quem DECLAROU ser menor. Conta antiga, sem resposta, não conta. */
export async function isDeclaredMinor(userId: string): Promise<boolean> {
  const [row] = await db.select({ band: users.ageBand }).from(users).where(eq(users.id, userId));
  return Boolean(row?.band) && isMinorBand(row.band);
}

export async function isMinorAccount(userId: string): Promise<boolean> {
  const [row] = await db.select({ band: users.ageBand }).from(users).where(eq(users.id, userId));
  return isMinorBand(row?.band);
}

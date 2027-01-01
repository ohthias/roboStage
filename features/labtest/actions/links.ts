"use server";

// Vínculos Competitivo ↔ CalibraBot: "este estudo investiga a falha X vista
// naquele teste". Os dois testes precisam estar no mesmo espaço de trabalho.

import { resolveToolScope } from "@/features/account/lib/capabilities.server";
import { and, eq, inArray, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { testLinks, tests } from "@/db/schema/labtest";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import { ValidationError, isUuid, requireUuid } from "@/features/stagebook/lib/validation";
import { runAction } from "@/lib/action-result";

export interface TestLinkDTO {
  id: string;
  direction: "investigated-by" | "investigates";
  other: { id: string; name: string; mode: string; status: string };
  failure: string | null;
  note: string | null;
  createdAt: string;
}

async function visibleTests(ids: string[]) {
  if (!ids.every(isUuid)) throw new ValidationError("Teste não encontrado ou sem permissão.");
  const scope = await resolveToolScope("labtest");
  const rows = await db
    .select({ id: tests.id, name: tests.name, mode: tests.mode, status: tests.status })
    .from(tests)
    .where(and(inArray(tests.id, ids), creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId })));
  return { scope, rows };
}

async function testLinksRecord(testId: string): Promise<TestLinkDTO[]> {
  const { rows: own } = await visibleTests([testId]);
  if (!own.length) throw new ValidationError("Teste não encontrado ou sem permissão.");
  const links = await db
    .select()
    .from(testLinks)
    .where(or(eq(testLinks.fromTestId, testId), eq(testLinks.toTestId, testId)));
  if (!links.length) return [];
  const otherIds = links.map((l) => (l.fromTestId === testId ? l.toTestId : l.fromTestId));
  const { rows } = await visibleTests(otherIds);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return links.flatMap((l) => {
    const otherId = l.fromTestId === testId ? l.toTestId : l.fromTestId;
    const other = byId.get(otherId);
    // O outro teste saiu do espaço: o vínculo não é mostrado.
    if (!other) return [];
    return [
      {
        id: l.id,
        direction: l.fromTestId === testId ? "investigated-by" : "investigates",
        other,
        failure: l.failure,
        note: l.note,
        createdAt: l.createdAt.toISOString(),
      } satisfies TestLinkDTO,
    ];
  });
}

/** Liga um estudo (CalibraBot/Personalizado) a um teste competitivo. */
export async function linkStudyToTest(input: { fromTestId: string; toTestId: string; failure?: string | null; note?: string | null }) {
  return runAction(async () => {
    if (input.fromTestId === input.toTestId) throw new ValidationError("Escolha outro teste.");
    const { scope, rows } = await visibleTests([input.fromTestId, input.toTestId]);
    const from = rows.find((r) => r.id === input.fromTestId);
    const to = rows.find((r) => r.id === input.toTestId);
    if (!from || !to) throw new ValidationError("Teste não encontrado ou sem permissão.");
    if (from.mode !== "runs") throw new ValidationError("O teste de origem precisa ser do Competitivo.");
    if (to.mode === "runs") throw new ValidationError("O estudo precisa ser do CalibraBot ou Personalizado.");
    const failure = input.failure ? String(input.failure).trim().slice(0, 120) || null : null;
    const note = input.note ? String(input.note).trim().slice(0, 500) || null : null;
    await db
      .insert(testLinks)
      .values({ fromTestId: from.id, toTestId: to.id, failure, note, createdBy: scope.userId })
      .onConflictDoUpdate({ target: [testLinks.fromTestId, testLinks.toTestId], set: { failure, note } });
    revalidatePath(`/dashboard/labtest/${from.id}`);
    revalidatePath(`/dashboard/labtest/${to.id}`);
  });
}

export async function unlinkTests(linkId: string, testId: string) {
  return runAction(async () => {
    const { rows } = await visibleTests([testId]);
    if (!rows.length) throw new ValidationError("Teste não encontrado ou sem permissão.");
    await db
      .delete(testLinks)
      .where(and(eq(testLinks.id, requireUuid(linkId, "Vínculo")), or(eq(testLinks.fromTestId, testId), eq(testLinks.toTestId, testId))));
    revalidatePath(`/dashboard/labtest/${testId}`);
  });
}

/** Estudos do espaço que podem ser ligados (CalibraBot e Personalizado). */
async function linkableStudiesRecord() {
  const scope = await resolveToolScope("labtest");
  const rows = await db
    .select({ id: tests.id, name: tests.name, mode: tests.mode })
    .from(tests)
    .where(creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId }));
  return rows.filter((r) => r.mode !== "runs");
}

export async function listTestLinks(testId: string) {
  return runAction(() => testLinksRecord(String(testId)));
}

export async function listLinkableStudies() {
  return runAction(() => linkableStudiesRecord());
}

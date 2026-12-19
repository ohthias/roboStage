"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireAuthenticatedUser } from "@/features/stagebook/lib/scope";
import { saveBancadaLayout } from "./lib/bancada.server";
import { normalizeLayout, type BancadaLayout } from "./lib/widgets";

/** Ordem e widgets ocultos da Bancada (vale em qualquer espaço e dispositivo). */
export async function updateBancadaLayout(layout: BancadaLayout): Promise<ActionResult<BancadaLayout>> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    const clean = normalizeLayout(layout);
    await saveBancadaLayout(userId, clean);
    revalidatePath("/dashboard/engrena");
    return clean;
  });
}

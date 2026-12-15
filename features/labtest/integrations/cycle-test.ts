// ---------------------------------------------------------------------------
// Integração ativa com o Cycle Test (FTC): lê as sessões salvas neste
// aparelho e converte as tentativas em ciclos do motor de ciclos. Assim o
// LabTest não mantém um segundo sistema de cronometragem.
// Só roda no navegador (o Cycle Test guarda tudo no localStorage).
// ---------------------------------------------------------------------------

import { loadHistory } from "@/features/leagues/ftc/cycle-test/lib/storage";
import type { CycleSession } from "@/features/leagues/ftc/cycle-test/types";
import type { CycleItem } from "@/features/labtest/core/types";
import type { CycleImport } from "./index";

export function listCycleTestSessions(): CycleSession[] {
  if (typeof window === "undefined") return [];
  try {
    return loadHistory()
      .slice()
      .sort((a, b) => b.endedAt.localeCompare(a.endedAt));
  } catch {
    return [];
  }
}

/** Tentativas incompletas ficam de fora; o motivo vira tipo de falha quando existe no protocolo. */
export function cycleSessionToImport(session: CycleSession, failureIds: Set<string>): CycleImport {
  const cycles: CycleItem[] = session.attempts
    .filter((a) => a.status !== "incomplete" && a.durationMs > 0)
    .map((a) => ({
      durationSec: Math.round(a.durationMs) / 1000,
      success: a.status === "success",
      failure: a.status === "failure" && a.reason && failureIds.has(a.reason) ? a.reason : null,
    }));
  return { sessionId: session.id, sessionName: session.name, cycles };
}

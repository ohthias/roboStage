/** Chegada: parar sobre a faixa vermelha e ficar totalmente imóvel por ≥ 5 s. */
import { finishBonus, SPECS } from "./rules-2026";

export type FinishOutcome = {
  status: "approaching" | "stopping" | "confirmed" | "not-confirmed" | "failure";
  valid: boolean;
  bonus: number;
  message: string;
};

export const FINISH_FEEDBACK = {
  confirmed: "Cinco segundos de parada completa confirmam a chegada.",
  moved: "Movimentar-se antes dos cinco segundos não confirma a chegada.",
  passed: "Passar direto gera falha.",
} as const;

/**
 * `stoppedSeconds` = tempo contínuo parado sobre a faixa; `moved` = voltou a se
 * mover antes de completar; `passed` = passou direto pela faixa.
 */
export function finishOutcome({ stoppedSeconds, moved, passed, failures }: { stoppedSeconds: number; moved: boolean; passed: boolean; failures: number }): FinishOutcome {
  if (passed) return { status: "failure", valid: false, bonus: 0, message: FINISH_FEEDBACK.passed };
  if (stoppedSeconds >= SPECS.finish.stopSeconds && !moved) {
    return { status: "confirmed", valid: true, bonus: finishBonus(failures, true), message: FINISH_FEEDBACK.confirmed };
  }
  if (moved) return { status: "not-confirmed", valid: false, bonus: 0, message: FINISH_FEEDBACK.moved };
  return { status: stoppedSeconds > 0 ? "stopping" : "approaching", valid: false, bonus: 0, message: "" };
}

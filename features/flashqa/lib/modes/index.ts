import type { FlashQAMode } from "@/features/flashqa/types";
import { FLL_MODE } from "./FLL";
import { OBR_MODE } from "./OBR";
import { FTC_MODE } from "./FTC";
import { WRO_MODE } from "./WRO";
import { FRC_MODE } from "./FRC";

export const RECALL_MODES = {
  fll: FLL_MODE,
  obr: OBR_MODE,
  ftc: FTC_MODE,
  wro: WRO_MODE,
  frc: FRC_MODE,
} satisfies Record<string, FlashQAMode>;

export type RecallCompetition = keyof typeof RECALL_MODES;

export function isRecallCompetition(value: string): value is RecallCompetition {
  return Object.prototype.hasOwnProperty.call(RECALL_MODES, value);
}

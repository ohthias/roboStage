// ---------------------------------------------------------------------------
// Compatibilidade: os testes prontos da OBR Resgate agora ficam na biblioteca
// `obr-resgate` de `calibra-libraries.ts`. Testes antigos (config `tipo: "obr"`)
// continuam achando o preset pelo mesmo id.
// ---------------------------------------------------------------------------

import type { KitPreset } from "./kit-ia";
import { getLibrary } from "./calibra-libraries";

export const OBR_LEAGUE = "obr";

export const OBR_PRESETS: KitPreset[] = getLibrary("obr-resgate")!.presets;

export function getObrPreset(id: string | undefined | null): KitPreset | undefined {
  return OBR_PRESETS.find((preset) => preset.id === id);
}

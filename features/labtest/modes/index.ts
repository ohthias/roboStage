// ---------------------------------------------------------------------------
// Os três modos do LabTest, como o usuário os vê. Cada modo aponta para os
// valores do enum `test_mode` que ele cobre: "runs" é o identificador legado
// do Competitivo e "individual" o de CalibraBot · Motores (mantidos para não
// quebrar dados, filtros e links antigos).
// ---------------------------------------------------------------------------

import type { ModeId } from "@/features/labtest/types";

export type LabTestModeKey = "competitive" | "calibrabot" | "custom";

export interface LabTestModeInfo {
  key: LabTestModeKey;
  label: string;
  description: string;
  /** Valores do banco cobertos por este modo. */
  dbModes: ModeId[];
  /** Valor usado no filtro da lista (`?modo=`). */
  filter: ModeId;
}

export const LABTEST_MODES: LabTestModeInfo[] = [
  {
    key: "competitive",
    label: "Competitivo",
    description:
      "Teste estratégias, analise resultados e acompanhe a evolução do desempenho do seu robô na competição.",
    dbModes: ["runs"],
    filter: "runs",
  },
  {
    key: "calibrabot",
    label: "CalibraBot",
    description: "Conheça, calibre e valide o comportamento dos componentes e sistemas do seu robô.",
    dbModes: ["calibrabot", "individual"],
    filter: "calibrabot",
  },
  {
    key: "custom",
    label: "Personalizado",
    description:
      "Crie experimentos personalizados e analise resultados de acordo com as necessidades da sua equipe.",
    dbModes: ["custom"],
    filter: "custom",
  },
];

/** Aceita o nome novo na URL (`?modo=competitivo`) além do valor legado. */
export function modeFromParam(value: string | null | undefined): ModeId | null {
  if (!value) return null;
  const v = value.toLowerCase();
  if (v === "competitivo" || v === "competitive") return "runs";
  if (v === "personalizado") return "custom";
  return null;
}

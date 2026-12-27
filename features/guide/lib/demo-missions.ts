import type { Mission } from "@robostage/stageui";
import bioglow from "@/data/leagues/fll/seasons/bioglow.json";

/** Duas missões da temporada para a demonstração. Só em componente de servidor: o arquivo é grande. */
export const DEMO_MISSIONS = ["M01", "M02"].map((id) => bioglow.find((m) => m.id === id)) as unknown as Mission[];

import { it } from "vitest";

// Estes dois arquivos são só `assert` soltos e ficam fora de `tests/`: nunca eram
// executados. Importar já roda; uma conta errada derruba o teste.
it("pontuação da OBR Resgate", async () => {
  await import("@/features/leagues/obr/score/lib/scoring.test");
});
it("rodada da OBR no LabTest", async () => {
  await import("@/features/labtest/lib/obr.test");
});

import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { testExecutions, tests } from "@/db/schema";
import {
  createProtocolTest,
  createTest,
  createTestExecution,
  getLatestExecutionScores,
} from "@/features/labtest/actions/create";
import { getLabTestViewData } from "@/features/labtest/actions/labtest";
import {
  createTestConclusion,
  createTestVersion,
  getTestJournal,
} from "@/features/labtest/actions/versions";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser, joinLeagues } from "./helpers/db";

let teamId: string;

beforeAll(async () => {
  await applySchema();
  await createUser("user_ana");
  await createUser("user_intruso");
  await joinLeagues("user_ana", ["FLL", "FTC", "OBR"]);
  await joinLeagues("user_intruso", ["FLL", "FTC", "OBR"]);
  teamId = await createTeam("Equipe Beta", [
    { userId: "user_lider", role: "owner" },
    { userId: "user_dani", role: "competidor" },
  ]);
  await joinLeagues("user_lider", ["FLL", "FTC", "OBR"]);
  await joinLeagues("user_dani", ["FLL", "FTC", "OBR"]);
});

const mechanismTest = {
  name: "Rotina vermelha",
  protocolId: "ftc.main.autonomous",
  settings: { rotina: "Lado vermelho", ruleset: "ftc.biobuzz", objetivos: [{ name: "Intake" }] },
  goals: [{ metric: "success_rate", target: 80 }],
};

describe("Competitivo · testes de protocolo", () => {
  it("grava com o modo legado 'runs' e o protocolo validado no config", async () => {
    actAs("user_ana");
    const created = await call(createProtocolTest(mechanismTest));
    expect(created.mode).toBe("runs");
    expect(created.config).toMatchObject({
      protocol: { id: "ftc.main.autonomous", version: 2 },
      competition: { id: "ftc", modality: "main" },
      settings: { objetivos: [{ id: "intake", name: "Intake" }] },
      goals: [{ metric: "success_rate", target: 80, direction: "maximize" }],
    });
    await expect(call(createProtocolTest({ ...mechanismTest, protocolId: "frc.x.y" }))).rejects.toThrow("indisponível");
    await expect(
      call(createProtocolTest({ ...mechanismTest, settings: { ...mechanismTest.settings, objetivos: [] } })),
    ).rejects.toThrow("Adicione ao menos 1");
    await expect(
      call(createProtocolTest({ name: "Velho", protocolId: "ftc.main.mechanism", settings: { mecanismos: [{ name: "A" }] } })),
    ).rejects.toThrow("descontinuado");
  });

  it("valida tentativas no servidor, liga à versão vigente e não reescreve o passado", async () => {
    actAs("user_ana");
    const test = await call(createProtocolTest(mechanismTest));
    const results = (outcome: string) => ({
      protocol: { outcome, values: { pontos: 12, tempo: 25 }, items: [{ itemId: "intake", done: true }], failures: [] },
    });

    const first = await call(createTestExecution({ testId: test.id, results: results("success") }));
    expect(first.versionId).toBeNull();

    await expect(
      call(createTestExecution({ testId: test.id, results: { protocol: { values: { pontos: 3 } } } })),
    ).rejects.toThrow("resultado");
    await expect(
      call(createTestExecution({ testId: test.id, results: { ...results("success"), extra: 1 } })),
    ).rejects.toThrow("campos desconhecidos");

    const v2 = await call(
      createTestVersion(test.id, {
        name: "Intake com rolete",
        hypothesis: "Menos falhas de coleta",
        changes: ["Rolete de silicone"],
        references: [{ url: "https://exemplo.com/video" }],
      }),
    );
    expect(v2.number).toBe(1);
    await expect(
      call(createTestVersion(test.id, { name: "x", references: [{ url: "javascript:alert(1)" }] })),
    ).rejects.toThrow("https://");

    const second = await call(createTestExecution({ testId: test.id, results: results("failure") }));
    expect(second.versionId).toBe(v2.id);

    const [stored] = await db.select().from(testExecutions).where(eq(testExecutions.id, first.id));
    expect(stored.versionId).toBeNull();

    const view = await call(getLabTestViewData(test.id));
    expect(view.entries.map((e) => [e.executionNumber, e.versionId])).toEqual([
      [1, null],
      [2, v2.id],
    ]);
    expect(view.entries[0].values.find((v) => v.fieldKey === "success_rate")?.value).toBe(100);
    expect(view.fields.some((f) => f.fieldKey === "tempo")).toBe(true);

    const journal = await call(getTestJournal(test.id));
    expect(journal.versions[0]).toMatchObject({ name: "Intake com rolete", attempts: 1 });

    await call(createTestConclusion(test.id, { kind: "decisao", body: "Manter o rolete", versionId: v2.id }));
    expect((await call(getTestJournal(test.id))).conclusions[0]).toMatchObject({ kind: "decisao", versionId: v2.id });
  });

  it("protocolo com placar alimenta o feed; sem placar devolve null", async () => {
    actAs("user_ana");
    const match = await call(
      createProtocolTest({ name: "Partida", protocolId: "ftc.main.match", settings: { ruleset: "ftc.biobuzz" } }),
    );
    await call(
      createTestExecution({
        testId: match.id,
        results: { protocol: { match: { elements: { auto_leave: 1, garden: 2 } } } },
      }),
    );
    const mech = await call(
      createProtocolTest({ name: "Treino", protocolId: "ftc.main.objective-drill", settings: { objetivo: "Estacionar" } }),
    );
    await call(
      createTestExecution({
        testId: mech.id,
        results: { protocol: { cycles: [{ durationSec: 3, success: true }] } },
      }),
    );
    const scores = await getLatestExecutionScores([match.id, mech.id]);
    expect(scores[match.id]).toBe(5); // LEAVE 3 + GARDEN 2×1
    expect(scores[mech.id]).toBeNull();
  });

  it("não expõe testes nem versões entre espaços de trabalho", async () => {
    actAs("user_lider", teamId);
    const teamTest = await call(createProtocolTest(mechanismTest));
    expect(teamTest.teamId).toBe(teamId);

    actAs("user_intruso");
    await expect(call(getTestJournal(teamTest.id))).rejects.toThrow("sem permissão");
    await expect(call(createTestVersion(teamTest.id, { name: "invasão" }))).rejects.toThrow("sem permissão");
    await expect(
      call(createTestExecution({ testId: teamTest.id, results: { protocol: { outcome: "success" } } })),
    ).rejects.toThrow("sem permissão");

    actAs("user_dani", teamId);
    await expect(call(getTestJournal(teamTest.id))).resolves.toMatchObject({ versions: [] });
  });

  it("testes antigos continuam como estavam (FLL por missões)", async () => {
    actAs("user_ana");
    const legacy = await call(
      createTest({
        mode: "runs",
        name: "Saída 1",
        competitionId: "fll",
        missionOrder: ["M01"],
        answers: {},
      }),
    );
    const [row] = await db.select().from(tests).where(eq(tests.id, legacy.id));
    expect(row.mode).toBe("runs");
    expect(row.config).toMatchObject({ missions: ["M01"] });
    expect(row.config).not.toHaveProperty("protocol");
  });
});

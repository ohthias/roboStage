import { beforeAll, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { modalitiesForLeague, getModality, getProtocol } from "@/features/labtest/competitions/registry";
import {
  FOLLOWER_PROTOCOLS,
  accessFromLeagues,
  activeModalities,
  protocolAllowed,
  protocolsFor,
} from "@/features/labtest/competitions/access";
import { CompetitionPicker, ProtocolPicker } from "@/features/labtest/components/competitive/CompetitivePickers";
import { CompetitiveHub } from "@/features/labtest/components/competitive/CompetitiveHub";
import { createProtocolTest, createTest, createTestExecution } from "@/features/labtest/actions/create";
import { db } from "@/db/client";
import { userLeagueInterests } from "@/db/schema/leagues";
import { eq } from "drizzle-orm";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { REAL_LEAGUES, applySchema, createUser, joinLeagues } from "./helpers/db";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/dashboard/labtest/competitivo",
  useSearchParams: () => new URLSearchParams(),
}));

const keys = (code: string, name: string) => modalitiesForLeague({ code, name }).map((m) => `${m.competition.id}/${m.modality.id}`);

describe("ligas reais do cadastro", () => {
  it("cada liga libera só a sua modalidade (inclusive com espaço/tabulação no código)", () => {
    const [fll] = REAL_LEAGUES.FLL;
    const [fe] = REAL_LEAGUES.FE;
    const [ftc] = REAL_LEAGUES.FTC;
    const [art] = REAL_LEAGUES.OBR_ART;
    const [res] = REAL_LEAGUES.OBR_RES;
    expect(keys(fll.code, fll.name)).toEqual(["fll/challenge"]);
    expect(keys(fe.code, fe.name)).toEqual(["fll/future-edition"]);
    expect(keys(ftc.code, ftc.name)).toEqual(["ftc/main"]);
    expect(keys(art.code, art.name)).toEqual(["obr/artistic"]);
    expect(keys(res.code, res.name)).toEqual(["obr/rescue"]);
    // Cadastro genérico "OBR" (sem modalidade) continua liberando as duas.
    expect(keys("OBR", "Olimpíada Brasileira de Robótica")).toEqual(["obr/rescue", "obr/artistic"]);
  });

  it("participar vale mais que acompanhar; sem liga, sem acesso", () => {
    const [res] = REAL_LEAGUES.OBR_RES;
    const [ftc] = REAL_LEAGUES.FTC;
    const access = accessFromLeagues([
      { ...res, relationType: "interessado" },
      { code: "OBR", name: "Olimpíada Brasileira de Robótica", relationType: "participante" },
      { ...ftc, relationType: "interessado" },
    ]);
    expect(access).toEqual({ "obr/rescue": "participant", "obr/artistic": "participant", "ftc/main": "follower" });
    expect(activeModalities(access).map((m) => m.key)).toEqual(["obr/rescue", "obr/artistic", "ftc/main"]);
  });

  it("quem acompanha vê os protocolos de entrada; quem participa vê todos", () => {
    for (const id of FOLLOWER_PROTOCOLS) expect(getProtocol(id)?.status, id).toBe("available");
    const ftc = getModality("ftc", "main")!;
    const follower = protocolsFor(ftc, "follower");
    expect(follower.allowed.map((p) => p.id)).toEqual(["ftc.main.autonomous", "ftc.main.teleop"]);
    expect(follower.locked.length).toBeGreaterThan(0);
    const participant = protocolsFor(ftc, "participant");
    expect(participant.locked).toEqual([]);
    expect(participant.allowed.length).toBe(follower.allowed.length + follower.locked.length);
    expect(protocolAllowed(getProtocol("ftc.main.strategy")!, undefined)).toBe(false);
  });
});

describe("telas", () => {
  it("criação mostra só as ligas ativas, com participando/acompanhando", () => {
    const html = renderToStaticMarkup(
      createElement(CompetitionPicker, { value: null, onChange: () => {}, access: { "ftc/main": "follower", "obr/artistic": "participant" } }),
    );
    expect(html).toContain("FTC");
    expect(html).toContain("OBR Artística");
    expect(html).not.toContain("OBR Resgate");
    expect(html).not.toContain("FLL Challenge");
    expect(html).toContain("Acompanhando");
    expect(html).toContain("para quem participa");
    const none = renderToStaticMarkup(createElement(CompetitionPicker, { value: null, onChange: () => {}, access: {} }));
    expect(none).toContain("Nenhuma liga ativa");

    const picker = renderToStaticMarkup(
      createElement(ProtocolPicker, { modality: getModality("ftc", "main")!, value: "", onChange: () => {}, access: "follower" }),
    );
    expect(picker).toContain("Para equipes que participam da liga");
    expect(picker).toContain("Treinar uma rotina autônoma");
  });

  it("hub: sem ligas convida a ativar; quem acompanha vê o resto bloqueado", () => {
    const none = renderToStaticMarkup(createElement(CompetitiveHub, { tests: [], access: {} }));
    expect(none).toContain("Ative suas ligas");
    const follow = renderToStaticMarkup(createElement(CompetitiveHub, { tests: [], access: { "ftc/main": "follower" } }));
    expect(follow).toContain("Acompanhando");
    expect(follow).toContain("Para equipes que participam da liga");
    expect(follow).not.toContain("OBR Resgate");
  });
});

describe("servidor", () => {
  beforeAll(async () => {
    await applySchema();
    await createUser("user_seg");
    await createUser("user_part");
    await createUser("user_art");
    await joinLeagues("user_seg", ["FTC"], "interessado");
    await joinLeagues("user_part", ["FTC"], "participante");
    await joinLeagues("user_art", ["OBR_ART"], "participante");
  });

  const auto = { name: "Auto", protocolId: "ftc.main.autonomous", settings: { rotina: "R", ruleset: "ftc.biobuzz", objetivos: [{ name: "L" }] } };
  const drill = { name: "Drill", protocolId: "ftc.main.objective-drill", settings: { objetivo: "Estacionar" } };

  it("quem acompanha cria só os protocolos de entrada", async () => {
    actAs("user_seg");
    await call(createProtocolTest(auto));
    await expect(call(createProtocolTest(drill))).rejects.toThrow("para quem participa da FTC");
    await expect(
      call(createProtocolTest({ name: "x", protocolId: "obr.artistic.scene", settings: { cenas: [{ name: "A", expectedSec: 10 }] } })),
    ).rejects.toThrow("Ative a liga OBR Artística");
  });

  it("quem participa cria todos; virar participante libera na hora", async () => {
    actAs("user_part");
    await call(createProtocolTest(drill));
    await joinLeagues("user_seg", ["FTC"], "participante");
    actAs("user_seg");
    await call(createProtocolTest(drill));
  });

  it("liga só da Artística não libera a rodada da OBR Resgate", async () => {
    actAs("user_art");
    await expect(
      call(createTest({ mode: "runs", name: "Rodada", competitionId: "x", missionOrder: [], answers: {}, edition: "obr-resgate" })),
    ).rejects.toThrow("Ative a liga OBR");
    // A Artística continua liberada para quem participa dela.
    await call(createProtocolTest({ name: "Cena", protocolId: "obr.artistic.sync", settings: { eventos: [{ name: "A", expectedSec: 1 }] } }));
  });

  it("testes existentes continuam recebendo execuções mesmo sem a liga ativa", async () => {
    actAs("user_part");
    const test = await call(createProtocolTest(auto));
    await db.delete(userLeagueInterests).where(eq(userLeagueInterests.userId, "user_part"));
    await call(createTestExecution({ testId: test.id, results: { protocol: { outcome: "success", values: { pontos: 10 } } } }));
    await expect(call(createProtocolTest(auto))).rejects.toThrow("Ative a liga FTC");
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { leagues, testExecutions, tests } from "@/db/schema";
import { quickbrickNotebooks } from "@/db/schema/quickbrick";
import { eq } from "drizzle-orm";
import { loadStations } from "@/features/engrena/overview/lib/bancada.server";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { actAs } from "./helpers/context";
import { applySchema, createUser, joinLeagues } from "./helpers/db";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { REAL_LEAGUES } from "./helpers/db";
import { buildStations, dedupeLeagues, unlockedCount, type StationLeague } from "@/features/engrena/overview/lib/league-stations";
import { splitByZone, visibleWidgets, DEFAULT_LAYOUT, BANCADA_WIDGETS } from "@/features/engrena/overview/lib/widgets";
import { LeagueStations } from "@/features/engrena/overview/components/league-stations";
import { taskBucket } from "@/features/engrena/overview/components/bancada-view";

const league = (key: keyof typeof REAL_LEAGUES, relation: StationLeague["relation"] = "participante", id = key): StationLeague => ({
  id,
  ...REAL_LEAGUES[key][0],
  relation,
});

describe("Bancada · estações por liga", () => {
  it("reconhece as 5 ligas reais (com tabulação no código) e a identidade de cada uma", () => {
    const stations = buildStations([league("FLL"), league("FE"), league("FTC"), league("OBR_RES"), league("OBR_ART")]);
    const byId = Object.fromEntries(stations.map((s) => [s.leagueId, s]));
    expect(["FLL", "FE", "FTC", "OBR_RES", "OBR_ART"].map((id) => byId[id].key)).toEqual(["fll", "fll-future", "ftc", "obr-resgate", "obr-artistica"]);
    expect(["FLL", "FE", "FTC", "OBR_RES", "OBR_ART"].map((id) => byId[id].modality)).toEqual(["fll/challenge", "fll/future-edition", "ftc/main", "obr/rescue", "obr/artistic"]);
    for (const s of stations) {
      expect(s.platform.length).toBeGreaterThan(0);
      expect(s.arena.length).toBeGreaterThan(0);
      for (const t of s.arena) expect(t.href).toMatch(new RegExp(`^/${s.competition}/`));
    }
  });

  it("libera conforme o perfil da liga: QuickBrick completo na FLL, em breve na FTC", () => {
    const [fll, ftc] = buildStations([league("FLL"), league("FTC")]);
    const tool = (s: typeof fll, id: string) => s.platform.find((t) => t.id === id)!;
    expect(tool(fll, "quickbrick")).toMatchObject({ level: "full", href: "/dashboard/quickbrick" });
    expect(tool(ftc, "quickbrick")).toMatchObject({ level: "soon", href: null });
    expect(tool(ftc, "calibrabot").href).toBeNull();
    expect(tool(fll, "runs").href).toBe("/dashboard/labtest/competitivo?competicao=fll%2Fchallenge");
    expect(tool(fll, "calibrabot").href).toContain("biblioteca=fll-challenge");
    expect(fll.primary.href).toBe("/dashboard/labtest/new?competicao=fll&modalidade=challenge");
    expect(tool(fll, "templates").badge).toBe("4 modelos");
  });

  it("quem só acompanha vê os protocolos de entrada e o convite para participar", () => {
    const [follower] = buildStations([league("FLL", "interessado")]);
    const [participant] = buildStations([league("FLL", "participante")]);
    const runs = (s: typeof follower) => s.platform.find((t) => t.id === "runs")!;
    expect(runs(follower).badge).toMatch(/^2 de \d+ protocolos$/);
    expect(runs(participant).badge).toMatch(/^\d+ protocolos$/);
    expect(follower.upgrade).toMatch(/Marque participação/);
    expect(participant.upgrade).toBeNull();
  });

  it("liga da equipe vem primeiro e a mesma liga aparece uma vez, na relação mais forte", () => {
    const list = dedupeLeagues([
      league("FTC", "interessado"),
      league("FLL", "interessado"),
      league("FLL", "participante"),
      league("OBR_RES", "equipe"),
    ]);
    expect(list.map((l) => [l.id, l.relation])).toEqual([
      ["OBR_RES", "equipe"],
      ["FLL", "participante"],
      ["FTC", "interessado"],
    ]);
  });

  it("liga sem implementação vira estação genérica, sem ferramentas de arena", () => {
    const [vex] = buildStations([{ id: "v", code: "VEX", name: "VEX IQ", relation: "participante" }]);
    expect(vex.key).toBe("generic");
    expect(vex.arena).toEqual([]);
    expect(vex.note).toMatch(/ainda não tem ferramentas próprias/);
    expect(unlockedCount(vex).unlocked).toBeGreaterThan(0);
  });

  it("WRO tem estação própria, com as ferramentas públicas", () => {
    const [wro] = buildStations([{ id: "w", code: "WRO", name: "World Robot Olympiad", relation: "participante" }]);
    expect(wro.key).toBe("wro");
    expect(wro.competition).toBe("wro");
    expect(wro.arena.map((t) => t.href)).toContain("/wro/score");
    expect(wro.note).toBeNull();
  });

  it("desenha abas, estado vazio e erro", () => {
    const stations = buildStations([league("FLL"), league("OBR_ART", "interessado")]);
    const html = renderToStaticMarkup(createElement(LeagueStations, { stations }));
    expect(html).toContain('role="tablist"');
    expect(html).toContain("Na plataforma");
    expect(html).toContain("Pontuador");
    expect(html).toContain("Novo teste competitivo");
    expect(renderToStaticMarkup(createElement(LeagueStations, { stations: [] }))).toContain("Ativar ligas");
    expect(renderToStaticMarkup(createElement(LeagueStations, { stations: null }))).toContain("Não foi possível carregar");
  });
});

describe("Bancada · gavetas", () => {
  it("todo widget tem zona e a ordem vale dentro de cada zona", () => {
    expect(BANCADA_WIDGETS.every((w) => ["wide", "main", "side"].includes(w.zone))).toBe(true);
    const zones = splitByZone(visibleWidgets(DEFAULT_LAYOUT));
    expect(zones.wide).toEqual(["continue", "quick"]);
    expect(zones.main[0]).toBe("attention");
    expect(zones.side[0]).toBe("agenda");
    expect(splitByZone(["pins", "tasks", "agenda", "attention"])).toEqual({ wide: [], main: ["tasks", "attention"], side: ["pins", "agenda"] });
  });

  it("tarefas por prazo: atrasadas, hoje, semana, depois e sem prazo", () => {
    const now = new Date("2026-12-19T15:00:00").getTime();
    const at = (d: number) => new Date(now + d * 86_400_000).toISOString();
    expect(taskBucket({ dueAt: at(-1), overdue: true }, now)).toBe("atrasadas");
    expect(taskBucket({ dueAt: at(0), overdue: false }, now)).toBe("hoje");
    expect(taskBucket({ dueAt: at(3), overdue: false }, now)).toBe("semana");
    expect(taskBucket({ dueAt: at(20), overdue: false }, now)).toBe("depois");
    expect(taskBucket({ dueAt: null, overdue: false }, now)).toBe("sem-prazo");
  });
});

describe("Bancada · estações com o banco", () => {
  const LIA = "bench_lia";
  beforeAll(async () => {
    await applySchema();
    await createUser(LIA);
  });

  it("monta as estações das ligas da conta com os testes e cadernos do espaço", async () => {
    actAs(LIA);
    expect(await loadStations(await resolveStagebookScope())).toEqual([]);

    await joinLeagues(LIA, ["FLL"], "participante");
    await joinLeagues(LIA, ["FTC"], "interessado");
    const [run] = await db.insert(tests).values({ userId: LIA, name: "Round completo", mode: "runs", config: { runMode: "run-completa" } }).returning();
    await db.insert(testExecutions).values({ testId: run.id, executionNumber: 1 });
    const [fll] = await db.select().from(leagues).where(eq(leagues.code, REAL_LEAGUES.FLL[0].code));
    const [nb] = await db.insert(quickbrickNotebooks).values({ userId: LIA, name: "Robô", leagueId: fll.id }).returning();

    const stations = (await loadStations(await resolveStagebookScope()))!;
    expect(stations.map((s) => [s.key, s.relation])).toEqual([
      ["fll", "participante"],
      ["ftc", "interessado"],
    ]);
    expect(stations[0].stats).toMatchObject({ tests: 1, notebooks: 1, latestNotebookHref: `/dashboard/quickbrick/${nb.id}` });
    expect(stations[0].stats.lastRunAt).not.toBeNull();
    expect(stations[1].stats.tests).toBe(0);
  });
});

describe("Bancada · fronteira servidor/navegador", () => {
  it("a Bancada não importa o editor de documentos (nós do Lexical são componentes do navegador)", async () => {
    const { readFileSync } = await import("node:fs");
    for (const file of ["features/engrena/overview/lib/league-stations.ts", "features/engrena/overview/lib/bancada.server.ts", "features/stagebook/editor/league-template-kinds.ts"]) {
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/editor\/league-templates"|editor\/templates"|\.\/templates"|lexical/);
    }
  });
});

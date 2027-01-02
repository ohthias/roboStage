import { beforeAll, describe, expect, it } from "vitest";
import { quickbrickProfile, supportsQuickbrick } from "@/features/stagebook/lib/league-features";
import {
  PROFILE_DIAGRAMS,
  diagramAllowed,
  isExclusiveDiagram,
  matchSeason,
  seasonForProfile,
  summarizeDiagram,
} from "@/features/quickbrick/notebook/lib/notebook";
import { defaultProject, sampleProject } from "@/features/quickbrick/arena-builder/lib/project";
import {
  CHALLENGES,
  applyArenaCounts,
  countsFromArena,
  effectiveStatus,
  estimate,
  sanitizeRows,
} from "@/features/quickbrick/obr-resgate/lib/challenges";
import { heatByTile, orphanFailures, sanitizeFailures } from "@/features/quickbrick/obr-resgate/lib/failures";
import {
  createDiagram,
  createNotebook,
  getDiagram,
  listNotebookArenas,
  listQuickbrickLeagues,
  saveDiagram,
  updateNotebook,
} from "@/features/quickbrick/shared/actions";
import { db } from "@/db/client";
import { quickbrickNotebooks } from "@/db/schema/quickbrick";
import { eq } from "drizzle-orm";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { REAL_LEAGUES, applySchema, createUser, joinLeagues } from "./helpers/db";

describe("perfil do QuickBrick Studio por liga", () => {
  it("libera FLL Challenge e OBR Resgate (com tabulação no código); o resto usa os diagramas do robô", () => {
    expect(quickbrickProfile(REAL_LEAGUES.FLL[0])).toBe("fll");
    expect(quickbrickProfile(REAL_LEAGUES.OBR_RES[0])).toBe("obr-resgate");
    expect(quickbrickProfile(REAL_LEAGUES.OBR_ART[0])).toBe("obr-artistica");
    expect(quickbrickProfile(REAL_LEAGUES.FE[0])).toBe("geral");
    expect(quickbrickProfile(REAL_LEAGUES.FTC[0])).toBe("ftc");
    expect(supportsQuickbrick({ code: "OBR", name: "Olimpíada Brasileira de Robótica" })).toBe(true);
  });

  it("cada perfil tem os seus diagramas; os exclusivos não vazam", () => {
    expect(PROFILE_DIAGRAMS["obr-resgate"].slice(0, 3)).toEqual(["arena-resgate", "mapa-falhas", "desafios-resgate"]);
    for (const k of ["arena-resgate", "mapa-falhas", "desafios-resgate"] as const) {
      expect(isExclusiveDiagram(k, "obr-resgate")).toBe(true);
      expect(diagramAllowed(k, "fll")).toBe(false);
    }
    for (const k of ["estrategia", "tabela-missoes", "swot-missoes", "heatmap"] as const) {
      expect(diagramAllowed(k, "obr-resgate")).toBe(false);
    }
    expect(isExclusiveDiagram("swot", "obr-resgate")).toBe(false);
    expect(diagramAllowed("matriz-risco", "obr-resgate")).toBe(true);
  });

  it("temporadas da OBR casam pelo ano", () => {
    expect(matchSeason("Temporada 2026", "obr-resgate")).toBe("obr-2026");
    expect(matchSeason("OBR 2025", "obr-resgate")).toBe("obr-2025");
    expect(matchSeason("Unearthed 25/26", "fll")).toBe("unearthed");
    expect(seasonForProfile("bioglow", "obr-resgate")).toBe("obr-2026");
    expect(seasonForProfile("obr-2025", "obr-resgate")).toBe("obr-2025");
  });
});

describe("Tabela de Desafios", () => {
  it("conta os desafios da arena de exemplo do Criador de Arenas", () => {
    const counts = countsFromArena(sampleProject());
    expect(counts).toMatchObject({ gap: 2, obstaculo: 1, gangorra: 1, rampa: 1, lombada: 2, chegada: 1 });
    expect(counts.intersecao).toBeGreaterThanOrEqual(1);
  });

  it("linhas salvas são completadas pelo catálogo, com status automático", () => {
    const rows = sanitizeRows([{ id: "gap", count: 3, attempts: 4, successes: 9, status: "xx" }, { id: "nao-existe" }]);
    expect(rows.map((r) => r.id)).toEqual(CHALLENGES.map((c) => c.id));
    const gap = rows.find((r) => r.id === "gap")!;
    expect(gap).toMatchObject({ count: 3, attempts: 4, successes: 4, status: null });
    expect(effectiveStatus(gap)).toBe("confiavel");
    expect(effectiveStatus({ ...gap, successes: 1 })).toBe("instavel");
    expect(effectiveStatus({ ...gap, status: "ajuste" })).toBe("ajuste");
  });

  it("máximo teórico segue a fórmula da rodada; sem treino o esperado é só a partida", () => {
    const rows = applyArenaCounts(sanitizeRows([]), sampleProject());
    const est = estimate(rows);
    const path = 5 + rows.reduce((s, r) => s + r.count * (CHALLENGES.find((c) => c.id === r.id)!.kind === "path" ? CHALLENGES.find((c) => c.id === r.id)!.points : 0), 0);
    expect(est.pathMax).toBe(path);
    expect(est.totalMax).toBe(Math.ceil((path + 60) * 1.3 ** 3 * 1.5 - 1e-9));
    expect(est.totalExpected).toBe(5);

    const perfect = rows.map((r) => ({ ...r, attempts: 2, successes: 2 }));
    expect(estimate(perfect).totalExpected).toBe(Math.round((path + 60) * 1.3 ** 3 * 1.5));
  });
});

describe("Mapa de Falhas", () => {
  it("valida falhas, soma por ladrilho e detecta ladrilhos que sumiram", () => {
    const list = sanitizeFailures([
      { id: "a", tile: { board: 1, cell: 7 }, element: "gap", at: "2026-12-15T10:00:00Z" },
      { id: "b", tile: { board: 1, cell: 7 }, element: "inventado" },
      { id: "c", tile: { board: 9, cell: 0 }, element: "rampa" },
      { id: "d", tile: null, element: "captura", session: "  Treino 15/12  " },
      "lixo",
    ]);
    expect(list).toHaveLength(4);
    expect(list[1].element).toBe("outro");
    expect(list[2].tile).toBeNull(); // tablado 9 não existe
    expect(list[3].session).toBe("Treino 15/12");
    expect(heatByTile(list).get("1:7")).toBe(2);
    expect(orphanFailures(defaultProject(), list)).toHaveLength(2); // arena vazia
    expect(orphanFailures(sampleProject(), list.slice(0, 1))).toHaveLength(0);
  });

  it("resumo do diagrama", () => {
    expect(summarizeDiagram("mapa-falhas", {})).toBe("Nenhuma falha registrada");
    expect(summarizeDiagram("mapa-falhas", { failures: [{ id: "x", tile: { board: 1, cell: 1 }, element: "gap" }] })).toBe(
      "1 falha · 1 ladrilho · mais: Gap",
    );
    expect(summarizeDiagram("arena-resgate", {})).toBe("Arena ainda não montada");
    expect(summarizeDiagram("arena-resgate", { arena: sampleProject() })).toMatch(/^Arena de exemplo · \d+ ladrilhos · \d+ pts no percurso$/);
  });
});

describe("Server Actions do Studio com a OBR Resgate", () => {
  const USER = "qb-obr-user";
  let obrId = "";
  let fllId = "";

  beforeAll(async () => {
    await applySchema();
    await createUser(USER);
    await joinLeagues(USER, ["OBR_RES", "OBR_ART", "FLL"]);
    actAs(USER);
    const leagues = await listQuickbrickLeagues();
    obrId = leagues.find((l) => l.profile === "obr-resgate")!.id;
    fllId = leagues.find((l) => l.profile === "fll")!.id;
    expect(leagues.find((l) => l.code.startsWith("OBR Art"))?.profile).toBe("obr-artistica");
  });

  it("cria caderno da OBR Resgate com temporada da OBR", async () => {
    actAs(USER);
    const { id } = await call(createNotebook({ leagueId: obrId, name: "Robô Resgate", season: "bioglow" }));
    const [row] = await db.select().from(quickbrickNotebooks).where(eq(quickbrickNotebooks.id, id));
    expect(row.season).toBe("obr-2026");
  });

  it("aceita os exclusivos da OBR e recusa os da FLL; a arena vira fonte para os outros diagramas", async () => {
    actAs(USER);
    const { id: nb } = await call(createNotebook({ leagueId: obrId, name: "Caderno OBR", season: "obr-2025" }));

    await expect(call(createDiagram(nb, { kind: "tabela-missoes" }))).rejects.toThrow(/não faz parte/);
    await expect(call(createDiagram(nb, { kind: "estrategia" }))).rejects.toThrow(/não faz parte/);

    const { id: arenaId } = await call(createDiagram(nb, { kind: "arena-resgate", title: "Arena regional" }));
    await call(createDiagram(nb, { kind: "mapa-falhas" }));
    await call(createDiagram(nb, { kind: "desafios-resgate" }));
    await call(createDiagram(nb, { kind: "matriz-risco" }));

    expect(await call(listNotebookArenas(nb))).toEqual([]);
    await call(saveDiagram(arenaId, { arena: sampleProject() }));
    const arenas = await call(listNotebookArenas(nb));
    expect(arenas).toHaveLength(1);
    expect(arenas[0]).toMatchObject({ id: arenaId, title: "Arena regional" });
    expect(arenas[0].arena.boards).toHaveLength(3);

    const detail = await getDiagram(arenaId);
    expect(detail?.profile).toBe("obr-resgate");
    expect(detail?.season).toBeNull();
  });

  it("caderno da FLL continua sem os exclusivos da OBR; trocar de liga ajusta a temporada", async () => {
    actAs(USER);
    const { id: nb } = await call(createNotebook({ leagueId: fllId, name: "Caderno FLL", season: "unearthed" }));
    await expect(call(createDiagram(nb, { kind: "mapa-falhas" }))).rejects.toThrow(/não faz parte/);
    await call(createDiagram(nb, { kind: "tabela-missoes" }));

    await call(updateNotebook(nb, { leagueId: obrId }));
    const [row] = await db.select().from(quickbrickNotebooks).where(eq(quickbrickNotebooks.id, nb));
    expect(row.season).toBe("obr-2026");
  });
});

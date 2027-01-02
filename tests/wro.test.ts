import { describe, expect, it } from "vitest";
import docs from "@/data/docs/wro.json";
import checklist from "@/data/leagues/wro/confere-ai.json";
import { GAMES, gameById, gamesOf, type ScoreLine } from "@/features/leagues/wro/lib/games";
import { bestRun, carTotal, emptySheet, engineersTotal, lineCounts, scoreGame, setCount, type Run, type Sheet } from "@/features/leagues/wro/lib/scoring";
import { CATEGORIES, SEASON, birthYears, rulesDatePassed, teamEligibility } from "@/features/leagues/wro/lib/season";
import { ROBOSPORTS_MAX, ROBOSPORTS_MIN, drawMatchSeconds } from "@/features/leagues/wro/lib/timers";
import { ROBOSPORTS, robosportsOf, scoreTennis, scoreTennisGame } from "@/features/leagues/wro/lib/robosports";
import { WRO_SEASONS } from "@/features/leagues/wro/lib/seasons";
import { SCORE_SEASONS, isKnownCompetitionPath } from "@/features/leagues/shared/lib/routes";

const game = (id: string) => gameById(id)!;
const line = (id: string, l: string): ScoreLine => game(id).sections.flatMap((s) => s.lines).find((x) => x.id === l)!;
const mark = (id: string, marks: [string, string, number][], extra: Partial<Sheet> = {}) =>
  marks.reduce((sheet, [l, s, n]) => setCount(sheet, line(id, l), s, n), { ...emptySheet(), ...extra });

describe("pontuador da WRO", () => {
  it("a rodada perfeita dá o máximo do regulamento", () => {
    for (const g of GAMES) {
      const marks = g.sections.flatMap((s) =>
        s.lines.map((l): [string, string, number] => [l.id, [...l.states].sort((a, b) => b.points - a.points)[0].id, l.count]),
      );
      expect(scoreGame(g, mark(g.id, marks, { surprise: g.surpriseMax ?? 0 })).total, g.id).toBe(g.max);
    }
  });

  it("ficha vazia vale zero", () => {
    for (const g of GAMES) expect(scoreGame(g, emptySheet()).total, g.id).toBe(0);
  });

  it("um objeto nunca conta em dois estados", () => {
    const l = line("fe-2027-senior-1", "caixas");
    let s = mark("fe-2027-senior-1", [["caixas", "total", 3], ["caixas", "parcial", 5]]);
    expect(lineCounts(l, s)).toEqual([3, 2, 0]);
    s = setCount(s, l, "total", 9);
    expect(lineCounts(l, s)).toEqual([3, 2, 0]);
  });

  it("estacionar só vale com outro ponto na rodada", () => {
    const id = "fe-2027-senior-1";
    const alone = scoreGame(game(id), mark(id, [["estacionar", "sim", 1]]));
    expect(alone.total).toBe(0);
    expect(alone.blocked).toEqual(["estacionar"]);
    expect(scoreGame(game(id), mark(id, [["saida", "sim", 1], ["estacionar", "sim", 1]])).total).toBe(15);
  });

  it("caixas que ficam no lugar dependem de uma entrega", () => {
    const id = "fe-2027-senior-2";
    expect(scoreGame(game(id), mark(id, [["mantidas", "lugar", 4]])).total).toBe(0);
    expect(scoreGame(game(id), mark(id, [["mantidas", "lugar", 4], ["retiradas", "fora", 1]])).total).toBe(7);
    const adv = "fe-2027-advanced-2";
    expect(scoreGame(game(adv), mark(adv, [["vazias", "lugar", 3], ["caixas", "tapete", 1]])).total).toBe(5);
    expect(scoreGame(game(adv), mark(adv, [["vazias", "lugar", 3], ["caixas", "parcial", 1]])).total).toBe(19);
  });

  it("reparo divide a rodada por 2, com a regra surpresa", () => {
    const id = "fe-2027-senior-1";
    expect(scoreGame(game(id), mark(id, [["saida", "sim", 1]], { surprise: 50, repair: true })).total).toBe(27.5);
  });

  it("melhor rodada: mais pontos, depois menos tempo", () => {
    const run = (id: string, total: number, seconds: number | null): Run => ({ id, game: "g", total, seconds, at: "" });
    expect(bestRun([run("a", 90, 100), run("b", 90, 80), run("c", 90, null), run("d", 40, 10)], "g").id).toBe("b");
    expect(bestRun([], "g")).toBeUndefined();
  });

  it("o evento da Future Engineers soma até 500", () => {
    expect(engineersTotal({ mission1: 150, mission2: 150, secret: 120, docs: [20, 20, 20, 20, 20] })).toBe(500);
  });
});

describe("temporadas anteriores da WRO", () => {
  it("máximos do regulamento da RoboMission", () => {
    const max = (y: number) => gamesOf(y).filter((g) => g.category === "RoboMission").map((g) => g.max);
    expect(max(2026)).toEqual([255, 230, 233]);
    expect(max(2025)).toEqual([155, 166, 158]);
    expect(max(2024)).toEqual([142, 120, 145]);
  });
  it("cada temporada da lista tem jogo e rota", () => {
    expect(WRO_SEASONS.map((s) => s.slug)).toEqual(SCORE_SEASONS.wro);
    for (const s of WRO_SEASONS) expect(gamesOf(Number(s.slug)).length, s.slug).toBeGreaterThan(0);
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(GAMES.length);
  });
});

describe("carro autônomo, 2024 a 2026", () => {
  const drive = (laps: number): [string, string, number][] => [["secoes", "ok", laps * 8], ["voltas", "volta", laps]];

  it("máximos do regulamento", () => {
    const max = (y: number) => gamesOf(y).filter((g) => g.category === "Future Engineers").map((g) => g.max);
    expect([2026, 2025, 2024].map(max)).toEqual([[30, 62], [30, 62], [30, 70]]);
    expect(carTotal({ open: 30, obstacle: 62, journal: 99 })).toBe(122);
    expect(carTotal({ open: 30, obstacle: 70, journal: 30 })).toBe(130);
  });
  it("parar e estacionar pedem as três voltas", () => {
    const id = "fe-2026-obstacle";
    const two = scoreGame(game(id), mark(id, [...drive(2), ["parada", "sim", 1], ["vaga", "total", 1]]));
    expect(two.total).toBe(18);
    expect(two.blocked).toEqual(["parada", "vaga"]);
  });
  it("os sinais valem conforme as voltas", () => {
    const id = "fe-2025-obstacle";
    const signs = (laps: number, state: string) => scoreGame(game(id), mark(id, [...drive(laps), ["sinais", state, 1]])).sections.sinais;
    expect([signs(3, "completo"), signs(3, "completo-movido"), signs(1, "parcial"), signs(1, "parcial-movido")]).toEqual([10, 8, 4, 2]);
    expect([signs(2, "completo"), signs(3, "parcial"), signs(0, "parcial")]).toEqual([0, 0, 0]);
  });
  it("largar da vaga pede uma volta em 2026", () => {
    expect(scoreGame(game("fe-2026-obstacle"), mark("fe-2026-obstacle", [["largada", "sim", 1]])).total).toBe(0);
  });
  it("reparo divide a rodada", () => {
    expect(scoreGame(game("fe-2024-open"), mark("fe-2024-open", drive(3), { repair: true })).total).toBe(13.5);
  });
});

describe("RoboSports, 2024 a 2026", () => {
  const g26 = robosportsOf(2026)!;
  const g24 = robosportsOf(2024)!;
  it("menos pontos vence, e a roxa tira 2", () => {
    expect(scoreTennis(g24, { orange: 3, purple: 1 })).toEqual({ nos: 1, eles: 3, winner: "nos" });
    expect(scoreTennis(g24, { orange: 4, purple: 1 })!.winner).toBe("empate");
    expect(scoreTennis(g24, { orange: 0, purple: 2 })).toEqual({ nos: -4, eles: 8, winner: "nos" });
    expect(scoreTennis(g24, { orange: 3 })).toBeNull();
  });
  it("a bola do meio parada não conta em 2026", () => {
    expect(scoreTennis(g26, { orange: 4, purple: 1 })).toEqual({ nos: 2, eles: 3, winner: "nos" });
    expect(scoreTennis(g26, { orange: 4, purple: 1, middleStill: true })!.winner).toBe("empate");
  });
  it("infração fecha a partida no pior placar", () => {
    for (const g of ROBOSPORTS) expect(scoreTennis(g, { forfeit: "nos" }), g.id).toEqual({ nos: g.orange, eles: -4, winner: "eles" });
  });
  it("o jogo vai para quem vence mais partidas", () => {
    const win = { orange: 0, purple: 1 };
    const loss = { orange: 8, purple: 1 };
    const tie = { orange: 4, purple: 1 };
    const res = (...m: object[]) => scoreTennisGame(g24, m);
    expect(res(win, {}, {}).winner).toBeNull();
    expect(res(win, win, {}).points).toEqual({ nos: 3, eles: 0 });
    expect(res(win, tie, tie).winner).toBe("nos");
    expect(res(win, loss, tie).points).toEqual({ nos: 1, eles: 1 });
    expect(res(tie, tie, tie).winner).toBe("empate");
  });
});

describe("temporada 2027 da WRO", () => {
  it("anos de nascimento da Future Engineers são os do regulamento", () => {
    const fe = CATEGORIES.find((c) => c.id === "future-engineers")!;
    expect(fe.groups.map((g) => birthYears(g))).toEqual([
      { from: 2008, to: 2013 },
      { from: 2004, to: 2009 },
    ]);
  });

  it("as idades batem com os anos publicados em 2026", () => {
    const rm = CATEGORIES.find((c) => c.id === "robomission")!;
    expect(rm.groups.map((g) => birthYears(g, 2026))).toEqual([
      { from: 2014, to: 2018 },
      { from: 2011, to: 2015 },
      { from: 2007, to: 2012 },
    ]);
  });

  it("a equipe só entra onde todos cabem", () => {
    const names = (births: number[]) => teamEligibility(births).map((f) => `${f.category.id}:${f.groups.map((g) => g.id)}`);
    expect(names([2016, 2015])).toEqual(["robomission:elementary,junior", "future-innovators:elementary,junior", "robosports:unico"]);
    expect(names([2018, 2008])).toEqual([]);
    expect(names([2004, 2005])).toEqual(["future-engineers:advanced"]);
    expect(names([])).toEqual([]);
  });

  it("a contagem termina às 8h de Brasília de 15/01/2027", () => {
    expect(new Date(SEASON.rulesAt).toISOString()).toBe("2027-01-15T11:00:00.000Z");
    expect(rulesDatePassed(new Date("2027-01-15T10:59:59Z"))).toBe(false);
    expect(rulesDatePassed(new Date("2027-01-15T11:00:00Z"))).toBe(true);
  });

  it("links das categorias abrem um jogo ou uma página que existe", () => {
    for (const c of CATEGORIES) {
      expect(isKnownCompetitionPath(c.tool.href), c.tool.href).toBe(true);
      const jogo = c.tool.href.split("jogo=")[1];
      if (jogo) expect(jogo === "robosports" ? robosportsOf(2026) : gameById(jogo), jogo).toBeDefined();
    }
  });
});

describe("conteúdo da WRO", () => {
  it("documentos usam https e não se repetem", () => {
    const urls = Object.values(docs).flatMap((list) => list.map((d) => d.url));
    expect(urls.every((u) => u.startsWith("https://"))).toBe(true);
    expect(new Set(urls).size).toBe(urls.length);
  });
  it("itens da checklist têm id único", () => {
    const ids = checklist.modes.flatMap((m) => m.checklists.flatMap((c) => c.items.map((i) => i.id)));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("partida de RoboSports dura de 1 a 2 minutos", () => {
    expect(drawMatchSeconds(() => 0)).toBe(ROBOSPORTS_MIN);
    expect(drawMatchSeconds(() => 0.999999)).toBe(ROBOSPORTS_MAX);
  });
});

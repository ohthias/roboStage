import { describe, expect, it } from "vitest";
import docs from "@/data/docs/frc.json";
import checklist from "@/data/leagues/frc/confere-ai.json";
import { GAMES, REBUILT } from "@/features/leagues/frc/lib/games";
import { activeHubs, firstActive, modeRange, momentAt, timeline } from "@/features/leagues/frc/lib/match-clock";
import { emptyMatch, emptySheet, scoreMatch, setCount, validCounts, type Sheet } from "@/features/leagues/frc/lib/scoring";
import { KICKOFF_AT, gameNote, kickoffPassed } from "@/features/leagues/frc/lib/season";
import { MATCH_PHASES } from "@/features/leagues/frc/lib/content";

const action = (id: string) => REBUILT.actions.find((a) => a.id === id)!;
const sheet = (counts: Record<string, number>, fouls: Record<string, number> = {}): Sheet =>
  Object.entries(counts).reduce((s, [id, n]) => setCount(REBUILT, s, action(id), n), { ...emptySheet(), fouls });

describe("cronômetro da FRC", () => {
  it("REBUILT: 20 s de AUTO, 3 s de troca e 2:20 de TELEOP", () => {
    expect(modeRange(REBUILT, "full")).toEqual({ start: 0, end: 163 });
    expect(modeRange(REBUILT, "auto")).toEqual({ start: 0, end: 20 });
    expect(modeRange(REBUILT, "teleop")).toEqual({ start: 23, end: 163 });
  });

  it("o relógio bate com a tabela do manual no começo de cada período", () => {
    const at = Object.fromEntries(timeline(REBUILT).map((s) => [s.id, momentAt(REBUILT, s.start).display]));
    expect(at).toEqual({ auto: 20, troca: 0, transicao: 140, "turno-1": 130, "turno-2": 105, "turno-3": 80, "turno-4": 55, fim: 30 });
    expect(momentAt(REBUILT, 163).display).toBe(0);
  });

  it("quem faz mais no AUTO começa com o HUB inativo, e os turnos alternam", () => {
    const first = firstActive({ red: 12, blue: 5 });
    expect(first).toBe("blue");
    const hubs = Object.fromEntries(REBUILT.periods.map((p) => [p.id, activeHubs(p, first)]));
    expect(hubs["turno-1"]).toEqual(["blue"]);
    expect(hubs["turno-2"]).toEqual(["red"]);
    expect(hubs["turno-3"]).toEqual(["blue"]);
    expect(hubs["turno-4"]).toEqual(["red"]);
    expect(hubs.fim).toEqual(["red", "blue"]);
  });

  it("empate no AUTO: ninguém decide sozinho", () => {
    expect(firstActive({ red: 4, blue: 4 })).toBeNull();
    expect(activeHubs(REBUILT.periods[3], null)).toBeNull();
  });

  it("a página conta o mesmo tempo que o cronômetro", () => {
    const clock = REBUILT.periods.filter((p) => p.kind !== "gap").reduce((s, p) => s + p.seconds, 0);
    expect(MATCH_PHASES[0].clock[0]).toBe(clock);
    for (let i = 1; i < MATCH_PHASES.length; i++) expect(MATCH_PHASES[i].clock[0]).toBe(MATCH_PHASES[i - 1].clock[1]);
  });
});

describe("pontuador da FRC", () => {
  it("soma AUTO, TELEOP e as faltas da outra aliança", () => {
    const r = scoreMatch(REBUILT, {
      red: sheet({ "fuel-auto": 10, "torre-auto": 2, "fuel-teleop": 60, "torre-3": 1 }, { minor: 1 }),
      blue: sheet({ "fuel-teleop": 100, "torre-1": 1 }, { major: 2 }),
    });
    expect(r.red).toMatchObject({ auto: 40, teleop: 90, fouls: 30, total: 160, outcome: "win" });
    expect(r.blue).toMatchObject({ auto: 0, teleop: 110, fouls: 5, total: 115, outcome: "loss" });
    // Vermelha: vitória + Traversal (60). Azul: Energized (100 FUEL).
    expect(r.red.rp).toBe(4);
    expect(r.blue.rp).toBe(1);
  });

  it("metas de ranking valem no limite exato", () => {
    const rp = (counts: Record<string, number>) => scoreMatch(REBUILT, { red: sheet(counts), blue: emptySheet() }).red.bonuses.map((b) => b.done);
    expect(rp({ "fuel-teleop": 99 })).toEqual([false, false, false]);
    expect(rp({ "fuel-auto": 40, "fuel-teleop": 60 })).toEqual([true, false, false]);
    expect(rp({ "fuel-teleop": 360 })).toEqual([true, true, false]);
    expect(rp({ "torre-2": 1, "torre-3": 1 })).toEqual([false, false, true]);
  });

  it("três robôs no TELEOP e dois no AUTO, no máximo", () => {
    const s = sheet({ "torre-auto": 5, "torre-3": 2, "torre-2": 3, "torre-1": 3 });
    expect(validCounts(REBUILT, s)).toMatchObject({ "torre-auto": 2, "torre-3": 2, "torre-2": 1, "torre-1": 0 });
  });

  it("partida vazia empata em zero, com 1 RP para cada", () => {
    const r = scoreMatch(REBUILT, emptyMatch());
    expect([r.red.total, r.red.rp, r.blue.rp]).toEqual([0, 1, 1]);
  });

  it("todo jogo cadastrado é coerente", () => {
    for (const g of GAMES) {
      const metrics = new Set(g.actions.map((a) => a.metric));
      for (const b of g.bonuses) expect(metrics.has(b.metric), b.id).toBe(true);
      const alternates = g.periods.some((p) => p.hub === "first" || p.hub === "second");
      expect(!!g.hub).toBe(alternates);
    }
  });
});

describe("temporada 2027 da FRC", () => {
  it("o kickoff é às 14h de Brasília, e a nota muda depois dele", () => {
    expect(new Date(KICKOFF_AT).toISOString()).toBe("2027-01-09T17:00:00.000Z");
    const before = new Date("2027-01-09T16:59:59Z");
    const after = new Date("2027-01-09T17:00:00Z");
    expect(kickoffPassed(before)).toBe(false);
    expect(kickoffPassed(after)).toBe(true);
    expect(gameNote(before)).not.toBe(gameNote(after));
  });
  it("documentos usam https e não se repetem; checklist sem id repetido", () => {
    const urls = Object.values(docs).flatMap((l) => l.map((d) => d.url));
    expect(urls.every((u) => u.startsWith("https://"))).toBe(true);
    expect(new Set(urls).size).toBe(urls.length);
    const ids = checklist.modes.flatMap((m) => m.checklists.flatMap((c) => c.items.map((i) => i.id)));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

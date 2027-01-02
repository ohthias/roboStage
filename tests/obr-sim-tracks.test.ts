import { describe, expect, it } from "vitest";
import { robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import { SIMULATOR_CHALLENGES } from "@/features/leagues/obr/simulador/lib/challenges";
import { EXAMPLES, STARTER } from "@/features/leagues/obr/simulador/lib/examples";
import { compile } from "@/features/leagues/obr/simulador/lib/lang/compiler";
import { cannotRun, runToEnd } from "@/features/leagues/obr/simulador/lib/sim/runner";
import { DRAW_LEVELS, drawKey, drawTrack, parseDraw } from "@/features/leagues/obr/simulador/lib/tracks";

const robot = robotTemplate(STARTER.robotId)!;

describe("pistas do simulador", () => {
  it("a lista leve e as arenas dizem a mesma coisa", () => {
    expect(EXAMPLES.map(({ id, label, level, goal }) => ({ id, label, level, goal }))).toEqual(SIMULATOR_CHALLENGES);
  });
  it("a mesma semente dá a mesma pista, e outra semente dá outra", () => {
    expect(drawTrack(2, 7)).toEqual(drawTrack(2, 7));
    expect(drawTrack(2, 7).boards).not.toEqual(drawTrack(2, 8).boards);
  });
  it.each(DRAW_LEVELS.map((l) => l.id))("nível %i: toda pista sorteada roda e abre no Criador de Arenas", (level) => {
    for (let seed = 1; seed <= 60; seed++) {
      const p = drawTrack(level, seed);
      expect(cannotRun(p, robot), `${level}:${seed}`).toBeNull();
      expect(sanitizeProject(p)?.boards, `${level}:${seed}`).toMatchObject(p.boards);
    }
  });
  it.each(DRAW_LEVELS.map((l) => l.id))("nível %i: o programa inicial completa a maioria", (level) => {
    const r = compile(STARTER.cpp);
    if (!r.ok) throw new Error("programa inicial com erro");
    const good = [1, 2, 3, 4, 6, 7].filter((seed) => {
      const f = runToEnd({ arena: drawTrack(level, seed), robot, program: r.program, stage: "regional", noise: 0, seed: 1 });
      return f.end?.reason === "finish" && !f.failures.length;
    });
    expect(good.length).toBeGreaterThanOrEqual(5);
  }, 60_000);
  it("o endereço do sorteio só aceita o que existe", () => {
    expect(parseDraw(drawKey(3, 42))).toEqual({ level: 3, seed: 42 });
    for (const bad of ["gen:4:1", "gen:1:99999", "gen:1:-2", "gen:1", "ex:iniciante"]) expect(parseDraw(bad)).toBeNull();
  });
});

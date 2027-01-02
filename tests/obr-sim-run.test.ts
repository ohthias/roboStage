import { describe, expect, it } from "vitest";
import { analyzePath } from "@/features/quickbrick/arena-builder/lib/analysis";
import { robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { EXAMPLES } from "@/features/leagues/obr/simulador/lib/examples";
import { blocksToCpp } from "@/features/leagues/obr/simulador/lib/lang/blocks";
import { compile } from "@/features/leagues/obr/simulador/lib/lang/compiler";
import { sanitizeState } from "@/features/leagues/obr/simulador/lib/programs";
import { Simulation, runToEnd, type Frame, type SimConfig } from "@/features/leagues/obr/simulador/lib/sim/runner";

const ex = (id: string) => EXAMPLES.find((e) => e.id === id)!;
function sim(id: string, source: string, cfg: Partial<SimConfig> = {}): Frame {
  const r = compile(source);
  if (!r.ok) throw new Error(r.errors.map((e) => `${e.line}: ${e.message}`).join("\n"));
  return runToEnd({ arena: ex(id).arena(), robot: robotTemplate(ex(id).robotId)!, program: r.program, stage: "regional", noise: 0, seed: 1, ...cfg });
}
const brief = (f: Frame) => ({ end: f.end, t: f.t, falhas: f.failures.map((x) => [x.t.toFixed(1), x.reason, x.tile?.boardId, x.tile?.idx]), pontos: f.score, msg: f.messages.slice(-4) });

describe("arenas de exemplo", () => {
  for (const e of EXAMPLES) {
    it(`${e.id}: C++`, () => {
      const f = sim(e.id, e.cpp);
      expect(brief(f)).toMatchObject({ end: { reason: "finish" }, falhas: [] });
    });
    it(`${e.id}: blocos`, () => {
      const b = blocksToCpp(e.blocks);
      expect(b.errors).toEqual([]);
      const f = sim(e.id, b.source);
      expect(brief(f)).toMatchObject({ end: { reason: "finish" }, falhas: [] });
    });
  }
  it("não têm problema de percurso além da sala que falta no treino", () => {
    for (const e of EXAMPLES) {
      const errors = analyzePath(e.arena()).checks.filter((c) => c.level === "error").map((c) => c.text);
      expect(errors.filter((t) => !/sala|resgate/i.test(t)), e.id).toEqual([]);
    }
  });
});

describe("programa errado falha de forma clara", () => {
  const loop = (body: string) => `void setup() {}\nvoid loop() { ${body} }`;
  it("sair da linha aponta motivo e ladrilho", () => {
    const f = sim("iniciante", loop("robo.motores(40, 40);"));
    expect(f.end?.reason).toBe("failures");
    expect(f.failures[0]).toMatchObject({ kind: "linha", tile: { boardId: 1 } });
    expect(f.score.multiplier).toBeGreaterThan(0);
  });
  it("robô parado falha pelo tempo sem andar", () => {
    const f = sim("iniciante", loop("delay(10);"));
    expect(f.failures[0].reason).toMatch(/sem sair do lugar/);
  });
  it("repetição sem fim não trava a simulação", () => {
    expect(sim("iniciante", loop("while (true) {}")).end?.reason).toBe("failures");
  });
  it("sensor que o robô não tem vira erro com a linha", () => {
    const f = sim("iniciante", "void setup() {}\nvoid loop() {\n  robo.linha(9);\n}");
    expect(f.end).toMatchObject({ reason: "error", error: { line: 3 } });
    expect(f.end?.error?.message).toMatch(/linha/i);
  });
});

describe("rodada", () => {
  it("mesma semente, mesmo resultado, inclusive com ruído", () => {
    const run = (seed: number) => sim("iniciante", ex("iniciante").cpp, { noise: 1, seed });
    const first = run(7);
    expect(brief(run(7))).toEqual(brief(first));
    expect(run(7).pose).toEqual(first.pose);
    expect(run(8).pose).not.toEqual(first.pose);
  });
  it("o passo anda um comando por vez", () => {
    const r = compile("void setup() {\n  int a = 1;\n  a = 2;\n}\nvoid loop() {\n  delay(5);\n}");
    if (!r.ok) throw new Error();
    const s = new Simulation({ arena: ex("iniciante").arena(), robot: robotTemplate("tpl-seguidor")!, program: r.program, stage: "regional", noise: 0, seed: 1 });
    const lines = [0, 1, 2].map(() => (s.stepStatement(), s.frame().line));
    expect(new Set(lines).size).toBeGreaterThan(1);
  });
  it("vítimas no lugar certo multiplicam os pontos nas duas etapas", () => {
    const r = compile(ex("avancada").cpp);
    if (!r.ok) throw new Error();
    for (const stage of ["regional", "nacional"] as const) {
      const s = new Simulation({ arena: ex("avancada").arena(), robot: robotTemplate("tpl-resgate")!, program: r.program, stage, noise: 0, seed: 1 });
      const before = s.frame().score.multiplier;
      for (const v of s.world.victims) v.zone = v.kind === "alive" ? "green" : "red";
      expect(s.frame().score.multiplier, stage).toBeGreaterThan(before);
    }
  });
  it("estado salvo por outra pessoa não passa dos limites", () => {
    const s = sanitizeState(JSON.parse(`{"programs":{"__proto__":{"cpp":"x"},"constructor":{"cpp":"x"},"ex:a":{"cpp":"${"a".repeat(70000)}"}},"checkpoints":{"ex:a":["1:0:0","1:9:0","<b>",3,"1:1:0","1:2:0","1:3:0"],"x":"auto"},"layout":"tudo","fontSize":900}`));
    expect(Object.keys(s.programs)).toEqual(["ex:a"]);
    expect(s.programs["ex:a"].cpp).toHaveLength(60000);
    expect(s.checkpoints).toEqual({ "ex:a": ["1:0:0", "1:1:0", "1:2:0"] });
    expect(s).toMatchObject({ layout: "split", fontSize: 13 });
  });
  it("estado salvo estragado volta ao padrão", () => {
    expect(sanitizeState({ arena: 3, stage: "x", mode: null, programs: { "ex:a": { cpp: 1, blocks: "x" }, "my:b": { cpp: "ok" } } })).toMatchObject({ arena: "ex:iniciante", stage: "regional", mode: "blocks", programs: { "ex:a": {}, "my:b": { cpp: "ok" } } });
  });
});

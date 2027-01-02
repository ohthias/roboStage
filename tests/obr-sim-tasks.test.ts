import { describe, expect, it } from "vitest";
import { robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { EXAMPLES } from "@/features/leagues/obr/simulador/lib/examples";
import { blocksToCpp, type BlockJson } from "@/features/leagues/obr/simulador/lib/lang/blocks";
import { compile } from "@/features/leagues/obr/simulador/lib/lang/compiler";
import { RuntimeError, Vm } from "@/features/leagues/obr/simulador/lib/lang/vm";
import { runToEnd, Simulation, type SimConfig } from "@/features/leagues/obr/simulador/lib/sim/runner";

const program = (source: string) => {
  const r = compile(source);
  if (!r.ok) throw new Error(r.errors.map((e) => `${e.line}: ${e.message}`).join("\n"));
  return r.program;
};
const errors = (source: string) => {
  const r = compile(source);
  return r.ok ? [] : r.errors.map((e) => e.message);
};
/** roda e devolve o que o programa escreveu, com a hora */
function play(source: string, ms: number) {
  const said: [number, string][] = [];
  const vm = new Vm(program(source), {
    call: (name, args, now) => {
      if (name === "Serial.println") said.push([Math.round(now), String(args[0])]);
      if (name === "robo.parar") said.push([Math.round(now), "parar"]);
      return 0;
    },
  });
  vm.run(ms);
  return { vm, said, texts: said.map(([, t]) => t) };
}

describe("tarefas simultâneas", () => {
  it("o delay de uma não para as outras", () => {
    const { said } = play(`void a() { Serial.println("a"); delay(100); }\nvoid setup() { robo.repetirTarefa(a); }\nvoid loop() { Serial.println("loop"); delay(250); }`, 1000);
    expect(said.filter(([, t]) => t === "a")).toHaveLength(10);
    expect(said.filter(([, t]) => t === "loop")).toHaveLength(4);
  });
  it("uma repetição sem fim divide o processador em vez de travar tudo", () => {
    const { texts } = play(`void presa() { while (true) {} }\nvoid setup() { robo.iniciarTarefa(presa); }\nvoid loop() { Serial.println("vivo"); delay(10); }`, 500);
    expect(texts.length).toBeGreaterThan(20);
  });
  it("iniciar roda uma vez; rodando diz se ainda não acabou", () => {
    const { texts } = play(`void uma() { Serial.println("foi"); delay(50); }\nvoid setup() { robo.iniciarTarefa(uma); Serial.println(robo.tarefaRodando(uma)); delay(100); Serial.println(robo.tarefaRodando(uma)); }\nvoid loop() { delay(10); }`, 400);
    expect(texts).toEqual(["1", "foi", "0"]);
  });
  it("parar interrompe no meio, e iniciar de novo volta ao princípio", () => {
    const { texts } = play(`void t() { Serial.println("um"); delay(100); Serial.println("dois"); delay(1000); }\nvoid setup() { robo.repetirTarefa(t); delay(50); robo.pararTarefa(t); delay(200); robo.repetirTarefa(t); }\nvoid loop() { delay(10); }`, 300);
    expect(texts).toEqual(["um", "um"]);
  });
  it("uma tarefa pode parar a si mesma, e iniciar a que já roda não duplica", () => {
    const { texts, vm } = play(`int n = 0;\nvoid t() { n++; Serial.println(n); if (n == 3) robo.pararTarefa(t); delay(5); }\nvoid setup() { robo.repetirTarefa(t); robo.repetirTarefa(t); }\nvoid loop() { delay(10); }`, 300);
    expect(texts).toEqual(["1", "2", "3"]);
    expect(vm.tasks).toHaveLength(1);
  });
  it("as variáveis globais são das duas; as locais, de cada uma", () => {
    const { texts } = play(`int soma = 0;\nvoid conta(int n) { int i = 0; while (i < n) { i++; soma++; delay(1); } }\nvoid a() { conta(10); }\nvoid b() { conta(20); }\nvoid setup() { robo.iniciarTarefa(a); robo.iniciarTarefa(b); delay(100); Serial.println(soma); }\nvoid loop() { delay(10); }`, 200);
    expect(texts).toEqual(["30"]);
  });
  it("encerrar desliga os motores e termina tudo", () => {
    const { texts, vm } = play(`void t() { Serial.println("t"); delay(10); }\nvoid setup() { robo.repetirTarefa(t); delay(25); robo.encerrar(); Serial.println("nunca"); }\nvoid loop() { Serial.println("loop"); }`, 500);
    expect(texts.slice(-1)).toEqual(["parar"]);
    expect(texts).not.toContain("nunca");
    expect(vm.tasks).toHaveLength(1);
    expect(vm.time).toBeGreaterThanOrEqual(500);
  });
  it("a garra demorada só faz esperar quem a pediu", () => {
    const { said } = play(`void garra() { robo.fecharGarra(); Serial.println("fechou"); }\nvoid setup() { robo.iniciarTarefa(garra); }\nvoid loop() { Serial.println("x"); delay(50); }`, 390);
    expect(said.some(([, t]) => t === "fechou")).toBe(false);
    expect(said.length).toBeGreaterThan(6);
  });
  it("tarefas demais viram erro na linha do programa", () => {
    const fns = Array.from({ length: 9 }, (_, i) => `void t${i}() { delay(1); }`).join("\n");
    const start = Array.from({ length: 9 }, (_, i) => `robo.repetirTarefa(t${i});`).join("\n");
    expect(() => play(`${fns}\nvoid setup() {\n${start}\n}\nvoid loop() {}`, 100)).toThrow(RuntimeError);
  });
  it("o compilador explica o que não pode ser tarefa", () => {
    const wrap = (call: string, extra = "") => `${extra}\nvoid setup() { ${call} }\nvoid loop() {}`;
    expect(errors(wrap("robo.iniciarTarefa(sumiu);"))[0]).toMatch(/Não há uma função chamada sumiu/);
    expect(errors(wrap("robo.iniciarTarefa(loop);"))[0]).toMatch(/já roda sozinho/);
    expect(errors(wrap("robo.iniciarTarefa(a());", "void a() {}"))[0]).toMatch(/sem parênteses/);
    expect(errors(wrap("robo.iniciarTarefa(a);", "void a(int x) {}"))[0]).toMatch(/não recebe nem devolve/);
  });
});

describe("tarefas na rodada", () => {
  const e = EXAMPLES[0];
  const config = (source: string): SimConfig => ({ arena: e.arena(), robot: robotTemplate(e.robotId)!, program: program(source), stage: "regional", noise: 0, seed: 1 });
  it("o quadro mostra o que está rodando", () => {
    const s = new Simulation(config("void piscar() { delay(500); }\nvoid setup() { robo.repetirTarefa(piscar); }\nvoid loop() { delay(5); }"));
    for (let i = 0; i < 20; i++) s.step();
    expect(s.frame().tasks).toMatchObject([{ name: "", board: 0 }, { name: "piscar", line: 1, waiting: true, board: 0 }]);
  });
  it("duas tarefas brigando pelos motores geram um aviso só", () => {
    const s = new Simulation(config("void a() { robo.motores(20, 20); delay(5); }\nvoid setup() { robo.repetirTarefa(a); }\nvoid loop() { robo.motores(-20, -20); delay(5); }"));
    for (let i = 0; i < 400; i++) s.step();
    const f = s.frame();
    expect(f.clash).toEqual(expect.arrayContaining(["", "a"]));
    expect(f.messages.filter((m) => m.text.startsWith("Atenção"))).toHaveLength(1);
  });
  it("passar a direção de uma para outra não é briga", () => {
    const t = EXAMPLES.find((x) => x.id === "tarefas")!;
    for (const source of [t.cpp, blocksToCpp(t.blocks).source]) {
      const f = runToEnd({ arena: t.arena(), robot: robotTemplate(t.robotId)!, program: program(source), stage: "regional", noise: 0, seed: 1 });
      expect(f.clash).toBeNull();
      expect(f.end?.reason).toBe("finish");
    }
  });
});

describe("tarefas em blocos", () => {
  const task = (fields: Record<string, string>, DO?: BlockJson): BlockJson => ({ type: "obr_tarefa", id: "t", fields, ...(DO ? { inputs: { DO: { block: DO } } } : {}) });
  const cpp = (...blocks: BlockJson[]) => blocksToCpp({ blocks: { blocks } });
  it("começa com o robô ou espera ser iniciada, e repete ou roda uma vez", () => {
    expect(cpp(task({ NOME: "Vigiar a linha", VEZES: "SEMPRE", QUANDO: "JA" })).source).toContain("robo.repetirTarefa(Vigiar_a_linha);");
    expect(cpp(task({ NOME: "x", VEZES: "UMA", QUANDO: "JA" })).source).toContain("robo.iniciarTarefa(x);");
    expect(cpp(task({ NOME: "x", VEZES: "UMA", QUANDO: "DEPOIS" })).source).not.toContain("Tarefa(x)");
  });
  it("“parar e encerrar” termina também as tarefas", () => {
    const end: BlockJson = { type: "obr_sempre", inputs: { DO: { block: { type: "obr_fim" } } } };
    expect(cpp(end).source).toContain("while (true) {}");
    expect(cpp(end, task({ NOME: "x" })).source).toContain("robo.encerrar();");
  });
  it("nome repetido ou que não existe aponta o bloco", () => {
    expect(cpp(task({ NOME: "x" }), { ...task({ NOME: "X" }), id: "t2" }).errors[0]).toMatchObject({ block: "t2" });
    expect(cpp({ type: "obr_inicio", inputs: { DO: { block: { type: "obr_tarefa_mandar", id: "m", fields: { ACAO: "PARAR", NOME: "sumiu" } } } } }).errors[0]).toMatchObject({ block: "m" });
  });
});

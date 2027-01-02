import { describe, expect, it } from "vitest";
import { assemble, hasEncoder, KITS, newPart, withParts, type Goal, type KitId } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { PARTS, partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { balance, balanceFix, lift, SAFE_MARGIN, screws, weights } from "@/features/quickbrick/shared/lib/robot-core/engineering";
import { PinBoard } from "@/features/quickbrick/shared/lib/robot-core/pins";
import { slopeAt } from "@/features/quickbrick/shared/lib/robot-core/slope";
import { defaultRobot, sanitizeRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { autoWire, checkWiring, cleanWiring, mainBoard, programmed, setWire, sketch, targetsFor, terminalsOf, wiredParts, wireOf } from "@/features/quickbrick/shared/lib/robot-core/wiring";
import { EXAMPLES } from "@/features/leagues/obr/simulador/lib/examples";
import { blocksToCpp } from "@/features/leagues/obr/simulador/lib/lang/blocks";
import { compile } from "@/features/leagues/obr/simulador/lib/lang/compiler";
import { runToEnd, Simulation, summarize, type SimConfig } from "@/features/leagues/obr/simulador/lib/sim/runner";

const build = (k: KitId, g: Goal = "linha") => autoWire(withParts(defaultRobot(), assemble(KITS[k].plan(g))));
const every = (Object.keys(KITS) as KitId[]).flatMap((k) => (["linha", "resgate"] as Goal[]).map((g) => [k, g] as const));
const errors = (r: RobotSpec) => checkWiring(r).filter((c) => c.level === "error");
const part = (r: RobotSpec, ref: string) => r.parts.find((p) => p.ref === ref)!.id;
const program = (source: string) => {
  const r = compile(source);
  if (!r.ok) throw new Error(`${r.errors.map((e) => `${e.line}: ${e.message}`).join("\n")}\n${source}`);
  return r.program;
};
const arena = EXAMPLES[0].arena();
const cfg = (robot: RobotSpec, source: string, q: Partial<SimConfig> = {}): SimConfig => ({ arena, robot, program: program(source), stage: "regional", noise: 0, seed: 1, ...q });
/** roda `ms` e devolve a simulação */
const go = (robot: RobotSpec, setup: string, ms = 200) => {
  const s = new Simulation(cfg(robot, `void setup() {\n${setup}\n}\nvoid loop() { delay(10); }`));
  while (!s.end && s.time < ms) s.step();
  return s;
};

describe("ligação automática", () => {
  it.each(every)("%s, %s: liga tudo, sem conflito", (k, g) => {
    const r = build(k, g);
    expect(errors(r)).toEqual([]);
    expect(cleanWiring(r)).toBe(r.wiring);
    expect(autoWire(r).wiring).toEqual(r.wiring);
  });
  it("não mexe no que a pessoa ligou e respeita o que o pino sabe fazer", () => {
    const base = withParts(defaultRobot(), assemble(KITS.arduino.plan("linha")));
    const driver = part(base, "l298n");
    const r = autoWire(setWire(base, driver, "IN1", "5"));
    expect(wireOf(r, driver, "IN1")).toBe("5");
    expect(wireOf(r, driver, "ENA")).toBe("6");
    const { terminals } = wiredParts(r).find((p) => p.part.id === driver)!;
    expect(targetsFor(r, terminals.find((x) => x.id === "ENA")!).map((x) => x.to)).toEqual(["3", "5", "6", "9", "10", "11"]);
  });
  it("todo mapa de pinos tem o SDA e o SCL, e toda peça com pinos tem terminal", () => {
    for (const d of PARTS.filter((p) => p.bus && !p.controller && !p.driver)) expect(terminalsOf(d).length, d.id).toBeGreaterThan(0);
    for (const ref of ["arduino-uno", "arduino-nano", "arduino-mega", "esp32-devkit", "pi-pico"]) {
      const { board } = mainBoard(withParts(defaultRobot(), [newPart(ref)]))!;
      const ids = board.pins.map((p) => p.id);
      expect(ids, ref).toEqual(expect.arrayContaining([board.sda, board.scl]));
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe("conferência dos fios", () => {
  it("acusa fio que falta e pino usado duas vezes", () => {
    const r = build("arduino");
    const driver = part(r, "l298n");
    expect(errors(setWire(r, driver, "IN2", null)).map((c) => c.id)).toEqual([`open-${driver}`]);
    const twice = setWire(r, driver, "IN2", wireOf(r, driver, "IN1"));
    expect(errors(twice)[0].id).toBe(`twice-${wireOf(r, driver, "IN1")}`);
  });
  it("ENA pode ficar no jumper", () => {
    const r = build("arduino");
    expect(errors(setWire(r, part(r, "l298n"), "ENA", null))).toEqual([]);
  });
  it("avisa do endereço I2C repetido, do servo no pino 9 e do eco de 5 V no ESP32", () => {
    const ids = (r: RobotSpec) => checkWiring(r).map((c) => c.id);
    expect(ids(build("forte", "resgate"))).toEqual(expect.arrayContaining(["i2c-0x29", "echo"]));
    const r = build("arduino");
    const more = withParts(r, [...r.parts, newPart("sg90")]);
    expect(ids(autoWire(setWire(more, part(more, "l298n"), "ENA", "9")))).toContain("timer-9");
    expect(ids(autoWire(more))).not.toContain("timer-9");
  });
  it("tirar a peça tira os fios, e o arquivo não traz fio de peça que não existe", () => {
    const r = build("arduino");
    const less = withParts(r, r.parts.filter((p) => p.ref !== "l298n"));
    expect(less.wiring.some((w) => w.to.includes("/"))).toBe(false);
    const back = sanitizeRobot(JSON.parse(JSON.stringify({ ...r, wiring: [...r.wiring, { part: "x", pin: "IN1", to: "5" }, { part: r.parts[0].id, pin: 3, to: {} }] })))!;
    expect(back.wiring).toEqual(r.wiring);
    // robô salvo antes das ligações
    const { wiring: _w, ...old } = r;
    expect(sanitizeRobot(JSON.parse(JSON.stringify(old)))!.wiring).toEqual([]);
  });
});

describe("pinos no simulador", () => {
  const pins = (r: RobotSpec) => (id: string) => wireOf(r, part(r, "l298n"), id)!;
  it("ponte H: frente, trás, jumper e fios trocados", () => {
    const r = build("arduino");
    const at = pins(r);
    const b = new PinBoard(r);
    b.write(at("ENA"), 0.5);
    b.write(at("IN1"), 1);
    expect(b.sides()).toEqual([0.5, 0]);
    b.write(at("IN1"), 0);
    b.write(at("IN2"), 1);
    expect(b.sides()).toEqual([-0.5, 0]);
    b.write(at("IN1"), 1);
    expect(b.sides()[0]).toBe(0);
    const jumper = new PinBoard(setWire(r, part(r, "l298n"), "ENB", null));
    jumper.write(at("IN3"), 1);
    expect(jumper.sides()).toEqual([0, 1]);
    const left = r.parts.find((p) => p.ref === "tt-motor" && p.x < 0)!.id;
    const swapped = new PinBoard(setWire(r, left, "MOTOR", wireOf(r, left, "MOTOR")!.replace("+", "-")));
    swapped.write(at("ENA"), 1);
    swapped.write(at("IN1"), 1);
    expect(swapped.sides()[0]).toBe(-1);
  });
  it("analogWrite e digitalWrite movem as rodas certas", () => {
    const r = build("arduino");
    const at = pins(r);
    const s = go(r, `pinMode(${at("IN3")}, OUTPUT); pinMode(${at("ENB")}, OUTPUT); digitalWrite(${at("IN3")}, HIGH); analogWrite(${at("ENB")}, 255);`);
    expect(s.end).toBeNull();
    expect(s.robot.power).toEqual([0, 100]);
    expect(s.robot.speed[1]).toBeGreaterThan(50);
  });
  it("cada erro de pino diz o que fazer", () => {
    const r = build("arduino");
    const at = pins(r);
    const says = (code: string, robot = r) => go(robot, code).end?.error?.message;
    expect(says(`digitalWrite(${at("IN1")}, HIGH);`)).toMatch(/Falta pinMode/);
    expect(says("analogWrite(4, 100);")).toMatch(/não tem PWM/);
    expect(says("analogRead(5);")).toMatch(/não é analógico/);
    expect(says("analogRead(A5);")).toMatch(/nada ligado/);
    expect(says("analogRead(A9);")).toMatch(/não tem o pino A9/);
    expect(says("pinMode(A0, INPUT);", defaultRobot())).toMatch(/placa com pinos/);
  });
  it("sensor de linha: preto lê alto; 14 e A0 são o mesmo pino no Uno", () => {
    const r = build("arduino");
    const s = go(r, "int a = analogRead(A0); int b = analogRead(14); if (a != b) { Serial.println(-1); } Serial.println(a);");
    const [m] = s.frame().messages;
    expect(Number(m.text)).toBeGreaterThan(20);
    expect(Number(m.text)).toBeLessThan(1023);
  });
  it("HC-SR04 só responde depois do pulso no TRIG", () => {
    const r = build("arduino", "resgate");
    const sonar = part(r, "hc-sr04");
    const [trig, echo] = ["TRIG", "ECHO"].map((x) => wireOf(r, sonar, x));
    const read = `Serial.println(pulseIn(${echo}, HIGH));`;
    const s = go(r, `pinMode(${trig}, OUTPUT); pinMode(${echo}, INPUT); ${read} digitalWrite(${trig}, HIGH); delayMicroseconds(10); digitalWrite(${trig}, LOW); ${read} ${read}`);
    expect(s.end?.error).toBeUndefined();
    const cm = s.robot.distance(0);
    const texts = s.frame().messages.map((m) => Number(m.text));
    expect(texts[0]).toBe(0);
    expect(texts[2]).toBe(0);
    if (cm < 400) expect(Math.abs(texts[1] / 58 - cm)).toBeLessThan(3);
  });
  it.each(["arduino", "forte"] as KitId[])("%s: o programa gerado leva o robô pela pista até a chegada", (k) => {
    const r = build(k);
    const f = runToEnd(cfg(r, sketch(r)!));
    // sem sensor de cor ele não tem como ver a faixa vermelha: só falha por passar dela
    expect(f.end?.error).toBeNull();
    expect(f.failures[0].reason).toBe("Passou direto pela faixa vermelha.");
  });
  it.each(every.filter(([k]) => k === "arduino" || k === "forte"))("%s, %s: o programa gerado compila", (k, g) => {
    program(sketch(build(k, g))!);
  });
  it("LEGO não tem programa de pinos", () => expect(sketch(build("spike"))).toBeNull());
  it("os blocos de pino escrevem o pinMode e acusam pino inválido", () => {
    const one = (b: object) => blocksToCpp({ blocks: { blocks: [{ type: "obr_sempre", inputs: { DO: { block: b as never } } }] } });
    const ok = one({ type: "obr_pino", id: "p", fields: { PINO: "7", NIVEL: "HIGH" } });
    expect(ok.source).toContain("pinMode(7, OUTPUT);");
    expect(ok.blocks).toHaveLength(ok.source.split("\n").length);
    expect(ok.blocks[ok.source.split("\n").findIndex((l) => l.includes("digitalWrite"))]).toBe("p");
    expect(one({ type: "obr_pino", fields: { PINO: "7); x(", NIVEL: "HIGH" } }).errors).toHaveLength(1);
  });
  it("um programa antigo com variável ESQUERDA ou A0 continua valendo", () => {
    program("int ESQUERDA = 3;\nfloat A0 = 2;\nvoid setup() { ESQUERDA = 4; }\nvoid loop() { delay(ESQUERDA); }");
    expect(compile("int VERDE = 3;\nvoid setup() {}\nvoid loop() {}").ok).toBe(false);
  });
});

describe("encoder", () => {
  it("conta a rotação da roda e volta a zero", () => {
    const s = go(robotTemplate("tpl-seguidor")!, "robo.motores(50, -50); delay(500); Serial.println(robo.rotacao(ESQUERDA)); Serial.println(robo.rotacao(DIREITA)); robo.zerarRotacao(); Serial.println(robo.rotacao(ESQUERDA));", 600);
    const [e, d, z] = s.frame().messages.map((m) => Number(m.text));
    expect(e).toBeGreaterThan(60);
    expect(d).toBeCloseTo(-e, 0);
    expect(z).toBe(0);
  });
  it("motor TT não tem; LEGO e os novos têm", () => {
    expect(hasEncoder(build("arduino"))).toBe(false);
    expect(hasEncoder(build("spike"))).toBe(true);
    expect(partDef("motor-n20-encoder")!.motor!.encoder).toBe(true);
    expect(go(build("arduino"), "robo.zerarRotacao();").end?.error?.message).toMatch(/encoder/);
  });
});

describe("Arena real", () => {
  const e = EXAMPLES[0];
  const run = (seed: number, real: boolean) => runToEnd({ arena: e.arena(), robot: robotTemplate(e.robotId)!, program: program(e.cpp), stage: "regional", noise: real ? 1 : 0, seed, real });
  it("mesma semente repete; outra semente muda", () => {
    const a = run(5, true);
    expect(run(5, true).pose).toEqual(a.pose);
    expect(run(6, true).pose).not.toEqual(a.pose);
    expect(summarize(5, a)).toMatchObject({ seed: 5, points: a.score.total });
  });
  it("desligada, a rodada é a de sempre", () => {
    expect(run(5, false).pose).toEqual(run(9, false).pose);
  });
  it("as vítimas mudam de lugar e ficam dentro da sala, fora das áreas", () => {
    const big = EXAMPLES.find((e) => e.id === "avancada")!;
    for (let seed = 1; seed < 12; seed++) {
      const s = new Simulation({ arena: big.arena(), robot: robotTemplate(big.robotId)!, program: program(big.cpp), stage: "regional", noise: 1, seed, real: true });
      expect(s.world.victims.length).toBeGreaterThan(0);
      for (const v of s.world.victims) {
        expect(s.world.inRoom(v.x, v.y)).toBe(true);
        expect(s.world.zoneAt(v.x, v.y)).toBeNull();
      }
    }
  });
});

describe("engenharia", () => {
  it.each(every)("%s, %s: folga e tombo coerentes com o teste da rampa", (k, g) => {
    const r = build(k, g);
    const b = balance(r)!;
    expect(b.margin.left).toBeGreaterThan(0);
    // subir vira para trás: é a mesma conta de `slopeAt`
    const back = b.tips.back;
    expect(slopeAt(r, back - 1).verdict).not.toBe("empina");
    if (back < 44) expect(slopeAt(r, back + 1).verdict).toBe("empina");
  });
  it("a sugestão deixa o robô com folga e sem peça solta", () => {
    for (const [k, g] of every) {
      const r = build(k, g);
      const fix = balanceFix(r);
      const b = balance(r)!;
      if (Math.min(b.margin.front, b.margin.back) >= SAFE_MARGIN) expect(fix).toBeNull();
      if (!fix) continue;
      const after = balance(withParts(r, fix.parts))!;
      expect(Math.min(after.margin.front, after.margin.back), `${k} ${g}`).toBeGreaterThanOrEqual(SAFE_MARGIN);
    }
  });
  it("peso soma o robô, a garra pede mais com mais carga e o LEGO não leva parafuso", () => {
    const r = build("arduino", "resgate");
    expect(weights(r).reduce((n, w) => n + w.grams, 0)).toBeCloseTo(r.mass, 0);
    const [a, b] = [lift(r, 40)!, lift(r, 120)!];
    expect(b.need).toBeGreaterThan(a.need);
    expect(lift(r, a.safeGrams)!.use).toBeLessThanOrEqual(0.5);
    expect(screws(r).length).toBeGreaterThan(0);
    expect(screws(build("spike"))).toEqual([]);
    expect(lift(build("arduino"), 40)).toBeNull();
  });
  it("sem terceiro apoio não há equilíbrio", () => expect(balance({ ...defaultRobot(), drive: { ...defaultRobot().drive, casterY: null } })).toBeNull());
});

describe("placas com programa próprio", () => {
  it("o Raspberry Pi vem depois da placa com pinos, em qualquer ordem de montagem", () => {
    const parts = ["raspberry-pi-4", "arduino-uno"].map((ref) => newPart(ref));
    expect(programmed({ ...defaultRobot(), parts }).map((d) => d.id)).toEqual(["arduino-uno", "raspberry-pi-4"]);
    expect(programmed({ ...defaultRobot(), parts: parts.slice(0, 1) })).toHaveLength(1);
  });
});

describe("pontes H novas", () => {
  it.each([["mx1508", 1], ["bts7960", 2]] as const)("%s: liga os dois motores e o programa gerado anda", (id, n) => {
    const base = assemble(KITS.arduino.plan("linha")).filter((p) => p.ref !== "l298n");
    const r = autoWire(withParts(defaultRobot(), [...base, ...Array.from({ length: n }, (_, i) => newPart(id, { x: i * 60 - 30, y: 0, z: 60 }))]));
    expect(checkWiring(r).filter((c) => c.level === "error")).toEqual([]);
    const code = compile(sketch(r)!);
    if (!code.ok) throw new Error(code.errors.map((e) => e.message).join("\n"));
    const s = new Simulation({ arena: EXAMPLES[0].arena(), robot: r, program: code.program, stage: "regional", noise: 0, seed: 1 } as SimConfig);
    const start = s.frame().pose;
    for (let i = 0; i < 400; i++) s.step();
    const now = s.frame().pose;
    expect(Math.hypot(now.x - start.x, now.y - start.y)).toBeGreaterThan(30);
  });
});

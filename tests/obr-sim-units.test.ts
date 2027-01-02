import { describe, expect, it } from "vitest";
import { newGripper, newSensor } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { EXAMPLES } from "@/features/leagues/obr/simulador/lib/examples";
import { VICTIMS } from "@/features/leagues/obr/simulador/lib/lang/api";
import { compile } from "@/features/leagues/obr/simulador/lib/lang/compiler";
import { CAMERA_W, lineAt, SEEN, victimIn } from "@/features/leagues/obr/simulador/lib/sim/camera";
import { Robot } from "@/features/leagues/obr/simulador/lib/sim/robot";
import { runToEnd, Simulation } from "@/features/leagues/obr/simulador/lib/sim/runner";
import { World } from "@/features/leagues/obr/simulador/lib/sim/world";

const program = (s: string) => {
  const r = compile(s);
  if (!r.ok) throw new Error(r.errors.map((e) => e.message).join("\n"));
  return r.program;
};
const base = robotTemplate("tpl-resgate")!;
const seeing: RobotSpec = { ...base, sensors: [...base.sensors, newSensor("camera", { id: "cam", y: 80, z: 110 })] };
const advanced = EXAMPLES.find((e) => e.id === "avancada")!;
const room = () => new World(advanced.arena());

/** robô parado no meio da sala, com as vítimas postas à frente dele (x para a direita, y para a frente) */
function inRoom(spec: RobotSpec, spots: [number, number][]) {
  const w = room();
  const r = new Robot(spec, w);
  const c = { x: w.room.x + w.room.w / 2, y: w.room.y + w.room.d / 2 - 150 };
  r.place({ ...c, z: w.room.z, angle: 0 });
  w.victims.forEach((v, i) => {
    const s = spots[i] ?? [-900, -900];
    // com ângulo 0, a direita do robô é −x
    Object.assign(v, spots[i] ? { x: c.x - s[0], y: c.y + s[1] } : { x: w.room.x + 40, y: w.room.y + 40 }, { zone: null });
  });
  return { w, r };
}

describe("caçamba e coletor", () => {
  const with_ = (q: Parameters<typeof newGripper>[0]): RobotSpec => ({ ...base, gripper: newGripper({ y: 84, z: 40, reach: 80, opening: 130, ...q }) });
  it("a garra leva uma; a caçamba, até a capacidade; e solta todas", () => {
    const spots: [number, number][] = [[-30, 130], [30, 130]];
    const one = inRoom(with_({ kind: "claw" }), spots);
    one.r.setClaw(false);
    expect(one.r.cargo).toHaveLength(1);
    const two = inRoom(with_({ kind: "scoop", capacity: 3 }), spots);
    two.r.setClaw(false);
    expect(two.r.cargo).toHaveLength(2);
    two.r.step(0.005);
    const [a, b] = two.r.cargo;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(30);
    two.r.setClaw(true);
    expect(two.r.cargo).toEqual([]);
    expect(two.w.victims.every((v) => !v.held && two.w.inRoom(v.x, v.y))).toBe(true);
  });
  it("o rolo ligado puxa quem chega depois, e para de puxar quando lota", () => {
    const { w, r } = inRoom(with_({ kind: "scoop", style: "roller", capacity: 1 }), [[0, 400], [40, 400]]);
    r.setClaw(false);
    expect(r.cargo).toHaveLength(0);
    for (const v of w.victims.slice(0, 2)) v.y -= 270;
    r.step(0.005);
    expect(r.cargo).toHaveLength(1);
  });
});

describe("câmera", () => {
  it("vê a vítima do lado certo e diz qual é", () => {
    for (const side of [-1, 1]) {
      const { w, r } = inRoom(seeing, [[side * 70, 260]]);
      const v = victimIn(r.see(0));
      expect(v.kind).toBe(w.victims[0].kind === "alive" ? VICTIMS.VIVA : VICTIMS.MORTA);
      expect(Math.sign(v.x)).toBe(side);
      const cm = r.victimRange(0, w.victims[0].kind === "alive");
      expect(cm).toBeGreaterThan(12);
      expect(cm).toBeLessThan(22);
    }
    expect(victimIn(inRoom(seeing, []).r.see(0)).kind).toBe(VICTIMS.NENHUMA);
  });
  it("na largada, a linha está no meio; deslocado para a direita, a linha fica à esquerda", () => {
    const s = new Simulation({ arena: EXAMPLES[0].arena(), robot: seeing, program: program("void setup() {}\nvoid loop() { delay(10); }"), stage: "regional", noise: 0, seed: 1 });
    const img = s.robot.see(0);
    expect(img.some((p) => p === 1)).toBe(true);
    expect(Math.abs(lineAt(img))).toBeLessThan(12);
    expect(img.subarray(0, CAMERA_W).every((p) => p <= SEEN.far)).toBe(true);
    const a = (s.robot.pose.angle * Math.PI) / 180;
    s.robot.pose.x -= Math.cos(a) * 25;
    s.robot.pose.y -= Math.sin(a) * 25;
    expect(lineAt(s.robot.see(0))).toBeLessThan(-10);
  });
  it("um programa só com a câmera segue a primeira pista", () => {
    const f = runToEnd({ arena: EXAMPLES[0].arena(), robot: seeing, program: program("void setup() {}\nvoid loop() { if (robo.cor(1) == VERMELHO) { robo.parar(); while (true) {} } float e = robo.cameraLinha(); robo.motores(25 + e * 0.5, 25 - e * 0.5); delay(5); }"), stage: "regional", noise: 0, seed: 1 });
    expect({ end: f.end?.reason, n: f.failures.map((x) => x.reason) }).toEqual({ end: "finish", n: [] });
    expect(f.camera).toHaveLength(48 * 32);
  });
  it("sem câmera, o erro diz o que falta", () => {
    const f = runToEnd({ arena: EXAMPLES[0].arena(), robot: base, program: program("void setup() { robo.cameraLinha(); }\nvoid loop() {}"), stage: "regional", noise: 0, seed: 1 });
    expect(f.end?.error?.message).toMatch(/câmera/);
  });
});

describe("duas placas", () => {
  const run = (a: string, b: string | null, ms = 400) => {
    const s = new Simulation({ arena: EXAMPLES[0].arena(), robot: base, program: program(a), program2: b ? program(b) : null, stage: "regional", noise: 0, seed: 1 });
    while (!s.end && s.time < ms) s.step();
    return s;
  };
  it("a segunda decide e a primeira obedece", () => {
    const s = run("void setup() {}\nvoid loop() { if (robo.recebeu()) { float v = robo.receber(); robo.motores(v, v); } }", "void setup() { delay(100); robo.enviar(40); }\nvoid loop() { delay(10); }");
    expect(s.robot.power).toEqual([40, 40]);
    expect(s.end).toBeNull();
  });
  it("a mensagem demora, e chega na ordem", () => {
    const s = run("void setup() { while (!robo.recebeu()) {} Serial.println(millis()); Serial.println(robo.receber()); while (!robo.recebeu()) {} Serial.println(robo.receber()); }\nvoid loop() { delay(10); }", "void setup() { robo.enviar(1); robo.enviar(2); }\nvoid loop() { delay(10); }");
    const m = s.frame().messages.map((x) => Number(x.text));
    expect(m[0]).toBeGreaterThanOrEqual(10);
    expect(m.slice(1)).toEqual([1, 2]);
  });
  it("erro na segunda diz que é dela; enviar sem segunda explica", () => {
    expect(run("void setup() {}\nvoid loop() { delay(5); }", "void setup() { robo.linha(99); }\nvoid loop() {}").end?.error?.second).toBe(true);
    const alone = run("void setup() { robo.enviar(1); }\nvoid loop() {}", null).end?.error;
    expect(alone?.message).toMatch(/segunda placa/);
    expect(alone?.second).toBeUndefined();
  });
});

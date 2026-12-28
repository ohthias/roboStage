import { describe, expect, it } from "vitest";
import { assemble, KITS, placeParts, shaft, verifyParts, withParts, type KitId } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { addPart, balanced, buildSteps, changePart, countParts, magnet, readiness, removePart, twinOf } from "@/features/quickbrick/shared/lib/robot-core/bench";
import { rampSpeed, topSpeed } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { slopeAt, steepest } from "@/features/quickbrick/shared/lib/robot-core/slope";
import { defaultRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { ROBOT_TEMPLATES } from "@/features/quickbrick/shared/lib/robot-core/templates";
import type { RobotPart } from "@/features/quickbrick/shared/lib/robot-core/contract";

const build = (kit: KitId, goal: "linha" | "resgate") => withParts(defaultRobot(), assemble(KITS[kit].plan(goal)));
const kits = Object.keys(KITS) as KitId[];

describe("bancada: montar dos dois lados", () => {
  it("peça nova fora do meio ganha o par espelhado", () => {
    let parts: RobotPart[] = [];
    for (const ref of ["chapa-100x150", "tt-motor", "roda-tt"]) parts = addPart(parts, ref, true)!.parts;
    expect(parts.map((p) => p.ref)).toEqual(["chapa-100x150", "tt-motor", "tt-motor", "roda-tt", "roda-tt"]);
    const [a, b] = parts.filter((p) => p.ref === "roda-tt");
    expect(b.x).toBeCloseTo(-a.x);
    // a roda já chega alinhada com o eixo do motor
    const placed = placeParts(parts);
    const motor = placed.find((p) => p.def.motor && p.center.x > 0)!;
    const wheel = placed.find((p) => p.def.wheel && p.center.x > 0)!;
    expect(Math.hypot(shaft(motor).y - wheel.center.y, shaft(motor).z - wheel.center.z)).toBeLessThan(1);
  });

  it("sem os dois lados, entra uma só; mover e excluir levam o par junto só quando pedido", () => {
    expect(addPart([], "tt-motor", false)!.parts).toHaveLength(1);
    const { parts, id } = addPart([], "tt-motor", true)!;
    const moved = changePart(parts, id, { y: 30, z: 12 }, true);
    expect(moved.map((p) => [p.y, p.z])).toEqual([[30, 12], [30, 12]]);
    expect(moved[1].x).toBeCloseTo(-moved[0].x);
    const alone = changePart(parts, id, { y: 30 }, false);
    expect(alone[1].y).not.toBe(30);
    expect(removePart(moved, id, true)).toHaveLength(0);
    expect(removePart(moved, id, false)).toHaveLength(1);
  });

  it("um robô completo se monta só com toques na bandeja", () => {
    let parts: RobotPart[] = [];
    for (const ref of ["chapa-100x150", "tt-motor", "roda-tt", "arduino-uno", "l298n", "bateria-18650", "roda-boba", "tcrt5000"]) parts = addPart(parts, ref, true)!.parts;
    const r = withParts(defaultRobot(), parts);
    const byId = Object.fromEntries(readiness(r).map((x) => [x.id, x.ok]));
    expect(byId).toMatchObject({ brain: true, wired: true, drive: true, line: true, fits: true });
  });
});

describe("bancada: ímã", () => {
  it("centraliza e encosta peças comuns, e mantém o LEGO na malha", () => {
    const { parts } = addPart([], "chapa-100x150", false)!;
    const moving = { ...addPart(parts, "arduino-uno", false)!.parts[1] };
    expect(magnet([...parts, moving], { ...moving, x: 3.4, y: -2.8 })).toMatchObject({ x: 0, y: 0 });
    const lego = addPart([], "lego-viga-5", false)!.parts[0];
    expect(magnet([lego], { ...lego, x: 9.3, y: -5.1 })).toMatchObject({ x: 8, y: -4 });
  });
  it("roda perto do eixo casa com o motor", () => {
    const { parts } = addPart(addPart([], "tt-motor", false)!.parts, "roda-tt", false)!;
    const wheel = parts[1];
    const near = magnet(parts, { ...wheel, x: wheel.x + 6, y: wheel.y - 7 });
    expect(near.y).toBeCloseTo(wheel.y);
    expect(near.x).toBeCloseTo(wheel.x);
  });
});

describe("bancada: passo a passo e conferência", () => {
  it.each(kits)("%s: os passos cobrem todas as peças, sem repetir, com os pares juntos", (kit) => {
    const { parts } = build(kit, "resgate");
    const steps = buildSteps(parts);
    const ids = steps.flatMap((s) => s.ids);
    expect(new Set(ids).size).toBe(parts.length);
    expect(ids).toHaveLength(parts.length);
    for (const p of parts) {
      const twin = twinOf(parts, p);
      if (twin) expect(steps.some((s) => s.ids.includes(p.id) && s.ids.includes(twin.id))).toBe(true);
    }
    expect(countParts(parts).reduce((n, c) => n + c.n, 0)).toBe(parts.length);
  });
  it.each(kits)("%s: a montagem automática para linha sai pronta para rodar", (kit) => {
    const r = build(kit, "linha");
    expect(readiness(r).filter((x) => !x.ok)).toEqual([]);
  });
  it("diz o que falta, com a peça em questão", () => {
    const r = build("arduino", "linha");
    const noDriver = withParts(r, r.parts.filter((p) => p.ref !== "l298n"));
    expect(verifyParts(noDriver.parts).some((i) => i.id === "driver")).toBe(true);
    expect(readiness(noDriver).find((x) => x.id === "wired")!.ok).toBe(false);
    const noCaster = withParts(r, r.parts.filter((p) => p.ref !== "roda-boba"));
    expect(balanced(noCaster)).toBe(false);
    expect(readiness(withParts(defaultRobot(), [])).find((x) => x.id === "brain")!.ok).toBe(false);
  });
});

describe("teste na rampa", () => {
  it("dá o mesmo resultado que a física do simulador a 25°", () => {
    for (const t of ROBOT_TEMPLATES) {
      const r = t.build();
      const s = slopeAt(r, 25);
      if (s.verdict === "empina") continue;
      expect(s.speed / topSpeed(r)).toBeCloseTo(rampSpeed(r), 5);
    }
  });
  it("aponta o motivo certo", () => {
    const r = ROBOT_TEMPLATES[1].build();
    expect(slopeAt(r, 25).verdict).toBe("sobe");
    expect(slopeAt({ ...r, drive: { ...r.drive, grip: 0.3 } }, 25).verdict).toBe("patina");
    expect(slopeAt({ ...r, motors: { ...r.motors, torque: 1 } }, 25).verdict).toBe("sem-forca");
    expect(slopeAt({ ...r, drive: { ...r.drive, kind: "static" } }, 25).verdict).toBe("parado");
    expect(slopeAt(r, 0).pull).toBe(0);
    expect(steepest(r)).toBeGreaterThan(25);
  });
});

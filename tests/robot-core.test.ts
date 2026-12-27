import { describe, expect, it } from "vitest";
import { sampleProject } from "@/features/quickbrick/arena-builder/lib/project";
import { defaultProject } from "@/features/quickbrick/arena-builder/lib/project";
import { arenaToStage } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { rotateInTile } from "@/features/quickbrick/arena-builder/lib/tile-lines";
import { robotBounds, robotFootprint, robotSize, robotWheels, topSpeed, topTurnRate, toWorld } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { deleteRobot, listRobots, loadRobot, saveRobot } from "@/features/quickbrick/shared/lib/robot-core/library";
import { defaultRobot, duplicateRobot, LIMITS, MAX_SENSORS, newSensor, sanitizeRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { ROBOT_TEMPLATES } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { verifyForRescue, verifyRobot } from "@/features/quickbrick/shared/lib/robot-core/verify";
import { defaultStageSpec, sanitizeStageSpec } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { defaultShow, participantFromRobot, participantsFromStage, sanitizeShow } from "@/features/quickbrick/stage-map/lib/model";

const json = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

describe("RobotSpec", () => {
  it("vai e volta por JSON sem mudar nada", () => {
    for (const t of ROBOT_TEMPLATES) expect(sanitizeRobot(json(t.build()))).toEqual(expect.objectContaining({ ...t.build(), updatedAt: expect.any(String) }));
  });

  it("recusa outro formato e versão futura", () => {
    expect(sanitizeRobot(null)).toBeNull();
    expect(sanitizeRobot({ format: "robostage.stage", version: 1 })).toBeNull();
    expect(sanitizeRobot({ ...defaultRobot(), version: 2 })).toBeNull();
  });

  it("limita medidas, corrige ids repetidos e corta sensores demais", () => {
    const r = sanitizeRobot({
      ...defaultRobot(),
      chassis: { shape: "x", width: 1e9, length: -5, height: NaN, clearance: 10 },
      sensors: Array.from({ length: 60 }, () => ({ ...newSensor("line"), id: "igual" })),
      appearance: { body: "url(javascript:1)" },
    })!;
    expect(r.chassis).toMatchObject({ shape: "plates", width: LIMITS.width[1], length: LIMITS.length[0], height: 60 });
    expect(r.sensors).toHaveLength(MAX_SENSORS);
    expect(new Set(r.sensors.map((s) => s.id)).size).toBe(MAX_SENSORS);
    expect(r.appearance.body).toBe("#2563eb");
  });

  it("duplicar cria outro robô, sem ligação com o original", () => {
    const a = defaultRobot();
    const b = duplicateRobot(a);
    b.sensors[0].x = 99;
    expect(b.id).not.toBe(a.id);
    expect(a.sensors[0].x).not.toBe(99);
  });
});

describe("geometria do robô", () => {
  const r = defaultRobot();

  it("frente e direita seguem a convenção do palco", () => {
    const near = (p: { x: number; y: number }, x: number, y: number) => {
      expect(p.x).toBeCloseTo(x);
      expect(p.y).toBeCloseTo(y);
    };
    // 0° = virado para a plateia (+y): a direita do robô é −x
    near(toWorld({ x: 0, y: 0, angle: 0 }, { x: 0, y: 10 }), 0, 10);
    near(toWorld({ x: 0, y: 0, angle: 0 }, { x: 10, y: 0 }), -10, 0);
    near(toWorld({ x: 0, y: 0, angle: 90 }, { x: 0, y: 10 }), -10, 0);
    near(toWorld({ x: 5, y: 5, angle: 180 }, { x: 10, y: 0 }), 15, 5);
  });

  it("a caixa inclui rodas e sensores", () => {
    const b = robotBounds(r);
    expect(b.maxX).toBe(r.drive.trackWidth / 2 + r.drive.wheelWidth / 2);
    expect(b.maxY).toBe(87);
    expect(robotFootprint(r).d).toBe(174);
    expect(robotSize(r).length).toBe(162);
  });

  it("rodas por tipo de locomoção e velocidades", () => {
    expect(robotWheels(r)).toHaveLength(2);
    expect(robotWheels({ ...r, drive: { ...r.drive, kind: "tracks" } })).toHaveLength(4);
    expect(robotWheels({ ...r, drive: { ...r.drive, kind: "static" } })).toHaveLength(0);
    expect(topSpeed(r)).toBeCloseTo(2 * Math.PI * 65);
    expect(topTurnRate({ ...r, drive: { ...r.drive, trackWidth: 2 * 65 } })).toBeCloseTo(720 / 2 * 1);
  });
});

describe("conferência", () => {
  it("os modelos prontos não têm problemas e cabem no Resgate", () => {
    for (const t of ROBOT_TEMPLATES) expect(verifyRobot(t.build()), t.id).toEqual([]);
    for (const id of ["tpl-seguidor", "tpl-resgate", "tpl-esteira"]) {
      const r = ROBOT_TEMPLATES.find((t) => t.id === id)!.build();
      expect(verifyForRescue(r).filter((c) => c.level !== "ok"), id).toEqual([]);
    }
  });

  it("acusa robô largo, carroceria baixa e falta de sensor", () => {
    const r = defaultRobot();
    const bad = verifyForRescue({ ...r, chassis: { ...r.chassis, width: 260, clearance: 8 }, sensors: [] }).filter((c) => c.level === "error");
    expect(bad.map((c) => c.id)).toEqual(["passage-w", "door", "bump", "line-sensors"]);
  });
});

describe("biblioteca do navegador", () => {
  it("salva, lista e exclui sem misturar com outros valores", async () => {
    const r = defaultRobot("Teste");
    await saveRobot(r);
    expect(await loadRobot(r.id)).toEqual(r);
    expect((await listRobots()).map((x) => x.id)).toEqual([r.id]);
    await deleteRobot(r.id);
    expect(await listRobots()).toEqual([]);
  });
});

describe("o mesmo robô nas ferramentas", () => {
  const robot = ROBOT_TEMPLATES[1].build();

  it("entra na cena com as próprias medidas e continua lá depois de salvar", () => {
    const doc = defaultShow();
    const p = participantFromRobot(doc, robot);
    const f = robotFootprint(robot);
    expect(p).toMatchObject({ kind: "robot-mobile", name: robot.name, ...f });
    const back = sanitizeShow(json({ ...doc, participants: [p] }))!;
    expect(back.participants[0].robot).toEqual(robot);
  });

  it("vai do Design de Palcos para a cena", () => {
    const spec = defaultStageSpec();
    spec.startPositions = [{ id: "s1", label: "R1", kind: "robot", x: 500, y: 600, angle: 90, size: 250, color: "#000000", robot }];
    const clean = sanitizeStageSpec(json(spec))!;
    expect(clean.startPositions[0].robot).toEqual(robot);
    const { participants, keyframes } = participantsFromStage(defaultShow(), clean);
    expect(participants[0].robot).toEqual(robot);
    expect(keyframes[participants[0].id]).toMatchObject({ x: 500, y: 600, angle: 90 });
  });

  it("palcos e cenas antigos, sem robô, abrem iguais", () => {
    const spec = defaultStageSpec();
    spec.startPositions = [{ id: "s1", label: "R1", kind: "robot", x: 5, y: 6, angle: 0, size: 250, color: "#112233" }];
    const old = json(spec);
    expect(sanitizeStageSpec(old)!.startPositions).toEqual(old.startPositions);
  });

  it("aparece na partida da arena, de frente para a linha", () => {
    const { spec, start } = arenaToStage(sampleProject());
    // partida no ladrilho (0,2), girada 90°: a linha sai para a direita (+x)
    expect(start).toEqual({ x: 300 + 150, y: 300 + 2 * 300 + 150, z: 0, angle: 270 });
    const nose = toWorld(start!, { x: 0, y: 100 });
    expect(nose.x).toBeCloseTo(start!.x + 100);
    expect(spec.objects.filter((o) => o.name === "Obstáculo")).toHaveLength(1);
    expect(spec.objects.filter((o) => o.id.startsWith("victim-"))).toHaveLength(3);
  });

  it("arena vazia não quebra e fica sem robô", () => {
    const { start, spec } = arenaToStage(defaultProject());
    expect(start).toBeNull();
    expect(spec.stage).toMatchObject({ width: 1500, depth: 1500 });
  });

  it("as paredes deixam livre o vão de cada porta", () => {
    const p = sampleProject(); // duas portas na mesma parede
    const { spec, room } = arenaToStage(p);
    const north = spec.objects.filter((o) => o.id.startsWith("room-wall-N"));
    expect(north).toHaveLength(3);
    for (const door of [p.rescue.entrance, p.rescue.exit]) {
      const x = room.x + (15 + 30 * door.cell) * 10;
      expect(north.some((w) => Math.abs(w.x - x) < w.w / 2)).toBe(false);
    }
  });

  it("gira os pontos do ladrilho no sentido horário", () => {
    expect(rotateInTile(15, 0, 1)).toEqual({ x: 30, y: 15 });
    expect(rotateInTile(15, 0, 2)).toEqual({ x: 15, y: 30 });
    expect(rotateInTile(15, 0, 3)).toEqual({ x: 0, y: 15 });
  });
});

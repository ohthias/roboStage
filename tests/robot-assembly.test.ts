import { existsSync, readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { assemble, driveTrain, dropPart, KITS, newPart, partBox, placeParts, planFrom, turnPoint, verifyParts, withParts, type Goal, type KitId } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { PARTS, partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { rampSpeed } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { defaultRobot, MAX_PARTS, sanitizeRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { SHEETS } from "@/features/quickbrick/shared/lib/stage3d/electronics";
import { readMesh } from "@/features/quickbrick/shared/lib/stage3d/part-meshes";
import { sheetParts } from "@/features/quickbrick/shared/lib/stage3d/solids";
import { verifyForRescue, verifyRobot } from "@/features/quickbrick/shared/lib/robot-core/verify";

const build = (k: KitId, g: Goal) => withParts(defaultRobot(), assemble(KITS[k].plan(g)));
const every = (Object.keys(KITS) as KitId[]).flatMap((k) => (["linha", "resgate"] as Goal[]).map((g) => [k, g] as const));

describe("catálogo", () => {
  it("ids únicos, medidas e pesos positivos", () => {
    expect(new Set(PARTS.map((p) => p.id)).size).toBe(PARTS.length);
    for (const p of PARTS) {
      expect(Math.min(...p.size), p.id).toBeGreaterThan(0);
      expect(p.mass, p.id).toBeGreaterThan(0);
      if (p.wheel) expect(p.size.slice(1), p.id).toEqual([p.wheel.diameter, p.wheel.diameter]);
    }
  });
  it("tem hub, motores, sensores e peças Technic de LEGO", () => {
    const lego = new Set(PARTS.filter((p) => p.system === "lego").map((p) => p.group));
    for (const g of ["controlador", "motor", "roda", "sensor", "atuador", "technic"] as const) expect(lego.has(g), g).toBe(true);
  });
});

describe("desenho das peças", () => {
  const folder = "public/models/pecas";
  const size = (list: THREE.BufferGeometry[]) => {
    const box = new THREE.Box3();
    for (const g of list) box.union(new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute));
    const s = box.getSize(new THREE.Vector3()).multiplyScalar(1000);
    return [s.x, s.z, s.y];
  };
  it("toda peça tem miniatura, e não sobra arquivo de peça que saiu", () => {
    const known = new Set(PARTS.flatMap((p) => [`${p.id}.webp`, ...(p.design ? [`${p.id}.bin.gz`] : [])]));
    expect(readdirSync(folder).filter((f) => !known.has(f))).toEqual([]);
    for (const p of PARTS) expect(existsSync(`${folder}/${p.id}.webp`), p.id).toBe(true);
  });
  it.each(PARTS.filter((p) => p.design).map((p) => [p.id, p] as const))("%s: a malha LEGO tem o tamanho do catálogo", (id, def) => {
    const raw = gunzipSync(readFileSync(`${folder}/${id}.bin.gz`));
    const { parts } = readMesh(new Uint8Array(raw).buffer);
    for (const { geometry: g } of parts) {
      const last = g.attributes.position.count;
      expect(Array.from(g.index!.array).every((i) => i < last)).toBe(true);
    }
    size(parts.map((p) => p.geometry)).forEach((v, i) => expect(Math.abs(v - def.size[i]), `${id} eixo ${i}: ${v}`).toBeLessThan(2.2));
  });
  it.each(PARTS.filter((p) => SHEETS[p.id]).map((p) => [p.id, p] as const))("%s: a ficha cabe na peça, fora conectores e fios", (id, def) => {
    const parts = sheetParts(id, SHEETS[id].pose === "stand" ? def.size[1] : def.size[2]);
    expect(parts.length).toBeGreaterThan(0);
    size(parts.map((p) => p.geometry)).forEach((v, i) => {
      expect(v, `${id} eixo ${i}`).toBeGreaterThan(def.size[i] * 0.7);
      expect(v, `${id} eixo ${i}`).toBeLessThan(def.size[i] + 26);
    });
  });
  it("toda peça de Arduino tem ficha detalhada, menos rodas e garras", () => {
    expect(PARTS.filter((p) => p.system === "arduino" && !SHEETS[p.id] && !p.wheel && !p.gripper).map((p) => p.id)).toEqual([]);
  });
});

describe("montagem automática", () => {
  it.each(every)("%s, %s: sem erro de ligação, com rodas acopladas e dentro das medidas do Resgate", (k, g) => {
    const r = build(k, g);
    expect(verifyParts(r.parts).filter((c) => c.id !== "i2c")).toEqual([]);
    expect(verifyRobot(r)).toEqual([]);
    expect(verifyForRescue(r).filter((c) => c.level !== "ok")).toEqual([]);
    const wheels = r.parts.filter((p) => partDef(p.ref)!.wheel).length;
    expect(driveTrain(placeParts(r.parts)).filter((t) => t.wheel)).toHaveLength(wheels);
    expect(rampSpeed(r)).toBeGreaterThan(0.3);
    expect(r.sensors.some((s) => s.kind === "line")).toBe(true);
    if (g === "resgate") expect(r.gripper).not.toBeNull();
  });
  it("o SPIKE de linha sai do conjunto 45678, menos o segundo sensor de cor", () => {
    const used = new Map<string, number>();
    for (const p of build("spike", "linha").parts) used.set(p.ref, (used.get(p.ref) ?? 0) + 1);
    expect([...used].filter(([ref, n]) => n > (partDef(ref)!.kit ?? 0)).map(([ref]) => ref)).toEqual(["spike-cor"]);
  });
  it("organiza as peças que a pessoa escolheu e avisa quando falta o essencial", () => {
    const loose = ["spike-hub", "spike-motor-m", "spike-motor-m", "lego-roda-56", "lego-roda-56", "spike-cor"].map((ref) => newPart(ref));
    const plan = planFrom(loose)!;
    expect(plan).toMatchObject({ controller: "spike-hub", wheels: 2, sensors: ["spike-cor"] });
    expect(verifyParts(assemble(plan)).filter((c) => c.level === "error")).toEqual([]);
    expect(planFrom(loose.slice(0, 1))).toBeNull();
  });
});

describe("peças", () => {
  it("giram em torno dos três eixos", () => {
    const near = (a: object, b: object) => Object.entries(b).forEach(([k, v]) => expect((a as Record<string, number>)[k]).toBeCloseTo(v));
    near(turnPoint({ yaw: 90, pitch: 0, roll: 0 }, { x: 0, y: 1, z: 0 }), { x: 1, y: 0, z: 0 });
    near(turnPoint({ yaw: 0, pitch: 90, roll: 0 }, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: -1 });
    near(turnPoint({ yaw: 0, pitch: 0, roll: 90 }, { x: 1, y: 0, z: 0 }), { x: 0, y: 0, z: -1 });
    expect(partBox(partDef("lego-viga-9")!, { yaw: 90, pitch: 0, roll: 0 })).toEqual([72, 8, 8]);
    expect(partBox(partDef("lego-viga-9")!, { yaw: 0, pitch: 90, roll: 0 })).toEqual([8, 8, 72]);
  });
  it("encaixar apoia a peça no que está embaixo", () => {
    const hub = newPart("spike-hub");
    expect(dropPart([hub], newPart("lego-viga-5")).z).toBe(32);
    expect(dropPart([hub], newPart("lego-viga-5", { x: 200, z: 50 })).z).toBe(0);
  });
  it("acusa sistema trocado, falta de ponte H, de bateria e de portas", () => {
    const ids = (...refs: string[]) => verifyParts(refs.map((ref, i) => newPart(ref, { x: i * 80 }))).map((c) => c.id.split("-p-")[0]);
    expect(ids("arduino-uno", "spike-cor")).toContain("bus");
    expect(ids("arduino-uno", "tt-motor", "roda-tt")).toEqual(expect.arrayContaining(["driver", "power"]));
    expect(ids("spike-hub", ...Array<string>(7).fill("spike-cor"))).toContain("ports");
  });
  it("arquivo: peça desconhecida sai, o resto é limitado, e o robô antigo continua abrindo", () => {
    const raw = JSON.parse(JSON.stringify(build("spike", "linha")));
    expect(sanitizeRobot(raw)!.parts).toEqual(raw.parts);
    raw.parts = [...Array.from({ length: 400 }, () => ({ ref: "lego-pino", id: "x", x: 1e9, yaw: 725, color: "url(x)" })), { ref: "__proto__" }];
    const r = sanitizeRobot(raw)!;
    expect(r.parts).toHaveLength(MAX_PARTS);
    expect(new Set(r.parts.map((p) => p.id)).size).toBe(MAX_PARTS);
    expect(r.parts[0]).toMatchObject({ x: 600, yaw: 5, color: null });
    const { parts: _p, mass: _m, ...old } = defaultRobot();
    expect(sanitizeRobot(old)).toMatchObject({ parts: [], mass: 900 });
  });
});

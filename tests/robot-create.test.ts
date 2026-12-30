import { readFileSync } from "node:fs";
import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { assemble, KITS, newPart, placeParts, verifyParts, withParts } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { CUSTOM_KINDS, customDef, customRef, readCustom } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { defaultRobot, MAX_PARTS, sanitizeRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { importLdraw, turnRobot } from "@/features/quickbrick/shared/lib/robot-core/studio-import";
import { autoWire, checkWiring, setWire, wireOf } from "@/features/quickbrick/shared/lib/robot-core/wiring";
import { customSolids, printables } from "@/features/quickbrick/shared/lib/stage3d/custom-parts";
import { modelXml, to3mf, toStl, triangles } from "@/features/quickbrick/shared/lib/stage3d/print-files";
import { buildRobot } from "@/features/quickbrick/shared/lib/stage3d/robot";
import { wireRuns } from "@/features/quickbrick/shared/lib/stage3d/wires";

const refs = CUSTOM_KINDS.flatMap((k) => {
  const pick = (f: (x: (typeof k.fields)[number]) => number) => customRef(k.id, Object.fromEntries(k.fields.map((x) => [x.key, f(x)])));
  return [pick((x) => x.value), pick((x) => x.min), pick((x) => x.max), pick((x) => (x.options ? x.options.length : (x.min + x.max) / 2))];
});

/** toda aresta aparece uma vez em cada sentido: sólido fechado, com a face para fora */
function closed(g: THREE.BufferGeometry) {
  const edges = new Map<string, number>();
  let volume = 0;
  for (const t of triangles([g])) {
    const k = t.map((p) => p.map((v) => v.toFixed(3)).join());
    if (new Set(k).size < 3) continue;
    [0, 1, 2].forEach((i) => {
      const [a, b] = [k[i], k[(i + 1) % 3]];
      edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1);
    });
    const [a, b, c] = t;
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  const open = [...edges].filter(([e, n]) => edges.get(e.split("|").reverse().join("|")) !== n);
  return { open: open.length, volume };
}

describe("peças próprias", () => {
  it("a referência guarda as medidas, limita e recusa o que não conhece", () => {
    const ref = customRef("chapa", { w: 9999, l: 80, t: 3, r: 4, f: 2 });
    expect(readCustom(ref)!.values).toMatchObject({ w: 300, l: 80 });
    expect(customRef("chapa", readCustom(ref)!.values)).toBe(ref);
    for (const bad of ["meu:nada:w=1", "meu:chapa:w=<b>", "chapa", "meu:__proto__:a=1"]) expect(customDef(bad), bad).toBeUndefined();
    expect(partDef(ref)!.size).toEqual([300, 80, 3]);
  });
  it("vão no arquivo do robô", () => {
    const r = withParts(defaultRobot(), [newPart(customRef("viga", { n: 7, t: 8 }))]);
    expect(sanitizeRobot(JSON.parse(JSON.stringify(r)))!.parts).toEqual(r.parts);
  });
  it.each(refs)("%s: sólidos fechados, do tamanho da peça", (ref) => {
    const def = customDef(ref)!;
    for (const item of printables(ref)) {
      expect(item.solids.length, item.name).toBeGreaterThan(0);
      for (const g of item.solids) {
        const c = closed(g);
        expect(c.open, item.name).toBe(0);
        expect(c.volume, item.name).toBeGreaterThan(0);
      }
      expect(triangles(item.solids).flat().reduce((n, p) => Math.min(n, p[2]), 9)).toBeCloseTo(0);
    }
    const solids = customSolids(ref);
    if (!solids.length) return expect(def.gripper).toBeDefined();
    const pts = solids.flatMap((g) => triangles([g]).flat().map((p) => p));
    [0, 1].forEach((i) => {
      const [lo, hi] = pts.reduce(([a, b], p) => [Math.min(a, p[i]), Math.max(b, p[i])], [Infinity, -Infinity]);
      expect(Math.abs(hi - lo - def.size[i]), `eixo ${i}`).toBeLessThan(0.8);
    });
  });
  it("STL e 3MF saem completos", async () => {
    const items = printables(customRef("garra", {}));
    expect(items.map((i) => i.name)).toEqual(["Dedo esquerdo", "Dedo direito", "Base"]);
    const stl = toStl(items[0].solids);
    expect(stl.byteLength).toBe(84 + new DataView(stl).getUint32(80, true) * 50);
    const xml = modelXml(items);
    expect(xml.match(/<object /g)).toHaveLength(3);
    expect(xml).not.toMatch(/NaN|undefined/);
    expect((await to3mf(items)).size).toBeGreaterThan(1000);
  });
});

describe("arquivo do Studio", () => {
  const fixture = JSON.parse(readFileSync("tests/fixtures/studio-boxes.json", "utf8")) as { ldr: string; boxes: { id: string; low: number[]; high: number[] }[] };
  it("cada peça cai na mesma caixa que o desenho LDraw original", () => {
    const { parts, missing } = importLdraw(fixture.ldr)!;
    expect(missing).toEqual([]);
    expect(parts).toHaveLength(fixture.boxes.length);
    const placed = placeParts(parts);
    // o robô é girado e centralizado: compara as distâncias entre as peças e o tamanho de cada uma
    const mine = (id: string) => placed.find((p) => p.part.ref === id)!;
    const theirs = (b: (typeof fixture.boxes)[number]) => b.low.map((v, i) => (v + b.high[i]) / 2);
    for (const a of fixture.boxes) {
      const size = a.high.map((v, i) => v - a.low[i]);
      const box = mine(a.id).box;
      expect(Math.abs(box[2] - size[2]), `${a.id} altura`).toBeLessThan(2.6);
      expect(Math.abs(box[0] + box[1] - size[0] - size[1]), `${a.id} base`).toBeLessThan(5);
      for (const b of fixture.boxes) {
        const d = Math.hypot(...theirs(a).map((v, i) => v - theirs(b)[i]));
        const [p, q] = [mine(a.id).center, mine(b.id).center];
        expect(Math.abs(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) - d), `${a.id} a ${b.id}`).toBeLessThan(1.5);
      }
    }
  });
  it("segue submodelos, cores e números equivalentes, e conta o que falta", () => {
    const r = importLdraw(["0 FILE robo.ldr", "1 4 0 0 0 1 0 0 0 1 0 0 0 1 braço 1.ldr", "1 16 0 -40 0 1 0 0 0 1 0 0 0 1 99999.dat", "0 FILE braço 1.ldr", "1 16 0 0 0 1 0 0 0 1 0 0 0 1 32316.dat", "1 0 20 0 0 1 0 0 0 1 0 0 0 1 61332.dat"].join("\r\n"))!;
    expect(r.parts.map((p) => [p.ref, p.color])).toEqual(expect.arrayContaining([["lego-viga-5", "#c91a09"], ["lego-pino", null]]));
    expect(r.missing).toEqual([{ design: "99999", n: 1 }]);
  });
  it("submodelo que se chama e texto sem peça não travam", () => {
    expect(importLdraw("0 FILE a.ldr\n1 16 0 0 0 1 0 0 0 1 0 0 0 1 a.ldr")).toBeNull();
    expect(importLdraw("oi")).toBeNull();
  });
  it("arquivo enorme perde os pinos primeiro", () => {
    const line = (f: string, i: number) => `1 0 ${i * 20} 0 0 1 0 0 0 1 0 0 0 1 ${f}.dat`;
    const r = importLdraw([...Array.from({ length: 500 }, (_, i) => line("2780", i)), ...Array.from({ length: 30 }, (_, i) => line("32316", i))].join("\n"))!;
    expect(r.parts).toHaveLength(MAX_PARTS);
    expect(r.parts.filter((p) => p.ref === "lego-viga-5")).toHaveLength(30);
    expect(r.dropped).toBe(130);
  });
  it("quatro quartos de volta devolvem o robô", () => {
    const parts = assemble(KITS.spike.plan("linha"));
    let now = parts;
    for (let i = 0; i < 4; i++) now = turnRobot(now);
    now.forEach((p, i) => expect(Math.hypot(p.x - parts[i].x, p.y - parts[i].y)).toBeLessThan(0.3));
  });
});

describe("garras e fios em 3D", () => {
  const grips = ["garra-servo", "garra-concha", "garra-paralela", "cacamba-servo", "coletor-rolo", "pa-servo", "garra-lego", "garra-lego-paralela", "cacamba-lego", customRef("garra", { m: 2 }), customRef("pa", { c: 3 })];
  it.each(grips)("%s: desenha, abre e fecha", (ref) => {
    const r = withParts(defaultRobot(), [newPart(ref, { y: 60, z: 40 })]);
    expect(r.gripper).toMatchObject({ reach: partDef(ref)!.gripper!.reach });
    const rig = buildRobot(r);
    expect(rig.arm).toBeDefined();
    for (const v of [0, 0.5, 1]) rig.grip?.(v, 100);
    rig.root.traverse((o) => o.position.toArray().forEach((v) => expect(Number.isFinite(v)).toBe(true)));
  });
  it.each([["arduino", "linha"], ["arduino", "resgate"], ["forte", "resgate"], ["spike", "resgate"], ["ev3", "resgate"]] as const)("%s, %s: todo fio sai e chega dentro das peças certas", (k, g) => {
    const r = autoWire(withParts(defaultRobot(), assemble(KITS[k].plan(g))));
    const runs = wireRuns(r);
    expect(runs.length).toBeGreaterThanOrEqual(r.wiring.length);
    const boxes = placeParts(r.parts);
    // a bateria e o servo têm um pedaço de cabo para fora do corpo
    const near = (v: THREE.Vector3) => boxes.some((p) => [v.x - p.center.x, v.y - p.center.y, v.z - p.center.z].every((d, i) => Math.abs(d) < p.box[i] / 2 + (p.def.battery ? 26 : 10)));
    for (const w of runs) {
      expect(near(w.a.at), `saída de ${w.part}`).toBe(true);
      expect(near(w.b.at), `chegada de ${w.part}`).toBe(true);
    }
  });
});

describe("duas placas e expansores", () => {
  it("dois hubs somam as portas, e o que não cabe no primeiro vai para o segundo", () => {
    const parts = [newPart("spike-hub"), newPart("spike-hub", { x: 80 }), ...Array.from({ length: 8 }, (_, i) => newPart("spike-cor", { x: i * 30, y: 90 }))];
    const r = autoWire(withParts(defaultRobot(), parts));
    expect(verifyParts(parts).some((c) => c.id === "ports")).toBe(false);
    expect(checkWiring(r).filter((c) => c.level === "error")).toEqual([]);
    expect(r.wiring.filter((w) => w.to.startsWith("2:"))).toHaveLength(2);
  });
  it("com PCA9685 os servos saem dos pinos; com TCA9548A dois sensores de cor deixam de brigar", () => {
    const base = withParts(defaultRobot(), assemble(KITS.forte.plan("resgate")));
    const r = autoWire(withParts(base, [...base.parts, newPart("pca9685"), newPart("tca9548a")]));
    const claw = r.parts.find((p) => partDef(p.ref)!.gripper)!.id;
    expect(wireOf(r, claw, "ABRIR")).toMatch(/\/S0$/);
    const colors = r.parts.filter((p) => p.ref === "tcs34725").map((p) => wireOf(r, p.id, "SDA"));
    expect(new Set(colors).size).toBe(2);
    expect(checkWiring(r).filter((c) => c.id.startsWith("i2c"))).toEqual([]);
    expect(checkWiring(setWire(r, claw, "ERGUER", wireOf(r, claw, "ABRIR"))).some((c) => c.id.startsWith("twice"))).toBe(true);
  });
  it("câmera pede o Raspberry Pi", () => {
    const ids = (...list: string[]) => verifyParts(list.map((x, i) => newPart(x, { x: i * 100 }))).map((c) => c.id);
    expect(ids("arduino-uno", "camera-pi")).toContain("camera");
    expect(ids("arduino-uno", "raspberry-pi-4", "camera-pi")).not.toContain("camera");
    expect(ids("raspberry-pi-4")).toContain("pi-power");
    expect(ids("raspberry-pi-4", "power-bank")).not.toContain("pi-power");
  });
});

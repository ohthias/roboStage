import { mkdirSync, writeFileSync } from "node:fs";
import JSZip from "jszip";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { assemble, KITS, newPart, placeParts, withParts } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { customRef } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { defaultRobot, newGripper } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { autoWire } from "@/features/quickbrick/shared/lib/robot-core/wiring";
import { drawing, nest, svgPath, toDxf, toSvg } from "@/features/quickbrick/shared/lib/stage3d/cut-files";
import { plateFlat, plateMounts } from "@/features/quickbrick/shared/lib/stage3d/flat";
import { triangles } from "@/features/quickbrick/shared/lib/stage3d/print-files";
import { buildRobot } from "@/features/quickbrick/shared/lib/stage3d/robot";
import { cutSheets, piecesZip, robotPieces, toObj, worldMeshes } from "@/features/quickbrick/shared/lib/stage3d/robot-files";
import { circle, holeOf, rect, slot } from "@/features/quickbrick/shared/lib/stage3d/shapes";
import { wirePaths } from "@/features/quickbrick/shared/lib/stage3d/wires";
import { ROBOT_TEMPLATES } from "@/features/quickbrick/shared/lib/robot-core/templates";

/** com ROBO_OUT, os arquivos vão para uma pasta, para abrir em outro programa */
const OUT = process.env.ROBO_OUT;
const kit = (k: keyof typeof KITS, g: "linha" | "resgate") => autoWire(withParts({ ...defaultRobot(), name: `${k} ${g}` }, assemble(KITS[k].plan(g))));
const area = (s: THREE.Shape) => Math.abs(THREE.ShapeUtils.area(s.getPoints(64))) - s.holes.reduce((n, h) => n + Math.abs(THREE.ShapeUtils.area(h.getPoints(64))), 0);
const volume = (solids: THREE.BufferGeometry[]) => triangles(solids).reduce((n, [a, b, c]) => n + (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);

describe("furos das chapas", () => {
  it("a chapa recebe os furos do Arduino e dos espaçadores, no lugar exato", () => {
    const parts = [newPart("chapa-100x150", { id: "c", z: 20 }), newPart("arduino-uno", { x: 3, y: 10, z: 23 }), newPart("espacador-15", { x: 40, y: -60, z: 23 }), newPart("espacador-10", { x: 40, y: -60, z: 10 })];
    const mounts = plateMounts(parts).get("c")!;
    expect(mounts.filter((m) => m.kind === "board")).toHaveLength(4);
    expect(mounts.filter((m) => m.kind === "post").map((m) => m.face).sort()).toEqual([-1, 1]);
    const { shape } = plateFlat(partDef("chapa-100x150")!, mounts);
    const holes = shape.holes.map((h) => holeOf(h)!);
    // furos do Uno na ficha da Arduino, da borda do USB: (13,97; 2,54), (15,24; 50,8), (66,04; 7,62), (66,04; 35,56)
    for (const [x, y] of [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56]]) {
      const [px, py] = [3 - (y - 26.67), 10 + (x - 34.3)];
      expect(Math.min(...holes.map((h) => Math.hypot(h.x - px, h.y - py))), `${x}, ${y}`).toBeLessThan(0.05);
    }
    expect(holes.filter((h) => Math.hypot(h.x - 40, h.y + 60) < 0.1)).toHaveLength(1);
    // nenhum furo encosta em outro nem na borda
    holes.forEach((a, i) => {
      expect(Math.abs(a.x) + a.d / 2).toBeLessThan(49);
      expect(Math.abs(a.y) + a.d / 2).toBeLessThan(74);
      holes.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.d + b.d) / 2 + 0.3));
    });
  });
  it("girar o robô inteiro não muda os furos", () => {
    const at = (yaw: number) => {
      const c = Math.round(Math.cos((yaw * Math.PI) / 180));
      const s = Math.round(Math.sin((yaw * Math.PI) / 180));
      const p = (ref: string, x: number, y: number, z: number, id = ref) => newPart(ref, { id, x: x * c + y * s, y: y * c - x * s, z, yaw });
      return plateMounts([p("chapa-120x180", 0, 0, 0, "c"), p("l298n", 10, 40, 3), p("raspberry-pi-4", -10, -30, 10)]).get("c")!.map((m) => [m.x, m.y, m.d]);
    };
    expect(at(0)).toHaveLength(8);
    at(90).forEach((m, i) => m.forEach((v, k) => expect(v).toBeCloseTo(at(0)[i][k], 1)));
  });
  it("peça longe ou fora da chapa não fura nada", () => {
    expect(plateMounts([newPart("chapa-80x120", { id: "c" }), newPart("arduino-uno", { z: 60 }), newPart("l298n", { x: 200, z: 3 })]).get("c")).toEqual([]);
  });
});

describe("arquivo de corte", () => {
  it("círculos e arcos de verdade, contornos fechados", () => {
    const s = rect(60, 40, 0, 0, 8);
    s.holes.push(circle(10, 5, 3.2), slot(20, 6, -8, -8));
    const d = drawing(s, "Peça nº 1 × ação");
    expect(d.box).toEqual({ x: -30, y: -20, w: 60, h: 40 });
    const dxf = toDxf([d]);
    expect(dxf.match(/^CIRCLE\r$/gm)).toHaveLength(1);
    expect(dxf.match(/^ARC\r$/gm)).toHaveLength(6);
    expect(dxf.match(/^LINE\r$/gm)).toHaveLength(6);
    expect(dxf).toMatch(/^[\x00-\x7f]*$/);
    for (const c of d.contours) if (!("circle" in c)) c.segs.forEach((g, i) => expect(Math.hypot(...g.b.map((v, k) => v - c.segs[(i + 1) % c.segs.length].a[k]))).toBeLessThan(1e-3));
    const svg = toSvg([d]);
    expect(svg).toContain('width="62mm" height="42mm"');
    expect(svg).not.toMatch(/NaN|undefined/);
    expect(toDxf([d], { marks: false })).not.toContain("TEXT");
  });
  it("a folha não sobrepõe peças, separa espessuras e avisa o que não cabe", () => {
    const p = (w: number, l: number, t: number, n: number, name: string) => ({ drawing: drawing(rect(w, l), name), t, n });
    const { sheets, tooBig } = nest([p(100, 150, 3, 5, "a"), p(40, 40, 3, 6, "b"), p(50, 60, 4, 1, "c"), p(700, 50, 3, 1, "d")], 600, 400);
    expect(tooBig).toEqual(["d"]);
    expect(new Set(sheets.map((s) => s.t))).toEqual(new Set([3, 4]));
    expect(sheets.flatMap((s) => s.items)).toHaveLength(12);
    for (const { items } of sheets)
      items.forEach(({ box: a }, i) => {
        expect(a.x >= 4.99 && a.y >= 4.99 && a.x + a.w <= 595.01 && a.y + a.h <= 395.01).toBe(true);
        items.slice(i + 1).forEach(({ box: b }) => expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true));
      });
  });
});

describe("partes do robô", () => {
  const measured = (shape: "plates" | "round" | "box") => ({ ...defaultRobot(), name: `por medidas ${shape}`, chassis: { ...defaultRobot().chassis, shape }, gripper: newGripper({ kind: "claw", style: "parallel" }) });
  const own = withParts({ ...defaultRobot(), name: "peças próprias" }, [newPart(customRef("base", {})), newPart(customRef("base", {}), { z: 40 }), newPart(customRef("disco", { d: 120 }), { z: 80 }), newPart(customRef("engrenagem", { z: 40, w: 5 })), newPart(customRef("servo", {})), newPart(customRef("metal", { m: 2 })), newPart("coletor-rolo"), newPart("cacamba-servo"), newPart("garra-lego")]);
  it.each([kit("arduino", "linha"), kit("arduino", "resgate"), kit("forte", "resgate"), measured("plates"), measured("round"), measured("box"), own, ...ROBOT_TEMPLATES.map((t) => t.build())])("$name", async (r) => {
    const list = robotPieces(r);
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(list.map((p) => p.name)).size).toBe(list.length);
    for (const p of list) {
      const solids = p.solids();
      expect(volume(solids), p.name).toBeGreaterThan(0);
      expect(Math.min(...triangles(solids).flat().map((v) => v[2]))).toBeCloseTo(0);
      if (p.flat) {
        // malha fechada: cada aresta é percorrida uma vez em cada sentido
        const edges = new Map<string, number>();
        const key = (v: readonly number[]) => v.map((n) => Math.round(n * 1e3)).join();
        for (const t of triangles(solids)) t.forEach((v, i) => {
          const [a, b] = [key(v), key(t[(i + 1) % 3])];
          if (a !== b) edges.set(a < b ? `${a}|${b}` : `${b}|${a}`, (edges.get(a < b ? `${a}|${b}` : `${b}|${a}`) ?? 0) + (a < b ? 1 : -1));
        });
        expect([...edges].filter(([, n]) => n !== 0), p.name).toEqual([]);
      }
      if (p.flat) expect(p.flat.drawing.contours.map(svgPath).join("")).not.toMatch(/NaN|undefined/);
    }
    const blob = await piecesZip(r, list, { w: 600, h: 400 });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const zip = await JSZip.loadAsync(bytes);
    const names = Object.keys(zip.files);
    for (const p of list) expect(names.filter((n) => n.startsWith("impressao-3d/") && n.endsWith(".stl")).length, p.name).toBe(list.length);
    expect(names).toContain("LEIA-ME.txt");
    if (OUT) {
      mkdirSync(OUT, { recursive: true });
      writeFileSync(`${OUT}/${r.name}.zip`, bytes);
    }
  });
  it("as duas chapas do kit saem com furos diferentes, e bases iguais viram uma linha só", () => {
    const plates = robotPieces(kit("arduino", "linha")).filter((p) => p.name.startsWith("Chapa"));
    expect(plates.map((p) => p.n)).toEqual([1, 1]);
    expect(robotPieces(own).find((p) => p.name.startsWith("Base 140"))!.n).toBe(2);
    expect(robotPieces(measured("plates"))[0]).toMatchObject({ name: "Base do robô", n: 2 });
    expect(cutSheets(robotPieces(own), 300, 200).sheets.length).toBeGreaterThan(1);
  });
  it("o STL da base tem o volume do desenho", () => {
    for (const p of robotPieces(own).filter((x) => x.flat && x.name.startsWith("Base 140"))) {
      const { shape, t } = plateFlat(partDef(customRef("base", {}))!);
      expect(volume(p.solids()) / (area(shape) * t)).toBeCloseTo(1, 1);
    }
  });
  it("robô de LEGO não tem o que cortar", () => {
    expect(robotPieces(kit("spike", "resgate"))).toEqual([]);
  });
});

describe("robô inteiro", () => {
  it("OBJ com uma cor por parte, em mm e com z para cima", () => {
    const r = kit("arduino", "linha");
    const meshes = worldMeshes(buildRobot(r, { wires: true }).root);
    const box = new THREE.Box3();
    meshes.forEach((m) => box.expandByObject(new THREE.Mesh(m.geometry)));
    const top = Math.max(...placeParts(r.parts).map((p) => p.center.z + p.box[2] / 2));
    expect(box.min.z).toBeGreaterThan(-3);
    expect(box.max.z).toBeGreaterThan(top - 1);
    expect(box.max.z).toBeLessThan(top + 60);
    const { obj, mtl } = toObj(meshes, r.name);
    expect(obj).not.toMatch(/NaN|undefined/);
    const used = new Set(obj.match(/^usemtl .+$/gm)!.map((l) => l.slice(7)));
    for (const m of used) expect(mtl).toContain(`newmtl ${m}\n`);
    if (OUT) writeFileSync(`${OUT}/robo.obj`, obj);
  });
});

describe("caminho dos fios", () => {
  it.each([["arduino", "linha"], ["arduino", "resgate"], ["forte", "linha"], ["forte", "resgate"]] as const)("%s, %s: nenhum fio atravessa uma chapa", (k, g) => {
    const r = kit(k, g);
    const plates = placeParts(r.parts).filter((p) => p.def.look === "plate");
    for (const { paths } of wirePaths(r))
      for (const { curve, run } of paths)
        for (const v of curve.getPoints(120)) {
          const hit = plates.find((p) => Math.abs(v.z - p.center.z) < 1.2 && Math.abs(v.x - p.center.x) < p.box[0] / 2 - 1 && Math.abs(v.y - p.center.y) < p.box[1] / 2 - 1);
          expect(hit && `${run.part} em ${v.toArray().map(Math.round)}`).toBeUndefined();
        }
  });
});

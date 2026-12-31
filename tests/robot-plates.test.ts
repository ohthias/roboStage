import { describe, expect, it } from "vitest";
import { newPart, placeParts, verifyParts, withParts } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { customRef } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { addFloor, applyPlate, blankPlate, cableSlots, checkPlate, clearWheels, feetOf, fitOutline, insetOf, lighten, notch, OUTLINES, plateBox, platesOf, plateRef, postStack, readPlate, toDesign, validOutline } from "@/features/quickbrick/shared/lib/robot-core/plate";
import { defaultRobot, MAX_PARTS, sanitizeRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { ROBOT_TEMPLATES } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { checkWiring, sketch } from "@/features/quickbrick/shared/lib/robot-core/wiring";
import { compile } from "@/features/leagues/obr/simulador/lib/lang/compiler";
import { drawing } from "@/features/quickbrick/shared/lib/stage3d/cut-files";
import { isPlate, plateFlat, plateMounts } from "@/features/quickbrick/shared/lib/stage3d/flat";
import { triangles } from "@/features/quickbrick/shared/lib/stage3d/print-files";
import { robotPieces } from "@/features/quickbrick/shared/lib/stage3d/robot-files";
import { holeOf } from "@/features/quickbrick/shared/lib/stage3d/shapes";
import { wirePaths } from "@/features/quickbrick/shared/lib/stage3d/wires";

describe("chapa livre", () => {
  it("a referência guarda o desenho e recusa o que não é chapa", () => {
    const d = { ...blankPlate(120, 160, "escudo"), holes: [{ x: 10.5, y: -3, d: 3.2 }], slots: [{ x: 0, y: 40, w: 26, l: 8, cable: true }] };
    expect(readPlate(plateRef(d))).toEqual(d);
    const r = withParts(defaultRobot(), [newPart(plateRef(d))]);
    expect(sanitizeRobot(JSON.parse(JSON.stringify(r)))!.parts).toEqual(r.parts);
    for (const bad of ["meu:placa:", "meu:placa:t=3;g=1;p=0,0,0_1,1,0", "meu:placa:t=3;p=-50,-50,0_50,50,0_50,-50,0_-50,50,0", `meu:placa:p=${"1,1,1_".repeat(900)}`, "meu:placa:<b>"]) expect(partDef(bad), bad.slice(0, 40)).toBeUndefined();
  });
  it.each(OUTLINES.map((o) => o.id))("contorno %s: fecha, tem o tamanho pedido e é igual dos dois lados", (id) => {
    const d = blankPlate(110, 160, id);
    expect(validOutline(d.points)).toBe(true);
    expect(partDef(plateRef(d))!.size).toEqual([110, 160, 3]);
    for (const p of d.points) expect(d.points.some((q) => q.x === -p.x && q.y === p.y)).toBe(true);
    const { shape } = plateFlat(partDef(plateRef(d))!);
    const box = drawing(shape).box;
    expect([box.w, box.h].map(Math.round)).toEqual([110, 160]);
  });
  it("qualquer chapa vira livre sem mudar de tamanho; o resto não vira", () => {
    for (const ref of ["chapa-100x150", "chapa-redonda-150", customRef("chapa", {}), customRef("base", {}), customRef("disco", {})]) {
      const next = partDef(plateRef(toDesign(ref)!))!;
      partDef(ref)!.size.forEach((v, i) => expect(Math.abs(next.size[i] - v), ref).toBeLessThan(1.5));
    }
    expect(toDesign("arduino-uno")).toBeNull();
    expect(toDesign(customRef("viga", {}))).toBeNull();
  });
  it("puxar um canto não move o resto da chapa no robô, nem com ela girada", () => {
    for (const yaw of [0, 90]) {
      const part = newPart(plateRef(blankPlate(100, 100)), { x: 7, y: -4, yaw });
      const d = toDesign(part.ref)!;
      d.holes = [{ x: 20, y: 10, d: 4 }];
      const at = (p: typeof part) => {
        const [q] = placeParts([p]);
        const h = readPlate(p.ref)!.holes[0];
        const [c, s] = [Math.round(Math.cos((yaw * Math.PI) / 180)), Math.round(Math.sin((yaw * Math.PI) / 180))];
        return [q.center.x + h.x * c + h.y * s, q.center.y + h.y * c - h.x * s];
      };
      const before = at(applyPlate(part, d));
      const wide = { ...d, points: d.points.map((p) => (p.x > 0 ? { ...p, x: p.x + 30 } : p)) };
      at(applyPlate(part, wide)).forEach((v, i) => expect(v).toBeCloseTo(before[i], 1));
    }
  });
});

describe("ferramentas da chapa", () => {
  const parts = [newPart(plateRef(blankPlate(160, 180)), { id: "c", z: 40 }), newPart("roda-tt", { x: 70, y: 20, z: 10 }), newPart("roda-tt", { x: -70, y: 20, z: 10 }), newPart("arduino-uno", { y: -30, z: 43 }), newPart("l298n", { y: 45, z: 43 })];
  const feet = feetOf(parts, "c");
  const d = readPlate(parts[0].ref)!;
  it("acusa a roda que raspa e abre espaço para ela", () => {
    expect(checkPlate(d, feet).filter((i) => i.fix === "wheels")).toHaveLength(2);
    const next = clearWheels(d, feet);
    expect(checkPlate(next, feet)).toEqual([]);
    for (const f of feet.filter((x) => x.kind === "wheel")) expect(insetOf(next.points, f.x, f.y)).toBeLessThan(0);
    expect(plateBox(next.points)).toEqual(plateBox(d.points));
    expect(clearWheels(next, feet)).toEqual(next);
  });
  it("recorte que não encosta na chapa não muda nada", () => {
    expect(notch(d.points, 1, 200, -10, 10)).toBe(d.points);
    expect(notch(d.points, 1, 40, 300, 320)).toBe(d.points);
  });
  it("o contorno justo abraça tudo o que está preso", () => {
    const next = fitOutline(d, feet);
    for (const f of feet.filter((x) => x.held)) for (const a of [-1, 1]) for (const b of [-1, 1]) expect(insetOf(next.points, f.x + (a * f.w) / 2, f.y + (b * f.l) / 2)).toBeGreaterThan(3);
    expect(plateBox(next.points).w).toBeLessThan(80);
  });
  it("cabos e janelas não tiram furo de peça e deixam nervuras", () => {
    const keep = plateMounts(parts).get("c")!;
    expect(keep).toHaveLength(8);
    const next = lighten(cableSlots(d, feet, keep), feet, keep);
    expect(next.slots.filter((s) => s.cable).length).toBeGreaterThan(0);
    expect(next.slots.filter((s) => !s.cable).length).toBeGreaterThan(1);
    expect(checkPlate(next, []).filter((i) => i.level === "error" || i.id !== "big")).toEqual([]);
    expect(partDef(plateRef(next))!.mass).toBeLessThan(partDef(plateRef(d))!.mass * 0.85);
    const moved = parts.map((p) => (p.id === "c" ? applyPlate(p, next) : p));
    const holes = plateFlat(partDef(moved[0].ref)!, plateMounts(moved).get("c")).shape.holes.flatMap((h) => holeOf(h) ?? []);
    for (const k of keep) expect(holes.some((h) => Math.hypot(h.x - k.x, h.y - k.y) < 0.2 && h.d === k.d)).toBe(true);
  });
  it("novo andar passa por cima das peças, apoiado em quatro cantos", () => {
    const next = addFloor(parts, "c")!;
    const [low, high] = platesOf(next.parts);
    expect(high.part.id).toBe(next.id);
    const posts = next.parts.filter((p) => p.ref.startsWith("espacador"));
    expect(new Set(posts.map((p) => `${p.x}|${p.y}`)).size).toBe(4);
    const tallest = Math.max(...placeParts(parts).filter((p) => p.def.group === "controlador").map((p) => p.part.z + p.box[2]));
    expect(high.part.z).toBeGreaterThan(tallest);
    expect(verifyParts(next.parts).filter((c) => c.id.startsWith("hit") || c.id.startsWith("float"))).toEqual([]);
    for (const p of [low, high]) expect(plateMounts(next.parts).get(p.part.id)!.filter((m) => m.kind === "post")).toHaveLength(4);
    // um andar entre os dois: o de cima sobe
    const again = addFloor(next.parts, "c", 30)!;
    expect(platesOf(again.parts)).toHaveLength(3);
    expect(new Set(platesOf(again.parts).map((p) => Math.round(p.part.z))).size).toBe(3);
    expect(addFloor(Array.from({ length: MAX_PARTS }, (_, i) => (i ? newPart("lego-pino") : parts[0])), "c")).toBeNull();
  });
  it("a coluna de espaçadores soma a altura", () => {
    for (const h of [15, 35, 55, 80]) expect(postStack(h).reduce((a, b) => a + b, 0)).toBe(h);
  });
});

describe("chave geral na chapa", () => {
  it("abre a janela dela, e avisa quando cai em cima de outra abertura", () => {
    const make = (slots: Parameters<typeof plateRef>[0]["slots"]) => {
      const d = { ...blankPlate(), grid: 0 as const, slots };
      const parts = [newPart(plateRef(d), { id: "c", z: 40 }), newPart("chave-geral", { x: 20, y: 10, z: 43 - 19 })];
      const mounts = plateMounts(parts).get("c")!;
      return { mounts, issues: checkPlate(d, feetOf(parts, "c"), mounts), holes: plateFlat(partDef(plateRef(d))!, mounts).shape.holes.length };
    };
    expect(make([]).mounts).toMatchObject([{ kind: "panel", w: 13.4, l: 19.4 }]);
    expect(make([])).toMatchObject({ issues: [], holes: 1 });
    const bad = make([{ x: 10, y: 10, w: 20, l: 20, cable: false }]);
    expect(bad.issues.map((i) => i.level)).toEqual(["error"]);
    expect(bad.holes).toBe(1);
  });
});

describe("robôs base", () => {
  it.each(ROBOT_TEMPLATES.map((t) => t.id))("%s: montagem certa, chapas prontas para cortar, todos os furos no lugar", (id) => {
    const r = ROBOT_TEMPLATES.find((t) => t.id === id)!.build();
    expect(verifyParts(r.parts).filter((c) => !c.id.startsWith("i2c"))).toEqual([]);
    expect(checkWiring(r).filter((c) => c.level === "error")).toEqual([]);
    expect(r.parts.filter((p) => !partDef(p.ref)).map((p) => p.ref)).toEqual([]);
    expect(r.parts.every((p, i) => p.id === `p-${i + 1}`)).toBe(true);
    const mounts = plateMounts(r.parts);
    for (const p of platesOf(r.parts)) {
      expect(checkPlate(readPlate(p.part.ref)!, feetOf(r.parts, p.part.id), plateMounts(r.parts).get(p.part.id)), p.part.name).toEqual([]);
      const holes = plateFlat(p.def, mounts.get(p.part.id)).shape.holes.flatMap((h) => holeOf(h) ?? []);
      // cada parafuso tem o seu furo; dois no mesmo ponto dividem um
      for (const m of mounts.get(p.part.id)!.filter((x) => x.kind !== "panel")) expect(holes.some((h) => Math.hypot(h.x - m.x, h.y - m.y) < 0.6), `${p.part.name}: ${JSON.stringify(m)}`).toBe(true);
    }
    for (const x of robotPieces(r)) expect(triangles(x.solids()).length, x.name).toBeGreaterThan(10);
  });
  it.each(ROBOT_TEMPLATES.map((t) => t.id))("%s: fio só cruza chapa por rasgo de cabo", (id) => {
    const r = ROBOT_TEMPLATES.find((t) => t.id === id)!.build();
    const plates = placeParts(r.parts).filter((p) => isPlate(p.def));
    for (const { paths } of wirePaths(r))
      for (const { curve, run } of paths)
        for (const v of curve.getPoints(160)) {
          const p = plates.find((q) => Math.abs(v.z - q.center.z) < 1.2);
          const d = p && readPlate(p.part.ref)!;
          if (!p || !d || insetOf(d.points, v.x - p.center.x, v.y - p.center.y) < 1) continue;
          const inSlot = d.slots.some((s) => Math.abs(v.x - p.center.x - s.x) < s.w / 2 && Math.abs(v.y - p.center.y - s.y) < s.l / 2);
          expect(inSlot, `${run.part} → ${run.to} em ${v.toArray().map(Math.round)}`).toBe(true);
        }
  });
  it("o programa com os pinos do seguidor compila", () => {
    const code = compile(sketch(ROBOT_TEMPLATES[0].build())!);
    expect(code.ok ? [] : code.errors).toEqual([]);
  });
});

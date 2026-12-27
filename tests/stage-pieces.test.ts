import { describe, expect, it } from "vitest";
import { buildPiece, cutList, isoView, partFaces, topView } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { OBJECT_LIBRARY, isZone } from "@/features/quickbrick/shared/lib/stage-core/library";
import { objectFromTemplate } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { buildObject } from "@/features/quickbrick/shared/lib/stage3d/procedural";
import * as THREE from "three";
import { STAGE_PRESETS, refitStage } from "@/features/quickbrick/shared/lib/stage-core/spec";

const make = (key: string, size: Partial<{ w: number; d: number; h: number; thickness: number; scale: number }> = {}) => ({ ...objectFromTemplate(OBJECT_LIBRARY.find((t) => t.key === key)!, { x: 0, y: 0 }), id: `t-${key}`, ...size });
const items = OBJECT_LIBRARY.filter((t) => !isZone(t.kind));
const count = (key: string, name: string, size = {}) => buildPiece(make(key, size)).parts.filter((p) => p.name === name).length;

describe("peças que se ajustam ao tamanho", () => {
  const sizes = [{}, { w: 3000, d: 1500, h: 1800 }, { w: 60, d: 40, h: 30 }, { w: 2500, d: 15, h: 90 }, { w: 90, d: 1400, h: 2200 }, { w: 1, d: 1, h: 1 }];
  it.each(items.map((t) => t.key))("%s cabe na própria medida em qualquer tamanho", (key) => {
    for (const size of sizes) {
      const o = make(key, size);
      const piece = buildPiece(o);
      expect(piece.fit).not.toBe("");
      expect(piece.parts.length).toBeLessThan(1500);
      const pts = piece.parts.flatMap((p) => partFaces(p, true).flat());
      for (const p of pts) expect(p.every(Number.isFinite), key).toBe(true);
      const over = Math.max(...pts.map((p) => Math.max(Math.abs(p[0]) - o.w / 2, Math.abs(p[1]) - o.d / 2, -p[2], p[2] - o.h)));
      expect(over, `${key} ${JSON.stringify(size)}`).toBeLessThan(2);
      expect(Math.max(...pts.map((p) => p[2])), `altura de ${key} ${JSON.stringify(size)}`).toBeGreaterThan(o.h * 0.97 - 1);
    }
  });

  it("a quantidade de partes muda com a medida, em vez de esticar", () => {
    expect(count("stairs", "Piso do degrau", { h: 300 })).toBe(2);
    expect(count("stairs", "Piso do degrau", { h: 900 })).toBe(6);
    expect(count("wall", "Chapa", { w: 900 })).toBe(1);
    expect(count("wall", "Chapa", { w: 2700 })).toBe(3);
    expect(count("curtain", "Tecido", { w: 1200 })).toBe(1);
    expect(count("curtain", "Tecido", { w: 2400 })).toBe(2);
    expect(count("platform", "Pé", { h: 100 })).toBe(0);
    expect(count("platform", "Pé", { h: 400 })).toBeGreaterThanOrEqual(4);
    expect(buildPiece(make("tunnel")).fit).toContain("360 mm × 280 mm");
  });

  it("a escala vale como medida: dobrar a escala é o mesmo que dobrar os lados", () => {
    const { w, d, h, thickness } = make("wall");
    expect(buildPiece(make("wall", { scale: 2 }))).toEqual(buildPiece(make("wall", { w: w * 2, d: d * 2, h: h * 2, thickness: thickness * 2 })));
  });

  it("pedras diferentes entre si, e a mesma pedra sempre igual", () => {
    const rock = make("rock");
    expect(buildPiece(rock)).toEqual(buildPiece({ ...rock }));
    expect(buildPiece(rock).parts[0].verts).not.toEqual(buildPiece({ ...rock, id: "outra" }).parts[0].verts);
  });

  it("a lista de corte soma as partes iguais e ignora o acabamento", () => {
    const { parts } = buildPiece(make("stairs", { h: 900 }));
    const rows = cutList(parts);
    expect(rows.find((r) => r.name === "Piso do degrau")).toMatchObject({ qty: 6, size: [400, 75, 18] });
    expect(rows.some((r) => r.name.startsWith("Fita"))).toBe(false);
    expect(rows.reduce((s, r) => s + r.qty, 0)).toBe(parts.filter((p) => !p.detail).length);
  });

  it("planta, miniatura e 3D saem da mesma peça", () => {
    for (const t of items) {
      const o = make(t.key);
      const { parts } = buildPiece(o);
      expect(topView(parts)).toHaveLength(parts.length);
      expect(isoView(parts).faces.length, t.key).toBeGreaterThan(2);
      const g = buildObject(o);
      const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
      expect(size.x * 1000, t.key).toBeLessThan(o.w + 2);
      expect(size.y * 1000, t.key).toBeCloseTo(o.h, -1);
      expect(g.children.length, `${t.key}: desenhos por quadro`).toBeLessThan(12);
    }
  });

  it("a arena do Resgate continua com volumes simples", () => {
    expect(buildObject({ ...make("box"), plain: true }).children).toHaveLength(1);
  });
});

describe("palco que muda de medida", () => {
  const base = STAGE_PRESETS.find((p) => p.id === "obr-empty")!.build();
  const put = (key: string, q: object) => ({ ...make(key), ...q });
  const spec = { ...base, objects: [put("curtain", { id: "c", w: 2400, x: 1350, y: 60 }), put("tree", { id: "a", x: 250, y: 1350 }), put("box", { id: "b", x: 2500, y: 1350 }), put("wall", { id: "p", w: 2500, x: 100, y: 1350, rot: 90 })] };
  const big = refitStage(spec, 5000, 4000);
  const of = (id: string) => big.objects.find((o) => o.id === id)!;

  it("o que atravessa o palco cresce, o resto fica no tamanho real", () => {
    expect(of("c").w).toBe(Math.round((2400 * 5000) / 2700));
    expect(of("c").x).toBe(2500);
    expect(of("p").w).toBe(Math.round((2500 * 4000) / 2700));
    expect(of("p").d).toBe(spec.objects[3].d);
    expect([of("a").w, of("a").h]).toEqual([400, 900]);
  });
  it("quem estava na borda continua na borda, com a mesma folga", () => {
    expect(of("a").x).toBe(250);
    expect(5000 - of("b").x).toBe(200);
  });
  it("a mesma medida não muda nada", () => {
    expect(refitStage(spec, 2700, 2700)).toBe(spec);
  });
});

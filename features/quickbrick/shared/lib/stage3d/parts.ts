/**
 * Peças do catálogo em 3D. LEGO usa as malhas de `part-meshes.ts`; a eletrônica,
 * as fichas de `electronics.ts`; o resto, e o LEGO cuja malha ainda não chegou, um
 * desenho esquemático do tamanho da peça (`PartDef.size`). A posição e os giros vêm
 * da montagem. Eixos do modelo: frente = +Z, direita do robô = −X, cima = +Y.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { placeParts, turnPoint, type Placed } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { MODULE, PARTS, type PartDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotPart, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { SHEETS } from "@/features/quickbrick/shared/lib/stage3d/electronics";
import { customSolids } from "@/features/quickbrick/shared/lib/stage3d/custom-parts";
import { drawGripper } from "@/features/quickbrick/shared/lib/stage3d/grippers";
import { isPlate, isRound, plateFlat, plateFrame, plateMounts, type Mount } from "@/features/quickbrick/shared/lib/stage3d/flat";
import { partMesh } from "@/features/quickbrick/shared/lib/stage3d/part-meshes";
import { geo, keep, mat, mesh, MM, unitBox, type RigParts } from "@/features/quickbrick/shared/lib/stage3d/procedural";
import { TO_MODEL } from "@/features/quickbrick/shared/lib/stage3d/shapes";
import { sheetParts, sheetSilk } from "@/features/quickbrick/shared/lib/stage3d/solids";

type Finish = Parameters<typeof mat>[1];
/** cor da peça, ou o destaque quando ela está selecionada */
type Paint = (color: string, kind?: Finish) => THREE.Material;

const DARK = "#111827";
const METAL = "#cbd5e1";
const STEEL = "#aeb3b9";
const HOLE = 2.4;

/** caixa com o centro em (x, y, z), mm: largura, altura e comprimento */
const box = (m: THREE.Material, w: number, h: number, l: number, x = 0, y = 0, z = 0) => mesh(unitBox(), m, w * MM, h * MM, l * MM, x * MM, (y - h / 2) * MM, z * MM);
/** cilindro em pé, deitado de lado (x) ou para a frente (z) */
function rod(m: THREE.Material, axis: "x" | "y" | "z", diameter: number, length: number, x = 0, y = 0, z = 0, sides = 20) {
  const g = axis === "y" ? geo(`part-rod-y${sides}`, () => new THREE.CylinderGeometry(0.5, 0.5, 1, sides)) : geo(`part-rod-${axis}${sides}`, () => (axis === "x" ? new THREE.CylinderGeometry(0.5, 0.5, 1, sides).rotateZ(Math.PI / 2) : new THREE.CylinderGeometry(0.5, 0.5, 1, sides).rotateX(Math.PI / 2)));
  const s = [diameter, diameter, diameter];
  s[{ x: 0, y: 1, z: 2 }[axis]] = length;
  return mesh(g, m, s[0] * MM, s[1] * MM, s[2] * MM, x * MM, y * MM, z * MM);
}

/* ------------------------------ Technic ------------------------------ */

type Cell = [col: number, row: number];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** chapa de módulos Technic com um furo em cada célula, deitada e centrada */
function technic(key: string, cols: number, rows: number, cells: Cell[], thickness: number): THREE.BufferGeometry {
  return geo(`technic-${key}`, () => {
    const M = MODULE;
    const at = ([c, r]: Cell) => [(c - (cols - 1) / 2) * M, (r - (rows - 1) / 2) * M] as const;
    const has = new Set(cells.map((c) => c.join()));
    const parts: THREE.ExtrudeGeometry[] = [];
    const R = M / 2 - 0.25;
    const extrude = (s: THREE.Shape) => parts.push(new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false, curveSegments: 7 }));
    for (const cell of cells) {
      const [x, y] = at(cell);
      const s = new THREE.Shape();
      s.absarc(x, y, R, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(x, y, HOLE, 0, Math.PI * 2, true);
      s.holes.push(hole);
      extrude(s);
      // liga cada furo ao vizinho da direita e ao de baixo, sem tapar os furos
      for (const [dc, dr] of [
        [1, 0],
        [0, 1],
      ])
        if (has.has(`${cell[0] + dc},${cell[1] + dr}`))
          for (const side of [-1, 1]) {
            const web = new THREE.Shape();
            const a = side * HOLE;
            const b = side * R;
            const pts = dc ? [[x, y + a], [x + M, y + a], [x + M, y + b], [x, y + b]] : [[x + a, y], [x + a, y + M], [x + b, y + M], [x + b, y]];
            pts.forEach(([px, py], i) => (i ? web.lineTo(px, py) : web.moveTo(px, py)));
            extrude(web);
          }
    }
    const g = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    return g.translate(0, 0, -thickness / 2).rotateX(-Math.PI / 2).scale(MM, MM, MM);
  });
}

function gear(teeth: number, width: number) {
  return geo(`technic-gear-${teeth}`, () => {
    const s = new THREE.Shape();
    const [ro, ri] = [teeth / 2 + 1, teeth / 2 - 0.9];
    range(teeth).forEach((i) => {
      for (const [k, r] of [
        [0, ri],
        [0.28, ro],
        [0.5, ro],
        [0.78, ri],
      ]) {
        const a = ((i + k) / teeth) * Math.PI * 2;
        const p = [Math.cos(a) * r, Math.sin(a) * r] as const;
        if (i === 0 && k === 0) s.moveTo(...p);
        else s.lineTo(...p);
      }
    });
    const hole = (x: number, y: number, r: number) => s.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true) as THREE.Path);
    hole(0, 0, HOLE);
    if (teeth >= 24) range(4).forEach((i) => hole(Math.cos((i * Math.PI) / 2) * MODULE, Math.sin((i * Math.PI) / 2) * MODULE, HOLE));
    return new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false, curveSegments: 8 })
      .translate(0, 0, -width / 2)
      .rotateY(Math.PI / 2)
      .scale(MM, MM, MM);
  });
}

const whole = (g: THREE.BufferGeometry, m: THREE.Material) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
};

/* ------------------------------ desenhos ------------------------------ */

type Draw = (g: THREE.Group, d: PartDef, paint: Paint, rig: RigParts) => void;

/** pneu torneado com ombros, sulcos e garras; aro com raios vazados */
function tyre(D: number, W: number) {
  return geo(`part-tyre-${D}-${W}`, () => {
    const R = D / 2;
    const s = Math.min(W * 0.22, D * 0.07);
    const lip = D * 0.33;
    const ring = [[lip, -W / 2 + s * 0.5], [R - s * 1.6, -W / 2], [R - s * 0.6, -W / 2 + s * 0.35], [R - D * 0.022, -W / 2 + s], [R - D * 0.022, W / 2 - s], [R - s * 0.6, W / 2 - s * 0.35], [R - s * 1.6, W / 2], [lip, W / 2 - s * 0.5], [lip, -W / 2 + s * 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
    const parts: THREE.BufferGeometry[] = [new THREE.LatheGeometry(ring, 64)];
    const n = Math.max(14, Math.round((Math.PI * D) / 9));
    for (const side of [-1, 1]) range(n).forEach((i) => {
      // garras em espinha, desencontradas de um lado para o outro
      const g = new THREE.BoxGeometry(D * 0.045, W * 0.44, (Math.PI * D) / n / 1.9);
      g.rotateX(side * 0.35).translate(R - D * 0.0225, (side * W) / 4.4, 0).rotateY(((i + (side > 0 ? 0.5 : 0)) / n) * Math.PI * 2);
      parts.push(g);
    });
    const flat = parts.map((g) => g.toNonIndexed());
    const g = mergeGeometries(flat)!;
    [...parts, ...flat].forEach((x) => x.dispose());
    return g.rotateZ(Math.PI / 2).scale(MM, MM, MM);
  });
}
function rim(D: number, W: number) {
  return geo(`part-rim-${D}-${W}`, () => {
    const R = D * 0.335;
    const s = new THREE.Shape().absarc(0, 0, R, 0, Math.PI * 2, false) as THREE.Shape;
    const n = 6;
    range(n).forEach((i) => {
      const [a, b] = [((i + 0.17) / n) * Math.PI * 2, ((i + 0.83) / n) * Math.PI * 2];
      const h = new THREE.Path();
      h.absarc(0, 0, R * 0.82, a, b, false);
      h.absarc(0, 0, R * 0.36, b - 0.12, a + 0.12, true);
      h.closePath();
      s.holes.push(h);
    });
    const g = new THREE.ExtrudeGeometry(s, { depth: W * 0.5, bevelEnabled: false, curveSegments: 28 }).translate(0, 0, -W * 0.25);
    return g.rotateY(Math.PI / 2).scale(MM, MM, MM);
  });
}
/** rolete em barril, com o eixo em z */
const roller = (r: number, l: number) =>
  geo(`part-roller-${r.toFixed(2)}-${l.toFixed(2)}`, () => new THREE.LatheGeometry([[0, -0.5], [0.62, -0.5], [0.86, -0.28], [1, 0], [0.86, 0.28], [0.62, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x * r, y * l)), 14).rotateX(Math.PI / 2).scale(MM, MM, MM));

const wheel =
  (omni: boolean): Draw =>
  (g, d, paint, rig) => {
    const { diameter: D, width: W } = d.wheel!;
    const spin = new THREE.Group();
    spin.userData.radiusMm = D / 2;
    const hub = d.system === "lego" ? "#e5e7eb" : "#e8b923";
    if (omni) {
      // duas fileiras de roletes desencontradas entre três flanges
      const metal = paint("#aeb3b9", "metal");
      for (const x of [-0.46, 0, 0.46]) spin.add(rod(metal, "x", D * 0.7, W * 0.07, x * W, 0, 0, 40));
      spin.add(rod(paint("#2a2c30"), "x", D * 0.34, W, 0, 0, 0, 28), rod(metal, "x", D * 0.13, W * 1.08, 0, 0, 0, 20));
      const n = 8;
      const r = D * 0.082;
      for (const side of [-1, 1]) range(n).forEach((i) => {
        const a = ((i + (side > 0 ? 0.5 : 0)) / n) * Math.PI * 2;
        const o = whole(roller(r, D * 0.3), paint("#3a3d42", "matte"));
        o.position.set(side * W * 0.23 * MM, Math.cos(a) * (D / 2 - r) * MM, Math.sin(a) * (D / 2 - r) * MM);
        o.rotation.x = a;
        spin.add(o);
      });
    } else {
      spin.add(whole(tyre(D, W), paint(d.system === "lego" ? d.color : "#1e1f21", "matte")), whole(rim(D, W), paint(hub)), rod(paint(hub), "x", D * 0.2, W * 0.8, 0, 0, 0, 24), rod(paint("#b4b8bd", "metal"), "x", 5, W * 0.86, 0, 0, 0, 12));
    }
    g.add(spin);
    rig.wheels.push(spin);
  };

/** eletrônica e motores: a ficha de `electronics.ts` */
const sheet: Draw = (g, d, paint) => {
  const height = SHEETS[d.id].pose === "stand" ? d.size[1] : d.size[2];
  for (const p of sheetParts(d.id, height)) g.add(whole(p.geometry, paint(p.color, p.finish)));
  const print = sheetSilk(d.id, height);
  if (print) g.add(print);
};

/** peça LEGO com malha própria; `false` enquanto ela não chega */
function legoMesh(g: THREE.Group, d: PartDef, paint: Paint, rig: RigParts) {
  const found = partMesh(d.id);
  if (!found) return false;
  const m = new THREE.Group();
  for (const p of found.parts) m.add(whole(p.geometry, paint(p.color ?? d.color)));
  if (d.wheel) {
    m.userData.radiusMm = d.wheel.diameter / 2;
    rig.wheels.push(m);
  } else m.position.y = ((found.height - d.size[2]) / 2) * MM; // a base encosta; os pinos passam para cima
  g.add(m);
  if (d.id === "spike-hub") {
    // matriz de luz 5 × 5, que na malha fica escondida atrás da tampa
    const lit = mat("#ffc94d", "emissive");
    for (const x of range(5)) for (const z of range(5)) if (Math.abs(x - 2) + Math.abs(z - 2) <= 2) g.add(box(lit, 5, 0.3, 5, (x - 2) * 7.6, d.size[2] / 2 + 0.1, 5 + (z - 2) * 7.6));
  }
  return true;
}

/** caixa simples no lugar da peça LEGO cuja malha não veio */
const block: Draw = (g, d, paint) => g.add(box(paint(d.color), ...([d.size[0], d.size[2], d.size[1]] as const)));

/** chapa com a quina quebrada e os furos do que está preso nela */
function drawPlate(d: PartDef, paint: Paint, mounts: readonly Mount[] = []) {
  const make = () => {
    const { shape, t } = plateFlat(d, mounts);
    // a quina de 0,25 mm pega luz e separa a borda da face
    const e = Math.min(0.25, t / 6);
    return new THREE.ExtrudeGeometry(shape, { depth: t - 2 * e, bevelEnabled: true, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: 1, curveSegments: isRound(d) || d.custom ? 24 : 6 }).translate(0, 0, e - t / 2).applyMatrix4(TO_MODEL);
  };
  // com furos próprios a malha é só desta chapa; sem eles, todas iguais dividem uma
  return whole(mounts.length ? make() : geo(`part-plate-${d.id}`, make), paint(d.color));
}
const plate: Draw = (g, d, paint) => g.add(drawPlate(d, paint));

/** parafusos, porcas e calços de tudo o que está preso na chapa */
function fasteners(p: Placed, mounts: readonly Mount[]): THREE.Group {
  const g = new THREE.Group();
  const at = plateFrame(p);
  const half = p.def.size[2] / 2;
  const bits = new Map<string, THREE.BufferGeometry[]>();
  const put = (color: string, b: THREE.BufferGeometry) => bits.set(color, [...(bits.get(color) ?? []), b.applyMatrix4(at)]);
  /** cilindro em pé que cresce para o lado `s` a partir de `z` */
  const can = (m: Mount, d: number, h: number, z: number, s: number, sides: number, top = d) => new THREE.CylinderGeometry((s > 0 ? top : d) / 2, (s > 0 ? d : top) / 2, h, sides).rotateX(Math.PI / 2).translate(m.x, m.y, z + (s * h) / 2);
  const head = (m: Mount, z: number, s: number) => {
    put(STEEL, can(m, m.d * 1.8, m.d * 0.55, z, s, 20, m.d * 1.55));
    put(DARK, can(m, m.d * 0.72, 0.12, z + s * m.d * 0.52, s, 6));
  };
  for (const m of mounts) {
    if (m.kind === "panel") continue;
    // do outro lado também há um espaçador: o parafuso fica por dentro
    if (m.kind === "post" ? mounts.some((o) => o !== m && o.kind === "post" && o.face !== m.face && Math.hypot(o.x - m.x, o.y - m.y) < 1) : false) continue;
    if (m.kind === "post") head(m, -m.face * half, -m.face);
    else {
      head(m, m.face * (half + m.gap + m.thick), m.face);
      if (m.gap > 0.6) put("#e9e7df", can(m, m.d * 1.8, m.gap, m.face * half, m.face, 16));
      put(STEEL, can(m, m.d * 1.95, m.d * 0.8, -m.face * half, -m.face, 6));
    }
  }
  for (const [color, list] of bits) {
    const o = whole(mergeGeometries(list)!.applyMatrix4(TO_MODEL), mat(color, color === STEEL ? "metal" : "plastic"));
    list.forEach((x) => x.dispose());
    o.raycast = () => {};
    g.add(o);
  }
  return g;
}

/** perfil de alumínio 20 × 20 com canal em T nas quatro faces */
const profile: Draw = (g, d, paint) => {
  const [, l] = d.size;
  const make = () => {
    const pts: [number, number][] = [];
    // um quarto do contorno, girado quatro vezes
    const quarter: [number, number][] = [[3.1, -10], [9, -10], [10, -9], [10, -3.1], [8.2, -3.1], [8.2, -5.6], [7.1, -5.6], [4, -2.5]];
    for (let k = 0; k < 4; k++) for (const [x, y] of quarter) pts.push(k === 0 ? [x, y] : k === 1 ? [-y, x] : k === 2 ? [-x, -y] : [y, -x]);
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    s.holes.push(new THREE.Path().absarc(0, 0, 2.1, 0, Math.PI * 2, true) as THREE.Path);
    return new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -l / 2).scale(MM, MM, MM);
  };
  g.add(whole(geo(`part-profile-${l}`, make), paint(d.color, "metal")));
};

const brick: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  const studs = d.group === "technic" && w >= MODULE;
  const body = h - (studs ? 1.7 : 0);
  g.add(box(paint(d.color), w - 0.3, body, l - 0.3, 0, (body - h) / 2));
  if (studs) for (const x of range(w / MODULE)) for (const z of range(l / MODULE)) g.add(rod(paint(d.color), "y", 4.8, 1.7, (x - (w / MODULE - 1) / 2) * MODULE, h / 2 - 0.85, (z - (l / MODULE - 1) / 2) * MODULE, 12));
  else for (const s of [-1, 1]) g.add(box(mat("#cbd5e1", "matte"), w * 0.06, 0.4, l * 0.9, s * w * 0.4, h / 2));
};

const cellsOf = (d: PartDef): [number, number] => [Math.round(d.size[0] / MODULE), Math.round(d.size[1] / MODULE)];
const holes =
  (pick: (c: number, r: number, cols: number, rows: number) => boolean): Draw =>
  (g, d, paint) => {
    const [cols, rows] = cellsOf(d);
    const cells = range(cols).flatMap((c) => range(rows).map((r): Cell => [c, r])).filter(([c, r]) => pick(c, r, cols, rows));
    g.add(whole(technic(d.id, cols, rows, cells, d.size[2] - 0.4), paint(d.color)));
  };

const DRAW: Partial<Record<PartDef["look"], Draw>> = {
  wheel: wheel(false),
  omni: wheel(true),
  caster: (g, d, paint) => {
    const [w, , h] = d.size;
    g.add(rod(paint(DARK), "y", w, h * 0.55, 0, h * 0.22), mesh(geo("part-ball", () => new THREE.SphereGeometry(0.5, 20, 14)), paint(d.color, "metal"), h * 0.8 * MM, h * 0.8 * MM, h * 0.8 * MM, 0, -h * 0.1 * MM));
  },
  track: (g, d, paint, rig) => {
    const { diameter: D, width: W, base } = d.track!;
    const m = whole(
      geo(`part-track-${D}-${W}-${base}`, () => {
        const loop = <T extends THREE.Path>(p: T, r: number) => {
          p.moveTo(-base / 2, -r);
          p.lineTo(base / 2, -r);
          p.absarc(base / 2, 0, r, -Math.PI / 2, Math.PI / 2, false);
          p.lineTo(-base / 2, r);
          p.absarc(-base / 2, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
          return p;
        };
        const s = loop(new THREE.Shape(), D / 2);
        s.holes.push(loop(new THREE.Path(), D / 2 - 4));
        return new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -W / 2).rotateY(-Math.PI / 2).scale(MM, MM, MM);
      }),
      paint(d.color, "matte"),
    );
    g.add(m);
    for (const s of [-1, 1]) {
      const spin = new THREE.Group();
      spin.userData.radiusMm = D / 2;
      spin.position.z = (s * base * MM) / 2;
      spin.add(rod(paint("#facc15"), "x", D - 9, W * 0.8), box(mat(DARK, "plastic"), W * 0.84, D * 0.6, 4));
      g.add(spin);
      rig.wheels.push(spin);
    }
  },
  custom: (g, d, paint, rig) => {
    if (isPlate(d)) return void g.add(drawPlate(d, paint));
    const [, , h] = d.size;
    const to = new THREE.Group();
    if (d.wheel) {
      to.userData.radiusMm = d.wheel.diameter / 2;
      rig.wheels.push(to);
    }
    g.add(to);
    customSolids(d.id).forEach((s, i) => to.add(whole(geo(`custom-${d.id}-${i}`, () => s.translate(0, 0, -h / 2).applyMatrix4(TO_MODEL)), paint(d.color))));
  },
  plate,
  profile,
  standoff: (g, d, paint) => g.add(rod(paint(d.color, d.group === "estrutura" ? "metal" : "plastic"), "y", d.size[0], d.size[2], 0, 0, 0, d.group === "estrutura" ? 6 : 16)),
  beam: holes(() => true),
  frame: holes((c, r, cols, rows) => c === 0 || r === 0 || c === cols - 1 || r === rows - 1),
  angle: holes((c, r) => c === 0 || r === 0),
  tee: holes((c, r, cols) => r === 0 || c === (cols - 1) / 2),
  panel: (g, d, paint) => {
    const [w, l, h] = d.size;
    g.add(box(paint(d.color), w - 0.4, h * 0.45, l - 0.4, 0, h * 0.2), box(paint(d.color), w * 0.5, h * 0.55, l * 0.92, 0, -h * 0.2));
  },
  axle: (g, d, paint) => {
    const [w, l] = d.size;
    // seção em cruz
    g.add(box(paint(d.color), w, 1.8, l), box(paint(d.color), 1.8, w, l));
  },
  pin: (g, d, paint) => {
    const [w, l] = d.size;
    g.add(rod(paint(d.color), "z", w, l * 0.96), rod(paint(d.color), "z", w * 1.25, 1.6));
  },
  gear: (g, d, paint) => g.add(whole(gear(Math.round(d.size[1] - 2), d.size[0] * 0.5), paint(d.color))),
  brick,
};

/** desenha uma peça do catálogo, pela ficha técnica ou pela montagem do robô */
export function drawPart(id: string, rig: RigParts, color?: string): THREE.Group;
export function drawPart(part: RobotPart, rig: RigParts, highlight?: boolean): THREE.Group | null;
export function drawPart(partOrId: RobotPart | string, rig: RigParts, option?: string | boolean): THREE.Group | null {
  if (typeof partOrId === "string") {
    const d = PARTS.find((x) => x.id === partOrId)!;
    const g = new THREE.Group();
    const color = typeof option === "string" ? option : undefined;
    const paint: Paint = (c, kind = "plastic") => mat(color && c === d.color ? color : c, kind);
    (SHEETS[partOrId] ? sheet : (DRAW[d.look] ?? block))(g, d, paint, rig);
    return g;
  }
  const [p] = placeParts([partOrId]);
  return p ? drawPlaced(p, rig, option === true) : null;
}
export const partSize = (id: string) => PARTS.find((x) => x.id === id)!.size;

/** leva a peça à posição e ao giro dela no robô */
function placeGroup(g: THREE.Group, p: Placed) {
  const axis = (x: number, y: number, z: number) => {
    const v = turnPoint(p.part, { x, y, z });
    return new THREE.Vector3(-v.x, v.z, v.y);
  };
  // eixos do modelo: X = −direita, Y = cima, Z = frente
  const m = new THREE.Matrix4().makeBasis(axis(-1, 0, 0), axis(0, 0, 1), axis(0, 1, 0));
  g.setRotationFromMatrix(m);
  g.position.set(-p.center.x * MM, p.center.z * MM, p.center.y * MM);
}

function drawPlaced(p: Placed, rig: RigParts, hi: boolean, mounts?: readonly Mount[]) {
  const paint: Paint = (color, kind = "plastic") => {
    if (hi) return mat("#38bdf8", "emissive");
    return mat(p.part.color && color === p.def.color ? p.part.color : color, kind);
  };
  if (p.def.gripper) {
    // a garra tem a origem na fixação: a borda de trás da peça, no meio da altura
    const { servo: own = null, ...size } = p.def.gripper;
    const holder = new THREE.Group();
    const arm = drawGripper({ ...size, y: 0, z: p.center.z }, { color: p.part.color ?? p.def.color, servo: own, lego: p.def.system === "lego" }, rig);
    arm.position.z = (-p.def.size[1] / 2) * MM;
    holder.add(arm);
    placeGroup(holder, p);
    return holder;
  }
  const g = new THREE.Group();
  if (mounts?.length) g.add(drawPlate(p.def, paint, mounts));
  else if (!(p.def.design && legoMesh(g, p.def, paint, rig))) (SHEETS[p.def.id] ? sheet : (DRAW[p.def.look] ?? block))(g, p.def, paint, rig);
  placeGroup(g, p);
  return g;
}

const outline = ([w, l, h]: PartDef["size"]) => {
  const pad = 2.4;
  const size = [w + pad, h + pad, l + pad] as const;
  const box = new THREE.LineSegments(
    geo(`part-outline-${size.join()}`, () => new THREE.EdgesGeometry(new THREE.BoxGeometry(size[0] * MM, size[1] * MM, size[2] * MM))),
    lineMaterial(),
  );
  box.renderOrder = 5;
  box.raycast = () => {};
  return box;
};
let line: THREE.LineBasicMaterial | null = null;
const lineMaterial = () => (line ??= keep(new THREE.LineBasicMaterial({ color: "#e0241b", depthTest: false, transparent: true })));

export function buildParts(body: THREE.Group, r: RobotSpec, rig: RigParts, detail: { highlight?: string | readonly string[] | null; pickParts?: boolean }) {
  const mounts = plateMounts(r.parts);
  for (const p of placeParts(r.parts)) {
    const g = drawPlaced(p, rig, false, mounts.get(p.part.id));
    // aparece na árvore do arquivo .glb
    g.name = p.part.name || p.def.name;
    const { highlight } = detail;
    // selecionada: contorno em volta, para a peça continuar com a cor dela
    if (typeof highlight === "string" ? highlight === p.part.id : highlight?.includes(p.part.id)) g.add(outline(p.def.size));
    if (detail.pickParts) {
      g.userData.pickId = `part:${p.part.id}`;
      g.userData.pickKind = "participant";
    }
    body.add(g);
    const held = mounts.get(p.part.id);
    if (held?.length) body.add(fasteners(p, held));
  }
}

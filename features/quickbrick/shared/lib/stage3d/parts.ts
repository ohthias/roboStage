/**
 * Peças do catálogo em 3D. Cada desenho é esquemático e cabe na caixa da peça
 * (`PartDef.size`); a posição e os giros vêm da montagem. Eixos do modelo iguais
 * aos do robô em 3D: frente = +Z, direita do robô = −X, cima = +Y.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { placeParts, turnPoint, type Placed } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { MODULE, type PartDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { geo, mat, mesh, MM, unitBox, type RigParts } from "@/features/quickbrick/shared/lib/stage3d/procedural";

type Finish = Parameters<typeof mat>[1];
/** cor da peça, ou o destaque quando ela está selecionada */
type Paint = (color: string, kind?: Finish) => THREE.Material;

const DARK = "#111827";
const METAL = "#cbd5e1";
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

const wheel =
  (omni: boolean): Draw =>
  (g, d, paint, rig) => {
    const { diameter: D, width: W } = d.wheel!;
    const spin = new THREE.Group();
    spin.userData.radiusMm = D / 2;
    spin.add(rod(paint(omni ? DARK : d.color, "matte"), "x", omni ? D * 0.84 : D, W, 0, 0, 0, 36), rod(paint(d.system === "lego" ? "#e5e7eb" : "#facc15"), "x", D * 0.62, W * 1.04, 0, 0, 0, 24), rod(mat(DARK, "plastic"), "x", 6, W * 1.12));
    const spoke = geo("robot-spoke", () => new THREE.BoxGeometry(1, 1, 1));
    range(3).forEach((i) => {
      const s = mesh(spoke, mat(DARK, "plastic"), W * 1.07 * MM, D * 0.56 * MM, D * 0.07 * MM);
      s.rotation.x = (i * Math.PI) / 3;
      spin.add(s);
    });
    const n = omni ? 9 : 16;
    range(n).forEach((i) => {
      const a = (i / n) * Math.PI * 2;
      const r = omni ? D * 0.43 : D * 0.488;
      const o = omni ? rod(paint(d.color), "z", D * 0.14, D * 0.24, 0, Math.cos(a) * r, Math.sin(a) * r, 12) : mesh(spoke, paint("#0b1220", "matte"), W * MM, D * 0.035 * MM, D * 0.07 * MM, 0, Math.cos(a) * r * MM, Math.sin(a) * r * MM);
      o.rotation.x = a;
      spin.add(o);
    });
    g.add(spin);
    rig.wheels.push(spin);
  };

const board: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  const base = -h / 2;
  g.add(box(paint(d.color), w, 1.8, l, 0, base + 0.9));
  const rest = h - 1.8;
  const top = (hh: number) => base + 1.8 + hh / 2;
  g.add(box(mat(DARK, "plastic"), w * 0.3, Math.min(rest, 3), l * 0.26, 0, top(Math.min(rest, 3)), 0));
  if (rest < 3) return;
  // fileiras de pinos dos dois lados
  const pins = Math.min(rest, 8);
  for (const s of [-1, 1]) g.add(box(mat("#1f2937", "plastic"), 2.6, pins, l * 0.72, s * (w / 2 - 2.5), top(pins), -l * 0.06));
  if (d.driver) {
    g.add(box(mat("#1f2937", "metal"), w * 0.6, rest, l * 0.2, 0, top(rest), l * 0.12));
    for (const s of [-1, 1]) g.add(box(mat("#2563eb", "plastic"), w * 0.2, rest * 0.4, l * 0.2, s * w * 0.28, top(rest * 0.4), -l * 0.36));
  } else if (d.controller) {
    g.add(box(mat(METAL, "metal"), w * 0.24, Math.min(rest, 11), l * 0.2, w * 0.2, top(Math.min(rest, 11)), l * 0.4));
  }
};

const hub: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  g.add(box(paint("#f1f5f9"), w, h * 0.7, l, 0, -h * 0.15), box(paint(d.color), w * 0.98, h * 0.3, l * 0.98, 0, h * 0.35));
  const face = h / 2 + 0.3;
  if (d.bus === "ev3") {
    g.add(box(mat("#94a3b8", "plastic"), w * 0.74, 1, l * 0.36, 0, face, l * 0.2), box(mat("#334155", "plastic"), w * 0.4, 2, l * 0.26, 0, face, -l * 0.2));
  } else {
    g.add(box(mat(DARK, "plastic"), w * 0.62, 1, w * 0.62, 0, face, l * 0.12));
    for (const x of range(5)) for (const z of range(5)) if ((x + z) % 2 === 0) g.add(box(mat("#f8fafc", "emissive"), 3.6, 0.8, 3.6, (x - 2) * 5.8, face + 0.5, l * 0.12 + (z - 2) * 5.8));
    g.add(rod(mat("#f8fafc", "plastic"), "y", 11, 2, 0, face, -l * 0.32));
  }
  // portas dos dois lados
  for (const s of [-1, 1]) for (const i of [-1, 0, 1]) g.add(box(mat(DARK, "plastic"), 1.2, h * 0.3, l * 0.16, (s * w) / 2, -h * 0.12, i * l * 0.28));
};

const motor: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  const { y, z } = d.motor!.shaft;
  const up = z - h / 2;
  g.add(box(paint(d.color), w * 0.82, h * 0.86, l * 0.62, 0, 0, -l * 0.17));
  g.add(rod(paint("#94a3b8"), "x", Math.min(h, l * 0.4) * 0.92, w * 0.9, 0, up * 0.6, y));
  g.add(rod(paint("#1d4ed8"), "x", 22, w, 0, up, y), rod(mat(DARK, "plastic"), "x", 6, w * 1.04, 0, up, y, 8));
};

const gearmotor: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  const { y, z } = d.motor!.shaft;
  if (w > l) {
    // motorredutor cilíndrico: o eixo sai pela ponta
    g.add(rod(paint("#94a3b8", "metal"), "x", h * 0.94, w * 0.6, -w * 0.2), rod(paint(d.color, "metal"), "x", h, w * 0.4, w * 0.3));
    g.add(rod(mat(METAL, "metal"), "x", 4, w * 1.16, 0, z - h / 2));
    return;
  }
  g.add(box(paint(d.color), w, h, l * 0.62, 0, 0, l * 0.19), rod(paint(METAL, "metal"), "z", h * 0.86, l * 0.38, 0, 0, -l * 0.31));
  g.add(rod(mat("#f8fafc", "plastic"), "x", 5.4, w * 1.7, 0, z - h / 2, y));
};

const eyes: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  g.add(box(paint(d.color), w, h * 0.92, l, 0, h * 0.04));
  const under = -h / 2 + 0.6;
  g.add(rod(mat(DARK, "plastic"), "y", Math.min(w, l) * 0.76, 1.2, 0, under));
  ["#ef4444", "#22c55e", "#3b82f6"].forEach((c, i) => {
    const a = (i / 3) * Math.PI * 2;
    g.add(rod(mat(c, "emissive"), "y", 3, 1.6, Math.cos(a) * 5, under - 0.2, Math.sin(a) * 5, 10));
  });
};

const irBar: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  g.add(box(paint(d.color), w, 1.8, l, 0, h / 2 - 0.9));
  for (const x of d.sensor!.offsets ?? [0]) {
    const z = d.sensor!.offsets ? 0 : l * 0.36;
    g.add(box(mat(DARK, "plastic"), 5.6, h - 1.8, 5, -x, -0.9, z), rod(mat("#fb7185", "emissive"), "y", 2, 0.8, -x + 1.4, -h / 2 + 0.2, z, 8));
  }
};

const sonar: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  const lego = d.system === "lego";
  g.add(box(paint(d.color), w, h, lego ? l * 0.7 : 2, 0, 0, lego ? -l * 0.15 : -l / 2 + 1));
  const r = Math.min(h * 0.82, w * 0.4);
  for (const s of [-1, 1]) g.add(rod(paint(lego ? "#1f2937" : METAL, lego ? "plastic" : "metal"), "z", r, l * (lego ? 0.3 : 0.86), s * w * 0.27, 0, lego ? l * 0.35 : l * 0.06), rod(mat("#0f172a", "matte"), "z", r * 0.72, 1, s * w * 0.27, 0, l / 2));
};

const emitter: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  g.add(box(paint(d.color), w, h, l * 0.8, 0, 0, -l * 0.1));
  for (const s of [-1, 1]) g.add(rod(mat("#0f172a", "plastic"), "z", Math.min(h * 0.5, w * 0.3), l * 0.2, s * w * 0.22, 0, l * 0.4));
};

const button: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  g.add(box(paint(d.color), w, h, l * 0.78, 0, 0, -l * 0.11), rod(paint("#ef4444"), "z", Math.min(w, h) * 0.55, l * 0.24, 0, 0, l * 0.38));
};

const servo: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  g.add(box(paint(d.color), w * 0.96, h * 0.82, l * 0.74, 0, -h * 0.09), box(paint(d.color), w * 0.96, 2, l, 0, h * 0.18), rod(mat("#f8fafc", "plastic"), "y", w * 0.5, h * 0.2, 0, h * 0.4, l * 0.16));
};

const battery: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  if (d.id === "lipo-3s") g.add(box(paint(d.color), w, h, l), box(mat("#f8fafc", "plastic"), w * 0.7, 0.6, l * 0.5, 0, h / 2));
  else {
    const n = d.id === "pilhas-aa" ? 4 : 2;
    g.add(box(paint(DARK), w, h * 0.45, l, 0, -h * 0.27));
    range(n).forEach((i) => g.add(rod(paint(n === 4 ? "#b45309" : "#0e7490"), "z", Math.min(h, w / n) * 0.9, l * 0.9, (i - (n - 1) / 2) * (w / n), h * 0.02)));
  }
};

const plate: Draw = (g, d, paint) => {
  const [w, l, h] = d.size;
  const m = whole(
    geo(`part-plate-${w}-${l}-${h}`, () => {
      const r = Math.min(8, w / 4);
      const [a, b] = [w / 2, l / 2];
      const s = new THREE.Shape();
      s.moveTo(-a + r, -b);
      s.lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r);
      s.lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b);
      s.lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r);
      s.lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
      // malha de furos M3
      const [nx, ny] = [Math.floor((w - 16) / 20), Math.floor((l - 16) / 20)];
      for (const i of range(nx + 1)) for (const j of range(ny + 1)) s.holes.push(new THREE.Path().absarc((i - nx / 2) * 20, (j - ny / 2) * 20, 1.6, 0, Math.PI * 2, true) as THREE.Path);
      return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -h / 2).rotateX(-Math.PI / 2).scale(MM, MM, MM);
    }),
    paint(d.color),
  );
  g.add(m);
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

const DRAW: Record<PartDef["look"], Draw> = {
  board,
  hub,
  motor,
  gearmotor,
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
  "eye-down": eyes,
  "ir-bar": irBar,
  sonar,
  emitter,
  switch: button,
  servo,
  // garra e pá são desenhadas com movimento por `buildGripper`
  claw: () => {},
  scoop: () => {},
  battery,
  plate,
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
  display: (g, d, paint) => {
    const [w, l, h] = d.size;
    g.add(box(paint("#1d4ed8"), w, h * 0.5, l, 0, -h * 0.25), box(paint(DARK), w * 0.92, h * 0.5, l * 0.62, 0, h * 0.25), box(mat("#38bdf8", "emissive"), w * 0.7, 0.4, l * 0.12, 0, h / 2, l * 0.1));
  },
  light: (g, d, paint) => g.add(rod(paint(d.color, "emissive"), "y", d.size[0], d.size[2])),
};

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

export function buildParts(body: THREE.Group, r: RobotSpec, rig: RigParts, detail: { highlight?: string | null; pickParts?: boolean }) {
  for (const p of placeParts(r.parts)) {
    const hi = detail.highlight === p.part.id;
    const paint: Paint = (color, kind = "plastic") => {
      if (hi) return mat("#38bdf8", "emissive");
      return mat(p.part.color && color === p.def.color ? p.part.color : color, kind);
    };
    const g = new THREE.Group();
    DRAW[p.def.look](g, p.def, paint, rig);
    placeGroup(g, p);
    if (detail.pickParts) {
      g.userData.pickId = `part:${p.part.id}`;
      g.userData.pickKind = "participant";
    }
    body.add(g);
  }
}

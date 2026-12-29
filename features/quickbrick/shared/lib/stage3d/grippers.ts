/**
 * Garras e caçambas em 3D, com o mecanismo que as move: engrenagens nos dedos que
 * giram, cremalheiras nos que deslizam, rolo no coletor. Medidas vêm do
 * `RobotGripper`; os contornos, de `shapes.ts`, os mesmos da impressão.
 * O grupo tem a origem na fixação: frente = +Z, direita do robô = −X.
 */
import * as THREE from "three";
import { newPart } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotGripper } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { bucket, gripBase, slideFinger, swingFinger } from "./custom-parts";
import { drawPart } from "./parts";
import { mat, MM, type RigParts } from "./procedural";
import { circle, disc, gearShape, gripLayout, prism, rect, TO_MODEL } from "./shapes";

type Mat = THREE.Material;
const METAL = "#c3c7cb";
const DARK = "#1f2125";

const solid = (g: THREE.BufferGeometry, m: Mat) => {
  const o = new THREE.Mesh(g.applyMatrix4(TO_MODEL), m);
  o.castShadow = o.receiveShadow = true;
  return o;
};
const add = (to: THREE.Object3D, list: THREE.BufferGeometry[], m: Mat) => list.forEach((g) => to.add(solid(g, m)));
/** grupo na posição (x, y, z) do robô, em mm */
const at = (x: number, y: number, z: number) => {
  const g = new THREE.Group();
  g.position.set(-x * MM, z * MM, y * MM);
  return g;
};
const pin = (d: number, h: number, x: number, y: number, z: number) => prism(disc(d, x, y), h, "z", [0, 0, z], 16);

/** servo com o eixo para baixo ou de lado, centrado no eixo de saída */
function servo(id: string, rig: RigParts, pose: "down" | "side"): THREE.Group {
  const holder = new THREE.Group();
  const def = partDef(id)!;
  const g = drawPart(newPart(id, pose === "down" ? { roll: 180 } : { roll: 90 }), rig);
  if (g) {
    g.position.set(0, 0, 0);
    // o eixo de saída fica perto de uma ponta do servo
    const off = def.size[1] / 2 - def.size[0] * 0.95;
    g.position.z = -off * MM;
    holder.add(g);
  }
  return holder;
}

export interface GripperLook {
  color: string;
  servo: string | null;
  lego: boolean;
}

export function drawGripper(g: RobotGripper, look: GripperLook, rig: RigParts): THREE.Group {
  const root = new THREE.Group();
  const paint = mat(look.color, "plastic");
  const base = mat(look.lego ? "#a0a5a9" : DARK, "plastic");
  const metal = mat(METAL, "metal");
  const rubber = mat("#2a2c30", "matte");
  rig.arm = root;
  // os dedos descem até 6 mm do chão, onde a vítima fica apoiada
  const tall = Math.max(12, Math.min(g.height, 60));
  const drop = Math.max(0, g.z - 6 - tall);
  const pivotBar = prism(disc(5), Math.min(g.opening * 0.7, 70), "x", [-Math.min(g.opening * 0.7, 70) / 2, 0, 0], 16);
  root.add(solid(pivotBar, metal));

  if (g.kind === "claw") {
    const { spacing, wrist, teeth, turn } = gripLayout(g);
    const slide = g.style === "parallel";
    // braço da fixação até o pulso, e o pulso na altura dos dedos
    const wristZ = 6 + tall - g.z + 0;
    for (const s of [-1, 1]) root.add(solid(prism(rect(10, Math.max(16, wrist + 6), 0, wrist / 2 - 2, 3), 3, "z", [s * Math.min(14, spacing / 2), 0, 0]), base));
    if (drop > 4) for (const s of [-1, 1]) root.add(solid(pin(5, drop, s * Math.min(14, spacing / 2), wrist * 0.55, -drop), metal));
    const head = at(0, 0, wristZ);
    root.add(head);
    const plate = gripBase(g, slide).map((x) => x.translate(0, wrist / 2 + 1, 7));
    add(head, plate, base);
    const motor = look.lego ? null : servo(look.servo ?? "sg90", rig, "down");
    const fingers = ([-1, 1] as const).map((side) => {
      const f = at(slide ? (side * g.opening) / 2 : (side * spacing) / 2, wrist, -tall);
      add(f, (slide ? slideFinger : swingFinger)({ ...g, height: tall }, side), paint);
      if (!slide) f.add(solid(pin(3, tall + 12, 0, 0, -1), metal), solid(prism(disc(6), 2, "z", [0, 0, tall + 9.6], 6), metal));
      head.add(f);
      return f;
    });
    // faixa de borracha por dentro da ponta, onde a bola encosta
    if (slide) {
      const wheel = at(0, wrist - 0, 0);
      add(wheel, [prism(gearShape(12, circle(0, 0, 3)), 6)], metal);
      head.add(wheel);
      for (const y of [-14, 14]) head.add(solid(prism(disc(3), g.opening + 6, "x", [-(g.opening + 6) / 2, wrist + y, 3], 12), metal));
      if (motor) {
        motor.position.set(0, (10 + partDef(look.servo ?? "sg90")!.size[2] / 2) * MM, wrist * MM);
        head.add(motor);
      }
      const travel = Math.max(0, g.opening / 2 - 21);
      rig.grip = (closed) => {
        fingers[0].position.x = (g.opening / 2 - travel * closed) * MM;
        fingers[1].position.x = -(g.opening / 2 - travel * closed) * MM;
        wheel.rotation.y = (travel * closed) / 6;
      };
    } else {
      if (motor) {
        motor.position.set((spacing / 2) * MM, (12 + partDef(look.servo ?? "sg90")!.size[2] / 2) * MM, wrist * MM);
        head.add(motor);
      }
      rig.grip = (closed) => {
        // as engrenagens se tocam: meio dente de diferença entre as duas
        fingers[0].rotation.y = turn * closed + Math.PI / teeth;
        fingers[1].rotation.y = -turn * closed;
        fingers[0].children.forEach((c, i) => i < 2 && (c.rotation.y = -Math.PI / teeth));
      };
    }
    rig.grip(0, 0);
    return root;
  }

  const wide = g.opening;
  const low = 4 - g.z;
  if (g.style === "roller") {
    // laterais, rampa fina e rolo com aletas que puxam a bola para dentro
    const D = Math.min(38, g.height * 0.86);
    const len = g.reach;
    const tray = at(0, 0, low);
    root.add(tray);
    const cheek = () => {
      const s = new THREE.Shape([[0, 0], [len, 0], [len, 5], [len * 0.92, g.height], [0, g.height + 6]].map(([x, y]) => new THREE.Vector2(x, y)));
      s.holes.push(circle(len * 0.72, g.height * 0.72, 5));
      return s;
    };
    add(tray, [-1, 1].map((s) => prism(cheek(), 3, "x", [s > 0 ? wide / 2 : -wide / 2 - 3, 0, 0])), paint);
    add(tray, [prism(rect(wide, len * 0.8, 0, len * 0.4), 2), prism(rect(wide, g.height * 0.7, 0, g.height * 0.35), 2.5, "y")], paint);
    const roll = at(0, len * 0.72, g.height * 0.72);
    tray.add(roll);
    add(roll, [prism(disc(D * 0.42), wide - 4, "x", [-(wide - 4) / 2, 0, 0], 20)], base);
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Group();
      add(fin, [prism(rect(2, D * 0.34, 0, D * 0.34), wide - 8, "x", [-(wide - 8) / 2, 0, 0])], rubber);
      fin.rotation.x = (i / 6) * Math.PI * 2;
      roll.add(fin);
    }
    if (look.servo) {
      const s = servo(look.servo, rig, "side");
      s.position.set((wide / 2 + 18) * MM, g.height * 0.72 * MM, len * 0.72 * MM);
      tray.add(s);
    }
    rig.grip = (on, phase) => {
      if (on > 0.5) roll.rotation.x = phase / 14;
    };
    return root;
  }

  // caçamba: braços laterais, casca dobrada e divisórias por vítima
  const back = Math.max(8, g.reach * 0.12);
  const length = g.reach - back;
  const tray = at(0, back, low);
  add(tray, bucket(wide, length, g.height, 2.4, g.capacity), paint);
  root.add(tray);
  const up = -low;
  for (const s of [-1, 1]) {
    const arm = new THREE.Shape([[-5, -5], [5, -5], [back + 1, -up + g.height - 14], [back + 1, -up + g.height - 4], [-5, 6]].map(([x, y]) => new THREE.Vector2(x, y)));
    arm.holes.push(circle(0, 0, 4));
    root.add(solid(prism(arm, 3, "x", [s * Math.min(wide / 2 - 6, 34) - 1.5, 0, 0]), base));
  }
  if (look.servo) {
    const s = servo(look.servo, rig, "side");
    // atrás da caçamba, entre os braços
    s.position.set((Math.min(wide / 2 - 6, 34) - 18) * MM, 0, -(partDef(look.servo)!.size[0] / 2) * MM);
    root.add(s);
  }
  return root;
}

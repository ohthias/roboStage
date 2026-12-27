/**
 * Robô do Criador de Robôs em 3D (three.js puro, no mesmo motor dos palcos).
 * As peças ficam onde o `RobotSpec` diz: rodas, sensores e garra saem das
 * medidas, então o desenho serve para conferir a montagem. Placa, motores,
 * bateria e sensores são os do catálogo, no tamanho real; só a estrutura e as
 * rodas são desenhadas aqui, porque têm a medida que a pessoa escolheu.
 *
 * Eixos do modelo: a frente aponta para +Z e a direita do robô para −X.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { RobotPart, RobotSensor, RobotSpec, SensorKind } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { newPart } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { robotWheels } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { buildParts, drawPart } from "@/features/quickbrick/shared/lib/stage3d/parts";
import { geo, mat, mesh, MM, pivot, unitBox, unitCyl, unitSphere, type RigParts } from "@/features/quickbrick/shared/lib/stage3d/procedural";

/** opções do editor; nas cenas e arenas ficam desligadas */
export interface RobotDetail {
  /** feixe dos sensores de distância e área lida no chão */
  beams?: boolean;
  /** sensor ou peça em destaque */
  highlight?: string | readonly string[] | null;
  /** cada sensor (`sensor:<id>`) ou peça (`part:<id>`) responde ao clique */
  pickParts?: boolean;
}

const METAL = "#c3c7cb";
const BRASS = "#c9a24b";
const DARK = "#1a1b1d";
const HILITE = "#38bdf8";
const BEAM = "#38bdf8";
const RAD = Math.PI / 180;
/** espessura da chapa cortada a laser, mm */
const SHEET = 3;

/** cilindro com o eixo na horizontal, de um lado ao outro do robô */
const axleCyl = () => geo("robot-axle", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 28).rotateZ(Math.PI / 2));

const solid = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
};
const rounded = (m: THREE.Material, w: number, h: number, d: number, y: number, radius: number) => solid(new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2.1, h / 2.1, d / 2.1)), m, 0, y + h / 2);

/** contorno de chapa, em mm: retangular com cantos chanfrados ou redondo */
function outline(w: number, l: number, round: boolean): THREE.Shape {
  const s = new THREE.Shape();
  if (round) return s.absellipse(0, 0, w / 2, l / 2, 0, Math.PI * 2, false, 0) as THREE.Shape;
  const [a, b] = [w / 2, l / 2];
  const c = Math.min(12, w * 0.14, l * 0.14);
  return s.moveTo(-a + c, -b).lineTo(a - c, -b).lineTo(a, -b + c).lineTo(a, b - c).lineTo(a - c, b).lineTo(-a + c, b).lineTo(-a, b - c).lineTo(-a, -b + c).closePath() as THREE.Shape;
}

/** chapa com furos de fixação e, se houver espaço, dois rasgos para os cabos */
function sheet(m: THREE.Material, w: number, l: number, z: number, round: boolean, posts: [number, number][]) {
  const s = outline(w, l, round);
  const hole = (x: number, y: number, r: number) => s.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true) as THREE.Path);
  // furos entre os espaçadores, longe da borda
  const [nx, ny] = [Math.floor((w * 0.62) / 16), Math.floor((l * 0.62) / 16)];
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const [x, y] = [(i - nx / 2) * 16, (j - ny / 2) * 16];
      if (posts.every(([px, py]) => Math.hypot(px - x, py - y) > 8)) hole(x, y, 1.6);
    }
  const g = new THREE.ExtrudeGeometry(s, { depth: SHEET - 0.6, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 1, curveSegments: round ? 40 : 6 }).rotateX(-Math.PI / 2).translate(0, 0.3, 0).scale(MM, MM, MM);
  return solid(g, m, 0, z * MM);
}

/** o maior componente da lista que cabe no espaço, em mm */
const fits = (ids: string[], w: number, l: number, h = Infinity) => ids.map((id) => partDef(id)!).find((d) => d.size[0] <= w && d.size[1] <= l && d.size[2] <= h);

function buildChassis(body: THREE.Group, r: RobotSpec, rig: RigParts) {
  const { chassis: c, appearance: a } = r;
  const { width: w, length: l, height: h, clearance: z0 } = c;
  const top = z0 + h;
  const main = mat(a.body, "plastic");
  const accent = mat(a.accent, "plastic");
  const put = (ref: string, q: Partial<RobotPart>) => {
    const g = drawPart(newPart(ref, q), rig);
    if (g) body.add(g);
  };

  if (c.shape === "plates" || c.shape === "round") {
    const round = c.shape === "round";
    const k = round ? 0.3 : 0.5;
    const posts = [-1, 1].flatMap((sx) => [-1, 1].map((sy): [number, number] => [sx * (w * k - (round ? 0 : 9)), sy * (l * k - (round ? 0 : 14))]));
    // robô alto ganha um andar a mais, como na montagem de verdade
    const floors = h > 110 ? 3 : 2;
    for (let i = 0; i < floors; i++) body.add(sheet(main, w, l, z0 + ((h - SHEET) * i) / (floors - 1), round, posts));
    for (const [x, y] of posts) {
      body.add(mesh(geo("robot-standoff", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0)), mat(BRASS, "metal"), 0.0058, (h - 2 * SHEET) * MM, 0.0058, -x * MM, (z0 + SHEET) * MM, y * MM));
      body.add(mesh(unitCyl(14), mat(METAL, "metal"), 0.0056, 0.0017, 0.0056, -x * MM, top * MM, y * MM));
    }
    const inside = (h - SHEET * floors) / (floors - 1);
    const battery = fits(["bateria-18650", "lipo-3s"], w - 24, l * 0.72, inside);
    if (battery) put(battery.id, { y: -l * 0.08, z: z0 + SHEET });
  } else {
    const soft = c.shape === "rounded";
    // caixa impressa: corpo, tampa com fresta e parafusos nos cantos
    const lid = Math.min(6, h * 0.16);
    body.add(rounded(main, w * MM, (h - lid - 0.8) * MM, l * MM, z0 * MM, soft ? 0.014 : 0.004));
    body.add(mesh(unitBox(), mat(DARK, "matte"), (w - 3) * MM, 0.0016, (l - 3) * MM, 0, (top - lid - 1.2) * MM));
    body.add(solid(geo(`robot-lid-${w}-${l}-${lid}-${soft}`, () => new THREE.ExtrudeGeometry(outline(w, l, false), { depth: lid - 1, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, 0.5, 0).scale(MM, MM, MM)), main, 0, (top - lid) * MM));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) body.add(mesh(unitCyl(14), mat(METAL, "metal"), 0.005, 0.0012, 0.005, sx * (w / 2 - 11) * MM, top * MM, sy * (l / 2 - 14) * MM));
  }

  // placa e ponte H no andar de cima; o que não couber fica de fora
  const board = fits(["arduino-uno", "esp32-devkit", "arduino-nano"], w - 14, l * 0.68);
  const by = -l / 2 + (board ? board.size[1] / 2 : 0) + 12;
  if (board) put(board.id, { y: by, z: top + 3 });
  const room = l / 2 - (by + (board?.size[1] ?? 0) / 2) - 6;
  const driver = fits(["l298n", "tb6612"], w - 14, room);
  if (driver) put(driver.id, { y: l / 2 - driver.size[1] / 2 - 4, z: top + 2 });

  // fita na borda da frente: a cor de destaque diz para onde o robô olha
  if (c.shape !== "round") body.add(mesh(unitBox(), accent, w * 0.72 * MM, 0.0005, 0.007, 0, top * MM, (l / 2 - 5) * MM));
  const led = mesh(unitSphere(), mat(a.led, "emissive"), 0.005, 0.006, 0.005, -(w * (c.shape === "round" ? 0.3 : 0.5) - 12) * MM, top * MM, -l * 0.3 * MM);
  body.add(led);
  return led;
}

/** pneu torneado, com ombro arredondado e cubo de cinco raios */
function buildWheel(r: RobotSpec, omni: boolean) {
  const { drive, appearance: a } = r;
  const [D, W] = [drive.wheelDiameter, drive.wheelWidth];
  const g = new THREE.Group();
  g.userData.radiusMm = D / 2;
  const tire = mat(a.wheels, "matte");
  const hub = mat(a.accent, "plastic");
  const R = omni ? D * 0.42 : D / 2;
  const rim = R * (omni ? 0.8 : 0.74);
  const key = `${D}-${W}-${omni}`;
  const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48).rotateZ(Math.PI / 2).scale(MM, MM, MM);
  const [e, s] = [W / 2, Math.min(W * 0.16, 3)];
  g.add(solid(geo(`robot-tire-${key}`, () => lathe([[rim, -e], [R - s, -e], [R - s * 0.3, -e + s * 0.35], [R, -e + s], [R, e - s], [R - s * 0.3, e - s * 0.35], [R - s, e], [rim, e], [rim, -e]])), tire));
  g.add(
    solid(
      geo(`robot-rim-${key}`, () => {
        const face = new THREE.Shape().absarc(0, 0, rim, 0, Math.PI * 2, false) as THREE.Shape;
        const [r0, r1] = [rim * 0.36, rim * 0.84];
        for (let i = 0; i < 5; i++) {
          const [t0, t1] = [(i / 5) * Math.PI * 2 + 0.2, ((i + 1) / 5) * Math.PI * 2 - 0.2];
          const p = new THREE.Path();
          p.moveTo(Math.cos(t0) * r1, Math.sin(t0) * r1).absarc(0, 0, r1, t0, t1, false);
          p.lineTo(Math.cos(t1 - 0.12) * r0, Math.sin(t1 - 0.12) * r0).absarc(0, 0, r0, t1 - 0.12, t0 + 0.12, true);
          face.holes.push(p);
        }
        return new THREE.ExtrudeGeometry(face, { depth: W * 0.62, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -W * 0.31).rotateY(Math.PI / 2).scale(MM, MM, MM);
      }),
      hub,
    ),
  );
  g.add(mesh(axleCyl(), mat(METAL, "metal"), W * 0.72 * MM, 0.005, 0.005));
  const block = geo("robot-tread", () => new THREE.BoxGeometry(1, 1, 1));
  if (omni) {
    const roller = mat("#4a4d50", "matte");
    for (let i = 0; i < 10; i++) {
      const th = (i / 10) * Math.PI * 2;
      const o = mesh(geo("robot-roller", () => new THREE.CapsuleGeometry(0.5, 1.2, 6, 14).rotateX(Math.PI / 2).scale(1, 1, 0.45)), roller, D * 0.15 * MM, D * 0.15 * MM, D * 0.24 * MM, 0, Math.cos(th) * D * 0.425 * MM, Math.sin(th) * D * 0.425 * MM);
      o.rotation.x = th;
      g.add(o);
    }
  } else {
    const n = Math.max(18, Math.round(D / 2.6));
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const side = i % 2 ? 1 : -1;
      const o = mesh(block, tire, W * 0.46 * MM, D * 0.018 * MM, D * 0.05 * MM, side * W * 0.24 * MM, Math.cos(th) * R * MM, Math.sin(th) * R * MM);
      o.rotation.x = th;
      g.add(o);
    }
  }
  return g;
}

/** esteira: laço em volta das rodas de um lado, com garras */
function buildBelt(r: RobotSpec, x: number) {
  const { drive, appearance: a } = r;
  const R = drive.wheelDiameter / 2;
  const L = drive.wheelBase / 2;
  const W = drive.wheelWidth;
  const t = Math.min(R * 0.2, 4);
  const loop = <T extends THREE.Path>(rad: number, p: T) => {
    p.moveTo(-L, -rad).lineTo(L, -rad);
    p.absarc(L, 0, rad, -Math.PI / 2, Math.PI / 2, false).lineTo(-L, rad);
    p.absarc(-L, 0, rad, Math.PI / 2, (3 * Math.PI) / 2, false);
    return p;
  };
  const g = new THREE.Group();
  g.position.set(x, R * MM, drive.axleY * MM);
  const rubber = mat(a.wheels, "matte");
  const shape = loop(R - 1, new THREE.Shape());
  shape.holes.push(loop(R - 1 - t, new THREE.Path()));
  g.add(solid(new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -W / 2).rotateY(-Math.PI / 2).scale(MM, MM, MM), rubber));
  // garras igualmente espaçadas ao longo do laço
  const [flat, turn] = [2 * L, Math.PI * (R - 0.5)];
  const n = Math.round((2 * (flat + turn)) / 9);
  for (let i = 0; i < n; i++) {
    let s = (i / n) * 2 * (flat + turn);
    let [z, y, th] = [0, 0, 0];
    if (s < flat) [z, y, th] = [-L + s, -(R - 0.5), 0];
    else if ((s -= flat) < turn) {
      th = -s / (R - 0.5);
      [z, y] = [L - Math.sin(th) * (R - 0.5), -Math.cos(th) * (R - 0.5)];
    } else if ((s -= turn) < flat) [z, y, th] = [L - s, R - 0.5, 0];
    else {
      th = -(s - flat) / (R - 0.5) + Math.PI;
      [z, y] = [-L - Math.sin(th) * (R - 0.5), -Math.cos(th) * (R - 0.5)];
    }
    const o = mesh(geo("robot-tread", () => new THREE.BoxGeometry(1, 1, 1)), rubber, W * MM, 0.0018, 0.0032, 0, y * MM, z * MM);
    o.rotation.x = th;
    g.add(o);
  }
  return g;
}

function buildDrive(body: THREE.Group, r: RobotSpec, rig: RigParts) {
  const { drive, chassis } = r;
  const R = drive.wheelDiameter / 2;
  const tracks = drive.kind === "tracks";
  for (const w of robotWheels(r)) {
    const holder = pivot(-w.x * MM, R * MM, w.y * MM);
    holder.rotation.y = -w.yaw * RAD;
    // dentro da esteira a roda é um pouco menor, para não atravessar o laço
    const wheel = buildWheel(r, drive.kind === "omni");
    if (tracks) wheel.scale.setScalar(0.78);
    holder.add(wheel);
    body.add(holder);
    rig.wheels.push(wheel);

    // motor do lado de dentro, com o eixo no centro da roda
    const side = Math.sign(w.x);
    const inner = Math.abs(w.x) - drive.wheelWidth / 2;
    const back = w.y < drive.axleY - 1;
    const motor = partDef(drive.kind === "omni" ? "motor-25d" : "tt-motor")!;
    const shaft = motor.motor!.shaft;
    if (drive.kind !== "omni" && inner > motor.size[0] + 2 && R - shaft.z > 2) {
      const g = drawPart(newPart(motor.id, { x: side * (inner - motor.size[0] / 2 - 3), y: w.y - (back ? -1 : 1) * shaft.y, z: R - shaft.z, yaw: back ? 180 : 0 }), rig);
      if (g) body.add(g);
      body.add(mesh(axleCyl(), mat("#e8e6df", "plastic"), 0.008, 0.0054, 0.0054, -side * (inner - 1) * MM, R * MM, w.y * MM));
    } else {
      const len = Math.min(inner, 32);
      if (len > 4) {
        const m = mesh(axleCyl(), mat(METAL, "metal"), len * MM, Math.min(R * 0.8, 24) * MM, Math.min(R * 0.8, 24) * MM, side * (drive.wheelWidth / 2 + len / 2) * MM);
        holder.add(m);
      }
    }
  }
  if (tracks) for (const s of [-1, 1]) body.add(buildBelt(r, (s * drive.trackWidth * MM) / 2));
  if (drive.kind === "two-wheel" && drive.casterY !== null) {
    const cd = Math.max(8, Math.min(chassis.clearance, 18));
    const z = drive.casterY * MM;
    body.add(mesh(unitSphere(), mat(METAL, "metal"), cd * MM, cd * MM, cd * MM, 0, 0, z));
    const gap = chassis.clearance - cd * 0.45;
    if (gap > 0) body.add(mesh(unitCyl(24), mat(DARK, "plastic"), cd * 1.25 * MM, gap * MM, cd * 1.25 * MM, 0, cd * 0.45 * MM, z));
  }
}

/** peça real que representa cada sensor quando a pessoa não escolheu uma */
const SENSOR_PART: Record<SensorKind, string> = { line: "tcrt5000", color: "tcs34725", distance: "hc-sr04", touch: "microswitch", gyro: "mpu6050" };

/** a leitura do sensor fica em (x, y, z); a peça vai em volta dela */
function sensorPart(s: RobotSensor): RobotPart {
  const own = s.model ? partDef(s.model) : undefined;
  const def = own?.sensor?.kinds.includes(s.kind) && !own.sensor.offsets ? own : partDef(SENSOR_PART[s.kind])!;
  const [, l, h] = def.size;
  if (s.kind === "line" || s.kind === "color") return newPart(def.id, { x: s.x, y: s.y, z: s.z });
  const yaw = (Math.round(s.angle) + 360) % 360;
  const reach = s.kind === "gyro" ? 0 : l / 2;
  return newPart(def.id, { x: s.x - Math.sin(yaw * RAD) * reach, y: s.y - Math.cos(yaw * RAD) * reach, z: Math.max(0, s.z - h / 2), yaw });
}

function buildSensors(body: THREE.Group, r: RobotSpec, rig: RigParts, detail: RobotDetail) {
  const { chassis: c } = r;
  /** suporte fino da carroceria até o que ficou para fora dela */
  const arm = (x: number, y: number, z: number, w: number) => {
    const reach = y - c.length / 2 + 14;
    if (reach < 4 || z >= c.clearance + c.height) return;
    body.add(mesh(unitBox(), mat(DARK, "plastic"), w * MM, 0.0025, reach * MM, -x * MM, Math.max(z, c.clearance - 2.5) * MM, (y - reach / 2 + 2) * MM));
    const drop = c.clearance - 2.5 - z;
    if (drop > 1) for (const s of [-1, 1]) body.add(mesh(unitCyl(10), mat(BRASS, "metal"), 0.0045, drop * MM, 0.0045, -(x + s * (w / 2 - 4)) * MM, z * MM, (y - 2) * MM));
  };

  // sensores de linha lado a lado viram uma barra só, com um par emissor e receptor em cada leitura
  const rows = new Map<string, RobotSensor[]>();
  for (const s of r.sensors) if (s.kind === "line") rows.set(`${Math.round(s.y)}|${Math.round(s.z)}`, [...(rows.get(`${Math.round(s.y)}|${Math.round(s.z)}`) ?? []), s]);
  const inBar = new Set<string>();
  for (const row of rows.values()) {
    const xs = row.map((s) => s.x);
    const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
    const w = hi - lo + 16;
    if (row.length > 1) {
      row.forEach((s) => inBar.add(s.id));
      body.add(solid(new THREE.BoxGeometry(w * MM, 0.0016, 0.017), mat("#16181d", "plastic"), (-(lo + hi) / 2) * MM, (row[0].z + 7) * MM, row[0].y * MM));
    }
    arm((lo + hi) / 2, row[0].y, row[0].z + (row.length > 1 ? 7.8 : 9), Math.max(18, Math.min(w, c.width * 0.6)));
  }

  for (const s of r.sensors) {
    const hi = detail.highlight === s.id;
    let at: THREE.Object3D | null;
    if (inBar.has(s.id)) {
      at = pivot(-s.x * MM, s.z * MM, s.y * MM);
      at.add(mesh(unitBox(), hi ? mat(HILITE, "emissive") : mat("#101113", "plastic"), 0.0102, 0.0062, 0.0058));
      at.add(mesh(unitSphere(), mat("#9fb4d8", "plastic"), 0.0036, 0.003, 0.0036, 0.0025, -0.0009), mesh(unitSphere(), mat("#0b0b0d", "plastic"), 0.0036, 0.003, 0.0036, -0.0025, -0.0009));
    } else at = drawPart(sensorPart(s), rig, hi);
    if (!at) continue;
    if (detail.pickParts) {
      at.userData.pickId = `sensor:${s.id}`;
      at.userData.pickKind = "participant";
    }
    body.add(at);
    if (s.kind === "color") arm(s.x, s.y, s.z + 4, 16);
    if (detail.beams) for (const o of beam(s, hi)) body.add(o);
  }
}

function beam(s: RobotSensor, hi: boolean): THREE.Object3D[] {
  const glow = mat(hi ? "#f59e0b" : BEAM, "emissive", "none", hi ? 0.34 : 0.16);
  const still = (o: THREE.Mesh) => {
    o.castShadow = o.receiveShadow = false;
    o.raycast = () => {};
    return o;
  };
  if (s.kind === "distance") {
    const len = s.range * MM;
    const rad = len * Math.tan((s.fov / 2) * RAD);
    // cone com a ponta no sensor e a base no alcance máximo
    const cone = still(new THREE.Mesh(geo("robot-beam", () => new THREE.ConeGeometry(1, 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2)), glow));
    cone.scale.set(rad, rad, len);
    const g = pivot(-s.x * MM, s.z * MM, s.y * MM);
    g.rotation.y = -s.angle * RAD;
    g.add(cone);
    return [g];
  }
  if (s.kind === "line" || s.kind === "color") {
    const spot = still(new THREE.Mesh(geo("robot-spot", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 24)), mat(hi ? "#f59e0b" : "#ef4444", "emissive", "none", 0.75)));
    spot.scale.set(s.spot * MM, 0.0006, s.spot * MM);
    spot.position.set(-s.x * MM, 0.0012, s.y * MM);
    return [spot];
  }
  return [];
}

/** garra ou pá, com o servo que a move; as pontas descem até onde ficam as vítimas */
function buildGripper(body: THREE.Group, r: RobotSpec, rig: RigParts) {
  const g = r.gripper;
  if (!g) return;
  const metal = mat(METAL, "metal");
  const dark = mat(DARK, "plastic");
  const paint = mat(r.appearance.accent, "plastic");
  const reach = g.reach * MM;
  const open = g.opening * MM;
  const arm = pivot(0, g.z * MM, g.y * MM);
  rig.arm = arm;
  body.add(arm);
  const servo = drawPart(newPart("sg90", { roll: 90, x: 0, y: 0, z: -6 }), rig);
  if (servo) {
    servo.position.z -= 0.014;
    arm.add(servo);
  }
  arm.add(mesh(axleCyl(), metal, Math.min(open * 0.7, 0.062), 0.004, 0.004));
  const drop = Math.max(0, g.z * MM - 0.014);

  if (g.kind === "scoop") {
    const back = reach * 0.35;
    for (const s of [-1, 1]) arm.add(mesh(unitBox(), dark, 0.0035, 0.011, back + 0.006, s * open * 0.3, -0.0055, back / 2));
    const tray = pivot(0, -drop, back);
    const d = reach - back;
    // chapa dobrada: fundo, costas inclinadas e abas, com o lábio fino na frente
    const side = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(d, 0), new THREE.Vector2(d, 0.006), new THREE.Vector2(0.006, drop + 0.012), new THREE.Vector2(0, drop + 0.012)]);
    for (const s of [-1, 1]) tray.add(solid(new THREE.ExtrudeGeometry(side, { depth: 0.002, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.001, 0, 0), paint, (s * open) / 2, -0.011, 0));
    tray.add(mesh(unitBox(), paint, open, 0.002, d, 0, -0.011, d / 2), mesh(unitBox(), paint, open, drop + 0.012, 0.002, 0, -0.011, 0.001));
    arm.add(tray);
    return;
  }

  const wrist = reach * 0.4;
  for (const s of [-1, 1]) arm.add(mesh(unitBox(), dark, 0.003, 0.012, wrist + 0.006, s * 0.011, -0.006, wrist / 2));
  arm.add(mesh(unitBox(), dark, open * 0.62, 0.003, 0.026, 0, 0.005, wrist), mesh(unitBox(), dark, open * 0.62, 0.003, 0.026, 0, -0.008, wrist));
  // dedo cortado em chapa: desce do pulso e fecha em volta da bola
  const finger = reach - wrist;
  const x = open * 0.12;
  for (const s of [-1, 1] as const) {
    const f = pivot(s * open * 0.3, 0, wrist);
    f.add(mesh(unitCyl(18), metal, 0.007, 0.018, 0.007, 0, -0.009));
    f.add(mesh(unitBox(), paint, open * 0.16, 0.003, 0.012, s * x * 0.6, -0.0015, finger * 0.12));
    f.add(mesh(unitBox(), paint, 0.003, drop + 0.014, 0.014, s * open * 0.18, -drop - 0.012, finger * 0.16));
    f.add(mesh(unitBox(), paint, 0.003, 0.026, finger * 0.72, s * open * 0.18, -drop - 0.012, finger * 0.52));
    const tip = mesh(unitBox(), paint, open * 0.2, 0.026, 0.003, s * open * 0.1, -drop - 0.012, finger * 0.93);
    tip.rotation.y = s * 0.5;
    f.add(tip, mesh(unitBox(), mat("#2b2c2e", "matte"), 0.0024, 0.02, finger * 0.5, s * (open * 0.18 - 0.0026), -drop - 0.009, finger * 0.5));
    if (s < 0) rig.clawL = f;
    else rig.clawR = f;
    arm.add(f);
  }
}

export function buildRobot(r: RobotSpec, detail: RobotDetail = {}): RigParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const rig: RigParts = { root, body, wheels: [], ledColor: r.appearance.led };
  if (r.parts.length) {
    buildParts(body, r, rig, detail);
    buildGripper(body, r, rig);
    if (detail.beams) for (const s of r.sensors) for (const o of beam(s, false)) body.add(o);
    return rig;
  }
  rig.led = buildChassis(body, r, rig);
  buildDrive(body, r, rig);
  buildSensors(body, r, rig, detail);
  buildGripper(body, r, rig);
  return rig;
}

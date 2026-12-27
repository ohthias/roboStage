/**
 * Robô do Criador de Robôs em 3D (three.js puro, no mesmo motor dos palcos).
 * As peças ficam onde o `RobotSpec` diz: rodas, sensores e garra saem das
 * medidas, então o desenho serve para conferir a montagem.
 *
 * Eixos do modelo: a frente aponta para +Z e a direita do robô para −X.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { RobotSensor, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotWheels } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { buildParts } from "@/features/quickbrick/shared/lib/stage3d/parts";
import { geo, mat, mesh, MM, pivot, unitBox, unitCone, unitCyl, unitSphere, type RigParts } from "@/features/quickbrick/shared/lib/stage3d/procedural";

/** opções do editor; nas cenas e arenas ficam desligadas */
export interface RobotDetail {
  /** feixe dos sensores de distância e área lida no chão */
  beams?: boolean;
  /** sensor ou peça em destaque */
  highlight?: string | null;
  /** cada sensor (`sensor:<id>`) ou peça (`part:<id>`) responde ao clique */
  pickParts?: boolean;
}

const PCB = "#0f766e";
const METAL = "#cbd5e1";
const DARK = "#111827";
const HILITE = "#38bdf8";
const BEAM = "#38bdf8";
const RAD = Math.PI / 180;

/** cilindro com o eixo na horizontal, de um lado ao outro do robô */
const axleCyl = () => geo("robot-axle", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 28).rotateZ(Math.PI / 2));
/** cilindro com o eixo para a frente */
const fwdCyl = () => geo("robot-fwd", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 20).rotateX(Math.PI / 2));

function rounded(m: THREE.Material, w: number, h: number, d: number, y: number, radius: number) {
  const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2.1, h / 2.1, d / 2.1)), m);
  o.position.y = y + h / 2;
  o.castShadow = o.receiveShadow = true;
  return o;
}

function buildChassis(body: THREE.Group, r: RobotSpec) {
  const { chassis: c, appearance: a } = r;
  const w = c.width * MM;
  const d = c.length * MM;
  const h = c.height * MM;
  const y0 = c.clearance * MM;
  const main = mat(a.body, "plastic");
  const accent = mat(a.accent, "plastic");
  const metal = mat(METAL, "metal");
  const t = Math.min(0.004, h * 0.2);
  // onde ficam a placa e as marcas de frente
  const top = y0 + h;

  if (c.shape === "plates") {
    body.add(rounded(main, w, t, d, y0, 0.002), rounded(main, w * 0.94, t, d * 0.86, top - t, 0.002));
    const px = w * 0.38;
    const pz = d * 0.34;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.add(mesh(unitCyl(10), metal, 0.006, h - 2 * t, 0.006, sx * px, y0 + t, sz * pz));
    // bateria entre as placas
    const bh = Math.min(0.022, (h - 2 * t) * 0.7);
    if (bh > 0.004) body.add(rounded(mat("#334155", "plastic"), w * 0.5, bh, d * 0.42, y0 + t, 0.003));
  } else if (c.shape === "round") {
    body.add(mesh(unitCyl(48), main, w, h * 0.82, d, 0, y0));
    body.add(mesh(unitCyl(48), accent, w * 1.01, h * 0.07, d * 1.01, 0, y0 + h * 0.3));
    body.add(mesh(unitCyl(48), main, w * 0.86, h * 0.18, d * 0.86, 0, y0 + h * 0.82));
  } else if (c.shape === "rounded") {
    body.add(rounded(main, w, h, d, y0, Math.min(w, d, h) * 0.28));
    body.add(rounded(accent, w * 1.01, h * 0.1, d * 0.7, y0 + h * 0.4, 0.002));
  } else {
    body.add(rounded(main, w, h, d, y0, 0.003));
    body.add(mesh(unitBox(), accent, w * 1.01, h * 0.1, d * 0.8, 0, y0 + h * 0.4));
  }

  // placa controladora
  const bw = Math.min(w * 0.6, 0.075);
  const bd = Math.min(d * 0.42, 0.06);
  const bz = -d * 0.12;
  body.add(mesh(unitBox(), mat(PCB, "plastic"), bw, 0.002, bd, 0, top + 0.002, bz));
  body.add(mesh(unitBox(), mat(DARK, "plastic"), bw * 0.32, 0.004, bd * 0.3, 0, top + 0.004, bz));
  body.add(mesh(unitBox(), mat(METAL, "metal"), bw * 0.2, 0.007, bd * 0.24, bw * 0.3, top + 0.004, bz - bd * 0.36));

  // seta da frente
  const arrow = new THREE.Mesh(unitCone(), accent);
  arrow.scale.set(w * 0.2, d * 0.14, 0.002);
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(0, top + 0.0015, d * 0.2);
  body.add(arrow);

  const led = mesh(unitSphere(), mat(a.led, "emissive"), 0.009, 0.009, 0.009, -bw * 0.35, top + 0.004, bz + bd * 0.4);
  body.add(led);
  return led;
}

function buildWheel(r: RobotSpec, omni: boolean) {
  const { drive, appearance: a } = r;
  const D = drive.wheelDiameter * MM;
  const W = drive.wheelWidth * MM;
  const g = new THREE.Group();
  g.userData.radiusMm = drive.wheelDiameter / 2;
  const tire = mat(a.wheels, "matte");
  const hub = mat(a.accent, "plastic");
  g.add(mesh(axleCyl(), tire, W, omni ? D * 0.86 : D, omni ? D * 0.86 : D));
  g.add(mesh(axleCyl(), hub, W * 1.04, D * 0.58, D * 0.58));
  // raios: deixam o giro visível
  for (let i = 0; i < 3; i++) {
    const s = mesh(geo("robot-spoke", () => new THREE.BoxGeometry(1, 1, 1)), mat(DARK, "plastic"), W * 1.08, D * 0.5, D * 0.07);
    s.rotation.x = (i * Math.PI) / 3;
    g.add(s);
  }
  if (omni) {
    const roller = mat("#94a3b8", "plastic");
    for (let i = 0; i < 9; i++) {
      const th = (i / 9) * Math.PI * 2;
      const o = mesh(unitSphere(), roller, W * 0.9, D * 0.17, D * 0.3, 0, Math.cos(th) * D * 0.42, Math.sin(th) * D * 0.42);
      o.rotation.x = th;
      g.add(o);
    }
  } else {
    // garras do pneu
    const n = 12;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const o = mesh(geo("robot-spoke", () => new THREE.BoxGeometry(1, 1, 1)), tire, W, D * 0.03, D * 0.06, 0, Math.cos(th) * D * 0.49, Math.sin(th) * D * 0.49);
      o.rotation.x = th;
      g.add(o);
    }
  }
  return g;
}

/** esteira: laço em volta das rodas de um lado */
function buildBelt(r: RobotSpec, x: number) {
  const { drive, appearance: a } = r;
  const R = (drive.wheelDiameter / 2) * MM;
  const L = (drive.wheelBase / 2) * MM;
  const W = drive.wheelWidth * MM;
  const t = Math.min(R * 0.22, 0.005);
  const loop = (rad: number, p: THREE.Path) => {
    p.moveTo(-L, -rad);
    p.lineTo(L, -rad);
    p.absarc(L, 0, rad, -Math.PI / 2, Math.PI / 2, false);
    p.lineTo(-L, rad);
    p.absarc(-L, 0, rad, Math.PI / 2, (3 * Math.PI) / 2, false);
    return p;
  };
  const shape = loop(R, new THREE.Shape()) as THREE.Shape;
  shape.holes.push(loop(R - t, new THREE.Path()));
  const g = new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false, curveSegments: 14 });
  g.translate(0, 0, -W / 2).rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat(a.wheels, "matte"));
  m.position.set(x, R, drive.axleY * MM);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function buildDrive(body: THREE.Group, r: RobotSpec, wheels: THREE.Object3D[]) {
  const { drive, chassis } = r;
  const R = (drive.wheelDiameter / 2) * MM;
  const tracks = drive.kind === "tracks";
  for (const w of robotWheels(r)) {
    const holder = pivot(-w.x * MM, R, w.y * MM);
    holder.rotation.y = -w.yaw * RAD;
    // dentro da esteira a roda é um pouco menor, para não atravessar o laço
    const wheel = buildWheel(r, drive.kind === "omni");
    if (tracks) wheel.scale.setScalar(0.78);
    holder.add(wheel);
    body.add(holder);
    wheels.push(wheel);
    // motor, do lado de dentro da roda
    const inner = Math.sign(w.x) * (Math.abs(w.x) - drive.wheelWidth / 2);
    const len = Math.min(Math.abs(inner), 32) * MM;
    if (len > 0.004) {
      const side = Math.min(R * 0.7, 0.02);
      const mx = -(inner * MM) + (Math.sign(w.x) * len) / 2;
      body.add(mesh(axleCyl(), mat("#e5e7eb", "metal"), len, side, side, mx, R, w.y * MM));
    }
  }
  if (tracks) for (const s of [-1, 1]) body.add(buildBelt(r, (s * drive.trackWidth * MM) / 2));
  if (drive.kind === "two-wheel" && drive.casterY !== null) {
    const cd = Math.max(0.008, Math.min(chassis.clearance * MM, 0.022));
    body.add(mesh(unitSphere(), mat(METAL, "metal"), cd, cd, cd, 0, cd / 2, drive.casterY * MM));
    const gap = chassis.clearance * MM - cd;
    if (gap > 0) body.add(mesh(unitCyl(12), mat(DARK, "plastic"), cd * 0.7, gap + cd * 0.3, cd * 0.7, 0, cd * 0.7, drive.casterY * MM));
  }
}

function sensorBody(s: RobotSensor, hi: boolean) {
  const g = new THREE.Group();
  const pick = (c: string, k: Parameters<typeof mat>[1] = "plastic") => (hi ? mat(HILITE, "emissive") : mat(c, k));
  const box = unitBox();
  switch (s.kind) {
    case "line":
      g.add(mesh(box, pick("#1f2937"), 0.011, 0.004, 0.013));
      g.add(mesh(unitSphere(), mat("#fb7185", "emissive"), 0.003, 0.003, 0.003, 0.0025, -0.001, 0));
      g.add(mesh(unitSphere(), mat("#0f172a", "plastic"), 0.003, 0.003, 0.003, -0.0025, -0.001, 0));
      break;
    case "color":
      g.add(mesh(box, pick("#7c3aed"), 0.018, 0.004, 0.018));
      ["#ef4444", "#22c55e", "#3b82f6"].forEach((c, i) => g.add(mesh(unitSphere(), mat(c, "emissive"), 0.004, 0.003, 0.004, (i - 1) * 0.0052, -0.001, 0)));
      break;
    case "distance":
      g.add(mesh(box, pick("#1d4ed8"), 0.044, 0.02, 0.003, 0, -0.01, 0));
      for (const sx of [-1, 1]) {
        g.add(mesh(fwdCyl(), mat(METAL, "metal"), 0.016, 0.016, 0.012, sx * 0.012, 0, 0.0075));
        g.add(mesh(fwdCyl(), mat("#0f172a", "matte"), 0.012, 0.012, 0.0125, sx * 0.012, 0, 0.0078));
      }
      break;
    case "touch":
      g.add(mesh(box, pick("#1f2937"), 0.02, 0.012, 0.012, 0, -0.006, 0));
      g.add(mesh(box, mat("#ef4444", "plastic"), 0.03, 0.01, 0.003, 0, -0.005, 0.009));
      break;
    case "gyro":
      g.add(mesh(box, pick("#7e22ce"), 0.02, 0.002, 0.016));
      g.add(mesh(box, mat(DARK, "plastic"), 0.006, 0.002, 0.006, 0, 0.002, 0));
      break;
  }
  return g;
}

function buildSensors(body: THREE.Group, r: RobotSpec, detail: RobotDetail) {
  for (const s of r.sensors) {
    const hi = detail.highlight === s.id;
    const at = pivot(-s.x * MM, s.z * MM, s.y * MM);
    at.rotation.y = -s.angle * RAD;
    at.add(sensorBody(s, hi));
    if (detail.pickParts) {
      at.userData.pickId = `sensor:${s.id}`;
      at.userData.pickKind = "participant";
    }
    body.add(at);
    if (detail.beams) for (const o of beam(s, hi)) body.add(o);
  }
  // barra que segura os sensores de linha alinhados
  const rows = new Map<number, RobotSensor[]>();
  for (const s of r.sensors) if (s.kind === "line") rows.set(Math.round(s.y), [...(rows.get(Math.round(s.y)) ?? []), s]);
  for (const row of rows.values()) {
    if (row.length < 2) continue;
    const xs = row.map((s) => s.x);
    const lo = Math.min(...xs);
    const hi = Math.max(...xs);
    const z = Math.max(...row.map((s) => s.z));
    body.add(mesh(unitBox(), mat(PCB, "plastic"), (hi - lo + 16) * MM, 0.002, 0.016, (-(lo + hi) / 2) * MM, z * MM + 0.004, row[0].y * MM));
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

function buildGripper(body: THREE.Group, r: RobotSpec, rig: RigParts) {
  const g = r.gripper;
  if (!g) return;
  const metal = mat(METAL, "metal");
  const dark = mat("#374151", "plastic");
  const accent = mat(r.appearance.accent, "plastic");
  const reach = g.reach * MM;
  const open = g.opening * MM;
  const arm = pivot(0, g.z * MM, g.y * MM);
  rig.arm = arm;
  body.add(arm);
  arm.add(mesh(axleCyl(), dark, Math.min(open, 0.05), 0.016, 0.016));
  // as pontas descem até perto do chão, onde ficam as vítimas
  const drop = Math.max(0, g.z * MM - 0.014);
  if (g.kind === "scoop") {
    const back = reach * 0.35;
    for (const s of [-1, 1]) arm.add(mesh(unitBox(), metal, 0.006, 0.006, back, s * open * 0.3, -0.003, back / 2));
    const tray = pivot(0, -drop, back);
    const d = reach - back;
    tray.add(mesh(unitBox(), accent, open, 0.003, d, 0, -0.008, d / 2));
    tray.add(mesh(unitBox(), accent, open, drop + 0.01, 0.003, 0, -0.008, 0));
    for (const s of [-1, 1]) tray.add(mesh(unitBox(), accent, 0.003, 0.026, d, (s * open) / 2, -0.008, d / 2));
    arm.add(tray);
    return;
  }
  const wrist = reach * 0.4;
  arm.add(mesh(unitBox(), metal, 0.012, 0.008, wrist, 0, -0.004, wrist / 2));
  arm.add(mesh(unitBox(), dark, open * 0.72, 0.012, 0.014, 0, -0.006, wrist));
  const finger = reach - wrist;
  for (const s of [-1, 1] as const) {
    const f = pivot(s * open * 0.36, 0, wrist);
    f.add(mesh(unitBox(), accent, 0.006, drop + 0.012, 0.01, s * open * 0.12, -drop - 0.006, finger * 0.25));
    f.add(mesh(unitBox(), accent, 0.006, 0.022, finger * 0.75, s * open * 0.12, -drop - 0.006, finger * 0.62));
    f.add(mesh(unitBox(), accent, open * 0.12, 0.008, 0.01, s * open * 0.06, -0.004, finger * 0.25));
    f.add(mesh(unitBox(), accent, open * 0.2, 0.022, 0.005, s * open * 0.03, -drop - 0.006, finger - 0.003));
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
  rig.led = buildChassis(body, r);
  buildDrive(body, r, rig.wheels);
  buildSensors(body, r, detail);
  buildGripper(body, r, rig);
  return rig;
}

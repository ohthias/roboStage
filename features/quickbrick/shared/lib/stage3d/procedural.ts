/**
 * Modelos procedurais leves (cenografia, estruturas, robôs e atores), com
 * reaproveitamento de geometrias e materiais. Tudo em metros, Y para cima,
 * frente do modelo apontando para +Z local.
 */
import * as THREE from "three";
import type { MaterialKind, StageObject, TextureKind } from "@/features/quickbrick/shared/lib/stage-core/contract";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { buildArenaProp, victim } from "@/features/quickbrick/shared/lib/stage3d/arena-props";
import { buildRobot, type RobotDetail } from "@/features/quickbrick/shared/lib/stage3d/robot";

export const MM = 0.001;

/* ------------------------------------------------------------------ */
/*                       caches de geometria/material                 */
/* ------------------------------------------------------------------ */

/**
 * O three guarda, em cada geometria, material e textura, um aviso para cada tela
 * que os usou. Como os caches vivem mais que as telas, quem fecha uma chama
 * `releaseShared`: a memória de vídeo e a tela antiga são soltas, e o que ainda
 * estiver em uso volta sozinho no próximo quadro.
 */
const shared = new Set<{ dispose(): void }>();
export function keep<T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(o: T): T {
  o.userData.shared = true;
  shared.add(o);
  return o;
}
export const releaseShared = () => shared.forEach((o) => o.dispose());

const geoCache = new Map<string, THREE.BufferGeometry>();
export function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) {
    g = keep(make());
    geoCache.set(key, g);
  }
  return g;
}

export const unitBox = () => geo("box", () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
export const unitCyl = (seg = 24) => geo(`cyl${seg}`, () => new THREE.CylinderGeometry(0.5, 0.5, 1, seg).translate(0, 0.5, 0));
export const unitSphere = () => geo("sphere", () => new THREE.SphereGeometry(0.5, 24, 16).translate(0, 0.5, 0));
export const unitCone = () => geo("cone", () => new THREE.ConeGeometry(0.5, 1, 20).translate(0, 0.5, 0));

const texCache = new Map<string, THREE.Texture>();
function proceduralTexture(kind: TextureKind): THREE.Texture | null {
  if (kind === "none" || typeof document === "undefined") return null;
  const hit = texCache.get(kind);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 128, 128);
  if (kind === "wood") {
    for (let y = 0; y < 128; y += 2) {
      g.fillStyle = `rgba(0,0,0,${0.05 + 0.08 * Math.abs(Math.sin(y * 0.21) + Math.sin(y * 0.047))})`;
      g.fillRect(0, y, 128, 2);
    }
  } else if (kind === "checker") {
    g.fillStyle = "rgba(0,0,0,.18)";
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32);
  } else if (kind === "stripes") {
    g.fillStyle = "rgba(0,0,0,.18)";
    for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 16, 128);
  } else if (kind === "grid") {
    g.strokeStyle = "rgba(0,0,0,.25)";
    g.lineWidth = 2;
    for (let x = 0; x <= 128; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 128);
      g.moveTo(0, x);
      g.lineTo(128, x);
      g.stroke();
    }
  } else if (kind === "noise") {
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`;
      g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
  }
  const t = keep(new THREE.CanvasTexture(c));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(kind, t);
  return t;
}

const matCache = new Map<string, THREE.Material>();
/** arrastar um seletor de cor cria um material por tom: os mais antigos saem do cache */
const MAX_MATERIALS = 300;
export function mat(color: string, kind: MaterialKind = "matte", texture: TextureKind = "none", opacity = 1): THREE.MeshStandardMaterial {
  const k = `${color}|${kind}|${texture}|${opacity.toFixed(2)}`;
  let m = matCache.get(k) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    const params: THREE.MeshStandardMaterialParameters = {
      color: new THREE.Color(color),
      roughness: kind === "metal" ? 0.35 : kind === "plastic" ? 0.45 : kind === "glass" ? 0.05 : kind === "fabric" ? 0.95 : 0.8,
      metalness: kind === "metal" ? 0.8 : 0,
      transparent: opacity < 1 || kind === "glass",
      opacity: kind === "glass" ? Math.min(opacity, 0.35) : opacity,
      map: proceduralTexture(texture),
    };
    if (kind === "emissive") {
      params.emissive = new THREE.Color(color);
      params.emissiveIntensity = 0.9;
    }
    m = keep(new THREE.MeshStandardMaterial(params));
    matCache.set(k, m);
    if (matCache.size > MAX_MATERIALS) {
      const [oldest, old] = matCache.entries().next().value!;
      matCache.delete(oldest);
      // pode estar em uso: quem ainda o tem passa a descartá-lo junto com a peça
      old.userData.shared = false;
      shared.delete(old);
    }
  }
  return m;
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.scale.set(Math.max(sx, 1e-4), Math.max(sy, 1e-4), Math.max(sz, 1e-4));
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

/* ------------------------------------------------------------------ */
/*                           objetos do palco                         */
/* ------------------------------------------------------------------ */

/** grupo com a base no chão (y = 0), centrado em x/z, já no tamanho real (sem a escala do objeto) */
export function buildObject(o: StageObject): THREE.Group {
  if (o.prop) return buildArenaProp(o.prop, o);
  const g = new THREE.Group();
  const w = o.w * MM;
  const d = o.d * MM;
  const h = Math.max(o.h, 1) * MM;
  const t = Math.max(o.thickness, 1) * MM;
  const m = mat(o.color, o.material, o.texture);
  switch (o.kind) {
    case "ramp": {
      const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(-d / 2, h)]);
      const eg = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
      eg.rotateY(Math.PI / 2);
      eg.translate(-w / 2, 0, 0);
      const r = new THREE.Mesh(eg, m);
      r.castShadow = r.receiveShadow = true;
      g.add(r);
      break;
    }
    case "stairs": {
      const n = Math.max(2, Math.round(o.h / Math.max(80, Math.min(200, o.thickness))));
      for (let i = 0; i < n; i++) {
        const sh = (h * (i + 1)) / n;
        const sd = d / n;
        g.add(mesh(unitBox(), m, w, sh, sd, 0, 0, d / 2 - sd * (i + 0.5)));
      }
      break;
    }
    case "tunnel":
      g.add(mesh(unitBox(), m, t, h, d, -w / 2 + t / 2));
      g.add(mesh(unitBox(), m, t, h, d, w / 2 - t / 2));
      g.add(mesh(unitBox(), m, w, t, d, 0, h - t));
      break;
    case "tree":
      g.add(mesh(unitCyl(10), mat("#78350f", "wood", "wood"), w * 0.16, h * 0.45, w * 0.16));
      g.add(mesh(unitCone(), m, w, h * 0.65, d, 0, h * 0.35));
      break;
    case "rock": {
      const r = new THREE.Mesh(geo("rock", () => new THREE.DodecahedronGeometry(0.5, 0).translate(0, 0.5, 0)), m);
      r.scale.set(w, h, d);
      r.castShadow = r.receiveShadow = true;
      g.add(r);
      break;
    }
    case "building":
      g.add(mesh(unitBox(), m, w, h * 0.75, d));
      {
        // prisma triangular deitado ao longo de x, base em y = 0 e altura 0,75
        const roof = new THREE.Mesh(
          geo("roof", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0.25, 0)),
          mat("#b91c1c"),
        );
        roof.scale.set(w * 1.02, (h * 0.25) / 0.75, (d * 1.02) / 0.866);
        roof.position.y = h * 0.75;
        roof.castShadow = true;
        g.add(roof);
      }
      g.add(mesh(unitBox(), mat("#1e293b"), w * 0.2, h * 0.35, 0.01, 0, 0, d / 2 + 0.003));
      break;
    case "furniture":
      g.add(mesh(unitBox(), m, w, Math.min(0.04, h * 0.1), d, 0, h - Math.min(0.04, h * 0.1)));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(unitBox(), m, 0.04, h, 0.04, sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03)));
      break;
    case "decor":
      g.add(mesh(unitCyl(12), mat("#334155", "metal"), w * 0.3, h * 0.35, w * 0.3));
      {
        const ico = new THREE.Mesh(geo("ico", () => new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.5, 0)), m);
        ico.scale.set(w, h * 0.65, d);
        ico.position.y = h * 0.35;
        ico.castShadow = true;
        g.add(ico);
      }
      break;
    case "cylinder":
    case "pedestal":
      if (o.kind === "pedestal") g.add(mesh(unitBox(), m, w, h, d));
      else g.add(mesh(unitCyl(), m, w, h, d));
      break;
    case "sphere":
      g.add(mesh(unitSphere(), m, w, h, d));
      break;
    case "prism": {
      const pr = new THREE.Mesh(geo("prism", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 3).translate(0, 0.5, 0)), m);
      pr.scale.set(w, h, d);
      pr.castShadow = pr.receiveShadow = true;
      g.add(pr);
      break;
    }
    case "tube": {
      const tb = new THREE.Mesh(geo("tube", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 24, 1, true).translate(0, 0.5, 0)), m.clone());
      (tb.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      tb.scale.set(w, h, d);
      tb.castShadow = true;
      g.add(tb);
      break;
    }
    case "curtain": {
      // dobras simples
      const folds = Math.max(3, Math.round(o.w / 150));
      for (let i = 0; i < folds; i++) {
        const fx = -w / 2 + (w * (i + 0.5)) / folds;
        g.add(mesh(unitCyl(8), m, w / folds, h, Math.max(d, 0.02), fx));
      }
      break;
    }
    case "zone-entry":
    case "zone-exit":
    case "zone-restricted":
    case "zone-circulation":
      // áreas ficam pintadas no piso; aqui só um volume translúcido de referência
      g.add(mesh(unitBox(), mat(o.color, "matte", "none", 0.12), w, 0.004, d));
      g.children.forEach((c) => ((c as THREE.Mesh).castShadow = false));
      break;
    default:
      g.add(mesh(unitBox(), m, w, h, d));
  }
  return g;
}

/* ------------------------------------------------------------------ */
/*                           participantes                            */
/* ------------------------------------------------------------------ */

export interface RigParts {
  root: THREE.Group;
  body: THREE.Group;
  armL?: THREE.Group;
  armR?: THREE.Group;
  legL?: THREE.Group;
  legR?: THREE.Group;
  /** braço robótico: 0 = recolhido, 1 = estendido */
  arm?: THREE.Group;
  arm2?: THREE.Group;
  clawL?: THREE.Group;
  clawR?: THREE.Group;
  turret?: THREE.Group;
  led?: THREE.Mesh;
  /** cor do LED quando nenhuma ação manda nele */
  ledColor?: string;
  /** giram com a velocidade; `userData.radiusMm` guarda o raio real (padrão 40 mm) */
  wheels: THREE.Object3D[];
}

export interface ParticipantVisual {
  kind: string;
  robotModel: string;
  avatar: string;
  color: string;
  w: number;
  d: number;
  h: number;
  /** robô do Criador de Robôs; sem ele, vale o desenho genérico de `robotModel` */
  robot?: RobotSpec | null;
  detail?: RobotDetail;
  /** vítima do Resgate, no lugar da bola lisa */
  victim?: "alive" | "dead";
}

export function pivot(x: number, y: number, z: number) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  return p;
}

export function buildParticipant(v: ParticipantVisual): RigParts {
  if (v.robot && (v.kind === "robot-mobile" || v.kind === "robot-static")) return buildRobot(v.robot, v.detail);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const w = v.w * MM;
  const d = v.d * MM;
  const h = Math.max(v.h, 10) * MM;
  const c = mat(v.color, "plastic");
  const dark = mat("#111827", "plastic");
  const rig: RigParts = { root, body, wheels: [] };

  if (v.kind === "actor") {
    const skin = mat("#f2c79b");
    const legs = mat("#1f2937", "fabric");
    const hip = h * 0.48;
    const shoulder = h * 0.82;
    const lw = w * 0.16;
    rig.legL = pivot(-w * 0.13, hip, 0);
    rig.legR = pivot(w * 0.13, hip, 0);
    for (const L of [rig.legL, rig.legR]) {
      const leg = mesh(unitBox(), legs, lw, hip, lw, 0, -hip, 0);
      L.add(leg);
      body.add(L);
    }
    const torso = mesh(unitBox(), c, w * 0.55, shoulder - hip, d * 0.7, 0, hip);
    body.add(torso);
    rig.armL = pivot(-w * 0.36, shoulder - 0.02, 0);
    rig.armR = pivot(w * 0.36, shoulder - 0.02, 0);
    for (const A of [rig.armL, rig.armR]) {
      A.add(mesh(unitBox(), c, lw * 0.8, h * 0.36, lw * 0.8, 0, -h * 0.36, 0));
      body.add(A);
    }
    const head = mesh(unitSphere(), skin, h * 0.13, h * 0.14, h * 0.13, 0, shoulder + 0.01);
    body.add(head);
    // nariz para indicar a frente
    body.add(mesh(unitBox(), skin, 0.02, 0.025, 0.04, 0, shoulder + h * 0.06, h * 0.06));
    if (v.avatar === "narrator") body.add(mesh(unitCyl(8), dark, 0.025, 0.12, 0.025, w * 0.3, shoulder - 0.15, d * 0.3));
    if (v.avatar === "operator") body.add(mesh(unitBox(), dark, 0.14, 0.08, 0.04, 0, hip + 0.25, d * 0.4));
    if (v.avatar === "dancer") body.add(mesh(unitCyl(16), mat(v.color, "fabric"), w * 0.75, h * 0.14, d * 0.9, 0, hip - h * 0.1));
    return rig;
  }

  if (v.kind === "robot-mobile" || v.kind === "robot-static") {
    const m = v.robotModel;
    if (m === "humanoid") {
      const hip = h * 0.45;
      rig.legL = pivot(-w * 0.2, hip, 0);
      rig.legR = pivot(w * 0.2, hip, 0);
      for (const L of [rig.legL, rig.legR]) {
        L.add(mesh(unitBox(), dark, w * 0.22, hip, d * 0.5, 0, -hip));
        body.add(L);
      }
      body.add(mesh(unitBox(), c, w * 0.8, h * 0.35, d, 0, hip));
      rig.armL = pivot(-w * 0.5, hip + h * 0.33, 0);
      rig.armR = pivot(w * 0.5, hip + h * 0.33, 0);
      for (const A of [rig.armL, rig.armR]) {
        A.add(mesh(unitBox(), dark, w * 0.14, h * 0.3, d * 0.3, 0, -h * 0.3));
        body.add(A);
      }
      body.add(mesh(unitBox(), mat("#e5e7eb", "plastic"), w * 0.5, h * 0.18, d * 0.8, 0, hip + h * 0.37));
      rig.led = mesh(unitSphere(), mat("#22d3ee", "emissive"), w * 0.12, w * 0.12, w * 0.12, 0, hip + h * 0.42, d * 0.4);
      body.add(rig.led);
      return rig;
    }
    if (m === "arm") {
      body.add(mesh(unitCyl(), dark, w, h * 0.15, d));
      rig.turret = pivot(0, h * 0.15, 0);
      body.add(rig.turret);
      rig.turret.add(mesh(unitCyl(), c, w * 0.6, h * 0.12, d * 0.6));
      rig.arm = pivot(0, h * 0.12, 0);
      rig.turret.add(rig.arm);
      rig.arm.add(mesh(unitBox(), c, w * 0.22, h * 0.4, w * 0.22));
      rig.arm2 = pivot(0, h * 0.4, 0);
      rig.arm.add(rig.arm2);
      rig.arm2.add(mesh(unitBox(), mat("#e5e7eb", "metal"), w * 0.16, h * 0.33, w * 0.16));
      rig.clawL = pivot(-w * 0.06, h * 0.33, 0);
      rig.clawR = pivot(w * 0.06, h * 0.33, 0);
      for (const C of [rig.clawL, rig.clawR]) {
        C.add(mesh(unitBox(), dark, w * 0.04, h * 0.1, w * 0.1));
        rig.arm2.add(C);
      }
      rig.led = mesh(unitSphere(), mat("#22d3ee", "emissive"), w * 0.1, w * 0.1, w * 0.1, 0, h * 0.15, d * 0.5);
      body.add(rig.led);
      return rig;
    }
    // chassis com rodas
    const ch = m === "line" ? h * 0.45 : h * 0.55;
    const lift = Math.min(0.03, h * 0.15);
    body.add(mesh(unitBox(), c, w * 0.82, ch, d * 0.9, 0, lift));
    const wheelR = Math.min(h * 0.32, d * 0.25, 0.05);
    const wheel = geo("wheel", () => new THREE.CylinderGeometry(1, 1, 1, 18).rotateZ(Math.PI / 2));
    const addWheel = (x: number, z: number, wd: number, rotY = 0) => {
      const wm = new THREE.Mesh(wheel, dark);
      wm.scale.set(wd, wheelR, wheelR);
      wm.position.set(x, wheelR, z);
      wm.rotation.y = rotY;
      wm.castShadow = true;
      body.add(wm);
      rig.wheels.push(wm);
    };
    if (m === "omni") {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) addWheel(sx * w * 0.42, sz * d * 0.42, 0.02, (sx * sz * Math.PI) / 4);
    } else if (m === "four-wheel" || m === "claw") {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) addWheel(sx * (w * 0.43), sz * d * 0.3, 0.025);
    } else if (m !== "static") {
      addWheel(-w * 0.45, 0, 0.022);
      addWheel(w * 0.45, 0, 0.022);
      body.add(mesh(unitSphere(), dark, 0.025, 0.025, 0.025, 0, 0, -d * 0.35));
    }
    if (m === "static") body.add(mesh(unitSphere(), mat("#e5e7eb", "plastic"), w * 0.6, h * 0.5, d * 0.6, 0, lift + ch * 0.8));
    if (m === "line") body.add(mesh(unitBox(), mat("#475569", "metal"), w * 0.9, 0.008, 0.02, 0, 0.004, d * 0.5));
    if (m === "claw") {
      rig.arm = pivot(0, lift + ch, d * 0.4);
      body.add(rig.arm);
      rig.arm.add(mesh(unitBox(), mat("#e5e7eb", "metal"), w * 0.12, 0.02, d * 0.35, 0, 0, d * 0.17));
      rig.clawL = pivot(-w * 0.12, 0, d * 0.35);
      rig.clawR = pivot(w * 0.12, 0, d * 0.35);
      for (const C of [rig.clawL, rig.clawR]) {
        C.add(mesh(unitBox(), dark, 0.012, 0.05, d * 0.18, 0, -0.03, d * 0.09));
        rig.arm.add(C);
      }
    }
    // indicador da frente
    body.add(mesh(unitCone(), mat("#ffffff", "plastic"), w * 0.18, 0.012, w * 0.18, 0, lift + ch, d * 0.3));
    rig.led = mesh(unitSphere(), mat("#22d3ee", "emissive"), Math.min(0.03, w * 0.15), Math.min(0.03, w * 0.15), Math.min(0.03, w * 0.15), 0, lift + ch, -d * 0.2);
    body.add(rig.led);
    return rig;
  }

  if (v.kind === "ball") {
    if (v.victim) {
      body.add(victim(`victim-${v.victim}`, w, h, d));
      return rig;
    }
    body.add(mesh(unitSphere(), mat(v.color, v.color === "#111827" ? "matte" : "metal"), w, h, d));
    return rig;
  }

  if (v.kind === "zone") {
    body.add(mesh(unitBox(), mat(v.color, "matte", "none", 0.18), w, 0.006, d));
    return rig;
  }
  // objetos e cenários móveis
  body.add(mesh(unitBox(), mat(v.color, v.kind === "object" ? "plastic" : "wood", v.kind === "object" ? "none" : "wood"), w, h, d));
  return rig;
}

export interface RigPose {
  /** nome da animação ativa (walk, wave...) e fase em segundos */
  anim: string | null;
  phase: number;
  /** velocidade atual (mm/s) para caminhar automaticamente */
  speed: number;
  arm: number;
  claw: number;
  turret: number;
  led: string | null;
}

/** aplica a pose das partes articuladas (animações procedurais simples) */
export function poseRig(rig: RigParts, p: RigPose) {
  const { armL, armR, legL, legR, body } = rig;
  body.position.y = 0;
  body.rotation.set(0, 0, 0);
  let swing = 0;
  let anim = p.anim;
  if (!anim && p.speed > 60 && legL) anim = p.speed > 1600 ? "run" : "walk";
  const t = p.phase;
  if (armL) armL.rotation.set(0, 0, 0);
  if (armR) armR.rotation.set(0, 0, 0);
  if (legL) legL.rotation.set(0, 0, 0);
  if (legR) legR.rotation.set(0, 0, 0);
  switch (anim) {
    case "walk":
    case "run": {
      const f = anim === "run" ? 9 : 6;
      swing = Math.sin(t * f) * (anim === "run" ? 0.8 : 0.45);
      if (legL) legL.rotation.x = swing;
      if (legR) legR.rotation.x = -swing;
      if (armL) armL.rotation.x = -swing * 0.8;
      if (armR) armR.rotation.x = swing * 0.8;
      body.position.y = Math.abs(Math.sin(t * f)) * 0.015;
      break;
    }
    case "wave":
      if (armR) {
        armR.rotation.z = Math.PI * 0.85;
        armR.rotation.x = Math.sin(t * 8) * 0.3;
      }
      break;
    case "crouch":
      body.position.y = -0.25;
      if (legL) legL.rotation.x = -0.9;
      if (legR) legR.rotation.x = -0.9;
      break;
    case "dance":
      body.position.y = Math.abs(Math.sin(t * 5)) * 0.06;
      body.rotation.y = Math.sin(t * 2.5) * 0.5;
      if (armL) armL.rotation.z = -1.2 - Math.sin(t * 5) * 0.6;
      if (armR) armR.rotation.z = 1.2 + Math.sin(t * 5) * 0.6;
      break;
    case "turn":
      body.rotation.y = t * 4;
      break;
    case "interact":
      if (armL) armL.rotation.x = -1.3;
      if (armR) armR.rotation.x = -1.3;
      break;
  }
  if (rig.arm && rig.arm2) {
    rig.arm.rotation.x = -(1 - p.arm) * 1.2;
    rig.arm2.rotation.x = (1 - p.arm) * 1.6 - 0.2;
  } else if (rig.arm) rig.arm.rotation.x = -p.arm * 0.9;
  if (rig.clawL && rig.clawR) {
    rig.clawL.rotation.y = p.claw * 0.6;
    rig.clawR.rotation.y = -p.claw * 0.6;
  }
  if (rig.turret) rig.turret.rotation.y = (p.turret * Math.PI) / 180;
  if (rig.led) {
    const m = rig.led.material as THREE.MeshStandardMaterial;
    const want = p.led ?? rig.ledColor ?? "#22d3ee";
    if (`#${m.color.getHexString()}` !== want.toLowerCase()) rig.led.material = mat(want, "emissive");
  }
  for (const w of rig.wheels) w.rotation.x = (t * p.speed) / ((w.userData.radiusMm as number | undefined) ?? 40);
}

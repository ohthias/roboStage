/**
 * Modelos procedurais leves (cenografia, estruturas, robôs e atores), com
 * reaproveitamento de geometrias e materiais. Tudo em metros, Y para cima,
 * frente do modelo apontando para +Z local.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { MaterialKind, StageObject, TextureKind } from "@/features/quickbrick/shared/lib/stage-core/contract";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { castPiece, type CastPiece, type PieceInput } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { pieceMeshes } from "@/features/quickbrick/shared/lib/stage3d/pieces3d";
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
    // veio que fecha nas quatro bordas: a repetição não aparece
    const turn = (Math.PI * 2) / 128;
    for (let y = 0; y < 128; y += 2) {
      g.strokeStyle = `rgba(60,30,0,${0.05 + 0.13 * Math.abs(Math.sin(y * turn * 5) * Math.sin(y * turn * 2 + 1))})`;
      g.lineWidth = 1.6;
      g.beginPath();
      for (let x = 0; x <= 128; x += 8) g.lineTo(x, y + 2.4 * Math.sin(x * turn + Math.sin(y * turn) * 2));
      g.stroke();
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

/** grupo com a base no chão (y = 0), centrado em x/z, já no tamanho real (com a escala do objeto) */
export function buildObject(o: StageObject, explode = 0): THREE.Group {
  const g = new THREE.Group();
  const [w, d, h, t] = [o.w, o.d, Math.max(o.h, 1), Math.max(o.thickness, 1)].map((v) => v * o.scale * MM);
  if (o.kind.startsWith("zone-")) {
    // áreas ficam pintadas no piso; aqui só um volume translúcido de referência
    const area = mesh(unitBox(), mat(o.color, "matte", "none", 0.12), w, 0.004, d);
    area.castShadow = false;
    g.add(area);
  } else if (o.plain || o.kind === "model") {
    const m = mat(o.color, o.material, o.texture);
    if (o.kind === "tunnel") {
      g.add(mesh(unitBox(), m, t, h, d, -w / 2 + t / 2));
      g.add(mesh(unitBox(), m, t, h, d, w / 2 - t / 2));
      g.add(mesh(unitBox(), m, w, t, d, 0, h - t));
    } else g.add(mesh(o.kind === "sphere" ? unitSphere() : o.kind === "cylinder" ? unitCyl() : unitBox(), m, w, h, d));
  } else addPiece(g, o, explode);
  return g;
}

function addPiece(g: THREE.Object3D, o: PieceInput, explode = 0) {
  for (const p of pieceMeshes(o, explode)) {
    const m = new THREE.Mesh(p.geometry, mat(p.color, p.material, p.texture));
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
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
  /** peça do palco que virou participante: continua com o desenho dela */
  piece?: CastPiece | null;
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
    // medidas do corpo pela altura; a roupa muda com o papel
    const skin = mat("#e0ac84", "matte");
    const hair = mat("#3b2417", "matte");
    const pants = mat("#334155", "fabric");
    const shoe = mat("#f8fafc", "plastic");
    const shirt = mat(v.color, "fabric");
    const wide = Math.min(w, h * 0.32);
    const hip = h * 0.48;
    const shoulder = h * 0.81;
    const limb = (len: number, r: number, m: THREE.Material) => {
      const k = Math.round((len / r) * 4);
      const l = new THREE.Mesh(geo(`limb${k}`, () => new THREE.CapsuleGeometry(1, Math.max(0.1, k / 4 - 2), 5, 14)), m);
      l.scale.setScalar(r);
      l.position.y = -len / 2;
      l.castShadow = l.receiveShadow = true;
      return l;
    };
    const legR = wide * 0.115;
    rig.legL = pivot(-wide * 0.16, hip, 0);
    rig.legR = pivot(wide * 0.16, hip, 0);
    for (const L of [rig.legL, rig.legR]) {
      L.add(limb(hip - 0.02, legR, pants), mesh(unitSphere(), shoe, legR * 2.1, legR * 1.3, legR * 4, 0, -hip, legR * 0.8));
      body.add(L);
    }
    const torso = new THREE.Mesh(geo("torso", () => new THREE.CapsuleGeometry(0.5, 1.6, 8, 20).scale(1, 1 / 2.6, 1)), shirt);
    torso.scale.set(wide * 0.6, (shoulder - hip) * 1.02, Math.min(d * 0.75, wide * 0.42));
    torso.position.y = (hip + shoulder) / 2 + h * 0.005;
    torso.castShadow = torso.receiveShadow = true;
    body.add(torso);
    const depth = Math.min(d * 0.75, wide * 0.42);
    body.add(mesh(unitSphere(), pants, wide * 0.57, h * 0.13, depth * 0.96, 0, hip - h * 0.055));
    const armR = wide * 0.075;
    rig.armL = pivot(-wide * 0.35, shoulder - armR, 0);
    rig.armR = pivot(wide * 0.35, shoulder - armR, 0);
    for (const A of [rig.armL, rig.armR]) {
      A.add(limb(h * 0.18, armR * 1.15, shirt), mesh(unitSphere(), skin, armR * 2.2, armR * 2.4, armR * 2.2, 0, -h * 0.37, 0));
      const fore = limb(h * 0.2, armR * 0.9, skin);
      fore.position.y = -h * 0.25;
      A.add(fore);
      body.add(A);
    }
    const hh = h * 0.13;
    body.add(mesh(unitCyl(12), skin, hh * 0.45, h * 0.05, hh * 0.45, 0, shoulder - 0.01));
    body.add(mesh(unitSphere(), skin, hh * 0.78, hh, hh * 0.88, 0, h - hh * 1.06));
    body.add(mesh(unitSphere(), hair, hh * 0.86, hh * 0.72, hh * 0.92, 0, h - hh * 0.72, -hh * 0.08));
    // olhos e nariz mostram para onde a pessoa olha
    for (const sx of [-1, 1]) body.add(mesh(unitSphere(), dark, hh * 0.09, hh * 0.1, hh * 0.05, sx * hh * 0.17, h - hh * 0.62, hh * 0.41));
    body.add(mesh(unitSphere(), skin, hh * 0.13, hh * 0.16, hh * 0.16, 0, h - hh * 0.77, hh * 0.44));
    const band = mat(v.color, "plastic");
    if (v.avatar === "narrator") {
      const m = pivot(wide * 0.16, shoulder - h * 0.02, d * 0.36);
      m.add(mesh(unitCyl(12), dark, 0.022, 0.12, 0.022), mesh(unitSphere(), mat("#94a3b8", "metal"), 0.045, 0.05, 0.045, 0, 0.11));
      body.add(m);
    }
    if (v.avatar === "operator") {
      body.add(mesh(unitBox(), dark, 0.24, 0.012, 0.17, 0, hip + h * 0.1, d * 0.5));
      const lid = mesh(unitBox(), dark, 0.24, 0.16, 0.01, 0, hip + h * 0.1, d * 0.5 + 0.09);
      lid.rotation.x = 0.35;
      body.add(lid, mesh(unitCyl(20), band, hh * 0.95, hh * 0.1, hh, 0, h - hh * 0.5));
    }
    if (v.avatar === "dancer") {
      const skirt = new THREE.Mesh(geo("skirt", () => new THREE.CylinderGeometry(0.33, 0.5, 1, 26, 1).translate(0, 0.5, 0)), shirt);
      skirt.scale.set(wide * 0.98, h * 0.19, Math.min(d * 1.1, wide * 0.95));
      skirt.position.y = hip - h * 0.1;
      skirt.castShadow = true;
      body.add(skirt, mesh(unitSphere(), hair, hh * 0.36, hh * 0.36, hh * 0.36, 0, h - hh * 0.3, -hh * 0.4));
    }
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
    const shell = (m: THREE.Material, sw: number, sh: number, sd: number, y: number, z = 0) => {
      const r = Math.min(sw, sh, sd) * 0.18;
      const o = new THREE.Mesh(new RoundedBoxGeometry(sw, sh, sd, 3, r), m);
      o.position.set(0, y + sh / 2, z);
      o.castShadow = o.receiveShadow = true;
      return o;
    };
    body.add(shell(dark, w * 0.8, ch * 0.4, d * 0.9, lift), shell(c, w * 0.76, ch * 0.66, d * 0.84, lift + ch * 0.34));
    // visor com dois olhos: a frente do robô se reconhece de longe
    body.add(shell(dark, w * 0.56, ch * 0.32, d * 0.05, lift + ch * 0.48, d * 0.42));
    for (const sx of [-1, 1]) body.add(mesh(unitSphere(), mat("#67e8f9", "emissive"), w * 0.09, ch * 0.16, d * 0.03, sx * w * 0.13, lift + ch * 0.56, d * 0.445));
    const wheelR = Math.min(h * 0.32, d * 0.25, 0.05);
    const wheel = geo("wheel", () => new THREE.CylinderGeometry(1, 1, 1, 18).rotateZ(Math.PI / 2));
    const addWheel = (x: number, z: number, wd: number, rotY = 0) => {
      const wm = new THREE.Mesh(wheel, dark);
      wm.scale.set(wd, wheelR, wheelR);
      wm.position.set(x, wheelR, z);
      wm.rotation.y = rotY;
      wm.castShadow = true;
      // calota com raios, para ver a roda girar
      for (const rz of [0, Math.PI / 2]) {
        const spoke = new THREE.Mesh(unitBox(), mat("#cbd5e1", "metal"));
        spoke.scale.set(1.12, 1.3, 0.22);
        spoke.rotation.x = rz;
        spoke.position.set(0, rz ? 0 : -0.65, rz ? -0.65 : 0);
        wm.add(spoke);
      }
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
    body.add(mesh(unitSphere(), mat(v.color, v.color === "#111827" ? "matte" : "metal"), w, h, d));
    return rig;
  }

  if (v.kind === "zone") {
    body.add(mesh(unitBox(), mat(v.color, "matte", "none", 0.18), w, 0.006, d));
    return rig;
  }
  // objetos e cenários móveis
  const own = castPiece(v.kind, v.piece);
  addPiece(body, { id: "cast", w: v.w, d: v.d, h: v.h, scale: 1, color: v.color, ...own });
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

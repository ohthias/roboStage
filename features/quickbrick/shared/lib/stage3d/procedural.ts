/**
 * Modelos procedurais leves (cenografia, estruturas, robôs e atores), com
 * reaproveitamento de geometrias e materiais. Tudo em metros, Y para cima,
 * frente do modelo apontando para +Z local.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { MaterialKind, StageObject, TextureKind } from "@/features/quickbrick/shared/lib/stage-core/contract";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { castPiece, type CastPiece, type PieceInput, type PieceTexture } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { isSurface, SURFACE, surface } from "@/features/quickbrick/shared/lib/stage3d/surfaces";
import { pieceMeshes } from "@/features/quickbrick/shared/lib/stage3d/pieces3d";
import { buildFigure } from "@/features/quickbrick/shared/lib/stage3d/figures";
import { buildStockRobot } from "@/features/quickbrick/shared/lib/stage3d/stock-robots";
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
export function mat(color: string, kind: MaterialKind = "matte", texture: PieceTexture = "none", opacity = 1, double = false): THREE.MeshStandardMaterial {
  const k = `${color}|${kind}|${texture}|${opacity.toFixed(2)}|${double}`;
  let m = matCache.get(k) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    const params: THREE.MeshStandardMaterialParameters = {
      color: new THREE.Color(color),
      roughness: kind === "metal" ? 0.35 : kind === "plastic" ? 0.45 : kind === "glass" ? 0.05 : kind === "fabric" ? 0.95 : 0.8,
      metalness: kind === "metal" ? 0.8 : 0,
      transparent: opacity < 1 || kind === "glass",
      opacity: kind === "glass" ? Math.min(opacity, 0.35) : opacity,
      side: double ? THREE.DoubleSide : THREE.FrontSide,
    };
    const skin = isSurface(texture) ? surface(texture, keep) : null;
    if (isSurface(texture)) {
      params.roughness = SURFACE[texture].roughness;
      if (skin && SURFACE[texture].bump) Object.assign(params, { map: skin.map, bumpMap: skin.bump, bumpScale: SURFACE[texture].bump });
      else if (skin) params.map = skin.map;
    } else params.map = proceduralTexture(texture);
    if (kind === "emissive") {
      params.emissive = new THREE.Color(color);
      params.emissiveIntensity = 0.9;
    }
    // o veludo clareia de raspão: é o que o separa de um plástico vermelho
    m = keep(texture === "velvet" ? new THREE.MeshPhysicalMaterial({ ...params, sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.35) }) : new THREE.MeshStandardMaterial(params));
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
  if (o.prop)
    return buildArenaProp(o.prop, {
      ...o,
      w: o.w * o.scale,
      d: o.d * o.scale,
      h: o.h * o.scale,
      thickness: o.thickness * o.scale,
    });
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
    const m = new THREE.Mesh(p.geometry, mat(p.color, p.material, p.texture, 1, p.double));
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
  /** mecanismo próprio da garra: 0 = aberta, 1 = fechada */
  grip?: (closed: number, phase: number) => void;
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

  if (v.kind === "actor") return buildFigure(v);
  if (v.kind === "robot-mobile" || v.kind === "robot-static") return buildStockRobot(v);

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
  rig.grip?.(p.claw, t);
  if (rig.turret) rig.turret.rotation.y = (p.turret * Math.PI) / 180;
  if (rig.led) {
    const m = rig.led.material as THREE.MeshStandardMaterial;
    const want = p.led ?? rig.ledColor ?? "#22d3ee";
    if (`#${m.color.getHexString()}` !== want.toLowerCase()) rig.led.material = mat(want, "emissive");
  }
  for (const w of rig.wheels) w.rotation.x = (t * p.speed) / ((w.userData.radiusMm as number | undefined) ?? 40);
}

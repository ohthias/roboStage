/**
 * Motor 3D compartilhado pelo StageMap e pelo StageMotion (three.js puro, sem React).
 *
 * - Consome o contrato espacial (StageSpec, em mm) e converte para metros só aqui.
 *   Domínio (x, y, z) → three (x, z, y) / 1000. Ângulo horário a → rotation.y = −a.
 * - Piso: uma única textura gerada a partir da planta 2D (pistas, fitas, áreas e
 *   desenhos com a espessura real), o que evita z-fighting entre marcações e piso.
 * - Renderiza sob demanda durante a edição e continuamente durante a reprodução.
 * - Reconciliação por id estável: só reconstrói o que mudou.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import type { StageLight, StageObject, StageSpec, Vec2, Vec3 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { objectFootprint } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { objectSize } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { contactShadow, studioEnvironment, studioRenderer } from "@/features/quickbrick/shared/lib/stage3d/studio";
import { fitModel } from "@/features/quickbrick/shared/lib/stage3d/models";
import { meshVersion, onMeshes } from "@/features/quickbrick/shared/lib/stage3d/part-meshes";
import { buildArenaProp, plyPanel, surface } from "@/features/quickbrick/shared/lib/stage3d/arena-props";
import { screenArea, screenHeight, type PiecePart } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { partMeshes } from "@/features/quickbrick/shared/lib/stage3d/pieces3d";
import { buildObject, buildParticipant, keep, mat, mesh, MM, poseRig, releaseShared, unitBox, type ParticipantVisual, type RigParts, type RigPose } from "@/features/quickbrick/shared/lib/stage3d/procedural";

export type ViewPreset = "top" | "front" | "side" | "back" | "iso" | "audience" | "free";
export type Quality = "low" | "medium" | "high" | "auto";
export type GizmoMode = "translate" | "rotate" | "scale";
export type PickKind = "object" | "participant" | "light";

export interface DynamicActor extends ParticipantVisual {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  angle: number;
  scale: number;
  opacity: number;
  assetId: string | null;
  /** inclinação da frente para cima, graus (robô na rampa) */
  pitch?: number;
  /** inclinação do lado direito para cima, graus (robô de lado na rampa ou caindo) */
  roll?: number;
  pose: RigPose;
  alert: boolean;
}

export interface Overlay {
  trajectories: { id: string; color: string; /** `z` em mm, para trajetos com andares */ pts: (Vec2 & { z?: number })[]; selected: boolean }[];
  keyPoints: { color: string; x: number; y: number; z?: number; /** anel em volta do ponto, em vez de um disco */ ring?: boolean }[];
  alerts: { x: number; y: number; z?: number; severe: boolean }[];
  ghosts: { id: string; color: string; x: number; y: number; angle: number; w: number; d: number; alpha: number }[];
}

/** placa elevada ou inclinada com desenho próprio (ladrilho de rampa, ponte, sala no alto) */
export interface Deck {
  id: string;
  /** canto do fundo à esquerda e tamanho, mm */
  x: number;
  y: number;
  w: number;
  d: number;
  /** altura do topo em cada canto: fundo-esq., fundo-dir., frente-dir., frente-esq. */
  top: [number, number, number, number];
  thickness: number;
  /** recorte da textura, 0..1, com a origem no alto à esquerda */
  uv: { x: number; y: number; w: number; h: number };
  /** relevos apoiados na placa (lombadas): centro em mm a partir do canto */
  bumps?: { x: number; y: number; rot: number; w: number; d: number; h: number; color: string }[];
}

/** arena de competição: tablados soltos sobre o chão do ginásio, em vez de um palco só */
export interface Floorplan {
  /** cantos e tamanhos dos tablados, mm */
  platforms: { x: number; y: number; w: number; d: number }[];
  /** o que mais precisa aparecer no enquadramento, como a sala de resgate no alto */
  raised?: { x: number; y: number; w: number; d: number }[];
  /** altura dos tablados, mm */
  height: number;
}

export interface EngineCallbacks {
  onPick?: (id: string | null, kind: PickKind | null, additive: boolean) => void;
  /** durante o arraste do gizmo (patch em mm/graus) */
  onTransform?: (id: string, kind: PickKind, patch: { x?: number; y?: number; z?: number; rot?: number; scale?: number }, final: boolean) => void;
  onCamera?: () => void;
  /** a pessoa pode arrastar esta peça? Sem resposta, o gesto gira a câmera */
  canGrab?: (id: string) => boolean;
  /**
   * peça arrastada na tela: quanto o ponteiro andou no mundo desde o começo do
   * gesto, em mm. Com Shift, só para cima e para baixo.
   */
  onGrab?: (id: string, move: { x: number; y: number; z: number }, phase: "start" | "move" | "end") => void;
}

export type AssetResolver = (assetId: string) => Promise<THREE.Object3D | null>;

const SEAT = { color: "#dcbd90", material: "wood", texture: "ply", ply: true } as const;
const LEG = { color: "#232527", material: "metal", texture: "none" } as const;
const JUDGE_STOOL: PiecePart[] = [
  { name: "Assento", shape: "cyl", size: [330, 330, 24], at: [0, 0, 426], sides: 56, ...SEAT },
  ...Array.from({ length: 4 }, (_, i): PiecePart => {
    const a = ((i + 0.5) / 4) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return { name: "Perna", shape: "bar", size: [18, 18, 430], at: [0, 0, 0], ends: [[c * 105, s * 105, 428], [c * 165, s * 165, 9]], ...LEG };
  }),
  { name: "Aro", shape: "cyl", size: [286, 286, 12], at: [0, 0, 130], wall: 12, sides: 48, ...LEG },
];

const toV = (x: number, y: number, z: number) => new THREE.Vector3(x * MM, z * MM, y * MM);

/** texto do robô para saber se mudou; guardado por objeto porque roda a cada quadro */
const robotKeys = new WeakMap<object, string>();
function robotKey(r: object) {
  let k = robotKeys.get(r);
  if (!k) robotKeys.set(r, (k = JSON.stringify(r)));
  return k;
}

interface Entry {
  hash: string;
  group: THREE.Group;
}

interface ActorEntry {
  hash: string;
  group: THREE.Group;
  rig: RigParts | null;
}

export class StageEngine {
  readonly ok: boolean = false;
  readonly error: string | null = null;
  private host: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private persp = new THREE.PerspectiveCamera(45, 1, 0.01, 200);
  private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
  private camera: THREE.Camera = this.persp;
  private orbit!: OrbitControls;
  private gizmo: TransformControls | null = null;
  private gizmoHelper: THREE.Object3D | null = null;
  private ro: ResizeObserver | null = null;
  private raf = 0;
  private dirty = true;
  private lastActors: DynamicActor[] = [];
  private stopMeshes = () => {};
  private meshTimer?: ReturnType<typeof setTimeout>;
  private continuous = false;
  private quality: Quality = "medium";
  private effectiveQuality: Exclude<Quality, "auto"> = "medium";
  private frameTimes: number[] = [];
  private cb: EngineCallbacks;
  private resolver: AssetResolver | null = null;
  private assetCache = new Map<string, Promise<THREE.Object3D | null>>();

  private floor = new THREE.Group();
  private around = new THREE.Group();
  private dims = new THREE.Group();
  private showAround = false;
  private screenOn = false;
  // a luz do telão não depende da luz do palco
  private screenMat = Object.assign(new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), { userData: { shared: true } });
  private showDims = true;
  private explode = 0;
  private specOpts: { hiddenObjects?: Set<string> } = {};
  private objectsGroup = new THREE.Group();
  private actorsGroup = new THREE.Group();
  private lightsGroup = new THREE.Group();
  private overlayGroup = new THREE.Group();
  private techGroup = new THREE.Group();
  private deckGroup = new THREE.Group();
  private deckMat = new THREE.MeshStandardMaterial({ color: "#f5f2ea", roughness: 0.62 });
  private objects = new Map<string, Entry>();
  private actors = new Map<string, ActorEntry>();
  private lights = new Map<string, { hash: string; light: THREE.Light; helper: THREE.Object3D | null }>();
  private spec: StageSpec | null = null;
  private plan: Floorplan | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private ground: THREE.Mesh | null = null;
  private floorTex: THREE.Texture | null = null;
  private selection = new Set<string>();
  private gizmoTarget: { id: string; kind: PickKind } | null = null;
  private dragging = false;
  private hovered = 0;
  private grab: { id: string; from: THREE.Vector3; flat: THREE.Plane; upright: THREE.Plane; moved: boolean } | null = null;
  private showLightHelpers = false;
  private technical = false;
  private follow: string | null = null;
  private fitDir: Vec3 | null = null;
  private pointerDown: { x: number; y: number } | null = null;
  private stageSize = { w: 2.7, d: 2.7 };

  constructor(host: HTMLElement, cb: EngineCallbacks = {}) {
    this.host = host;
    this.cb = cb;
    try {
      const probe = document.createElement("canvas");
      if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) throw new Error("WebGL indisponível");
      this.renderer = studioRenderer();
    } catch (e) {
      (this as { error: string | null }).error = e instanceof Error ? e.message : "WebGL indisponível";
      return;
    }
    (this as { ok: boolean }).ok = true;
    // as malhas das peças chegam em rajada: redesenha o robô uma vez por rajada
    this.stopMeshes = onMeshes(() => {
      clearTimeout(this.meshTimer);
      this.meshTimer = setTimeout(() => this.setActors(this.lastActors), 80);
    });
    const r = this.renderer;
    r.domElement.style.display = "block";
    r.domElement.style.width = "100%";
    r.domElement.style.height = "100%";
    r.domElement.style.touchAction = "none";
    host.appendChild(r.domElement);

    this.scene.background = new THREE.Color("#0f172a");
    this.scene.add(this.floor, this.around, this.dims, this.objectsGroup, this.actorsGroup, this.lightsGroup, this.overlayGroup, this.techGroup, this.deckGroup);
    // chão de referência ao redor do palco
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.002;
    ground.receiveShadow = true;
    ground.userData.static = true;
    this.ground = ground;
    this.scene.add(ground);

    this.orbit = new OrbitControls(this.camera, r.domElement);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.12;
    this.orbit.maxPolarAngle = Math.PI * 0.495;
    this.orbit.addEventListener("change", () => {
      this.dirty = true;
      this.cb.onCamera?.();
    });

    this.orbit.addEventListener("start", () => (this.fitDir = null));

    r.domElement.addEventListener("pointerdown", this.onPointerDown);
    r.domElement.addEventListener("pointerup", this.onPointerUp);
    r.domElement.addEventListener("pointermove", this.onPointerMove);
    r.domElement.addEventListener("pointercancel", this.onPointerUp);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.setQuality("auto");
    this.loop();
  }

  /* ------------------------------------------------------------------ */
  /*                              ciclo                                 */
  /* ------------------------------------------------------------------ */

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const damping = this.orbit.update();
    if (this.follow) this.updateFollow();
    if (!this.dirty && !this.continuous && !damping) return;
    const t0 = performance.now();
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
    if (this.quality === "auto") this.autoTune(performance.now() - t0);
  };

  private autoTune(ms: number) {
    this.frameTimes.push(ms);
    if (this.frameTimes.length < 40) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    const order: Exclude<Quality, "auto">[] = ["low", "medium", "high"];
    const i = order.indexOf(this.effectiveQuality);
    if (avg > 18 && i > 0) this.applyQuality(order[i - 1]);
    else if (avg < 6 && i < 2) this.applyQuality(order[i + 1]);
  }

  requestRender() {
    this.dirty = true;
  }

  setContinuous(v: boolean) {
    this.continuous = v;
    this.dirty = true;
  }

  private resize() {
    if (!this.ok) return;
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    this.updateOrthoFrustum();
    if (this.fitDir) this.fitStage(this.fitDir);
    this.dirty = true;
  }

  private updateOrthoFrustum() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    const span = Math.max(this.stageSize.w, this.stageSize.d) * 0.75;
    const aspect = w / h;
    this.ortho.left = -span * aspect;
    this.ortho.right = span * aspect;
    this.ortho.top = span;
    this.ortho.bottom = -span;
    this.ortho.updateProjectionMatrix();
  }

  setQuality(q: Quality) {
    this.quality = q;
    this.applyQuality(q === "auto" ? (window.devicePixelRatio > 1.5 ? "medium" : "high") : q);
  }

  getQuality() {
    return { setting: this.quality, effective: this.effectiveQuality };
  }

  private applyQuality(q: Exclude<Quality, "auto">) {
    this.effectiveQuality = q;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(q === "low" ? 1 : q === "medium" ? Math.min(dpr, 1.5) : Math.min(dpr, 2));
    this.renderer.shadowMap.enabled = q !== "low";
    for (const { light } of this.lights.values()) {
      if (!light.castShadow || !("shadow" in light)) continue;
      const s = (light as THREE.DirectionalLight).shadow;
      const size = q === "high" ? 2048 : 1024;
      if (s.mapSize.x !== size) {
        s.mapSize.set(size, size);
        s.map?.dispose();
        s.map = null;
      }
    }
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) m.needsUpdate = true;
    });
    this.resize();
  }

  /* ------------------------------------------------------------------ */
  /*                              câmera                                */
  /* ------------------------------------------------------------------ */

  setOrtho(on: boolean) {
    const next = on ? this.ortho : this.persp;
    if (next === this.camera) return;
    next.position.copy(this.camera.position);
    next.quaternion.copy(this.camera.quaternion);
    this.camera = next;
    this.orbit.object = next;
    if (this.gizmo) this.gizmo.camera = next;
    this.updateOrthoFrustum();
    this.orbit.update();
    this.dirty = true;
  }

  isOrtho() {
    return this.camera === this.ortho;
  }

  setView(preset: ViewPreset) {
    this.fitDir = null;
    const { w, d } = this.stageSize;
    const c = new THREE.Vector3(w / 2, 0, d / 2);
    const R = Math.max(w, d);
    const pos: Record<Exclude<ViewPreset, "free">, THREE.Vector3> = {
      top: new THREE.Vector3(w / 2, R * 1.9, d / 2 + 0.001),
      front: new THREE.Vector3(w / 2, 0.6, d + R * 1.5),
      back: new THREE.Vector3(w / 2, 0.6, -R * 1.5),
      side: new THREE.Vector3(w + R * 1.5, 0.6, d / 2),
      iso: new THREE.Vector3(w + R * 0.9, R * 1.1, d + R * 0.9),
      audience: new THREE.Vector3(w / 2, 1.2, d + R * 1.1),
    };
    if (preset === "free") return;
    this.follow = null;
    this.camera.position.copy(pos[preset]);
    this.orbit.target.copy(preset === "audience" ? new THREE.Vector3(w / 2, 0.3, d / 2) : c);
    if (preset === "top") this.camera.up.set(0, 1, 0);
    this.orbit.update();
    this.dirty = true;
  }

  frameAll() {
    this.follow = null;
    const box = new THREE.Box3();
    for (const c of this.floor.children) if (!(c instanceof THREE.GridHelper)) box.expandByObject(c);
    box.expandByObject(this.objectsGroup);
    box.expandByObject(this.deckGroup);
    box.expandByObject(this.actorsGroup);
    if (box.isEmpty()) return this.setView("iso");
    const size = box.getSize(new THREE.Vector3()).length();
    const center = box.getCenter(new THREE.Vector3());
    const dir = this.camera.position.clone().sub(this.orbit.target).normalize();
    this.orbit.target.copy(center);
    this.camera.position.copy(center.clone().add(dir.multiplyScalar(size * 1.1)));
    this.orbit.update();
    this.dirty = true;
  }

  /**
   * Enquadra os tablados olhando na direção `dir` (de onde a câmera vê). Vale
   * também quando o quadro muda de tamanho, até a pessoa mexer na câmera.
   */
  fitStage(dir: Vec3) {
    this.follow = null;
    this.fitDir = dir;
    this.setOrtho(false);
    const areas = this.plan ? [...this.plan.platforms, ...(this.plan.raised ?? [])] : [{ x: 0, y: 0, w: this.stageSize.w / MM, d: this.stageSize.d / MM }];
    const high = this.plan ? 200 : 0;
    const corners = areas.flatMap((a) => [a.x, a.x + a.w].flatMap((x) => [a.y, a.y + a.d].flatMap((y) => [0, high].map((z) => toV(x, y, z)))));
    const target = new THREE.Box3().setFromPoints(corners).getCenter(new THREE.Vector3());
    const back = toV(dir.x, dir.y, dir.z).normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
    const up = back.clone().cross(right);
    this.persp.fov = 38;
    this.persp.updateProjectionMatrix();
    const tv = Math.tan((this.persp.fov * Math.PI) / 360) * 0.94;
    const th = tv * this.persp.aspect;
    const need = corners.map((c) => {
      const p = c.clone().sub(target);
      return p.dot(back) + Math.max(Math.abs(p.dot(right)) / th, Math.abs(p.dot(up)) / tv);
    });
    this.camera.position.copy(target).addScaledVector(back, Math.max(...need));
    this.orbit.target.copy(target);
    this.orbit.update();
    this.dirty = true;
  }

  getCameraPose(): { position: Vec3; target: Vec3; fov: number; ortho: boolean } {
    const p = this.camera.position;
    const t = this.orbit.target;
    return { position: { x: p.x / MM, y: p.z / MM, z: p.y / MM }, target: { x: t.x / MM, y: t.z / MM, z: t.y / MM }, fov: this.persp.fov, ortho: this.isOrtho() };
  }

  setCameraPose(c: { position: Vec3; target: Vec3; fov?: number; ortho?: boolean }) {
    this.fitDir = null;
    this.follow = null;
    if (c.ortho !== undefined) this.setOrtho(c.ortho);
    if (c.fov) {
      this.persp.fov = c.fov;
      this.persp.updateProjectionMatrix();
    }
    this.camera.position.copy(toV(c.position.x, c.position.y, c.position.z));
    this.orbit.target.copy(toV(c.target.x, c.target.y, c.target.z));
    this.orbit.update();
    this.dirty = true;
  }

  /** acompanha um participante (câmera de acompanhamento) */
  setFollow(id: string | null) {
    if (id) this.fitDir = null;
    this.follow = id;
    this.dirty = true;
  }

  private updateFollow() {
    const e = this.actors.get(this.follow!);
    if (!e) return;
    const p = e.group.position;
    const back = new THREE.Vector3(0, 0, -1).applyQuaternion(e.group.quaternion).multiplyScalar(1.4);
    const want = p.clone().add(back).add(new THREE.Vector3(0, 0.9, 0));
    this.camera.position.lerp(want, 0.15);
    this.orbit.target.lerp(p.clone().add(new THREE.Vector3(0, 0.15, 0)), 0.3);
    this.dirty = true;
  }

  /* ------------------------------------------------------------------ */
  /*                              palco                                 */
  /* ------------------------------------------------------------------ */

  setAssetResolver(r: AssetResolver | null) {
    this.resolver = r;
    this.assetCache.clear();
  }

  private loadAsset(id: string) {
    if (!this.resolver) return Promise.resolve(null);
    let p = this.assetCache.get(id);
    if (!p) {
      p = this.resolver(id).catch(() => null);
      this.assetCache.set(id, p);
    }
    return p;
  }

  setFloorTexture(canvas: HTMLCanvasElement | null) {
    this.floorTex?.dispose();
    this.floorTex = canvas ? new THREE.CanvasTexture(canvas) : null;
    if (this.floorTex) {
      this.floorTex.colorSpace = THREE.SRGBColorSpace;
      this.floorTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    }
    this.buildFloor();
  }

  setFloorplan(p: Floorplan | null) {
    if (!this.ok) return;
    this.plan = p;
    this.envTarget ??= studioEnvironment(this.renderer);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = p ? 0.4 : 0.5;
    // o chão do ginásio desce para a altura de quem cai do tablado
    if (this.ground) {
      this.ground.position.y = p ? -p.height * MM : -0.002;
      const old = this.ground.material as THREE.MeshStandardMaterial;
      this.ground.material = p ? surface("court", [40, 40]) : new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 1 });
      if (!old.userData.shared) old.dispose();
    }
    this.scene.background = new THREE.Color(p ? "#222938" : "#211f1d");
    // o chão some no fundo, sem linha de horizonte
    this.scene.fog = p ? new THREE.Fog("#222938", 5, 13) : new THREE.Fog("#211f1d", 8, 21);
    this.buildFloor();
  }

  /** tablados: chapa de compensado com a planta em cima, sobre um quadro de pinho recuado */
  private buildPlatforms(p: Floorplan, W: number, D: number) {
    const h = p.height * MM;
    const top = new THREE.MeshStandardMaterial({ color: this.floorTex ? "#f5f2ea" : this.spec!.floor.color, map: this.floorTex, roughness: 0.62 });
    const sheet = Math.min(0.015, h);
    for (const b of p.platforms) {
      const [x, z, w, d] = [b.x * MM, b.y * MM, b.w * MM, b.d * MM];
      const gap = 0.0008; // a junção entre dois tablados aparece como uma linha fina
      const [slab, faces] = plyPanel(w - gap * 2, sheet, d - gap * 2, surface("board"));
      const board = new THREE.Mesh(slab, faces);
      board.position.set(x + w / 2, -sheet - 0.0005, z + d / 2);
      const frame = mesh(unitBox(), surface("pine"), w - 0.03, h - sheet, d - 0.03, x + w / 2, -h, z + d / 2);
      board.castShadow = board.receiveShadow = true;
      board.userData.floor = frame.userData.floor = true;
      const g = new THREE.PlaneGeometry(w - gap * 2, d - gap * 2).rotateX(-Math.PI / 2);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / W, 1 - (z + (1 - uv.getY(i)) * d) / D);
      const face = new THREE.Mesh(g, top);
      face.position.set(x + w / 2, 0, z + d / 2);
      face.receiveShadow = true;
      face.userData.floor = true;
      this.floor.add(frame, board, face);
    }
  }

  private buildFloor() {
    if (!this.spec) return;
    for (const c of [...this.floor.children]) {
      this.floor.remove(c);
      disposeTree(c);
    }
    const W = this.spec.stage.width * MM;
    const D = this.spec.stage.depth * MM;
    if (this.plan) {
      this.buildPlatforms(this.plan, W, D);
      this.dirty = true;
      return;
    }
    const deck = mesh(unitBox(), mat("#c8a675", "wood", "wood"), W, 0.018, D, W / 2, -0.0185, D / 2);
    this.floor.add(deck);
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ color: this.floorTex ? "#ffffff" : this.spec.floor.color, map: this.floorTex, roughness: 0.9, envMapIntensity: 0.5 }),
    );
    top.rotation.x = -Math.PI / 2;
    top.position.set(W / 2, 0, D / 2);
    top.receiveShadow = true;
    top.userData.floor = true;
    this.floor.add(top);
    this.buildSurroundings();
    this.dirty = true;
  }

  /**
   * O entorno do desenho do manual (Nacional p. 32): tela, caixas de som, mesa do
   * cronômetro e lugar dos juízes. Fica fora do palco, acompanha a medida dele e
   * não entra no projeto nem nas exportações.
   */
  private buildSurroundings() {
    for (const c of [...this.around.children]) {
      this.around.remove(c);
      disposeTree(c);
    }
    if (!this.spec || this.plan || !this.showAround) return;
    const { width: W, depth: D } = this.spec.stage;
    const put = (kind: StageObject["kind"], x: number, y: number, w: number, d: number, h: number, color: string, rot = 0) => {
      const g = buildObject({ id: "entorno", kind, w, d, h, thickness: 20, scale: 1, color, material: kind === "furniture" ? "wood" : "matte", texture: "none" } as StageObject);
      g.position.copy(toV(x, y, -2));
      g.rotation.y = (-rot * Math.PI) / 180;
      this.around.add(g);
      return g;
    };
    // quem pôs a própria tela no palco não precisa da do desenho
    if (!this.spec.objects.some((o) => o.kind === "screen" && o.visible)) {
      const screen = Math.min(Math.max(W * 0.6, 1900), 3200);
      const high = screenHeight(screen);
      put("screen", W / 2, -450, screen, 60, high, "#eeeae1").add(this.screenPlane(screen, 60, high));
    }
    for (const k of [-1, 1]) put("speaker", W / 2 + k * (W / 2 + 350), -150, 380, 380, 1650, "#232427", -k * 25);
    put("furniture", W + 650, D * 0.55, 800, 450, 720, "#dcbd90", 90);
    const note = new THREE.Group();
    const lid = mesh(unitBox(), mat("#a9adb2", "metal", "brushed"), 0.33, 0.21, 0.006, 0, 0.012, -0.11);
    lid.rotation.x = -0.3;
    const glow = mesh(unitBox(), mat("#93b1bd", "emissive"), 0.31, 0.185, 0.001, 0, 0.024, -0.1055);
    glow.rotation.x = -0.3;
    note.add(mesh(unitBox(), mat("#a9adb2", "metal", "brushed"), 0.33, 0.012, 0.23), mesh(unitBox(), mat("#2a2c30", "plastic"), 0.28, 0.001, 0.1, 0, 0.012, -0.03), lid, glow);
    note.position.copy(toV(W + 650, D * 0.55, 718));
    note.rotation.y = -Math.PI / 2;
    this.around.add(note);
    // banquetas dos juízes: baixas, para não tapar o palco de quem olha da plateia
    for (const k of [-1, 0, 1]) {
      const stool = new THREE.Group();
      for (const p of partMeshes(JUDGE_STOOL)) {
        const m = new THREE.Mesh(p.geometry, mat(p.color, p.material, p.texture));
        m.castShadow = m.receiveShadow = true;
        stool.add(m);
      }
      stool.position.copy(toV(W / 2 + k * 620, D + 900, -2));
      stool.rotation.y = k * 0.5;
      this.around.add(stool);
    }
    this.dirty = true;
  }

  /** a imagem do telão, por cima da tela de uma peça de w × d × h (mm) */
  private screenPlane(w: number, d: number, h: number) {
    const a = screenArea(w, d, h);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(a.w * MM, a.h * MM), this.screenMat);
    m.position.set(0, a.z * MM, a.y * MM);
    m.name = "telao";
    m.visible = this.screenOn;
    m.raycast = () => {};
    return m;
  }

  /** um quadro novo no telão; `null` ou apagado deixa a tela branca */
  setScreen(canvas: HTMLCanvasElement | null, on: boolean) {
    if (!this.ok) return;
    if (canvas && this.screenMat.map?.image !== canvas) {
      this.screenMat.map?.dispose();
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      this.screenMat.map = t;
      this.screenMat.needsUpdate = true;
    }
    if (this.screenMat.map) this.screenMat.map.needsUpdate = true;
    const show = on && !!canvas;
    if (show !== this.screenOn) {
      this.screenOn = show;
      this.scene.traverse((o) => {
        if (o.name === "telao") o.visible = show;
      });
    }
    this.dirty = true;
  }

  setSurroundings(on: boolean) {
    this.showAround = on;
    this.buildSurroundings();
    this.dirty = true;
  }

  /** afasta as partes dos objetos selecionados (0 = montado) */
  setExplode(amount: number) {
    if (this.explode === amount) return;
    this.explode = amount;
    this.refreshExplode();
  }

  private refreshExplode() {
    if (this.spec) this.setSpec(this.spec, this.specOpts);
  }

  /** cotas da peça selecionada, em medida real, viradas para quem olha */
  private rebuildDims() {
    for (const c of [...this.dims.children]) {
      this.dims.remove(c);
      ((c as THREE.Sprite).material as THREE.SpriteMaterial | undefined)?.map?.dispose();
      disposeTree(c, true);
    }
    const id = this.selection.size === 1 ? [...this.selection][0] : null;
    const o = this.showDims && !this.plan ? this.spec?.objects.find((x) => x.id === id && x.visible) : null;
    if (!o) return;
    const { w, d, h } = objectSize(o);
    const off = 70;
    const a = (o.rot * Math.PI) / 180;
    const at = (x: number, y: number, z: number) => toV(o.x + x * Math.cos(a) - y * Math.sin(a), o.y + x * Math.sin(a) + y * Math.cos(a), o.z + z);
    const line = new THREE.LineBasicMaterial({ color: "#7dd3fc", depthTest: false, transparent: true });
    const dim = (p: [number, number, number], q: [number, number, number], tick: [number, number, number], value: number) => {
      if (value < 1) return;
      const seg = [p, q, ...[p, q].flatMap((e) => [-1, 1].map((k) => e.map((v, i) => v + tick[i] * k) as typeof p))];
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg.map((e) => at(...e))), line);
      l.renderOrder = 9;
      const label = dimLabel(`${Math.round(value).toLocaleString("pt-BR")} mm`);
      label.position.copy(at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2));
      this.dims.add(l, label);
    };
    dim([-w / 2, d / 2 + off, 5], [w / 2, d / 2 + off, 5], [0, 20, 0], w);
    dim([w / 2 + off, -d / 2, 5], [w / 2 + off, d / 2, 5], [20, 0, 0], d);
    dim([-w / 2 - off, d / 2, 0], [-w / 2 - off, d / 2, h], [20, 0, 0], h);
  }

  setDims(on: boolean) {
    this.showDims = on;
    this.rebuildDims();
    this.dirty = true;
  }

  /** aplica um StageSpec (reconciliação por id) */
  setSpec(spec: StageSpec, opts: { hiddenObjects?: Set<string> } = {}) {
    const ownScreen = (x: StageSpec | null) => !!x?.objects.some((o) => o.kind === "screen" && o.visible);
    const swapped = ownScreen(this.spec) !== ownScreen(spec);
    const resized = !this.spec || this.spec.stage.width !== spec.stage.width || this.spec.stage.depth !== spec.stage.depth || this.spec.floor.color !== spec.floor.color || this.spec.stage.height !== spec.stage.height;
    this.spec = spec;
    this.specOpts = opts;
    this.stageSize = { w: spec.stage.width * MM, d: spec.stage.depth * MM };
    if (resized) {
      this.buildFloor();
      this.updateOrthoFrustum();
    } else if (swapped) this.buildSurroundings();
    const layerVisible = new Map(spec.layers.map((l) => [l.id, l.visible]));
    const seen = new Set<string>();
    for (const o of spec.objects) {
      if (!o.visible || layerVisible.get(o.layerId) === false || opts.hiddenObjects?.has(o.id)) continue;
      seen.add(o.id);
      const open = this.explode && this.selection.has(o.id) ? this.explode : 0;
      const visualHash = JSON.stringify([o.kind, o.prop, o.w, o.d, o.h, o.thickness, o.color, o.material, o.texture, o.assetId, o.scale, open]);
      let e = this.objects.get(o.id);
      // no meio do arrasto a peça só estica; ao soltar, ela se refaz na medida nova
      const held = !!e && this.dragging && this.gizmoTarget?.id === o.id;
      if (!e || (e.hash !== visualHash && !held)) {
        if (e) {
          this.objectsGroup.remove(e.group);
          disposeTree(e.group);
        }
        const group = new THREE.Group();
        group.userData.pickId = o.id;
        group.userData.pickKind = "object";
        if (o.kind === "model" && o.assetId) {
          const placeholder = buildObject({ ...o, kind: "box", color: "#64748b" });
          unscale(placeholder, o.scale);
          group.add(placeholder);
          this.loadAsset(o.assetId).then((proto) => {
            if (!proto || this.objects.get(o.id)?.group !== group) return;
            group.remove(placeholder);
            disposeTree(placeholder);
            const real = objectSize(o);
            const model = fitModel(proto, real.w * MM, real.d * MM, Math.max(real.h, 1) * MM);
            unscale(model, o.scale);
            group.add(model);
            this.dirty = true;
          });
        } else {
          // a peça já nasce no tamanho final: a escala do grupo só serve ao arrasto
          const built = buildObject(o, open);
          unscale(built, o.scale);
          if (o.kind === "screen") built.add(this.screenPlane(o.w * o.scale, o.d * o.scale, o.h * o.scale));
          group.add(built);
          if (!o.kind.startsWith("zone-") && !o.plain && o.z < 5) {
            const shade = contactShadow(o.w * o.scale * MM, o.d * o.scale * MM, keep);
            unscale(shade, o.scale);
            group.add(shade);
          }
        }
        e = { hash: visualHash, group };
        this.objects.set(o.id, e);
        this.objectsGroup.add(group);
        if (this.gizmoTarget?.id === o.id) this.gizmo?.attach(group);
      }
      if (!(this.dragging && this.gizmoTarget?.id === o.id)) this.placeObject(e.group, o);
      e.group.userData.locked = o.locked;
      this.highlight(e.group, this.selection.has(o.id));
    }
    for (const [id, e] of this.objects)
      if (!seen.has(id)) {
        if (this.gizmoTarget?.id === id) this.gizmo?.detach();
        this.objectsGroup.remove(e.group);
        disposeTree(e.group);
        this.objects.delete(id);
      }
    this.syncLights(spec.lights);
    this.rebuildTechnical();
    this.rebuildDims();
    this.dirty = true;
  }

  private placeObject(g: THREE.Group, o: StageObject) {
    g.position.copy(toV(o.x, o.y, o.z));
    g.rotation.set(0, (-o.rot * Math.PI) / 180, 0);
    g.scale.setScalar(o.scale);
  }

  private syncLights(list: StageLight[], overrides?: Map<string, { intensity: number; color: string }>) {
    const seen = new Set<string>();
    for (const l of list) {
      if (!l.visible) continue;
      seen.add(l.id);
      const hash = `${l.kind}|${l.castShadow}`;
      let e = this.lights.get(l.id);
      if (!e || e.hash !== hash) {
        if (e) {
          this.lightsGroup.remove(e.light);
          if (e.helper) this.lightsGroup.remove(e.helper);
          e.light.dispose();
        }
        let light: THREE.Light;
        if (l.kind === "ambient") light = new THREE.HemisphereLight("#ffffff", "#334155", 1);
        else if (l.kind === "directional") light = new THREE.DirectionalLight();
        else if (l.kind === "spot") light = new THREE.SpotLight();
        else light = new THREE.PointLight();
        if (light instanceof THREE.SpotLight || light instanceof THREE.PointLight) light.decay = 0;
        if (l.castShadow && "shadow" in light && !(light instanceof THREE.HemisphereLight)) {
          light.castShadow = true;
          const s = (light as THREE.DirectionalLight).shadow;
          s.mapSize.set(this.effectiveQuality === "high" ? 2048 : 1024, this.effectiveQuality === "high" ? 2048 : 1024);
          s.bias = -0.0005;
          if (light instanceof THREE.DirectionalLight) {
            const span = Math.max(this.stageSize.w, this.stageSize.d);
            Object.assign(s.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.1, far: 20 });
          }
        }
        let helper: THREE.Object3D | null = null;
        if (l.kind !== "ambient") {
          helper = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: l.color }));
          helper.userData.pickId = l.id;
          helper.userData.pickKind = "light";
        }
        e = { hash, light, helper };
        this.lights.set(l.id, e);
        this.lightsGroup.add(light);
        if (helper) this.lightsGroup.add(helper);
        if ((light as THREE.SpotLight).target) this.lightsGroup.add((light as THREE.SpotLight).target);
      }
      const ov = overrides?.get(l.id);
      const color = ov?.color ?? l.color;
      const intensity = ov?.intensity ?? l.intensity;
      e.light.color.set(color);
      e.light.intensity = l.kind === "ambient" ? intensity * 0.9 : l.kind === "directional" ? intensity * 1.1 : intensity * 1.6;
      if (!(e.light instanceof THREE.HemisphereLight)) e.light.position.copy(toV(l.position.x, l.position.y, l.position.z));
      const tgt = (e.light as THREE.SpotLight).target;
      if (tgt) {
        tgt.position.copy(toV(l.target.x, l.target.y, l.target.z));
        tgt.updateMatrixWorld();
      }
      if (e.light instanceof THREE.SpotLight) {
        e.light.angle = (l.angle * Math.PI) / 180;
        e.light.penumbra = l.penumbra;
      }
      if (e.helper) {
        e.helper.position.copy(e.light.position);
        e.helper.visible = this.showLightHelpers;
        ((e.helper as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(color);
        if (this.gizmoTarget?.id === l.id && !this.dragging) this.gizmo?.attach(e.helper as THREE.Object3D);
      }
    }
    for (const [id, e] of this.lights)
      if (!seen.has(id)) {
        this.lightsGroup.remove(e.light);
        if (e.helper) this.lightsGroup.remove(e.helper);
        e.light.dispose();
        this.lights.delete(id);
      }
    // garante luz mínima se o projeto não tiver nenhuma
    if (!this.lights.size) {
      const amb = new THREE.HemisphereLight("#ffffff", "#334155", 1.2);
      this.lights.set("__fallback", { hash: "fallback", light: amb, helper: null });
      this.lightsGroup.add(amb);
    }
  }

  /** sobrescreve intensidades/cores (animação de luzes no StageMotion) */
  setLightOverrides(o: Map<string, { intensity: number; color: string }>) {
    if (this.spec) this.syncLights(this.spec.lights, o);
    this.dirty = true;
  }

  setLightHelpers(v: boolean) {
    this.showLightHelpers = v;
    for (const e of this.lights.values()) if (e.helper) e.helper.visible = v;
    this.dirty = true;
  }

  setTechnical(v: boolean) {
    this.technical = v;
    this.rebuildTechnical();
  }

  private rebuildTechnical() {
    for (const c of [...this.techGroup.children]) {
      this.techGroup.remove(c);
      disposeTree(c);
    }
    if (!this.technical || !this.spec) return;
    const lineMat = new THREE.LineBasicMaterial({ color: "#f43f5e" });
    for (const o of this.spec.objects) {
      if (!o.visible || o.collision === "none") continue;
      const s = objectFootprint(o);
      const h = Math.max(20, objectSize(o).h) * MM;
      const pts = s.type === "circle" ? Array.from({ length: 33 }, (_, i) => ({ x: s.c.x + Math.cos((i / 32) * Math.PI * 2) * s.r, y: s.c.y + Math.sin((i / 32) * Math.PI * 2) * s.r })) : [...s.pts, s.pts[0]];
      for (const yy of [0.002, h + o.z * MM]) {
        const g = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p.x * MM, yy, p.y * MM)));
        this.techGroup.add(new THREE.Line(g, lineMat));
      }
    }
    this.dirty = true;
  }

  /* ------------------------------------------------------------------ */
  /*                           participantes                            */
  /* ------------------------------------------------------------------ */

  setActors(list: DynamicActor[]) {
    this.lastActors = list;
    const seen = new Set<string>();
    for (const a of list) {
      seen.add(a.id);
      const hash = JSON.stringify([a.kind, a.robotModel, a.avatar, a.color, a.w, a.d, a.h, a.assetId, a.victim, a.piece ?? 0, a.robot ? robotKey(a.robot) : 0, a.robot?.parts.length ? meshVersion() : 0, a.detail ?? 0]);
      let e = this.actors.get(a.id);
      if (!e || e.hash !== hash) {
        if (e) {
          this.actorsGroup.remove(e.group);
          disposeTree(e.group);
        }
        const group = new THREE.Group();
        group.userData.pickId = a.id;
        group.userData.pickKind = "participant";
        let rig: RigParts | null = null;
        if (a.assetId) {
          const ph = buildParticipant(a);
          group.add(ph.root);
          this.loadAsset(a.assetId).then((proto) => {
            if (!proto || this.actors.get(a.id)?.group !== group) return;
            group.remove(ph.root);
            disposeTree(ph.root);
            group.add(fitModel(proto, a.w * MM, a.d * MM, a.h * MM));
            this.dirty = true;
          });
        } else {
          rig = buildParticipant(a);
          if (a.piece?.kind === "screen") rig.body.add(this.screenPlane(a.w, a.d, a.h));
          group.add(rig.root);
        }
        // anel de seleção / alerta
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.9, depthWrite: false }));
        ring.name = "ring";
        ring.position.y = 0.003;
        ring.visible = false;
        group.add(ring);
        if (a.kind !== "zone" && !this.plan) group.add(contactShadow(a.w * MM * 0.9, a.d * MM * 0.9, keep));
        e = { hash, group, rig };
        this.actors.set(a.id, e);
        this.actorsGroup.add(group);
      }
      const g = e.group;
      g.position.copy(toV(a.x, a.y, a.z));
      g.rotation.set((-(a.pitch ?? 0) * Math.PI) / 180, (-a.angle * Math.PI) / 180, (-(a.roll ?? 0) * Math.PI) / 180, "YXZ");
      g.scale.setScalar(a.scale);
      g.visible = a.opacity > 0.02;
      setOpacity(g, a.opacity);
      if (e.rig) poseRig(e.rig, a.pose);
      const ring = g.getObjectByName("ring") as THREE.Mesh;
      const sel = this.selection.has(a.id);
      ring.visible = sel || a.alert;
      const r = (Math.max(a.w, a.d) * MM) / 2 + 0.03;
      ring.scale.setScalar(r * 2);
      (ring.material as THREE.MeshBasicMaterial).color.set(a.alert ? "#ef4444" : "#38bdf8");
    }
    for (const [id, e] of this.actors)
      if (!seen.has(id)) {
        this.actorsGroup.remove(e.group);
        disposeTree(e.group);
        this.actors.delete(id);
      }
    this.dirty = true;
  }

  /** desenho das placas; vale até a próxima troca */
  setDeckTexture(canvas: HTMLCanvasElement | null) {
    this.deckMat.map?.dispose();
    this.deckMat.map = null;
    if (canvas) {
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      this.deckMat.map = t;
    }
    this.deckMat.needsUpdate = true;
    this.dirty = true;
  }

  setDecks(list: Deck[]) {
    if (!this.ok) return;
    for (const c of [...this.deckGroup.children]) {
      this.deckGroup.remove(c);
      c.traverse((o) => (o as THREE.Mesh).geometry && !(o as THREE.Mesh).geometry.userData.shared && (o as THREE.Mesh).geometry.dispose());
    }
    for (const k of list) this.deckGroup.add(buildDeck(k, this.deckMat));
    this.dirty = true;
  }

  setOverlay(o: Overlay) {
    for (const c of [...this.overlayGroup.children]) {
      this.overlayGroup.remove(c);
      disposeTree(c, true);
    }
    for (const tr of o.trajectories) {
      if (tr.pts.length < 2) continue;
      const g = new THREE.BufferGeometry().setFromPoints(tr.pts.map((p) => new THREE.Vector3(p.x * MM, (p.z ?? 0) * MM + 0.006, p.y * MM)));
      const line = new THREE.Line(g, new THREE.LineDashedMaterial({ color: tr.color, dashSize: 0.04, gapSize: 0.025, transparent: true, opacity: tr.selected ? 1 : 0.55 }));
      line.computeLineDistances();
      this.overlayGroup.add(line);
    }
    const dot = new THREE.CircleGeometry(0.018, 14).rotateX(-Math.PI / 2);
    const ring = new THREE.RingGeometry(0.024, 0.036, 28).rotateX(-Math.PI / 2);
    for (const k of o.keyPoints) {
      const m = new THREE.Mesh(k.ring ? ring : dot, new THREE.MeshBasicMaterial({ color: k.color }));
      m.position.set(k.x * MM, (k.z ?? 0) * MM + 0.007, k.y * MM);
      this.overlayGroup.add(m);
    }
    for (const a of o.alerts) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.09, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: a.severe ? "#ef4444" : "#f59e0b", transparent: true, opacity: 0.9, depthWrite: false }));
      m.position.set(a.x * MM, (a.z ?? 0) * MM + 0.008, a.y * MM);
      this.overlayGroup.add(m);
    }
    for (const gh of o.ghosts) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(gh.w * MM, gh.d * MM).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: gh.color, transparent: true, opacity: gh.alpha, depthWrite: false }));
      m.position.set(gh.x * MM, 0.005, gh.y * MM);
      m.rotation.y = (-gh.angle * Math.PI) / 180;
      this.overlayGroup.add(m);
    }
    this.dirty = true;
  }

  /* ------------------------------------------------------------------ */
  /*                        seleção e gizmos                            */
  /* ------------------------------------------------------------------ */

  setSelection(ids: string[]) {
    this.selection = new Set(ids);
    if (this.explode) this.refreshExplode();
    this.rebuildDims();
    for (const [id, e] of this.objects) this.highlight(e.group, this.selection.has(id));
    for (const [id, e] of this.actors) {
      const ring = e.group.getObjectByName("ring");
      if (ring) ring.visible = this.selection.has(id) || ring.visible;
    }
    this.dirty = true;
  }

  private highlight(g: THREE.Group, on: boolean) {
    let box = g.getObjectByName("sel") as THREE.BoxHelper | undefined;
    if (on && !box) {
      const inner = g.children.find((c) => c.name !== "sel" && c.name !== "contact");
      if (!inner) return;
      box = new THREE.BoxHelper(inner, "#38bdf8");
      box.name = "sel";
      box.raycast = () => {};
      g.add(box);
      // BoxHelper usa coordenadas de mundo; mantém como filho sem transformação extra
      box.matrixAutoUpdate = false;
    } else if (!on && box) {
      g.remove(box);
      box.geometry.dispose();
    }
    if (on && box) {
      const inner = g.children.find((c) => c.name !== "sel" && c.name !== "contact")!;
      g.updateMatrixWorld(true);
      box.setFromObject(inner);
      box.matrix.copy(g.matrixWorld).invert();
    }
  }

  /** liga o gizmo de transformação num objeto/luz (StageMap com edição 3D habilitada) */
  setGizmo(target: { id: string; kind: PickKind } | null, mode: GizmoMode = "translate", snap = true) {
    if (!this.ok) return;
    if (!target) {
      this.gizmo?.detach();
      this.gizmoTarget = null;
      this.dirty = true;
      return;
    }
    if (!this.gizmo) {
      this.gizmo = new TransformControls(this.camera, this.renderer.domElement);
      this.gizmoHelper = this.gizmo.getHelper();
      this.scene.add(this.gizmoHelper);
      this.gizmo.addEventListener("dragging-changed", (ev) => {
        const v = (ev as unknown as { value: boolean }).value;
        this.dragging = v;
        this.orbit.enabled = !v;
        if (!v) this.emitTransform(true);
        // refaz a peça já na medida em que ela foi solta
        if (!v && this.spec) this.setSpec(this.spec, this.specOpts);
      });
      this.gizmo.addEventListener("objectChange", () => this.emitTransform(false));
      this.gizmo.addEventListener("change", () => (this.dirty = true));
    }
    this.gizmoTarget = target;
    const obj = target.kind === "object" ? this.objects.get(target.id)?.group : target.kind === "light" ? this.lights.get(target.id)?.helper : null;
    if (!obj || (target.kind === "object" && obj.userData.locked)) {
      this.gizmo.detach();
      return;
    }
    this.gizmo.attach(obj);
    this.gizmo.setMode(target.kind === "light" ? "translate" : mode);
    this.gizmo.showY = true;
    if (mode === "rotate") {
      this.gizmo.showX = false;
      this.gizmo.showZ = false;
    } else {
      this.gizmo.showX = true;
      this.gizmo.showZ = true;
    }
    this.gizmo.setTranslationSnap(snap ? 0.01 : null);
    this.gizmo.setRotationSnap(snap ? Math.PI / 24 : null);
    this.gizmo.setScaleSnap(snap ? 0.05 : null);
    this.dirty = true;
  }

  private emitTransform(final: boolean) {
    const t = this.gizmoTarget;
    const o = this.gizmo?.object;
    if (!t || !o) return;
    const patch = {
      x: Math.round(o.position.x / MM),
      y: Math.round(o.position.z / MM),
      z: Math.round(o.position.y / MM),
      rot: Math.round(((-o.rotation.y * 180) / Math.PI) * 10) / 10,
      scale: Math.round(o.scale.x * 1000) / 1000,
    };
    this.cb.onTransform?.(t.id, t.kind, patch, final);
  }

  private rayAt(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), this.camera);
    return ray;
  }

  /** o que está sob o ponteiro, com o ponto tocado */
  private hitAt(clientX: number, clientY: number): { target: THREE.Object3D; point: THREE.Vector3 } | null {
    for (const h of this.rayAt(clientX, clientY).intersectObjects([this.actorsGroup, this.objectsGroup, this.lightsGroup], true)) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.pickId) o = o.parent;
      if (o && o.visible) return { target: o, point: h.point };
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDown = { x: e.clientX, y: e.clientY };
    if (e.button !== 0 || !e.isPrimary || !this.cb.canGrab) return;
    const hit = this.hitAt(e.clientX, e.clientY);
    const id = hit?.target.userData.pickId as string | undefined;
    if (!hit || !id || !this.cb.canGrab(id)) return;
    const face = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    this.grab = {
      id,
      from: hit.point,
      flat: new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), hit.point),
      upright: new THREE.Plane().setFromNormalAndCoplanarPoint(face.lengthSq() > 0.1 ? face : new THREE.Vector3(0, 0, 1), hit.point),
      moved: false,
    };
    // o gesto é da peça: a câmera fica parada até soltar
    this.orbit.enabled = false;
  };

  private onPointerMove = (e: PointerEvent) => {
    const g = this.grab;
    if (!g) {
      // procurar a peça sob o ponteiro custa caro num robô cheio: poucas vezes por segundo
      if (this.cb.canGrab && e.pointerType === "mouse" && !e.buttons && e.timeStamp - this.hovered > 80) {
        this.hovered = e.timeStamp;
        const id = this.hitAt(e.clientX, e.clientY)?.target.userData.pickId as string | undefined;
        this.renderer.domElement.style.cursor = id && this.cb.canGrab(id) ? "grab" : "";
      }
      return;
    }
    const start = this.pointerDown;
    if (!g.moved) {
      if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
      g.moved = true;
      this.renderer.domElement.style.cursor = "grabbing";
      this.cb.onGrab?.(g.id, { x: 0, y: 0, z: 0 }, "start");
    }
    const at = this.rayAt(e.clientX, e.clientY).ray.intersectPlane(e.shiftKey ? g.upright : g.flat, new THREE.Vector3());
    // perto do horizonte o plano foge: ignora saltos
    if (!at || at.distanceTo(g.from) > 1) return;
    const d = at.sub(g.from).divideScalar(MM);
    this.cb.onGrab?.(g.id, e.shiftKey ? { x: 0, y: 0, z: d.y } : { x: d.x, y: d.z, z: 0 }, "move");
  };

  private onPointerUp = (e: PointerEvent) => {
    const g = this.grab;
    if (g) {
      this.grab = null;
      this.orbit.enabled = true;
      this.renderer.domElement.style.cursor = "";
      if (g.moved) {
        this.pointerDown = null;
        this.cb.onGrab?.(g.id, { x: 0, y: 0, z: 0 }, "end");
        return;
      }
    }
    if (!this.pointerDown || this.dragging) return;
    const moved = Math.hypot(e.clientX - this.pointerDown.x, e.clientY - this.pointerDown.y);
    this.pointerDown = null;
    if (moved > 4 || e.button !== 0) return;
    const hit = this.hitAt(e.clientX, e.clientY);
    if (hit) this.cb.onPick?.(hit.target.userData.pickId, hit.target.userData.pickKind, e.shiftKey || e.ctrlKey || e.metaKey);
    else this.cb.onPick?.(null, null, false);
  };

  /** ponto do piso (mm) sob a posição de tela */
  floorPoint(clientX: number, clientY: number): Vec2 | null {
    const ray = this.rayAt(clientX, clientY);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null;
    return { x: hit.x / MM, y: hit.z / MM };
  }

  /* ------------------------------------------------------------------ */
  /*                              saída                                 */
  /* ------------------------------------------------------------------ */

  getCanvas() {
    return this.renderer?.domElement ?? null;
  }

  /** captura PNG da vista atual (sem gizmos) */
  screenshot(scale = 1): string {
    const helper = this.gizmoHelper;
    const wasVisible = helper?.visible;
    if (helper) helper.visible = false;
    const lh = this.showLightHelpers;
    this.setLightHelpers(false);
    const prev = this.renderer.getPixelRatio();
    if (scale !== 1) this.renderer.setPixelRatio(prev * scale);
    this.renderer.render(this.scene, this.camera);
    const url = this.renderer.domElement.toDataURL("image/png");
    if (scale !== 1) this.renderer.setPixelRatio(prev);
    if (helper) helper.visible = !!wasVisible;
    this.setLightHelpers(lh);
    this.dirty = true;
    return url;
  }

  /** exporta palco (+ participantes no instante atual) como GLB */
  async exportGLB(): Promise<Blob> {
    const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
    const root = new THREE.Group();
    root.name = this.spec?.name ?? "Palco";
    for (const g of [this.floor, this.deckGroup, this.objectsGroup, this.actorsGroup]) root.add(g.clone(true));
    root.traverse((o) => {
      if (o.name === "sel" || o.name === "ring" || o.name === "contact") o.visible = false;
    });
    const out = (await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: true })) as ArrayBuffer;
    return new Blob([out], { type: "model/gltf-binary" });
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    if (!this.ok) return;
    this.stopMeshes();
    clearTimeout(this.meshTimer);
    this.renderer.domElement.removeEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.removeEventListener("pointerup", this.onPointerUp);
    this.renderer.domElement.removeEventListener("pointermove", this.onPointerMove);
    this.renderer.domElement.removeEventListener("pointercancel", this.onPointerUp);
    this.gizmo?.detach();
    this.gizmo?.dispose();
    this.orbit.dispose();
    // tabela de reflexos que o three divide entre todas as telas e não solta ao fechar uma
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      const { uniforms } = (m && !Array.isArray(m) ? this.renderer.properties.get(m) : {}) as { uniforms?: Record<string, THREE.IUniform> };
      (uniforms?.dfgLUT?.value as THREE.Texture | undefined)?.dispose();
    });
    this.scene.traverse((o) => disposeTree(o, false, true));
    releaseShared();
    this.floorTex?.dispose();
    this.screenMat.map?.dispose();
    this.screenMat.dispose();
    this.envTarget?.dispose();
    this.deckMat.map?.dispose();
    this.deckMat.dispose();
    this.renderer.dispose();
    // devolve a memória de vídeo na hora; o navegador só aguenta 16 contextos
    this.renderer.forceContextLoss();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

function buildDeck(k: Deck, topMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.position.set(k.x * MM, 0, k.y * MM);
  const w = k.w * MM;
  const d = k.d * MM;
  const t = k.thickness * MM;
  // fundo-esq., fundo-dir., frente-dir., frente-esq.
  const xz = [
    [0, 0],
    [w, 0],
    [w, d],
    [0, d],
  ];
  const T = k.top.map((h, i) => new THREE.Vector3(xz[i][0], h * MM, xz[i][1]));
  const B = k.top.map((h, i) => new THREE.Vector3(xz[i][0], Math.max(0, h * MM - t), xz[i][1]));
  const quad = (list: THREE.Vector3[], uv?: number[][]) => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute([0, 2, 1, 0, 3, 2].flatMap((i) => list[i].toArray()), 3));
    if (uv) geom.setAttribute("uv", new THREE.Float32BufferAttribute([0, 2, 1, 0, 3, 2].flatMap((i) => uv[i]), 2));
    geom.computeVertexNormals();
    return geom;
  };
  const { x: u, y: v, w: uw, h: vh } = k.uv;
  // a textura do canvas é virada na vertical
  const top = new THREE.Mesh(
    quad(T, [
      [u, 1 - v],
      [u + uw, 1 - v],
      [u + uw, 1 - v - vh],
      [u, 1 - v - vh],
    ]),
    topMat,
  );
  const edge = surface("ply-edge");
  g.add(top, new THREE.Mesh(quad([B[1], B[0], B[3], B[2]]), surface("board")));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const run = T[i].distanceTo(T[j]) / 0.12;
    g.add(new THREE.Mesh(quad([T[j], T[i], B[i], B[j]], [[run, 1], [0, 1], [0, 0], [run, 0]]), edge));
  }
  g.traverse((o) => {
    o.castShadow = o.receiveShadow = true;
  });
  if (k.bumps?.length) {
    // plano da placa: os relevos acompanham a inclinação
    const ex = T[1].clone().sub(T[0]).normalize();
    const ez = T[3].clone().sub(T[0]).normalize();
    const plane = new THREE.Group();
    plane.matrixAutoUpdate = false;
    plane.matrix.makeBasis(ex, new THREE.Vector3().crossVectors(ez, ex), ez).setPosition(T[0]);
    const sx = T[1].distanceTo(T[0]) / k.w;
    const sz = T[3].distanceTo(T[0]) / k.d;
    for (const b of k.bumps) {
      const m = buildArenaProp("bump", b);
      m.position.set(b.x * sx, 0, b.y * sz);
      m.rotation.y = (-b.rot * Math.PI) / 180;
      plane.add(m);
    }
    g.add(plane);
  }
  return g;
}

function setOpacity(g: THREE.Object3D, a: number) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.name === "ring") return;
    const material = m.material as THREE.MeshStandardMaterial;
    if (a >= 0.999) {
      if (m.userData.fadeMat) {
        m.material = m.userData.baseMat;
        m.userData.fadeMat.dispose();
        delete m.userData.fadeMat;
      }
      return;
    }
    if (!m.userData.fadeMat) {
      m.userData.baseMat = material;
      m.userData.fadeMat = material.clone();
      m.userData.fadeMat.transparent = true;
      m.material = m.userData.fadeMat;
    }
    (m.userData.fadeMat as THREE.MeshStandardMaterial).opacity = a;
  });
}

/** desfaz a escala do grupo numa peça já construída no tamanho final */
function unscale(o: THREE.Object3D, scale: number) {
  o.scale.multiplyScalar(1 / scale);
}

function dimLabel(text: string) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = "600 44px system-ui, sans-serif";
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 40;
  c.height = 68;
  g.font = font;
  g.fillStyle = "#0f172a";
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, 16);
  g.fill();
  g.fillStyle = "#e0f2fe";
  g.textBaseline = "middle";
  g.fillText(text, 20, c.height / 2 + 2);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  // mesmo tamanho na tela em qualquer distância
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false, fog: false }));
  s.scale.set((c.width / c.height) * 0.034, 0.034, 1);
  s.renderOrder = 10;
  return s;
}

/** libera geometrias/materiais que não são compartilhados pelos caches */
function disposeTree(o: THREE.Object3D, all = false, onlySelf = false) {
  const visit = (x: THREE.Object3D) => {
    const m = x as THREE.Mesh;
    if (m.geometry && (all || !m.geometry.userData.shared)) m.geometry.dispose();
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    for (const mt of mats) if (all || !mt.userData.shared) mt.dispose();
    if (m.userData?.fadeMat) m.userData.fadeMat.dispose();
  };
  if (onlySelf) visit(o);
  else o.traverse(visit);
}

export { mat };

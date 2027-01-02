/**
 * Motor do robô que acompanha a página da FRC.
 *
 * - Um canvas só, fixo na tela, que anda de um `RobotSlot` para o outro. Entre
 *   dois lugares o robô atravessa a página "dirigindo": as rodas swerve viram
 *   para o lado do movimento e giram, enquanto o corpo muda de pose.
 * - Cada lugar tem uma pose (`SCENES`); a seção das áreas e a da partida
 *   trocam a pose por dentro, lendo o `robotStore`.
 * - Só desenha quando o canvas está na tela e a aba está aberta. Parado, cai
 *   para poucos quadros por segundo.
 *
 * Este arquivo e o modelo só são baixados no navegador (import dinâmico em
 * `RobotCompanion`), depois da primeira pintura.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { AreaId } from "@/features/leagues/frc/lib/content";
import {
  BALL_RADIUS,
  GOAL_CENTER,
  buildProps,
  buildRobot,
  setGhost,
  type AnchorKey,
  type PartKey,
} from "./robot-model";
import { robotStore, type SceneId } from "./robot-store";

/* ================================================================ poses */

type Pose = {
  yaw: number;
  pitch: number;
  /** Altura que cabe no lugar reservado, em unidades do modelo. */
  span: number;
  /** Altura do ponto para onde a câmera olha. */
  look: number;
  explode: number;
  /** 0 = recolhido, 1 = no chão. */
  intake: number;
  climb: number;
  lift: number;
  cones: number;
  field: number;
  bar: number;
  trophy: number;
  stage: number;
};

type Label = [AnchorKey, string];
type Scene = Partial<Pose> & {
  /** Voltas lentas, em rad/s. */
  spin?: number;
  /** Rodas girando sem sair do lugar. */
  roll?: number;
  /** Peças em destaque; as outras ficam quase transparentes. */
  focus?: PartKey[];
  labels?: Label[];
};

const BASE: Pose = {
  yaw: -0.62,
  pitch: 0.3,
  span: 4.6,
  look: 1.15,
  explode: 0,
  intake: 0,
  climb: 0,
  lift: 0,
  cones: 0,
  field: 0,
  bar: 0,
  trophy: 0,
  stage: 0,
};
const POSE_KEYS = Object.keys(BASE) as (keyof Pose)[];

const SCENES: Record<SceneId, Scene> = {
  hero: { yaw: -0.62, pitch: 0.27, span: 4.35, intake: 1, look: 1.05, spin: 0.16 },
  sobre: { yaw: 1.2, pitch: 0.12, span: 4.7, intake: 1, look: 1.1, roll: 3.2 },
  areas: {},
  partida: {},
  torneio: { yaw: 0.7, pitch: 0.36, span: 4.6 },
  premios: { yaw: -0.5, pitch: 0.2, span: 5.4, look: 1.65, trophy: 1 },
  robostage: { yaw: -0.55, pitch: 0.2, span: 6.6, look: 1.35, stage: 1, intake: 1, spin: 0.3 },
};

const AREA_SCENES: Record<AreaId, Scene> = {
  projeto: {
    explode: 1,
    pitch: 0.24,
    span: 7.4,
    look: 1.75,
    labels: [["torre", "Torre e lançador"], ["reservatorio", "Reservatório"], ["escalador", "Escalador"], ["swerve", "Base swerve"]],
  },
  mecanica: {
    focus: ["frame", "drive", "intake", "climber"],
    yaw: -0.78,
    pitch: 0.3,
    intake: 1,
    span: 4.7,
    roll: 2.4,
    labels: [["chassi", "Chassi de alumínio"], ["swerve", "Módulo swerve"], ["intake", "Intake"], ["escalador", "Escalador"]],
  },
  eletrica: {
    focus: ["elec"],
    yaw: -0.4,
    pitch: 0.78,
    span: 3.7,
    look: 0.75,
    labels: [["bateria", "Bateria 12 V"], ["systemcore", "Systemcore"], ["pdh", "Distribuição de energia"], ["radio", "Rádio"], ["luz", "Luz de sinalização"]],
  },
  programacao: {
    focus: ["vision", "elec", "shooter"],
    yaw: -0.42,
    pitch: 0.2,
    span: 5.6,
    look: 1.2,
    cones: 0.72,
    labels: [["camera", "Visão computacional"], ["systemcore", "Código do robô"], ["torre", "Mira automática"]],
  },
  estrategia: { yaw: -0.3, pitch: 1.0, span: 5.4, look: 0.9, intake: 1, spin: 0.22 },
  "drive-team": { yaw: -1.15, pitch: 0.16, span: 4.6, look: 1.05, intake: 1, roll: 6 },
  imagem: {
    focus: ["bumpers"],
    yaw: -0.36,
    pitch: 0.2,
    span: 4.2,
    look: 0.75,
    labels: [["bumper", "Bumper na cor da aliança"]],
  },
  impacto: { yaw: 0.32, pitch: 0.14, span: 4.6, look: 1.2 },
};

const MATCH_SCENES: Scene[] = [
  { yaw: -0.5, pitch: 0.2, span: 6.8, look: 1.9, field: 1, cones: 0.8 },
  { yaw: -0.62, pitch: 0.24, span: 6.8, look: 1.9, field: 1, intake: 1, roll: 3 },
  { yaw: -0.5, pitch: 0.16, span: 6.4, look: 2.05, bar: 1, climb: 1 },
];

/* ================================================================ motor */

const FOV = 24;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
/** O canvas passa da borda do lugar reservado, para nada ser cortado. */
const BLEED = 1.34;
const MAX_LABELS = 5;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const damp = (a: number, b: number, lambda: number, dt: number) => a + (b - a) * (1 - Math.exp(-lambda * dt));

export type EngineOptions = {
  canvas: HTMLCanvasElement;
  labels: HTMLElement[];
  lines: SVGPathElement[];
  lite: boolean;
  calm: () => boolean;
};

export function startRobotEngine({ canvas, labels, lines, lite, calm }: EngineOptions) {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) => {
    const v = css.getPropertyValue(name).trim();
    return /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  };
  const colors = {
    red: token("--color-primary", "#cf2a2a"),
    blue: token("--color-secondary", "#1e459f"),
    gold: token("--color-accent", "#fabd32"),
  };

  // Lança erro sem WebGL: quem chama mostra a imagem parada.
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.62;
  pmrem.dispose();
  const key = new THREE.DirectionalLight("#fff3df", 2.3);
  key.position.set(4, 7, 6);
  const rim = new THREE.DirectionalLight("#cfe0ff", 1.3);
  rim.position.set(-6, 4, -5);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 80);

  /** Tudo gira junto: arrastar vira a cena, não só o robô. */
  const world = new THREE.Group();
  scene.add(world);
  const robot = buildRobot(colors[robotStore.get().alliance]);
  const props = buildProps(colors.gold, colors.red);
  world.add(robot.root, props.root);

  /* ------------------------------------------------------------- estado */
  const pose: Pose = { ...BASE, ...SCENES.hero };
  let alliance = robotStore.get().alliance;
  let place = -1; // posição contínua na lista de lugares
  let spin = 0;
  let steer = 0;
  let roll = 0;
  let lastX = 0;
  let size = 0;
  let last = 0;
  let lastDraw = 0;
  let raf = 0;
  let clock = 0;
  let sceneId = "";
  let labelKey = "";
  let labelOpacity = 0;
  let ready = false;
  let alive = true;
  const v = new THREE.Vector3();
  const from = new THREE.Vector3();

  function resize(px: number) {
    const next = Math.round(px);
    if (Math.abs(next - size) < 2) return;
    size = next;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.75));
    renderer.setSize(size, size);
  }

  /** Lugares na ordem do documento, com a medida deste quadro. */
  function measure() {
    return [...robotStore.slots]
      .map(([id, el]) => {
        const r = el.getBoundingClientRect();
        return { id, r, cx: r.left + r.width / 2, cy: r.top + r.height / 2, side: Math.min(r.width, r.height) * BLEED };
      })
      .filter((s) => s.r.width > 0)
      .sort((a, b) => a.cy - b.cy);
  }

  function sceneFor(id: SceneId): { key: string; scene: Scene } {
    if (id === "areas") {
      const { area } = robotStore.get();
      return { key: `areas:${area}`, scene: AREA_SCENES[area] };
    }
    if (id === "partida") {
      const phase = Math.min(2, Math.floor(robotStore.match));
      return { key: `partida:${phase}`, scene: MATCH_SCENES[phase] };
    }
    return { key: id, scene: SCENES[id] };
  }

  /* ------------------------------------------------ bolas da partida */
  function animateBalls(phase: number, still: boolean) {
    const visible = pose.field > 0.6 && !still;
    robot.muzzle.getWorldPosition(from);
    world.worldToLocal(from);
    props.balls.forEach((ball, i) => {
      if (!visible) {
        ball.visible = false;
        return;
      }
      // as 5 primeiras são lançamentos; as outras rolam para o intake
      if (i < 5) {
        const every = phase === 0 ? 0.9 : 0.42;
        const t = (clock / every - i) % 5;
        const f = (t * every) / 0.85;
        ball.visible = f > 0 && f < 1;
        ball.position.lerpVectors(from, GOAL_CENTER, f);
        ball.position.y += Math.sin(f * Math.PI) * 1.15;
      } else {
        const f = ((clock * 0.55 + (i - 5) / 4) % 1) as number;
        ball.visible = phase === 1 && pose.intake > 0.8;
        const x = [-0.55, 0.2, 0.6, -0.15][i - 5];
        if (f < 0.62) ball.position.set(x, BALL_RADIUS, 4.3 - (f / 0.62) * 2.2);
        else {
          const g = (f - 0.62) / 0.38;
          ball.position.set(x, BALL_RADIUS + g * 1.35, 2.1 - g * 1.25);
        }
      }
    });
  }

  /* ---------------------------------------------------------- etiquetas */
  function placeLabels(scene: Scene, settled: boolean, slot: DOMRect, left: number, top: number, side: number, dt: number) {
    const list = scene.labels ?? [];
    const show = settled && list.length > 0;
    labelOpacity = calm() ? (show ? 1 : 0) : damp(labelOpacity, show ? 1 : 0, show ? 7 : 16, dt);
    if (labelOpacity < 0.02 && !show) {
      if (labelKey) {
        labelKey = "";
        labels.forEach((l) => (l.style.visibility = "hidden"));
        lines.forEach((l) => l.setAttribute("d", ""));
      }
      return;
    }
    if (show && labelKey !== sceneId) {
      labelKey = sceneId;
      labels.forEach((l, i) => {
        l.textContent = list[i]?.[1] ?? "";
        l.style.visibility = list[i] ? "visible" : "hidden";
      });
    }
    if (labelKey !== sceneId) {
      labels.forEach((l) => (l.style.opacity = labelOpacity.toFixed(2)));
      lines.forEach((l) => (l.style.opacity = labelOpacity.toFixed(2)));
      return;
    }
    const points = list.slice(0, MAX_LABELS).map(([anchor], i) => {
      robot.anchors[anchor].getWorldPosition(v);
      v.project(camera);
      return { i, x: left + ((v.x + 1) / 2) * side, y: top + ((1 - v.y) / 2) * side };
    });
    // metade para cada lado, da esquerda para a direita, sem sobrepor na vertical
    const byX = [...points].sort((a, b) => a.x - b.x);
    const half = Math.ceil(byX.length / 2);
    [byX.slice(0, half), byX.slice(half)].forEach((col, c) => {
      col.sort((a, b) => a.y - b.y);
      let prev = slot.top - 40;
      for (const p of col) {
        const el = labels[p.i];
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const x = c === 0 ? slot.left : slot.right - w;
        const y = Math.min(slot.bottom - h, Math.max(prev + h + 10, slot.top, p.y - h / 2 - 26));
        prev = y;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        el.style.opacity = labelOpacity.toFixed(2);
        const ex = c === 0 ? x + w : x;
        const line = lines[p.i];
        line.setAttribute("d", `M${ex.toFixed(1)} ${(y + h / 2).toFixed(1)} L${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
        line.style.opacity = labelOpacity.toFixed(2);
      }
    });
    for (let i = list.length; i < lines.length; i++) lines[i].setAttribute("d", "");
  }

  /* -------------------------------------------------------------- quadro */
  function frame(now: number) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    if (lite && now - lastDraw < 30) return;
    last = now;

    const slots = measure();
    if (!slots.length) return;
    const still = calm();

    /* onde o robô está entre os lugares */
    const mid = window.innerHeight / 2;
    let target = 0;
    let fade = 1;
    for (let i = 0; i < slots.length - 1; i++) {
      const [a, b] = [slots[i], slots[i + 1]];
      if (mid >= b.cy) target = i + 1;
      else if (mid > a.cy) {
        const gap = b.cy - a.cy;
        const along = (mid - a.cy) / gap;
        if (gap < window.innerHeight * 1.2) target = i + smooth((along - 0.24) / 0.3);
        else {
          // Lugares distantes: há texto no caminho. O robô sai com um e entra
          // com o outro, em vez de atravessar por cima da leitura.
          target = along < 0.5 ? i : i + 1;
          fade = clamp01((Math.abs(along - 0.5) * gap) / 140);
        }
      }
    }
    if (still) target = Math.round(target);
    place = place < 0 || still || (Number.isInteger(target) && Math.abs(place - target) >= 0.98) ? target : damp(place, target, 11, dt);

    const i = Math.min(slots.length - 1, Math.floor(place));
    const a = slots[i];
    const b = slots[Math.min(slots.length - 1, i + 1)];
    const t = place - i;
    const cx = a.cx + (b.cx - a.cx) * t;
    const cy = a.cy + (b.cy - a.cy) * t;
    const side = (a.side + (b.side - a.side) * t) * (1 - Math.sin(t * Math.PI) * 0.16);
    resize(Math.min(980, Math.max(...slots.map((s) => s.side))));
    const left = cx - side / 2;
    const top = cy - side / 2;
    const visible = top < window.innerHeight && top + side > 0;
    canvas.style.visibility = visible && ready ? "visible" : "hidden";
    canvas.style.opacity = fade.toFixed(2);
    canvas.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0) scale(${(side / size).toFixed(4)})`;

    const home = t < 0.5 ? a : b;
    // no celular o robô fica preso no topo destas seções e o texto passa por
    // baixo: o que sobra do canvas (sombra, peças apagadas) não pode cobri-lo
    const pinned = (home.id === "areas" || home.id === "partida") && window.innerWidth < 1024 && t < 0.02;
    const spill = pinned ? Math.max(0, top + side - home.r.bottom) * (size / side) : 0;
    canvas.style.clipPath = spill > 1 ? `inset(0 0 ${spill.toFixed(0)}px 0)` : "";

    /* pose */
    const { key: nextKey, scene: current } = sceneFor(home.id);
    if (nextKey !== sceneId) {
      sceneId = nextKey;
      // volta para o ângulo mais próximo, em vez de desfazer todas as voltas
      spin = Math.atan2(Math.sin(spin), Math.cos(spin));
      robotStore.drag.yaw = Math.atan2(Math.sin(robotStore.drag.yaw), Math.cos(robotStore.drag.yaw));
    }
    let motion = 0;
    for (const k of POSE_KEYS) {
      let goal = current[k] ?? BASE[k];
      if (k === "lift" && home.id === "partida" && robotStore.match >= 2) goal = smooth((robotStore.match - 2.25) / 0.5);
      const next = still || !ready ? goal : damp(pose[k], goal, 5, dt);
      motion = Math.max(motion, Math.abs(next - pose[k]));
      pose[k] = next;
    }
    const drag = robotStore.drag;
    if (current.spin && !still && !drag.active) spin += current.spin * dt;
    else if (!current.spin) spin = damp(spin, 0, 5, dt);
    if (!drag.active && !current.spin) {
      drag.yaw = damp(drag.yaw, 0, 1.6, dt);
    }
    if (!drag.active) drag.pitch = damp(drag.pitch, 0, 1.6, dt);
    if (!still) clock += dt;

    if (!visible && ready) {
      placeLabels({}, false, home.r, left, top, side, dt);
      lastX = cx;
      return;
    }

    /* parado, basta o bastante para a luz de sinalização piscar */
    const vx = (cx - lastX) / Math.max(dt, 0.001);
    const phase = home.id === "partida" ? Math.min(2, Math.floor(robotStore.match)) : -1;
    const busy =
      motion > 0.0006 || Math.abs(vx) > 4 || drag.active || Math.abs(drag.yaw) > 0.002 || Math.abs(spin) > 0.002 ||
      !!current.spin || !!current.roll || phase >= 0 || robot.parts.frame.ghost % 1 > 0.004;
    const color = robotStore.get().alliance;
    if (!busy && color === alliance && ready && labelOpacity > 0.98 === !!current.labels && now - lastDraw < 110) {
      placeLabels(current, true, home.r, left, top, side, dt);
      return;
    }
    lastDraw = now;
    lastX = cx;
    if (color !== alliance) {
      alliance = color;
      robot.setAlliance(colors[color]);
    }

    /* cena → modelo */
    const yaw = pose.yaw + spin + drag.yaw;
    world.rotation.y = yaw;
    const sway = phase === 1 && !still ? Math.sin(clock * 0.9) * 0.22 : 0;
    robot.root.rotation.y = sway;
    robot.root.position.set(phase === 1 && !still ? Math.sin(clock * 0.9) * 0.3 : 0, pose.lift * 0.95, 0);

    for (const [k, p] of Object.entries(robot.parts) as [PartKey, (typeof robot.parts)[PartKey]][]) {
      p.group.position.copy(p.explode).multiplyScalar(pose.explode);
      const ghost = current.focus && !current.focus.includes(k) ? 1 : 0;
      setGhost(p, still || !ready ? ghost : damp(p.ghost, ghost, 6, dt));
    }

    /* rodas: viram para onde o robô anda na tela */
    if (Math.abs(vx) > 30 && !still) {
      let want = Math.atan2(Math.cos(yaw), Math.sin(yaw));
      let dir = Math.sign(vx);
      // como num swerve de verdade: inverte a roda em vez de girar mais de 90°
      while (want - steer > Math.PI / 2) { want -= Math.PI; dir = -dir; }
      while (want - steer < -Math.PI / 2) { want += Math.PI; dir = -dir; }
      steer = damp(steer, want, 14, dt);
      roll += dir * Math.min(14, Math.abs(vx) * 0.012) * dt;
    } else {
      steer = damp(steer, Math.round(steer / Math.PI) * Math.PI, 5, dt);
      if (current.roll && !still) roll += current.roll * dt * Math.cos(steer);
    }
    for (const m of robot.modules) {
      m.steer.rotation.y = steer;
      m.wheel.rotation.x = roll;
    }

    robot.intakeArm.rotation.x = -(1 - pose.intake) * 1.42;
    const working = pose.intake > 0.8 && (phase === 1 || !!current.roll) && !still;
    if (working) robot.rollers.forEach((r, n) => (r.rotation.x -= dt * (9 + n * 3)));
    const aim = Math.atan2(GOAL_CENTER.x, GOAL_CENTER.z + 0.52);
    const scan = still ? 0 : Math.sin(clock * 0.7) * 0.35;
    robot.turret.rotation.y = pose.field * (aim - sway) + (1 - pose.field) * (sceneId === "areas:programacao" ? scan : 0);
    if (phase === 0 || phase === 1) robot.flywheels.forEach((f) => (f.rotation.x += dt * 22));
    robot.climberStages.forEach((s) => {
      s.position.y = pose.climb * 1.05 - pose.lift * 0.95 * pose.climb;
    });
    robot.visionCones.forEach((c) => {
      c.visible = pose.cones > 0.02;
      c.scale.setScalar(Math.max(0.001, pose.cones));
      c.position.z = 0.08 + 1.2 * pose.cones;
    });
    robot.statusLight.emissiveIntensity = (still || clock % 1.2 < 0.6 ? 2.2 : 0.25) * (1 - robot.parts.elec.ghost);

    const grow = (o: THREE.Object3D, k: number) => {
      o.visible = k > 0.01;
      o.scale.setScalar(Math.max(0.001, k));
    };
    grow(props.goal, pose.field);
    grow(props.bar, pose.bar);
    grow(props.stage, pose.stage);
    grow(props.trophy, pose.trophy);
    // o troféu fica em cima do reservatório
    props.trophy.position.set(0, 1.86 + (still ? 0 : Math.sin(clock * 1.6) * 0.04), 0.3);
    robot.hopperBalls.forEach((ball, n) => (ball.visible = pose.trophy < 0.5 || n < 8));
    animateBalls(phase, still);
    const shade = props.shadow.material as THREE.MeshBasicMaterial;
    shade.opacity = Math.max(0.12, 1 - pose.lift * 0.6 - pose.explode * 0.35);
    props.shadow.position.x = robot.root.position.x;

    /* câmera */
    const pitch = Math.min(1.35, Math.max(0.03, pose.pitch + drag.pitch));
    const dist = (pose.span * BLEED) / (2 * TAN);
    camera.position.set(0, pose.look + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
    camera.lookAt(0, pose.look, 0);
    camera.updateMatrixWorld();
    world.updateMatrixWorld(true);
    renderer.render(scene, camera);

    if (!ready) {
      ready = true;
      canvas.style.visibility = "visible";
      robotStore.set({ status: "ready" });
    }
    placeLabels(current, t < 0.04 || t > 0.96, home.r, left, top, side, dt);
  }

  const lost = (e: Event) => {
    e.preventDefault();
    robotStore.set({ status: "failed" });
    canvas.style.visibility = "hidden";
    cancelAnimationFrame(raf);
  };
  canvas.addEventListener("webglcontextlost", lost);
  raf = requestAnimationFrame(frame);

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    canvas.removeEventListener("webglcontextlost", lost);
    robot.dispose();
    props.dispose();
    room.dispose();
    env.dispose();
    renderer.dispose();
    robotStore.set({ status: "loading" });
  };
}

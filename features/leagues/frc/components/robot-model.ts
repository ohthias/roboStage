/**
 * Robô de FRC em three.js, todo desenhado por código (sem arquivo de modelo).
 *
 * Não copia o robô de nenhuma equipe: junta o que quase todo robô da liga tem
 * (base swerve, bumpers, intake por cima do bumper, reservatório, torre com
 * lançador, escalador, câmeras e o painel elétrico).
 *
 * Escala: 1 unidade = 10 polegadas. Chão em y = 0, frente em +z.
 *
 * As peças paradas de cada subsistema são fundidas por material (`Kit.flush`),
 * então o robô inteiro usa poucas dezenas de draw calls.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Subsistemas que a página destaca, separa e etiqueta. */
export type PartKey =
  | "frame"
  | "drive"
  | "elec"
  | "bumpers"
  | "hopper"
  | "intake"
  | "shooter"
  | "climber"
  | "vision";

/** Pontos do robô onde uma etiqueta pode se prender. */
export type AnchorKey =
  | "swerve"
  | "chassi"
  | "bateria"
  | "systemcore"
  | "pdh"
  | "radio"
  | "camera"
  | "bumper"
  | "intake"
  | "reservatorio"
  | "torre"
  | "escalador"
  | "luz";

type Vec3 = [number, number, number];
type Mat = THREE.MeshStandardMaterial;

type Part = {
  group: THREE.Group;
  /** Para onde a peça vai na vista explodida. */
  explode: THREE.Vector3;
  materials: { mat: Mat; opacity: number; emissive: number }[];
  ghost: number;
};

export type Robot = {
  root: THREE.Group;
  parts: Record<PartKey, Part>;
  anchors: Record<AnchorKey, THREE.Object3D>;
  modules: { steer: THREE.Group; wheel: THREE.Group }[];
  intakeArm: THREE.Group;
  rollers: THREE.Object3D[];
  turret: THREE.Group;
  hood: THREE.Group;
  flywheels: THREE.Object3D[];
  muzzle: THREE.Object3D;
  climberStages: THREE.Group[];
  visionCones: THREE.Mesh[];
  hopperBalls: THREE.Mesh[];
  statusLight: Mat;
  setAlliance: (color: string) => void;
  dispose: () => void;
};

const BALL_COLOR = "#fabd32";
export const BALL_RADIUS = 0.24;

/** Acumula peças paradas e funde as que usam o mesmo material. */
class Kit {
  private lots = new Map<Mat, THREE.BufferGeometry[]>();

  add(geo: THREE.BufferGeometry, mat: Mat, pos: Vec3 = [0, 0, 0], rot: Vec3 = [0, 0, 0]) {
    const flat = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(flat.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv") flat.deleteAttribute(name);
    }
    flat.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...pos),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    geo.dispose();
    const lot = this.lots.get(mat);
    if (lot) lot.push(flat);
    else this.lots.set(mat, [flat]);
    return this;
  }

  flush(into: THREE.Object3D) {
    for (const [mat, list] of this.lots) {
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (merged) into.add(new THREE.Mesh(merged, mat));
    }
    this.lots.clear();
    return into;
  }
}

const box = (x: number, y: number, z: number, r = 0.02) =>
  new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2, y / 2, z / 2));
const cyl = (r: number, h: number, seg = 24, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg);

/** Tubo de alumínio 2×1 com furos de leveza, ao longo de x. */
function drilledTube(length: number, height = 0.2, depth = 0.1, pitch = 0.2) {
  const s = new THREE.Shape();
  const [w, h] = [length / 2, height / 2];
  s.moveTo(-w, -h);
  s.lineTo(w, -h);
  s.lineTo(w, h);
  s.lineTo(-w, h);
  s.closePath();
  const n = Math.floor((length - 0.2) / pitch);
  for (let i = 0; i < n; i++) {
    const hole = new THREE.Path();
    hole.absarc((i - (n - 1) / 2) * pitch, 0, height * 0.22, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Chapa com recortes triangulares (as laterais "de treliça" dos robôs). */
function trussPlate(outline: [number, number][], holes: [number, number][][], thickness = 0.05) {
  const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false });
  g.translate(0, 0, -thickness / 2);
  return g;
}

function wire(points: Vec3[], radius = 0.018) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, 24, radius, 6, false);
}

/** Texto branco do bumper. Em FRC é o número da equipe; aqui, a marca. */
function bumperTexture(text: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 192;
  const g = c.getContext("2d");
  if (g) {
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = "#ffffff";
    g.font = "italic 900 150px Roboto, Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, c.width / 2, c.height / 2 + 8);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildRobot(alliance: string): Robot {
  const root = new THREE.Group();
  const textures: THREE.Texture[] = [];

  /* ---------------------------------------------------------- materiais */
  // Cada subsistema tem as próprias cópias, para poder apagar um sem o outro.
  const palette = () => ({
    alu: new THREE.MeshStandardMaterial({ color: "#c9ccd0", metalness: 0.85, roughness: 0.34 }),
    plate: new THREE.MeshStandardMaterial({ color: "#e9e6df", metalness: 0.15, roughness: 0.55 }),
    black: new THREE.MeshStandardMaterial({ color: "#1b1a19", metalness: 0.25, roughness: 0.5 }),
    steel: new THREE.MeshStandardMaterial({ color: "#777b80", metalness: 0.9, roughness: 0.3 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#2b2927", metalness: 0, roughness: 0.92 }),
    accent: new THREE.MeshStandardMaterial({ color: "#fabd32", metalness: 0.05, roughness: 0.45 }),
    blue: new THREE.MeshStandardMaterial({ color: "#1e459f", metalness: 0.1, roughness: 0.45 }),
    team: new THREE.MeshStandardMaterial({ color: alliance, metalness: 0.05, roughness: 0.55 }),
    glow: new THREE.MeshStandardMaterial({
      color: alliance,
      emissive: new THREE.Color(alliance),
      emissiveIntensity: 1.1,
      roughness: 0.4,
    }),
  });
  type Palette = ReturnType<typeof palette>;
  const allianceMats: Mat[] = [];

  const parts = {} as Record<PartKey, Part>;
  function part(key: PartKey, explode: Vec3) {
    const group = new THREE.Group();
    group.name = key;
    root.add(group);
    const mats = palette();
    allianceMats.push(mats.team, mats.glow);
    parts[key] = { group, explode: new THREE.Vector3(...explode), materials: [], ghost: 0 };
    return { group, mats, kit: new Kit() };
  }

  const anchors = {} as Record<AnchorKey, THREE.Object3D>;
  function anchor(key: AnchorKey, parent: THREE.Object3D, pos: Vec3) {
    const o = new THREE.Object3D();
    o.position.set(...pos);
    parent.add(o);
    anchors[key] = o;
  }

  /* ------------------------------------------------------------- chassi */
  {
    const { group, mats, kit } = part("frame", [0, 0.25, 0]);
    for (const s of [-1, 1]) {
      kit.add(drilledTube(2.7), mats.alu, [0, 0.42, s * 1.3]);
      kit.add(drilledTube(2.5), mats.alu, [s * 1.3, 0.42, 0], [0, Math.PI / 2, 0]);
    }
    kit.add(drilledTube(2.5), mats.alu, [0, 0.42, -0.42]);
    // laterais treliçadas que seguram o reservatório e a torre
    for (const s of [-1, 1]) {
      kit.add(
        trussPlate(
          [[-1.15, 0], [0.95, 0], [0.7, 1.12], [-0.45, 1.42], [-1.0, 1.42]],
          [
            [[-0.98, 0.16], [-0.32, 0.16], [-0.92, 1.0]],
            [[-0.12, 0.16], [-0.78, 1.14], [-0.5, 1.26], [0.12, 1.08]],
            [[0.08, 0.16], [0.72, 0.16], [0.56, 0.9], [0.28, 0.98]],
          ],
        ),
        mats.plate,
        [s * 1.06, 0.52, 0],
        [0, -Math.PI / 2, 0],
      );
      kit.add(cyl(0.035, 0.12, 12), mats.black, [s * 1.1, 1.72, -0.4], [0, 0, Math.PI / 2]);
      // fita de LED
      kit.add(box(0.035, 1.1, 0.07, 0.015), mats.glow, [s * 1.1, 1.18, -1.04]);
    }
    // travessas
    for (const [y, z] of [[1.9, -0.95], [1.62, 0.66], [0.62, -1.08]] as const) {
      kit.add(cyl(0.045, 2.1, 14), mats.steel, [0, y, z], [0, 0, Math.PI / 2]);
    }
    kit.flush(group);
    anchor("chassi", group, [1.3, 0.45, 0.5]);
  }

  /* -------------------------------------------------------- base swerve */
  const modules: Robot["modules"] = [];
  {
    const { group, mats, kit } = part("drive", [0, -0.45, 0]);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const [x, z] = [sx * 1.07, sz * 1.07];
        kit.add(box(0.52, 0.05, 0.52, 0.02), mats.black, [x, 0.56, z]);
        kit.add(cyl(0.21, 0.06, 32), mats.steel, [x, 0.5, z]);
        // motores: tração e giro
        kit.add(cyl(0.12, 0.3, 24), mats.black, [x - sx * 0.1, 0.74, z + sz * 0.08]);
        kit.add(cyl(0.123, 0.05, 24), mats.team, [x - sx * 0.1, 0.86, z + sz * 0.08]);
        kit.add(cyl(0.1, 0.24, 24), mats.black, [x + sx * 0.13, 0.7, z - sz * 0.12]);
        kit.add(cyl(0.06, 0.07, 20), mats.accent, [x + sx * 0.12, 0.62, z + sz * 0.14]);

        const steer = new THREE.Group();
        steer.position.set(x, 0.2, z);
        const fork = new Kit();
        for (const s of [-1, 1]) fork.add(box(0.04, 0.32, 0.22, 0.02), mats.alu, [s * 0.12, 0.12, 0]);
        fork.add(box(0.28, 0.04, 0.26, 0.02), mats.alu, [0, 0.27, 0]);
        fork.flush(steer);
        const wheel = new THREE.Group();
        const w = new Kit();
        w.add(cyl(0.2, 0.15, 32), mats.rubber, [0, 0, 0], [0, 0, Math.PI / 2]);
        w.add(cyl(0.13, 0.16, 6), mats.alu, [0, 0, 0], [0, 0, Math.PI / 2]);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          w.add(box(0.15, 0.02, 0.03, 0.005), mats.steel, [0, Math.cos(a) * 0.198, Math.sin(a) * 0.198], [a, 0, 0]);
        }
        w.flush(wheel);
        steer.add(wheel);
        group.add(steer);
        modules.push({ steer, wheel });
      }
    }
    kit.flush(group);
    anchor("swerve", group, [-1.18, 0.28, 1.15]);
  }

  /* ----------------------------------------------------- painel elétrico */
  let statusLight: Mat;
  {
    const { group, mats, kit } = part("elec", [0, 0, 0]);
    const green = new THREE.MeshStandardMaterial({ color: "#7ed957", emissive: "#4fae2a", emissiveIntensity: 1.4 });
    const red = new THREE.MeshStandardMaterial({ color: "#d3232a", roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: "#f3f1ec", roughness: 0.45 });
    statusLight = new THREE.MeshStandardMaterial({ color: "#ff8a1f", emissive: "#ff7a00", emissiveIntensity: 0.6, roughness: 0.3 });
    kit.add(box(2.45, 0.04, 2.45, 0.02), mats.plate, [0, 0.3, 0]);
    // bateria 12 V
    kit.add(box(0.72, 0.62, 0.34, 0.03), mats.black, [0, 0.64, -0.78]);
    kit.add(box(0.74, 0.12, 0.36, 0.02), mats.blue, [0, 0.62, -0.78]);
    kit.add(box(0.1, 0.09, 0.08, 0.02), red, [-0.24, 0.98, -0.78]);
    kit.add(box(0.1, 0.09, 0.08, 0.02), mats.black, [0.24, 0.98, -0.78]);
    // controlador do robô
    kit.add(box(0.62, 0.13, 0.42, 0.04), white, [-0.55, 0.39, 0.2]);
    kit.add(box(0.36, 0.02, 0.22, 0.01), mats.black, [-0.55, 0.462, 0.2]);
    for (let i = 0; i < 4; i++) kit.add(box(0.03, 0.02, 0.03, 0.008), green, [-0.7 + i * 0.09, 0.475, 0.36]);
    // distribuição de energia, com a fileira de disjuntores
    kit.add(box(1.0, 0.13, 0.42, 0.03), mats.black, [0.42, 0.39, -0.1]);
    for (let i = 0; i < 10; i++) {
      for (const s of [-1, 1]) {
        kit.add(box(0.06, 0.07, 0.09, 0.01), i % 3 === 0 ? red : i % 3 === 1 ? mats.accent : mats.blue, [0.02 + i * 0.09, 0.48, -0.1 + s * 0.13]);
      }
    }
    // controladores de motor
    for (let i = 0; i < 5; i++) {
      kit.add(box(0.17, 0.1, 0.34, 0.025), mats.black, [-0.42 + i * 0.27, 0.37, 0.78]);
      kit.add(box(0.05, 0.012, 0.05, 0.005), green, [-0.42 + i * 0.27, 0.426, 0.68]);
    }
    // rádio e disjuntor principal
    kit.add(box(0.36, 0.09, 0.28, 0.03), white, [0.85, 0.37, 0.4]);
    for (const s of [-1, 1]) kit.add(cyl(0.012, 0.3, 8), mats.black, [0.85 + s * 0.12, 0.54, 0.3]);
    kit.add(box(0.26, 0.1, 0.2, 0.02), mats.black, [-0.85, 0.37, -0.5]);
    kit.add(cyl(0.06, 0.05, 20), red, [-0.85, 0.44, -0.5]);
    // fios: potência em vermelho e preto, CAN em amarelo e verde
    kit.add(wire([[-0.24, 1.0, -0.78], [-0.6, 0.95, -0.72], [-0.85, 0.6, -0.6], [-0.85, 0.42, -0.5]], 0.028), red);
    kit.add(wire([[-0.75, 0.42, -0.46], [-0.4, 0.5, -0.3], [-0.05, 0.42, -0.2]], 0.028), red);
    kit.add(wire([[0.24, 1.0, -0.78], [0.5, 0.95, -0.6], [0.55, 0.6, -0.4], [0.5, 0.46, -0.28]], 0.028), mats.black);
    for (let i = 0; i < 5; i++) {
      const x = -0.42 + i * 0.27;
      kit.add(wire([[0.1 + i * 0.16, 0.46, 0.08], [0.02 + i * 0.2, 0.5, 0.35], [x, 0.42, 0.62]], 0.014), i % 2 ? red : mats.black);
    }
    kit.add(wire([[-0.3, 0.42, 0.32], [-0.2, 0.46, 0.5], [-0.42, 0.44, 0.94], [0.66, 0.44, 0.96]], 0.012), mats.accent);
    kit.add(wire([[-0.3, 0.42, 0.28], [0.2, 0.52, 0.3], [0.68, 0.42, 0.4]], 0.012), green);
    kit.flush(group);
    // luz de sinalização: obrigatória, avisa que o robô está ligado
    const lamp = new THREE.Mesh(cyl(0.08, 0.16, 20), statusLight);
    lamp.position.set(0.86, 2.06, -0.95);
    group.add(lamp);
    anchor("bateria", group, [0, 0.95, -0.78]);
    anchor("systemcore", group, [-0.6, 0.47, 0.2]);
    anchor("pdh", group, [0.5, 0.5, -0.1]);
    anchor("radio", group, [0.85, 0.44, 0.4]);
    anchor("luz", group, [0.86, 2.14, -0.95]);
  }

  /* ------------------------------------------------------------ bumpers */
  {
    const { group, mats, kit } = part("bumpers", [0, -0.05, 0]);
    const text = bumperTexture("ROBOSTAGE");
    textures.push(text);
    const decal = new THREE.MeshStandardMaterial({ map: text, transparent: true, roughness: 0.6 });
    mats.team.roughness = 0.78;
    const o = 1.53; // centro do bumper
    for (const s of [-1, 1]) {
      kit.add(box(3.4, 0.5, 0.34, 0.12), mats.team, [0, 0.52, s * o]);
      kit.add(box(0.34, 0.5, 2.74, 0.12), mats.team, [s * o, 0.52, 0]);
      // costura do tecido
      kit.add(box(3.1, 0.012, 0.35, 0.005), mats.black, [0, 0.72, s * o]);
      kit.add(box(0.35, 0.012, 2.7, 0.005), mats.black, [s * o, 0.72, 0]);
    }
    kit.flush(group);
    const letters: [Vec3, number][] = [
      [[0, 0.51, o + 0.172], 0],
      [[0, 0.51, -o - 0.172], Math.PI],
      [[o + 0.172, 0.51, 0], Math.PI / 2],
      [[-o - 0.172, 0.51, 0], -Math.PI / 2],
    ];
    for (const [pos, yaw] of letters) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.39), decal);
      m.position.set(...pos);
      m.rotation.y = yaw;
      group.add(m);
    }
    anchor("bumper", group, [-1.1, 0.72, 1.62]);
  }

  /* ------------------------------------------------------- reservatório */
  const hopperBalls: THREE.Mesh[] = [];
  {
    const { group, mats, kit } = part("hopper", [0, 0.95, 0]);
    const poly = new THREE.MeshStandardMaterial({
      color: "#dfeaf2",
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    kit.add(box(1.96, 0.04, 1.3, 0.01), mats.black, [0, 1.06, 0.14], [0.12, 0, 0]);
    for (const s of [-1, 1]) kit.add(box(0.03, 0.72, 1.3, 0.01), poly, [s * 0.98, 1.44, 0.14]);
    kit.add(box(1.96, 0.72, 0.03, 0.01), poly, [0, 1.44, 0.8]);
    for (const s of [-1, 1]) kit.add(box(0.05, 0.76, 0.05, 0.01), mats.alu, [s * 0.98, 1.44, 0.8]);
    kit.add(box(2.0, 0.05, 0.05, 0.01), mats.alu, [0, 1.81, 0.8]);
    kit.flush(group);
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 24, 16);
    const ballMat = new THREE.MeshStandardMaterial({ color: BALL_COLOR, roughness: 0.75 });
    const spots: Vec3[] = [
      [-0.7, 1.32, 0.5], [-0.2, 1.32, 0.52], [0.3, 1.32, 0.48], [0.72, 1.32, 0.52],
      [-0.72, 1.34, 0.02], [-0.22, 1.34, 0.04], [0.28, 1.34, 0.0], [0.72, 1.34, 0.04],
      [-0.46, 1.68, 0.3], [0.04, 1.68, 0.26], [0.52, 1.68, 0.3],
    ];
    for (const p of spots) {
      const b = new THREE.Mesh(ballGeo, ballMat);
      b.position.set(...p);
      group.add(b);
      hopperBalls.push(b);
    }
    anchor("reservatorio", group, [-0.98, 1.6, 0.8]);
  }

  /* ------------------------------------------------------------- intake */
  const intakeArm = new THREE.Group();
  const rollers: THREE.Object3D[] = [];
  {
    const { group, mats, kit } = part("intake", [0, 0.15, 0.95]);
    intakeArm.position.set(0, 0.95, 1.05);
    for (const s of [-1, 1]) {
      kit.add(
        trussPlate(
          [[-0.08, -0.1], [0.62, -0.1], [1.02, -0.52], [1.18, -0.42], [0.74, 0.12], [-0.08, 0.12]],
          [[[0.08, -0.02], [0.56, -0.02], [0.5, 0.05], [0.08, 0.05]]],
          0.05,
        ),
        mats.team,
        [s * 0.98, 0, 0],
        [0, -Math.PI / 2, 0],
      );
      kit.add(cyl(0.09, 0.08, 20), mats.steel, [s * 0.98, 0, 0], [0, 0, Math.PI / 2]);
    }
    kit.add(cyl(0.11, 0.3, 24), mats.black, [0.76, 0.12, 0.16], [0, 0, Math.PI / 2]);
    kit.flush(intakeArm);
    for (const [y, z, r] of [[-0.44, 1.06, 0.11], [-0.12, 0.78, 0.09], [0.04, 0.44, 0.08]] as const) {
      const roller = new THREE.Group();
      roller.position.set(0, y, z);
      const k = new Kit();
      k.add(cyl(0.035, 1.94, 12), mats.steel, [0, 0, 0], [0, 0, Math.PI / 2]);
      for (let i = 0; i < 9; i++) {
        k.add(new THREE.CylinderGeometry(r, r, 0.12, 8), i % 2 ? mats.blue : mats.rubber, [-0.84 + i * 0.21, 0, 0], [0, 0, Math.PI / 2]);
      }
      k.flush(roller);
      intakeArm.add(roller);
      rollers.push(roller);
    }
    group.add(intakeArm);
    anchor("intake", intakeArm, [-0.85, -0.3, 1.1]);
  }

  /* -------------------------------------------------- torre e lançador */
  const turret = new THREE.Group();
  const hood = new THREE.Group();
  const flywheels: THREE.Object3D[] = [];
  const muzzle = new THREE.Object3D();
  {
    const { group, mats, kit } = part("shooter", [0, 1.55, -0.15]);
    kit.add(new THREE.TorusGeometry(0.46, 0.05, 10, 48), mats.steel, [0, 1.94, -0.52], [Math.PI / 2, 0, 0]);
    kit.add(box(1.5, 0.05, 0.92, 0.02), mats.black, [0, 1.88, -0.52]);
    kit.flush(group);
    turret.position.set(0, 1.98, -0.52);
    const t = new Kit();
    t.add(cyl(0.48, 0.06, 48), mats.plate, [0, 0.03, 0]);
    for (const s of [-1, 1]) {
      t.add(
        trussPlate(
          [[-0.4, 0], [0.42, 0], [0.42, 0.34], [0.1, 0.62], [-0.3, 0.52]],
          [[[-0.24, 0.1], [0.02, 0.1], [-0.2, 0.4]], [[0.12, 0.1], [0.32, 0.1], [0.32, 0.28], [0.1, 0.46]]],
          0.04,
        ),
        mats.plate,
        [s * 0.3, 0.05, 0],
        [0, -Math.PI / 2, 0],
      );
      t.add(cyl(0.12, 0.26, 24), mats.black, [s * 0.46, 0.32, 0], [0, 0, Math.PI / 2]);
      t.add(cyl(0.123, 0.05, 24), mats.team, [s * 0.56, 0.32, 0], [0, 0, Math.PI / 2]);
    }
    t.flush(turret);
    const fly = new THREE.Group();
    fly.position.set(0, 0.35, 0.02);
    const f = new Kit();
    for (const x of [-0.14, 0.14]) {
      f.add(cyl(0.2, 0.09, 32), mats.accent, [x, 0, 0], [0, 0, Math.PI / 2]);
      f.add(box(0.1, 0.34, 0.03, 0.01), mats.black, [x, 0, 0]);
    }
    f.add(cyl(0.03, 0.66, 12), mats.steel, [0, 0, 0], [0, 0, Math.PI / 2]);
    f.flush(fly);
    turret.add(fly);
    flywheels.push(fly);
    // capuz: a chapa curva que muda o ângulo do lançamento
    const h = new Kit();
    h.add(new THREE.CylinderGeometry(0.33, 0.33, 0.54, 24, 1, true, Math.PI * 0.4, Math.PI * 0.66), mats.team, [0, 0, 0], [0, 0, Math.PI / 2]);
    h.flush(hood);
    mats.team.side = THREE.DoubleSide;
    hood.position.set(0, 0.35, 0.02);
    turret.add(hood);
    muzzle.position.set(0, 0.62, 0.22);
    turret.add(muzzle);
    group.add(turret);
    anchor("torre", turret, [0.42, 0.45, 0]);
  }

  /* ---------------------------------------------------------- escalador */
  const climberStages: THREE.Group[] = [];
  {
    const { group, mats, kit } = part("climber", [0, 0.6, -1.0]);
    for (const s of [-1, 1]) {
      kit.add(box(0.2, 1.75, 0.2, 0.015), mats.alu, [s * 0.72, 1.36, -1.16]);
      kit.add(box(0.24, 0.12, 0.24, 0.02), mats.black, [s * 0.72, 2.2, -1.16]);
      const stage = new THREE.Group();
      stage.position.set(s * 0.72, 0, -1.16);
      const k = new Kit();
      k.add(box(0.12, 1.7, 0.12, 0.01), mats.steel, [0, 1.42, 0]);
      k.add(box(0.1, 0.1, 0.36, 0.03), mats.team, [0, 2.34, 0.12]);
      k.add(box(0.1, 0.2, 0.08, 0.03), mats.team, [0, 2.25, 0.27]);
      k.flush(stage);
      group.add(stage);
      climberStages.push(stage);
    }
    kit.add(cyl(0.12, 0.34, 24), mats.black, [0, 0.72, -1.16], [0, 0, Math.PI / 2]);
    kit.add(cyl(0.05, 1.3, 14), mats.steel, [0, 0.9, -1.16], [0, 0, Math.PI / 2]);
    kit.flush(group);
    anchor("escalador", climberStages[1], [0, 2.3, 0.1]);
  }

  /* ------------------------------------------------------------- visão */
  const visionCones: THREE.Mesh[] = [];
  {
    const { group, mats, kit } = part("vision", [0, 1.2, 0.35]);
    const lens = new THREE.MeshStandardMaterial({ color: "#9bff7a", emissive: "#4dff2e", emissiveIntensity: 1.2 });
    const beam = new THREE.MeshBasicMaterial({
      color: "#6fd63f",
      transparent: true,
      opacity: 0.15,
      toneMapped: false,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.86, 1.98, 0.74);
      pivot.rotation.set(0.1, s * 0.32, 0);
      const k = new Kit();
      k.add(box(0.36, 0.22, 0.1, 0.03), mats.black, [0, 0, 0]);
      k.add(cyl(0.05, 0.04, 20), mats.steel, [0, 0, 0.06], [Math.PI / 2, 0, 0]);
      for (const l of [-1, 1]) k.add(box(0.05, 0.14, 0.02, 0.008), lens, [l * 0.12, 0, 0.055]);
      k.add(box(0.06, 0.16, 0.06, 0.01), mats.alu, [0, -0.15, -0.02]);
      k.flush(pivot);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.4, 4, 1, true), beam);
      cone.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
      cone.position.z = 1.28;
      cone.visible = false;
      pivot.add(cone);
      group.add(pivot);
      visionCones.push(cone);
    }
    kit.flush(group);
    anchor("camera", group, [-0.86, 2.1, 0.78]);
  }

  /* ------------------------------------- lista de materiais por peça */
  for (const p of Object.values(parts)) {
    const seen = new Set<THREE.Material>();
    p.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as Mat | undefined;
      if (m && !seen.has(m) && m instanceof THREE.MeshStandardMaterial) {
        seen.add(m);
        p.materials.push({ mat: m, opacity: m.opacity, emissive: m.emissiveIntensity });
      }
    });
  }

  return {
    root,
    parts,
    anchors,
    modules,
    intakeArm,
    rollers,
    turret,
    hood,
    flywheels,
    muzzle,
    climberStages,
    visionCones,
    hopperBalls,
    statusLight,
    setAlliance(color) {
      for (const m of allianceMats) {
        m.color.set(color);
        if (m.emissiveIntensity && m.emissive.getHex() !== 0) m.emissive.set(color);
      }
    },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      textures.forEach((t) => t.dispose());
    },
  };
}

/** 0 = peça normal, 1 = quase transparente (o foco está em outra). */
export function setGhost(part: Part, value: number) {
  if (Math.abs(part.ghost - value) < 0.002) return;
  part.ghost = value;
  for (const { mat, opacity, emissive } of part.materials) {
    const wasTransparent = mat.transparent;
    mat.opacity = opacity * (1 - value * 0.93);
    mat.transparent = opacity < 1 || !!mat.map || value > 0.01;
    mat.depthWrite = opacity === 1 && value < 0.35;
    mat.emissiveIntensity = emissive * (1 - value);
    if (mat.transparent !== wasTransparent) mat.needsUpdate = true;
  }
}

/* ===================================================== objetos de cena */

export type Props = {
  root: THREE.Group;
  /** Cesta genérica e barra de escalada da seção "partida". */
  goal: THREE.Group;
  bar: THREE.Group;
  trophy: THREE.Group;
  stage: THREE.Group;
  balls: THREE.Mesh[];
  shadow: THREE.Mesh;
  dispose: () => void;
};

export const GOAL_CENTER = new THREE.Vector3(-2.7, 3.5, 1.3);

export function buildProps(accent: string, primary: string): Props {
  const root = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: "#8d9095", metalness: 0.8, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: "#23201d", roughness: 0.75 });
  const gold = new THREE.MeshStandardMaterial({ color: accent, metalness: 0.75, roughness: 0.28 });
  const red = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.55 });
  const ballMat = new THREE.MeshStandardMaterial({ color: BALL_COLOR, roughness: 0.75 });

  const goal = new THREE.Group();
  goal.position.set(GOAL_CENTER.x, 0, GOAL_CENTER.z);
  new Kit()
    .add(new THREE.TorusGeometry(0.62, 0.06, 12, 48), red, [0, GOAL_CENTER.y, 0], [Math.PI / 2, 0, 0])
    .add(new THREE.CylinderGeometry(0.6, 0.3, 0.7, 24, 1, true), steel, [0, GOAL_CENTER.y - 0.38, 0])
    .add(cyl(0.07, 2.7, 16), steel, [0, 1.35, 0])
    .add(cyl(0.45, 0.08, 32), dark, [0, 0.04, 0])
    .flush(goal);
  steel.side = THREE.DoubleSide;

  const bar = new THREE.Group();
  const bk = new Kit().add(cyl(0.07, 3.4, 18), red, [0, 3.45, -0.98], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) {
    bk.add(cyl(0.07, 3.5, 16), steel, [s * 1.7, 1.75, -2.0]);
    bk.add(cyl(0.05, 1.05, 14), steel, [s * 1.7, 3.45, -1.49], [Math.PI / 2, 0, 0]);
  }
  bk.flush(bar);

  const trophy = new THREE.Group();
  const cup = [[0, 0.5], [0.05, 0.5], [0.06, 0.66], [0.2, 0.76], [0.33, 0.98], [0.38, 1.28], [0.35, 1.28], [0.3, 1.0], [0.17, 0.82], [0, 0.78]];
  const tk = new Kit()
    .add(new THREE.LatheGeometry(cup.map(([x, y]) => new THREE.Vector2(x, y)), 40), gold)
    .add(box(0.52, 0.3, 0.52, 0.04), dark, [0, 0.15, 0])
    .add(box(0.36, 0.2, 0.36, 0.04), red, [0, 0.4, 0]);
  for (const s of [-1, 1]) tk.add(new THREE.TorusGeometry(0.17, 0.03, 10, 28, Math.PI * 1.25), gold, [s * 0.4, 1.06, 0], [0, 0, s > 0 ? -Math.PI * 0.62 : Math.PI * 0.37]);
  tk.flush(trophy);
  gold.side = THREE.DoubleSide;

  const stage = new THREE.Group();
  new Kit()
    .add(cyl(2.75, 0.28, 72), dark, [0, -0.16, 0])
    .add(new THREE.TorusGeometry(2.75, 0.05, 10, 96), red, [0, -0.04, 0], [Math.PI / 2, 0, 0])
    .add(cyl(3.1, 0.2, 72), steel, [0, -0.38, 0])
    .flush(stage);
  // luz dos refletores: some para cima, para não acabar num corte reto
  const ray = document.createElement("canvas");
  ray.width = 4;
  ray.height = 128;
  const rg = ray.getContext("2d");
  if (rg) {
    const grad = rg.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.22, "rgba(255,214,120,0)");
    grad.addColorStop(0.75, "rgba(255,214,120,.34)");
    grad.addColorStop(1, "rgba(255,214,120,.12)");
    rg.fillStyle = grad;
    rg.fillRect(0, 0, 4, 128);
  }
  const rayTex = new THREE.CanvasTexture(ray);
  const beam = new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1.8, 6.4, 40, 1, true), beam);
    cone.position.set(s * 1.25, 3.0, -0.5);
    cone.rotation.z = -s * 0.36;
    stage.add(cone);
  }

  const balls: THREE.Mesh[] = [];
  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 20, 14);
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(ballGeo, ballMat);
    b.visible = false;
    root.add(b);
    balls.push(b);
  }

  // sombra no chão: um degradê, bem mais leve que um mapa de sombras
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(128, 128, 30, 128, 128, 126);
    grad.addColorStop(0, "rgba(8,5,2,.62)");
    grad.addColorStop(0.55, "rgba(8,5,2,.34)");
    grad.addColorStop(1, "rgba(8,5,2,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  }
  const shadowTex = new THREE.CanvasTexture(c);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 5.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  shadow.renderOrder = -1;

  root.add(goal, bar, trophy, stage, shadow);
  return {
    root,
    goal,
    bar,
    trophy,
    stage,
    balls,
    shadow,
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      shadowTex.dispose();
      rayTex.dispose();
    },
  };
}

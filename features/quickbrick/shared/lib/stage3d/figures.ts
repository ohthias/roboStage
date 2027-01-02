/**
 * Pessoas da maquete: o manequim articulado de madeira das mesas de desenho.
 * Sem rosto de propósito. O papel aparece pela roupa e pelo que a pessoa segura.
 * Perfis torneados para altura 1; a peça final só escala.
 */
import * as THREE from "three";
import { geo, mat, mesh, pivot, unitBox, unitCyl, unitSphere, type ParticipantVisual, type RigParts } from "@/features/quickbrick/shared/lib/stage3d/procedural";

const MM = 0.001;
type Ring = readonly [radius: number, y: number];

/** sólido torneado a partir de poucos anéis, com o perfil suavizado */
function turned(key: string, rings: readonly Ring[], flat = 1, segments = 28) {
  return geo(`figure-${key}`, () => {
    const curve = new THREE.CatmullRomCurve3(rings.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, "centripetal");
    const pts = curve.getPoints(rings.length * 6).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
    const g = new THREE.LatheGeometry(pts, segments);
    g.scale(1, 1, flat);
    g.computeVertexNormals();
    // o tecido fica na escala da roupa, não na da peça inteira
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3);
    return g;
  });
}

const THIGH: Ring[] = [[0, 0.012], [0.026, 0.004], [0.041, -0.03], [0.043, -0.08], [0.035, -0.15], [0.027, -0.195], [0.019, -0.208], [0, -0.211]];
const SHIN: Ring[] = [[0, 0], [0.02, -0.004], [0.027, -0.03], [0.032, -0.07], [0.026, -0.125], [0.017, -0.18], [0.0145, -0.198], [0, -0.202]];
const UPPER: Ring[] = [[0, 0.004], [0.017, 0], [0.024, -0.025], [0.023, -0.075], [0.018, -0.128], [0.013, -0.139], [0, -0.141]];
const FORE: Ring[] = [[0, 0], [0.014, -0.003], [0.0205, -0.03], [0.018, -0.075], [0.0115, -0.118], [0.0095, -0.128], [0, -0.13]];
const HAND: Ring[] = [[0, 0.002], [0.009, 0], [0.0155, -0.016], [0.0165, -0.036], [0.012, -0.062], [0, -0.076]];
const HEAD: Ring[] = [[0, 0.128], [0.026, 0.124], [0.043, 0.104], [0.0475, 0.077], [0.043, 0.047], [0.031, 0.018], [0.017, 0.003], [0, 0]];
const NECK: Ring[] = [[0.03, -0.012], [0.0215, 0.006], [0.019, 0.028], [0.021, 0.045], [0, 0.047]];
const CHEST: Ring[] = [[0, 0.202], [0.038, 0.2], [0.088, 0.184], [0.1, 0.155], [0.095, 0.11], [0.08, 0.055], [0.066, 0.012], [0.05, 0.002], [0, 0]];
const WAIST: Ring[] = [[0, 0.07], [0.05, 0.062], [0.062, 0.035], [0.056, 0.006], [0, 0]];
const PELVIS: Ring[] = [[0, 0.09], [0.058, 0.084], [0.078, 0.052], [0.084, 0.018], [0.07, -0.02], [0.035, -0.044], [0, -0.048]];
const TUNIC: Ring[] = [[0.034, 0.342], [0.052, 0.337], [0.094, 0.322], [0.107, 0.29], [0.101, 0.24], [0.087, 0.17], [0.09, 0.11], [0.1, 0.05], [0.106, 0.0], [0.103, -0.002], [0.086, 0.06]];
const SLEEVE: Ring[] = [[0.004, 0.012], [0.022, 0.009], [0.031, -0.012], [0.03, -0.06], [0.0275, -0.1], [0.0245, -0.1], [0.02, -0.05]];

/** saia rodada com pregas que abrem para baixo */
const skirt = () =>
  geo("figure-skirt", () => {
    const g = new THREE.CylinderGeometry(0.066, 0.17, 0.2, 144, 10, true).translate(0, -0.1, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const a = Math.atan2(z, x);
      const k = 1 + Math.sin(a * 16 + Math.sin(a * 3) * 0.9) * 0.085 * Math.max(0, -y / 0.2) ** 0.8;
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
    return g;
  });

export function buildFigure(v: ParticipantVisual): RigParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const h = Math.max(v.h, 10) * MM;
  // a largura pedida estica o tronco só até onde ainda parece gente
  const wide = Math.max(0.85, Math.min(1.2, (v.w * MM) / h / 0.29));
  const wood = mat("#d8b483", "wood", "none");
  const joint = mat("#b98d5a", "wood", "none");
  const cloth = mat(v.color, "fabric", "canvas", 1, true);
  const dark = mat("#26282c", "plastic");
  const rig: RigParts = { root, body, wheels: [] };
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, sx = 1) => {
    const o = new THREE.Mesh(g, m);
    o.scale.set(h * sx, h, h);
    o.position.set(x * h, y * h, z * h);
    o.castShadow = o.receiveShadow = true;
    return o;
  };
  const ball = (r: number, x = 0, y = 0, z = 0) => mesh(unitSphere(), joint, r * 2 * h, r * 2 * h, r * 2 * h, x * h, (y - r) * h, z * h);

  const HIP = 0.485;
  const SHOULDER = 0.808;
  const limbs = (side: number) => {
    const L = pivot(side * 0.046 * wide * h, HIP * h, 0);
    // o peso quase todo numa perna: ninguém para em posição de sentido
    const stance = new THREE.Group();
    stance.rotation.set(side < 0 ? 0.02 : -0.05, side * 0.16, side * 0.035);
    const knee = new THREE.Group();
    knee.position.y = -0.222 * h;
    knee.rotation.x = side < 0 ? 0.02 : 0.1;
    const foot = new THREE.Mesh(geo("figure-foot", () => {
      const s = new THREE.Shape();
      s.moveTo(-0.03, 0).lineTo(0.088, 0).quadraticCurveTo(0.1, 0.004, 0.094, 0.013).quadraticCurveTo(0.06, 0.03, 0.02, 0.04).quadraticCurveTo(-0.012, 0.05, -0.028, 0.032).quadraticCurveTo(-0.038, 0.012, -0.03, 0);
      return new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 3 }).translate(0, 0.007, -0.013).rotateY(-Math.PI / 2);
    }), wood);
    foot.scale.setScalar(h);
    foot.position.y = -0.258 * h;
    foot.castShadow = foot.receiveShadow = true;
    knee.add(ball(0.02), put(turned("shin", SHIN), wood, 0, -0.012), ball(0.0145, 0, -0.216), foot);
    stance.add(ball(0.03, 0, 0.004), put(turned("thigh", THIGH), wood), knee);
    L.add(stance);
    return L;
  };
  rig.legL = limbs(-1);
  rig.legR = limbs(1);

  const arm = (side: number, bend: number, held?: THREE.Object3D) => {
    const A = pivot(side * 0.119 * wide * h, SHOULDER * h, 0);
    const rest = new THREE.Group();
    rest.rotation.z = side * 0.09;
    if (held) rest.rotation.set(-0.35, -side * 0.5, side * 0.2);
    const elbow = new THREE.Group();
    elbow.position.y = -0.153 * h;
    elbow.rotation.x = -bend;
    const hand = put(turned("hand", HAND, 0.5), wood, 0, -0.146);
    hand.rotation.y = Math.PI / 2;
    elbow.add(ball(0.0145), put(turned("fore", FORE), wood, 0, -0.01), ball(0.0098, 0, -0.142), hand);
    if (held) {
      held.position.set(0, -0.182 * h, 0.012 * h);
      held.rotation.x = bend - 0.1;
      elbow.add(held);
    }
    rest.add(ball(0.022), put(turned("upper", UPPER), wood, 0, -0.008), put(turned("sleeve", SLEEVE), cloth), elbow);
    A.add(rest);
    return A;
  };
  const busy = v.avatar === "operator" ? 1.35 : 0.24;
  rig.armL = arm(-1, busy);
  let mic: THREE.Group | undefined;
  if (v.avatar === "narrator") {
    mic = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.y = -0.07;
    inner.add(mesh(unitCyl(16), dark, 0.03, 0.17, 0.03), mesh(unitCyl(16), mat("#8e9297", "metal", "brushed"), 0.04, 0.008, 0.04, 0, 0.168), mesh(unitSphere(), mat("#7d8186", "metal", "grille"), 0.05, 0.056, 0.05, 0, 0.17));
    mic.add(inner);
  }
  rig.armR = arm(1, mic ? 2.0 : busy, mic);
  body.add(rig.legL, rig.legR, rig.armL, rig.armR);

  body.add(put(turned("pelvis", PELVIS, 0.72), wood, 0, 0.49, 0, wide), put(turned("waist", WAIST, 0.74), joint, 0, 0.565, 0, wide), put(turned("chest", CHEST, 0.62), wood, 0, 0.625, 0, wide));
  body.add(put(turned("tunic", TUNIC, 0.68, 40), cloth, 0, 0.492, 0, wide));
  body.add(put(turned("neck", NECK), joint, 0, 0.828));
  const head = put(turned("head", HEAD), wood, 0, 0.868, 0.006);
  head.scale.z *= 1.14;
  body.add(head);

  if (v.avatar === "dancer") {
    const s = put(skirt(), cloth, 0, 0.605);
    body.add(s);
  }
  if (v.avatar === "operator") {
    // tablet nas mãos e fone de comunicação
    const t = pivot(0, 0.652 * h, 0.158 * h);
    t.rotation.x = 0.62;
    t.add(mesh(unitBox(), dark, 0.27, 0.01, 0.19), mesh(unitBox(), mat("#8fb0bd", "emissive", "none"), 0.245, 0.002, 0.165, 0, 0.01));
    body.add(t);
    const band = new THREE.Mesh(geo("figure-band", () => new THREE.TorusGeometry(0.054, 0.0045, 8, 32, Math.PI)), dark);
    band.scale.setScalar(h);
    band.position.set(0, 0.945 * h, 0.006 * h);
    band.castShadow = true;
    body.add(band);
    for (const k of [-1, 1]) {
      const cup = mesh(unitCyl(20), dark, 0.034 * h, 0.017 * h, 0.034 * h);
      cup.rotation.z = -k * Math.PI / 2;
      cup.position.set(k * 0.043 * h, 0.942 * h, 0.006 * h);
      body.add(cup);
    }
  }
  return rig;
}

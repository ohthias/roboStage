/**
 * Elementos da arena do Resgate como eles são no ginásio: compensado com o topo
 * laminado à vista, tijolo, bloco de concreto, papel-alumínio amassado. As
 * formas seguem as figuras do Manual Nacional 2026 (p. 23 a 46) e ocupam a mesma
 * caixa do `StageObject`, que é a da colisão no simulador.
 *
 * Metros, Y para cima, base em y = 0.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { ArenaProp, StageObject } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { geo, keep, mesh, MM } from "@/features/quickbrick/shared/lib/stage3d/procedural";

/* ------------------------------------------------------------------ */
/*                              acabamentos                           */
/* ------------------------------------------------------------------ */

export type Surface = "board" | "ply-edge" | "pine" | "paint-orange" | "paint-white" | "clay" | "concrete" | "foil" | "rubber" | "eva" | "steel" | "paint-green" | "paint-red" | "court";

/** sorteio fixo: a mesma peça sai igual em toda tela */
function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}

type Paint = (g: CanvasRenderingContext2D, size: number, r: () => number) => void;
const textures = new Map<string, THREE.Texture | null>();

function canvasTexture(key: string, size: number, paint: Paint, color = true): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const hit = textures.get(key);
  if (hit !== undefined) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return null;
  paint(g, size, dice(key.length * 7919 + key.charCodeAt(0)));
  const t = keep(new THREE.CanvasTexture(c));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  textures.set(key, t);
  return t;
}

const fill = (g: CanvasRenderingContext2D, n: number, color: string) => {
  g.fillStyle = color;
  g.fillRect(0, 0, n, n);
};
/** pontos claros e escuros: poro de tijolo, areia do concreto, fibra do MDF */
const speckle = (g: CanvasRenderingContext2D, n: number, r: () => number, count: number, max: number, alpha: number) => {
  for (let i = 0; i < count; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * alpha})` : `rgba(0,0,0,${r() * alpha})`;
    const d = 0.6 + r() * max;
    g.beginPath();
    g.ellipse(r() * n, r() * n, d, d * (0.5 + r() * 0.5), r() * 3, 0, 7);
    g.fill();
  }
};
/** veios quase retos, com variação lenta de tom */
const grain: (dark: string) => Paint = (dark) => (g, n, r) => {
  for (let y = 0; y < n; y += 1.5) {
    g.strokeStyle = dark;
    g.globalAlpha = 0.03 + 0.1 * r() * (0.5 + 0.5 * Math.sin(y * 0.05));
    g.lineWidth = 0.6 + r();
    g.beginPath();
    g.moveTo(0, y);
    // começa e termina na mesma altura para a textura repetir sem emenda
    g.bezierCurveTo(n * 0.3, y + 5 * Math.sin(y * 0.03), n * 0.7, y - 4 * Math.sin(y * 0.04), n, y);
    g.stroke();
  }
  g.globalAlpha = 1;
};

const MAPS: Partial<Record<Surface, [string, number, Paint]>> = {
  // sete lâminas de compensado, claras e escuras, com uma ou outra falha
  "ply-edge": [
    "ply",
    256,
    (g, n, r) => {
      fill(g, n, "#d9bd8f");
      const h = n / 7;
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i % 2 ? "#b08a57" : "#e0c79c";
        g.fillRect(0, i * h, n, h);
        for (let k = 0; k < 60; k++) {
          g.fillStyle = `rgba(80,50,20,${r() * 0.22})`;
          g.fillRect(r() * n, i * h + r() * h, i % 2 ? 2 : 6 + r() * 22, 1);
        }
      }
      for (let k = 0; k < 4; k++) {
        g.fillStyle = "rgba(60,38,16,.7)";
        g.fillRect(r() * n, (1 + Math.floor(r() * 3) * 2) * h + 4, 8 + r() * 12, h * 0.5);
      }
    },
  ],
  pine: [
    "pine",
    256,
    (g, n, r) => {
      fill(g, n, "#dcbc8a");
      grain("#8a5a24")(g, n, r);
      for (let i = 0; i < 2; i++) {
        const [x, y] = [n * (0.2 + 0.6 * r()), n * (0.2 + 0.6 * r())];
        for (let k = 5; k > 0; k--) {
          g.fillStyle = `rgba(110,64,24,${0.08 + (5 - k) * 0.06})`;
          g.beginPath();
          g.ellipse(x, y, k * 3.4, k * 1.9, 0, 0, 7);
          g.fill();
        }
      }
    },
  ],
  "paint-orange": ["orange", 256, (g, n, r) => (fill(g, n, "#e06a1c"), grain("#8f3a06")(g, n, r), speckle(g, n, r, 90, 1.2, 0.1))],
  clay: ["clay", 256, (g, n, r) => (fill(g, n, "#94533d"), speckle(g, n, r, 1500, 2.6, 0.16), speckle(g, n, r, 40, 7, 0.12))],
  concrete: ["concrete", 256, (g, n, r) => (fill(g, n, "#9b9a94"), speckle(g, n, r, 2600, 1.7, 0.2), speckle(g, n, r, 50, 9, 0.07))],
  court: ["court", 512, (g, n, r) => (fill(g, n, "#8d8a82"), speckle(g, n, r, 9000, 1.1, 0.06))],
};

const LOOK: Record<Surface, THREE.MeshStandardMaterialParameters & { bump?: [Surface | "foil", number] }> = {
  board: { color: "#f5f2ea", roughness: 0.62 },
  "ply-edge": { roughness: 0.85 },
  pine: { roughness: 0.8 },
  "paint-orange": { roughness: 0.68, bump: ["paint-orange", 0.4] },
  "paint-white": { color: "#efece4", roughness: 0.72 },
  "paint-green": { color: "#2b8a4b", roughness: 0.7 },
  "paint-red": { color: "#b9322b", roughness: 0.7 },
  clay: { roughness: 0.96, bump: ["clay", 1.6] },
  concrete: { roughness: 0.98, bump: ["concrete", 1.8] },
  foil: { color: "#d5d8db", roughness: 0.26, metalness: 1 },
  rubber: { color: "#1c1c1b", roughness: 0.9 },
  eva: { color: "#ec7420", roughness: 0.95 },
  steel: { color: "#aeb2b6", roughness: 0.38, metalness: 0.9 },
  court: { roughness: 0.9 },
};

const materials = new Map<string, THREE.MeshStandardMaterial>();
/** `repeat`: quantas vezes a textura cabe em cada unidade de UV */
export function surface(s: Surface, repeat: [number, number] = [1, 1]): THREE.MeshStandardMaterial {
  const key = `${s}|${repeat}`;
  let m = materials.get(key);
  if (!m) {
    const { bump, ...look } = LOOK[s];
    const load = (id: Surface) => {
      const def = MAPS[id];
      const base = def && canvasTexture(...def);
      if (!base || (repeat[0] === 1 && repeat[1] === 1)) return base ?? null;
      const t = keep(base.clone());
      t.repeat.set(...repeat);
      return t;
    };
    m = keep(new THREE.MeshStandardMaterial({ ...look, map: load(s) }));
    if (bump) {
      m.bumpMap = load(bump[0] as Surface);
      m.bumpScale = bump[1];
    }
    materials.set(key, m);
  }
  return m;
}

/* ------------------------------------------------------------------ */
/*                                formas                              */
/* ------------------------------------------------------------------ */

const soft = (w: number, h: number, d: number, r: number) =>
  geo(`prop-soft-${[w, h, d, r].map((v) => v.toFixed(4))}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)).translate(0, h / 2, 0));
const add = (g: THREE.Group, geometry: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geometry, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
};

/** chapa pintada com o topo do compensado à vista em todas as bordas */
export function plyPanel(w: number, h: number, d: number, face: THREE.Material): [THREE.BufferGeometry, THREE.Material[]] {
  const thin = Math.min(w, h, d);
  const g = geo(`prop-ply-${[w, h, d].map((v) => v.toFixed(4))}`, () => {
    const b = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
    const uv = b.attributes.uv;
    // lados: +x −x +y −y +z −z, com quatro vértices cada
    const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    dims.forEach(([u, v], i) => {
      for (let k = i * 4; k < i * 4 + 4; k++) {
        const [a, c] = [uv.getX(k) * u, uv.getY(k) * v];
        // as lâminas correm ao longo da borda, qualquer que seja o lado fino
        if (Math.min(u, v) <= thin * 1.001) uv.setXY(k, (u > v ? a : c) / 0.12, (u > v ? c : a) / thin);
        else uv.setXY(k, a / 0.2, c / 0.2);
      }
    });
    return b;
  });
  const edge = surface("ply-edge");
  const at = (u: number, v: number) => (Math.min(u, v) <= thin * 1.001 ? edge : face);
  return [g, [at(d, h), at(d, h), at(w, d), at(w, d), at(w, h), at(w, h)]];
}

/** três meios tijolos maciços, um sobre o outro, levemente fora de esquadro */
function bricks(g: THREE.Group, w: number, h: number, d: number) {
  const r = dice(17);
  const n = Math.max(2, Math.round(h / 0.05));
  const one = h / n;
  for (let i = 0; i < n; i++) {
    const o = add(g, soft(w * 0.965, one - 0.0012, d * 0.965, 0.0035), surface("clay"), (r() - 0.5) * w * 0.03, i * one, (r() - 0.5) * d * 0.03);
    o.rotation.y = (r() - 0.5) * 0.05;
  }
}

/** bloco de concreto em pé, com os dois furos virados para cima */
function concrete(g: THREE.Group, w: number, h: number, d: number) {
  const t = Math.min(w, d) * 0.17;
  add(
    g,
    geo(`prop-block-${[w, h, d].map((v) => v.toFixed(4))}`, () => {
      const rect = (p: THREE.Path, x0: number, y0: number, x1: number, y1: number, r: number) => {
        p.moveTo(x0 + r, y0).lineTo(x1 - r, y0).quadraticCurveTo(x1, y0, x1, y0 + r).lineTo(x1, y1 - r).quadraticCurveTo(x1, y1, x1 - r, y1);
        p.lineTo(x0 + r, y1).quadraticCurveTo(x0, y1, x0, y1 - r).lineTo(x0, y0 + r).quadraticCurveTo(x0, y0, x0 + r, y0);
        return p;
      };
      const s = rect(new THREE.Shape(), -w / 2, -d / 2, w / 2, d / 2, 0.003) as THREE.Shape;
      s.holes.push(rect(new THREE.Path(), -w / 2 + t, -d / 2 + t, -t / 2, d / 2 - t, 0.007), rect(new THREE.Path(), t / 2, -d / 2 + t, w / 2 - t, d / 2 - t, 0.007));
      const e = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2);
      // o Extrude mede a UV em metros: uma volta da textura a cada 12 cm
      const uv = e.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.12, uv.getY(i) / 0.12);
      return e;
    }),
    surface("concrete"),
  );
}

/** passagem: três tábuas pintadas de laranja, com parafusos na travessa */
function passage(g: THREE.Group, w: number, h: number, d: number, t: number) {
  const face = surface("paint-orange");
  const side = plyPanel(t, h - t, d, face);
  const top = plyPanel(w, t, d, face);
  for (const s of [-1, 1]) {
    add(g, side[0], side[1], (s * (w - t)) / 2);
    for (const z of [-0.28, 0.28]) add(g, geo("prop-screw", () => new THREE.CylinderGeometry(0.0036, 0.003, 0.0012, 14)), surface("steel"), (s * (w - t)) / 2, h + 0.0002, z * d);
  }
  add(g, top[0], top[1], 0, h - t);
}

/** lombada: vareta branca de topo redondo, colada no piso */
function bump(g: THREE.Group, w: number, h: number, d: number) {
  add(
    g,
    geo(`prop-bump-${[w, h, d].map((v) => v.toFixed(4))}`, () => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0).lineTo(w / 2, 0);
      s.absellipse(0, 0, w / 2, h, 0, Math.PI, false, 0);
      return new THREE.ExtrudeGeometry(s, { depth: d - 0.002, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -d / 2 + 0.001);
    }),
    surface("paint-white"),
  );
}

/**
 * Área de resgate: triângulo no canto. No Nível 1, piso pintado com uma borda de
 * 5 mm; no Nível 2, moldura de 6 cm nos três lados e miolo oco (p. 40).
 * O objeto fica no meio do lado maior, com o canto da sala para −Z.
 */
function rescueArea(g: THREE.Group, w: number, h: number, paint: Surface) {
  const leg = w / Math.SQRT2;
  const deep = w / 2;
  const m = surface(paint);
  const t = h > 0.02 ? 0.012 : 0.004;
  add(g, geo(`prop-area-${w.toFixed(4)}`, () => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, deep)]), { depth: 0.0012, bevelEnabled: false }).rotateX(-Math.PI / 2)), m);
  const front = plyPanel(w - t, h, t, m);
  add(g, front[0], front[1]);
  if (h <= 0.02) return;
  const side = plyPanel(leg - t, h, t, m);
  for (const s of [-1, 1]) {
    // rente às paredes, que formam o canto reto
    const o = add(g, side[0], side[1], (s * w) / 4 - (s * t) / Math.SQRT2 / 2, 0, -deep / 2 + t / Math.SQRT2 / 2);
    o.rotation.y = (-s * Math.PI) / 4;
  }
}

/** parede branca de compensado, com o topo da chapa sem pintura */
function wall(g: THREE.Group, w: number, h: number, d: number) {
  const p = plyPanel(w, h, d, surface("paint-white"));
  // só a borda de cima fica crua; as pontas são pintadas como as faces
  const mats = p[1].map((m, i) => (i === 2 ? surface("ply-edge") : i === 3 ? m : surface("paint-white")));
  add(g, p[0], mats);
}

/** superfície amassada: desloca cada vértice por um relevo de facetas */
const foilBall = () =>
  geo("prop-foil", () => {
    const ico = new THREE.IcosahedronGeometry(0.5, 7);
    const r = dice(5);
    const folds = Array.from({ length: 46 }, () => ({ n: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), at: 0.4 + r() * 0.08 }));
    const p = ico.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // cada dobra corta a bola com um plano, como a mão achata o papel
      let cut = 0.5;
      const dir = v.clone().normalize();
      for (const f of folds) {
        const c = dir.dot(f.n);
        if (c > 0.05) cut = Math.min(cut, (0.462 + f.at * 0.05) / c);
      }
      v.copy(dir.multiplyScalar(cut));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    ico.computeVertexNormals();
    return ico.translate(0, 0.5, 0);
  });
const plainBall = () => geo("prop-ball", () => new THREE.SphereGeometry(0.5, 32, 20).translate(0, 0.5, 0));

/** vítima viva: bola coberta de papel-alumínio; morta: bola preta fosca */
export function victim(kind: "victim-alive" | "victim-dead", w: number, h: number, d: number) {
  return kind === "victim-alive" ? mesh(foilBall(), surface("foil"), w, h, d) : mesh(plainBall(), surface("rubber"), w, h, d);
}

export function buildArenaProp(prop: ArenaProp, o: Pick<StageObject, "w" | "d" | "h"> & { thickness?: number }): THREE.Group {
  const g = new THREE.Group();
  const [w, d, h, t] = [o.w * MM, o.d * MM, Math.max(o.h, 1) * MM, Math.max(o.thickness ?? 1, 1) * MM];
  switch (prop) {
    case "bricks":
      bricks(g, w, h, d);
      break;
    case "concrete":
      concrete(g, w, h, d);
      break;
    case "passage":
      passage(g, w, h, d, t);
      break;
    case "bump":
      bump(g, w, h, d);
      break;
    case "area-green":
      rescueArea(g, w, h, "paint-green");
      break;
    case "area-red":
      rescueArea(g, w, h, "paint-red");
      break;
    case "room-wall":
      wall(g, w, h, d);
      break;
    case "pillar":
      add(g, soft(w, h, d, 0.0015), surface("pine"));
      break;
    case "marker":
      add(g, geo("prop-marker", () => new THREE.CylinderGeometry(0.5, 0.5, 1, 32).translate(0, 0.5, 0)), surface("eva")).scale.set(w, h, d);
      break;
    case "victim-alive":
    case "victim-dead":
      g.add(victim(prop, w, h, d));
      break;
  }
  return g;
}

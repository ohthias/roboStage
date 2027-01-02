/**
 * O robô em arquivos: o modelo 3D inteiro (GLB, OBJ, STL) e as partes que se fazem em
 * casa, uma a uma, para o laser (DXF, SVG) e para a impressora 3D (STL, 3MF).
 */
import * as THREE from "three";
import { placeParts } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { isCustom, readCustom } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { robotWheels } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import { customProfile, gripPrintables, printables, type Printable } from "./custom-parts";
import { drawing, nest, svgPath, toDxf, toSvg, type CutOptions, type Drawing, type Nest } from "./cut-files";
import { bodyFloors, bodyOutline, bodyPlate, isPlate, plateFlat, plateMounts, SHEET } from "./flat";
import { partMesh } from "./part-meshes";
import { to3mf, toStl, triangles } from "./print-files";
import { buildRobot } from "./robot";
import { circle, disc, prism, rect, TO_MODEL } from "./shapes";

export interface Piece {
  key: string;
  name: string;
  n: number;
  /** peça plana: contorno e espessura */
  flat: { drawing: Drawing; t: number } | null;
  /** já deitada na mesa da impressora, em mm */
  solids: () => THREE.BufferGeometry[];
  /** largura, comprimento e altura deitada, mm */
  size: [number, number, number];
}
/** acima disto, o laser comum não corta acrílico nem MDF, mm */
export const MAX_CUT = 10;

const sizeOf = (solids: THREE.BufferGeometry[]): [number, number, number] => {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const t of triangles(solids)) for (const p of t) p.forEach((v, i) => ([lo[i], hi[i]] = [Math.min(lo[i], v), Math.max(hi[i], v)]));
  return [0, 1, 2].map((i) => Math.round((hi[i] - lo[i]) * 10) / 10) as [number, number, number];
};

/** caixa impressa do robô por medidas: fundo, paredes com o furo do eixo, colunas e tampa */
function shell(r: RobotSpec): Printable[] {
  const { width: w, length: l, height: h, clearance } = r.chassis;
  const t = 2.4;
  const lid = Math.min(6, h * 0.16);
  const H = h - lid;
  const posts = [-1, 1].flatMap((a) => [-1, 1].map((b) => [a * (w / 2 - 11), b * (l / 2 - 14)] as const));
  const axle = r.drive.wheelDiameter / 2 - clearance;
  const side = (s: number) => {
    const wall = rect(l, H, 0, H / 2);
    for (const q of robotWheels(r)) if (Math.sign(q.x) === s && axle > 8 && axle < H - 8 && Math.abs(q.y) < l / 2 - 8) wall.holes.push(circle(q.y, axle, 8));
    return prism(wall, t, "x", [s > 0 ? w / 2 - t : -w / 2, 0, 0]);
  };
  const post = ([x, y]: readonly [number, number]) => {
    const s = disc(8, x, y);
    s.holes.push(circle(x, y, 2.6));
    return prism(s, H);
  };
  const top = bodyOutline(w, l, false);
  for (const [x, y] of posts) top.holes.push(circle(x, y, 3.2));
  // fundo e paredes da frente um fio mais curtos: quinas iguais confundem o fatiador
  return [
    { name: "Corpo", solids: [prism(rect(w - 0.04, l - 0.04), t), side(1), side(-1), ...[-1, 1].map((s) => prism(rect(w - 0.08, H, 0, H / 2), t, "y", [0, s > 0 ? l / 2 - t : -l / 2, 0])), ...posts.map(post)] },
    { name: "Tampa", solids: [prism(top, 3)], flat: { shape: top, t: 3 } },
  ];
}

/** as bases e as outras partes que se cortam ou imprimem; iguais viram uma só, com a quantidade */
export function robotPieces(r: RobotSpec): Piece[] {
  const out: Piece[] = [];
  const add = (name: string, n: number, make: () => THREE.BufferGeometry[], flat: Printable["flat"]) => {
    const d = flat ? drawing(flat.shape) : null;
    const solids = make();
    const size = sizeOf(solids);
    const key = d ? `${flat!.t}|${d.contours.map(svgPath).join("")}` : `${name}|${size.join()}|${solids.reduce((k, s) => k + s.attributes.position.count, 0)}`;
    solids.forEach((s) => s.dispose());
    const twin = out.find((p) => p.key === key);
    if (twin) return void (twin.n += n);
    // nomes repetidos ganham número, para um arquivo não apagar o outro
    const same = out.filter((p) => p.name === name || p.name.startsWith(`${name} (`)).length;
    out.push({ key, name: same ? `${name} (${same + 1})` : name, n, flat: d && flat!.t <= MAX_CUT ? { drawing: d, t: flat!.t } : null, solids: make, size });
  };
  const grip = (g: NonNullable<RobotSpec["gripper"]>, wall?: number) => gripPrintables(g, wall).forEach((p, i) => add(p.name === "Base" ? "Base da garra" : p.name === "Braço" ? "Braço da garra" : p.name, p.n ?? 1, () => gripPrintables(g, wall)[i].solids, p.flat));

  if (r.parts.length) {
    const mounts = plateMounts(r.parts);
    const placed = placeParts(r.parts);
    const plates = placed.filter((p) => isPlate(p.def)).sort((a, b) => a.center.z - b.center.z);
    plates.forEach((p, i) => {
      const flat = plateFlat(p.def, mounts.get(p.part.id));
      add(p.part.name || (plates.length > 1 ? `${p.def.name}, andar ${i + 1}` : p.def.name), 1, () => [prism(flat.shape, flat.t)], flat);
    });
    for (const p of placed) {
      if (isPlate(p.def)) continue;
      const { gripper: g } = p.def;
      if (g && p.def.system !== "lego") grip({ ...g, y: 0, z: p.center.z }, readCustom(p.part.ref)?.values.t);
      else if (isCustom(p.part.ref)) printables(p.part.ref).forEach((x, i) => add(p.part.name || x.name, 1, () => printables(p.part.ref)[i].solids, customProfile(p.part.ref) ?? undefined));
    }
  } else {
    const { shape } = r.chassis;
    if (shape === "plates" || shape === "round") {
      const flat = { shape: bodyPlate(r.chassis), t: SHEET };
      add("Base do robô", bodyFloors(r.chassis), () => [prism(flat.shape, SHEET)], flat);
    } else shell(r).forEach((p, i) => add(p.name, 1, () => shell(r)[i].solids, p.flat));
    if (r.gripper) grip(r.gripper);
  }
  for (const p of out) if (p.flat) p.flat.drawing.label = p.name;
  return out;
}

/* ------------------------------ arquivos ------------------------------ */

export interface OutFile {
  name: string;
  data: Blob;
}
const text = (s: string, type: string) => new Blob([s], { type });
const fileName = (p: Piece) => slugify(p.name, "peca");
const mm = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
export const sizeText = ([w, l, h]: Piece["size"]) => `${mm(w)} × ${mm(l)} × ${mm(h)} mm`;

export const pieceDxf = (p: Piece, o?: CutOptions): OutFile => ({ name: `${fileName(p)}.dxf`, data: text(toDxf([p.flat!.drawing], o), "image/vnd.dxf") });
export const pieceSvg = (p: Piece, o?: CutOptions): OutFile => ({ name: `${fileName(p)}.svg`, data: text(toSvg([p.flat!.drawing], o), "image/svg+xml") });
export const pieceStl = (p: Piece): OutFile => ({ name: `${fileName(p)}.stl`, data: new Blob([toStl(p.solids())], { type: "model/stl" }) });
export const pieces3mf = (list: Piece[]) => to3mf(list.flatMap((p) => Array.from({ length: p.n }, (_, i) => ({ name: p.n > 1 ? `${p.name} ${i + 1}` : p.name, solids: p.solids() }))));

export const cutSheets = (list: Piece[], w: number, h: number): Nest => nest(list.flatMap((p) => (p.flat ? [{ drawing: p.flat.drawing, t: p.flat.t, n: p.n }] : [])), w, h);

/** o que a equipe precisa saber junto com os arquivos */
export function readme(r: RobotSpec, list: Piece[], sheet: { w: number; h: number }, tooBig: string[]): string {
  const flat = list.filter((p) => p.flat);
  return [
    `${r.name || "Robô"}: arquivos para fazer as partes`,
    "",
    "CORTE A LASER (pasta corte-a-laser)",
    "Medidas em mm, tamanho real (1:1): se o programa perguntar a unidade do DXF, escolha milímetro.",
    "Vermelho ou camada CORTE: cortar. Azul ou camada MARCA: gravar fraco ou apagar.",
    ...flat.map((p) => `- ${p.n} × ${p.name}: chapa de ${mm(p.flat!.t)} mm, ${mm(p.flat!.drawing.box.w)} × ${mm(p.flat!.drawing.box.h)} mm`),
    `As folhas juntam as peças em chapas de ${sheet.w} × ${sheet.h} mm, uma espessura por folha.`,
    ...(tooBig.length ? [`Não couberam na folha: ${tooBig.join(", ")}.`] : []),
    "O laser come um pouco do material (de 0,1 a 0,3 mm): se precisar de encaixe justo, ajuste o kerf no programa da máquina.",
    "",
    "IMPRESSÃO 3D (pasta impressao-3d)",
    ...list.map((p) => `- ${p.n} × ${p.name}: ${sizeText(p.size)}`),
    "Cada peça já está deitada na mesa. O arquivo tudo.3mf traz todas, na quantidade certa.",
    "Imprima antes uma peça pequena para conferir a folga dos furos na sua impressora.",
    "",
    "Os furos das placas e dos espaçadores saem da posição das peças no Criador de Robôs. Confira com a peça na mão antes de cortar.",
    "",
  ].join("\r\n");
}

/** tudo numa pasta compactada: laser, impressão e lista */
export async function piecesZip(r: RobotSpec, list: Piece[], sheet: { w: number; h: number }, o?: CutOptions): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const { sheets, tooBig } = cutSheets(list, sheet.w, sheet.h);
  for (const p of list) {
    if (p.flat) for (const f of [pieceDxf(p, o), pieceSvg(p, o)]) zip.file(`corte-a-laser/${f.name}`, f.data.arrayBuffer());
    const f = pieceStl(p);
    zip.file(`impressao-3d/${f.name}`, f.data.arrayBuffer());
  }
  sheets.forEach((s, i) => {
    const name = `corte-a-laser/folha-${i + 1}-${String(s.t).replace(".", "_")}mm`;
    zip.file(`${name}.dxf`, toDxf(s.items, o));
    zip.file(`${name}.svg`, toSvg(s.items, o, sheet));
  });
  if (list.length) zip.file("impressao-3d/tudo.3mf", (await pieces3mf(list)).arrayBuffer());
  zip.file("LEIA-ME.txt", "\ufeff" + readme(r, list, sheet, tooBig));
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

/* ------------------------------ robô inteiro ------------------------------ */

const LICENSE = "Formas das peças LEGO: LDraw.org, CC BY 2.0. Modelo do Criador de Robôs do RoboStage.";

/** espera as malhas LEGO chegarem, para o arquivo não sair com caixas no lugar */
async function meshesReady(r: RobotSpec) {
  const refs = [...new Set(placeParts(r.parts).filter((p) => p.def.design).map((p) => p.part.ref))];
  for (let i = 0; i < 100 && refs.some((x) => !partMesh(x)); i++) await new Promise((ok) => setTimeout(ok, 100));
}
export async function robotScene(r: RobotSpec, wires: boolean): Promise<THREE.Group> {
  await meshesReady(r);
  const { root } = buildRobot(r, { wires });
  root.name = r.name || "Robô";
  return root;
}
function release(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !o.geometry.userData.shared) o.geometry.dispose();
  });
}

const FROM_MODEL = TO_MODEL.clone().invert();
/** malhas do robô em mm, com z para cima, cada uma com a cor dela */
export function worldMeshes(root: THREE.Object3D) {
  const out: { geometry: THREE.BufferGeometry; color: string; opacity: number }[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    // o que está impresso nas placas é só uma figura transparente: não vira sólido
    if (m.map && m.transparent) return;
    const g = new THREE.BufferGeometry();
    const { position } = o.geometry.attributes;
    g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: position.count * 3 }, (_, i) => position.getComponent(Math.floor(i / 3), i % 3)), 3));
    if (o.geometry.index) g.setIndex(o.geometry.index.clone());
    out.push({ geometry: g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(FROM_MODEL, o.matrixWorld)), color: `#${m.color.getHexString()}`, opacity: m.opacity });
  });
  return out;
}

/** OBJ com as cores no MTL, em mm */
export function toObj(meshes: ReturnType<typeof worldMeshes>, name: string): { obj: string; mtl: string } {
  const mats = new Map<string, string>();
  const lines = [`# ${plainName(name)}`, `# ${plainName(LICENSE)}`, "mtllib robo.mtl"];
  let base = 1;
  meshes.forEach(({ geometry: g, color, opacity }, i) => {
    const key = `${color}|${opacity}`;
    if (!mats.has(key)) mats.set(key, `cor_${mats.size + 1}`);
    lines.push(`o parte_${i + 1}`, `usemtl ${mats.get(key)}`);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) lines.push(`v ${p.getX(k).toFixed(3)} ${p.getY(k).toFixed(3)} ${p.getZ(k).toFixed(3)}`);
    const count = g.index ? g.index.count : p.count;
    const at = (k: number) => base + (g.index ? g.index.getX(k) : k);
    for (let k = 0; k < count; k += 3) lines.push(`f ${at(k)} ${at(k + 1)} ${at(k + 2)}`);
    base += p.count;
  });
  const rgb = (hex: string) => [1, 3, 5].map((k) => (parseInt(hex.slice(k, k + 2), 16) / 255).toFixed(3)).join(" ");
  const mtl = [...mats].map(([key, id]) => {
    const [color, opacity] = key.split("|");
    return `newmtl ${id}\nKd ${rgb(color)}\nd ${Number(opacity).toFixed(2)}\n`;
  });
  return { obj: lines.join("\n") + "\n", mtl: mtl.join("\n") };
}
const plainName = (s: string) => s.normalize("NFD").replace(/[^\x20-\x7e]/g, "");

export type RobotFormat = "glb" | "obj" | "stl";
export async function robotFile(r: RobotSpec, format: RobotFormat, wires: boolean): Promise<OutFile> {
  const root = await robotScene(r, wires);
  const name = slugify(r.name, "robo");
  try {
    if (format === "glb") {
      const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
      // as malhas LEGO guardam a normal em bytes; o glTF pede números
      const fixed = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
      const copy = root.clone(true);
      copy.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const g = o.geometry as THREE.BufferGeometry;
        const normal = g.attributes.normal as THREE.BufferAttribute | undefined;
        o.userData = {};
        if (!normal || normal.array instanceof Float32Array) return;
        if (!fixed.has(g)) {
          const f = g.clone();
          const v = new THREE.Vector3();
          const list = new Float32Array(normal.count * 3);
          for (let i = 0; i < normal.count; i++) v.fromBufferAttribute(normal, i).normalize().toArray(list, i * 3);
          f.setAttribute("normal", new THREE.BufferAttribute(list, 3));
          fixed.set(g, f);
        }
        o.geometry = fixed.get(g)!;
      });
      copy.userData = { licenca: LICENSE };
      const data = (await new GLTFExporter().parseAsync(copy, { binary: true })) as ArrayBuffer;
      fixed.forEach((g) => g.dispose());
      return { name: `${name}.glb`, data: new Blob([data], { type: "model/gltf-binary" }) };
    }
    const meshes = worldMeshes(root);
    if (format === "stl") return { name: `${name}.stl`, data: new Blob([toStl(meshes.map((m) => m.geometry))], { type: "model/stl" }) };
    const { obj, mtl } = toObj(meshes, r.name);
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    zip.file("robo.obj", obj);
    zip.file("robo.mtl", mtl);
    zip.file("LICENCA.txt", "\ufeff" + LICENSE);
    return { name: `${name}-obj.zip`, data: await zip.generateAsync({ type: "blob", compression: "DEFLATE" }) };
  } finally {
    release(root);
  }
}

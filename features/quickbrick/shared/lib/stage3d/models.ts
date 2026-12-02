/**
 * Importação de modelos 3D (GLB, glTF, STL, OBJ) com validação de tamanho e complexidade.
 * Os carregadores vêm do próprio three.js (examples/jsm), sem dependências novas.
 *
 * - GLB é o formato preferido: preserva materiais e animações.
 * - STL e OBJ não trazem unidades confiáveis nem animações: a escala é sugerida
 *   pelo tamanho e o usuário confirma.
 * - glTF com arquivos externos (.bin/texturas separados) não é suportado: use GLB.
 */
import * as THREE from "three";
import type { AssetFormat, Vec3 } from "@/features/quickbrick/shared/lib/stage-core/contract";

export const MAX_MODEL_BYTES = 25 * 1024 * 1024;
export const MAX_MODEL_TRIANGLES = 400_000;

export interface ModelInfo {
  object: THREE.Object3D;
  triangles: number;
  /** medidas brutas no arquivo (unidades do arquivo) */
  rawSize: Vec3;
  animations: number;
  warnings: string[];
}

export function formatOf(name: string): AssetFormat | null {
  const ext = name.toLowerCase().split(".").pop();
  return ext === "glb" || ext === "gltf" || ext === "stl" || ext === "obj" ? ext : null;
}

function countTriangles(o: THREE.Object3D) {
  let n = 0;
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const g = m.geometry;
    n += g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
  });
  return Math.round(n);
}

export async function parseModel(data: ArrayBuffer, format: AssetFormat): Promise<ModelInfo> {
  const warnings: string[] = [];
  let object: THREE.Object3D;
  let animations = 0;
  if (format === "glb" || format === "gltf") {
    const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
    const loader = new GLTFLoader();
    const input = format === "gltf" ? new TextDecoder().decode(data) : data;
    const gltf = await loader.parseAsync(input, "");
    object = gltf.scene;
    animations = gltf.animations.length;
  } else if (format === "stl") {
    const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
    const g = new STLLoader().parse(data);
    g.computeVertexNormals();
    object = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.6 }));
    // STL costuma usar Z para cima
    object.rotation.x = -Math.PI / 2;
    const wrap = new THREE.Group();
    wrap.add(object);
    object = wrap;
    warnings.push("STL não informa unidades: confira a escala (o padrão assume milímetros).");
  } else {
    const { OBJLoader } = await import("three/examples/jsm/loaders/OBJLoader.js");
    object = new OBJLoader().parse(new TextDecoder().decode(data));
    object.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.6 });
    });
    warnings.push("OBJ não informa unidades nem animações: confira a escala.");
  }
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const triangles = countTriangles(object);
  if (triangles > MAX_MODEL_TRIANGLES * 0.5) warnings.push(`Modelo pesado (${triangles.toLocaleString("pt-BR")} triângulos): pode deixar o 3D lento.`);
  if (!Number.isFinite(size.x) || size.length() === 0) throw new Error("O arquivo não tem geometria visível.");
  return { object, triangles, rawSize: { x: size.x, y: size.z, z: size.y }, animations, warnings };
}

/** valida antes de importar */
export function validateModelFile(file: File): string | null {
  const f = formatOf(file.name);
  if (!f) return "Formato não suportado. Use GLB, glTF (embutido), STL ou OBJ.";
  if (file.size > MAX_MODEL_BYTES) return `Arquivo grande demais (${(file.size / 1024 / 1024).toFixed(1)} MB). O limite é 25 MB.`;
  return null;
}

/**
 * Sugere a escala para chegar a milímetros: GLB/glTF usam metros por especificação;
 * STL/OBJ são heurísticos (muito pequeno = metros, muito grande = décimos de mm).
 */
export function suggestUnitScale(format: AssetFormat, raw: Vec3): number {
  if (format === "glb" || format === "gltf") return 1000;
  const m = Math.max(raw.x, raw.y, raw.z);
  if (m < 5) return 1000; // provavelmente metros
  if (m < 50) return 10; // provavelmente centímetros
  return 1; // milímetros
}

/** centraliza na base (pés no chão, centro em x/z) e encaixa no tamanho pedido (metros) */
export function fitModel(src: THREE.Object3D, w: number, d: number, h: number): THREE.Object3D {
  const o = src.clone(true);
  const g = new THREE.Group();
  g.add(o);
  o.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(o);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  o.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
  const sx = size.x > 0 ? w / size.x : 1;
  const sy = size.y > 0 ? h / size.y : 1;
  const sz = size.z > 0 ? d / size.z : 1;
  g.scale.set(sx, sy, sz);
  g.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return g;
}

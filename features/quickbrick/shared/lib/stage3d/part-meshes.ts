/**
 * Malhas das peças LEGO, geradas da biblioteca LDraw por `scripts/lego-meshes.py`
 * (licença em LICENSES.md). Cada peça é um arquivo pequeno em
 * `public/models/pecas`, baixado na primeira vez que aparece; até lá, e se a
 * rede falhar, fica o desenho esquemático.
 */
import * as THREE from "three";
import { keep } from "@/features/quickbrick/shared/lib/stage3d/procedural";

export interface MeshPart {
  geometry: THREE.BufferGeometry;
  /** `null`: a cor escolhida para a peça */
  color: string | null;
}
interface Loaded {
  parts: MeshPart[];
  /** altura da malha, mm: tijolos passam da medida nominal por causa dos pinos */
  height: number;
}
type Group = [color: string | null, position: number, normal: number, index: number, vertices: number, indices: number, wide: 0 | 1];
interface Header {
  size: [number, number, number];
  groups: Group[];
}

const loaded = new Map<string, Loaded | null>();
const waiting = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
let version = 0;

/** muda sempre que uma malha termina de chegar */
export const meshVersion = () => version;
export function onMeshes(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** lê o arquivo de uma peça; lança erro se ele estiver cortado ou malformado */
export function readMesh(data: ArrayBuffer): Loaded {
  const size = new DataView(data).getUint32(0, true);
  const { size: box, groups } = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))) as Header;
  const base = 4 + size;
  const parts = groups.map(([color, position, normal, index, vertices, indices, wide]): MeshPart => {
    const geometry = keep(new THREE.BufferGeometry());
    // centésimos de mm e normais em bytes, já nos eixos do modelo
    const p = Float32Array.from(new Int16Array(data, base + position, vertices * 3), (v) => v / 100_000);
    geometry.setAttribute("position", new THREE.BufferAttribute(p, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(data, base + normal, vertices * 3), 3, true));
    geometry.setIndex(new THREE.BufferAttribute(wide ? new Uint32Array(data, base + index, indices) : new Uint16Array(data, base + index, indices), 1));
    return { geometry, color };
  });
  return { parts, height: box[2] };
}

async function load(id: string) {
  try {
    const res = await fetch(`/models/pecas/${id}.bin.gz`);
    if (!res.ok || !res.body) throw new Error(`malha ${id}: ${res.status}`);
    const raw = new Uint8Array(await res.arrayBuffer());
    // alguns servidores já entregam o .gz aberto
    const zipped = raw[0] === 0x1f && raw[1] === 0x8b;
    const data = zipped ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : raw.buffer;
    loaded.set(id, readMesh(data));
    version++;
    listeners.forEach((fn) => fn());
  } catch {
    loaded.set(id, null);
  } finally {
    waiting.delete(id);
  }
}

/** a malha, se já chegou; senão começa a baixar e devolve `null` */
export function partMesh(id: string): Loaded | null {
  const hit = loaded.get(id);
  if (hit !== undefined) return hit;
  if (typeof window !== "undefined" && !waiting.has(id)) waiting.set(id, load(id));
  return null;
}

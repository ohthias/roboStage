/**
 * Miniaturas da biblioteca e do elenco: a peça de verdade, fotografada uma vez
 * por visita com a mesma luz do palco. Um só contexto WebGL para todas, devolvido
 * quando a fila acaba.
 */
import * as THREE from "three";
import { studioEnvironment, studioRenderer } from "@/features/quickbrick/shared/lib/stage3d/studio";
import { releaseShared } from "@/features/quickbrick/shared/lib/stage3d/procedural";

const SIZE = 224;
const done = new Map<string, string>();
const queue = new Map<string, () => THREE.Object3D>();
const listeners = new Set<() => void>();
let running = false;
let failed = false;

export const thumbOf = (key: string) => done.get(key) ?? null;
export function onThumbs(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** pede a miniatura; ela chega depois, por `onThumbs` */
export function requestThumb(key: string, make: () => THREE.Object3D) {
  if (failed || done.has(key) || queue.has(key)) return;
  queue.set(key, make);
  if (!running) {
    running = true;
    setTimeout(run, 30);
  }
}

function run() {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = studioRenderer({ alpha: true });
  } catch {
    failed = true;
    return;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  const scene = new THREE.Scene();
  const env = studioEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight("#fff1dc", 3);
  key.position.set(1.4, 2.6, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.01;
  Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1 });
  const rim = new THREE.DirectionalLight("#cfe0ff", 0.8);
  rim.position.set(-2, 1.4, -1.6);
  const holder = new THREE.Group();
  scene.add(key, rim, holder);
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 20);
  const step = () => {
    const next = queue.entries().next().value;
    if (!next) {
      env.dispose();
      releaseShared();
      renderer.dispose();
      renderer.forceContextLoss();
      running = false;
      return;
    }
    const [id, make] = next;
    queue.delete(id);
    const o = make();
    const box = new THREE.Box3().setFromObject(o);
    const c = box.getCenter(new THREE.Vector3());
    const r = box.getSize(new THREE.Vector3()).length() / 2 || 1;
    // toda peça enche o quadro, da caixinha à treliça
    holder.scale.setScalar(1 / r);
    o.position.sub(c);
    holder.add(o);
    const dir = new THREE.Vector3(-0.62, 0.5, 1).normalize();
    camera.position.copy(dir.multiplyScalar(4.9));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    camera.zoom = 1;
    // aproxima até a peça encostar na margem
    holder.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    let far = 0;
    const v = new THREE.Vector3();
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      v.set(x, y, z).sub(c).divideScalar(r).project(camera);
      far = Math.max(far, Math.abs(v.x), Math.abs(v.y));
    }
    camera.zoom = 0.94 / far;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    done.set(id, renderer.domElement.toDataURL("image/webp", 0.9));
    holder.remove(o);
    o.traverse((m) => {
      const g = (m as THREE.Mesh).geometry;
      if (g && !g.userData.shared) g.dispose();
    });
    listeners.forEach((fn) => fn());
    setTimeout(step, 0);
  };
  step();
}

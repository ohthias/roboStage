/** Luz e câmera comuns ao palco e às miniaturas. */
import * as THREE from "three";

export function studioRenderer(opts: THREE.WebGLRendererParameters = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, ...opts });
  r.outputColorSpace = THREE.SRGBColorSpace;
  // curva neutra: a tinta escolhida continua sendo aquela cor na tela
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 0.94;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}

/**
 * Sala de teatro para os reflexos: caixa preta, um painel quente grande no alto
 * da frente, um frio de lado e uma faixa baixa atrás.
 */
export function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color("#4a4641");
  const geometry = new THREE.PlaneGeometry(1, 1);
  const panels: [string, number, number, number, number, number, number][] = [
    ["#fff0da", 13, 0, 6, 7, 9, 5],
    ["#e6eeff", 8, -8, 3, 1, 4, 6],
    ["#fff6ea", 7, 8, 3.5, -2, 3, 6],
    ["#ffffff", 1.6, 0, 2.5, -8, 12, 1.4],
    ["#8a7f72", 1, 0, -4, 0, 16, 16],
  ];
  const mats = panels.map(([color, power, x, y, z, w, h]) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const o = new THREE.Mesh(geometry, m);
    o.position.set(x, y, z);
    o.scale.set(w, h, 1);
    o.lookAt(0, 0.5, 0);
    room.add(o);
    return m;
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  geometry.dispose();
  mats.forEach((m) => m.dispose());
  return target;
}

let blob: THREE.CanvasTexture | null = null;
/** sombra de contato: escurece o chão onde a peça encosta */
export function contactShadow(w: number, d: number, keep: <T extends THREE.Texture>(t: T) => T) {
  if (!blob) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.filter = "blur(9px)";
    g.fillStyle = "#000";
    g.fillRect(26, 26, 76, 76);
    blob = keep(new THREE.CanvasTexture(c));
  }
  const pad = 0.012;
  const k = 128 / 76;
  const m = new THREE.Mesh(new THREE.PlaneGeometry((w + pad) * k, (d + pad) * k).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
  m.position.y = 0.0015;
  m.name = "contact";
  m.raycast = () => {};
  return m;
}

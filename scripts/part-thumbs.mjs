/**
 * Miniaturas do catálogo do Criador de Robôs, desenhadas com o mesmo código do site.
 *
 *   npx -p playwright-core -p esbuild node scripts/part-thumbs.mjs [id ...]
 *
 * Rode depois de mudar uma peça (`electronics.ts`, `lego-parts.json`). Usa o
 * Chromium de CHROMIUM_PATH e grava em public/models/pecas/<id>.webp.
 */
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const models = join(root, "public/models/pecas");
const only = process.argv.slice(2);

const page = `
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { newPart } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { PARTS } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { defaultRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { withParts } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { partMesh } from "@/features/quickbrick/shared/lib/stage3d/part-meshes";
import { buildRobot } from "@/features/quickbrick/shared/lib/stage3d/robot";

const SIZE = 144;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(SIZE, SIZE);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
const sun = new THREE.DirectionalLight("#fff", 1.15);
sun.position.set(-1, 2.4, 1.4);
scene.add(sun, new THREE.HemisphereLight("#fff", "#7a869c", 0.8));
window.ids = PARTS.map((p) => p.id);
window.draw = async (id, view) => {
  const def = PARTS.find((p) => p.id === id);
  if (def.design) {
    partMesh(id);
    for (let i = 0; i < 100 && !partMesh(id); i++) await new Promise((r) => setTimeout(r, 30));
    if (!partMesh(id)) throw new Error("sem malha: " + id);
  }
  const part = buildRobot(withParts(defaultRobot(), [newPart(id)])).root;
  scene.add(part);
  // sensores que leem o chão aparecem vistos de baixo
  const down = def.sensor?.kinds.some((k) => k === "line" || k === "color");
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  camera.position.set(...(view ?? (down ? [-0.8, -1.1, 1] : [-0.8, 1.15, 1])));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  part.updateMatrixWorld(true);
  part.traverse((o) => {
    const p = o.geometry?.attributes.position;
    for (let i = 0; p && i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
  });
  const c = box.getCenter(new THREE.Vector3());
  const half = (Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2) * 1.05;
  Object.assign(camera, { left: c.x - half, right: c.x + half, top: c.y + half, bottom: c.y - half });
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  scene.remove(part);
  return renderer.domElement.toDataURL("image/webp", 0.86);
};
`;

const { outputFiles } = await build({ stdin: { contents: page, resolveDir: root, loader: "ts" }, bundle: true, format: "iife", write: false, logLevel: "error", tsconfig: join(root, "tsconfig.json") });
const server = createServer(async (req, res) => {
  if (req.url === "/") return res.setHeader("content-type", "text/html").end('<script src="/app.js"></script>');
  if (req.url === "/app.js") return res.end(outputFiles[0].contents);
  const file = await readFile(join(models, basename(req.url))).catch(() => null);
  res.statusCode = file ? 200 : 404;
  res.end(file);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const tab = await browser.newPage();
  tab.on("pageerror", (e) => console.error(e.message));
  await tab.goto(`http://127.0.0.1:${server.address().port}/`);
  const ids = await tab.evaluate(() => window.ids);
  for (const id of only.length ? only : ids) {
    const url = await tab.evaluate((x) => window.draw(x), id);
    await writeFile(join(models, `${id}.webp`), Buffer.from(url.split(",")[1], "base64"));
  }
  console.log(`${only.length || ids.length} miniaturas`);
} finally {
  await browser.close();
  server.close();
}

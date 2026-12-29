/** Arquivos para a impressora 3D: STL e 3MF, em mm. */
import type * as THREE from "three";
import type { Printable } from "./custom-parts";

type V = [number, number, number];
/** triângulos da peça, com o ponto mais baixo em z = 0 */
export function triangles(solids: THREE.BufferGeometry[]): [V, V, V][] {
  const out: [V, V, V][] = [];
  for (const g of solids) {
    const p = g.attributes.position;
    const at = (i: number): V => {
      const k = g.index ? g.index.getX(i) : i;
      return [p.getX(k), p.getY(k), p.getZ(k)];
    };
    const n = g.index ? g.index.count : p.count;
    for (let i = 0; i < n; i += 3) out.push([at(i), at(i + 1), at(i + 2)]);
  }
  const low = out.reduce((n, t) => Math.min(n, t[0][2], t[1][2], t[2][2]), Infinity);
  return out.map((t) => t.map(([x, y, z]): V => [x, y, z - low]) as [V, V, V]);
}

export function toStl(solids: THREE.BufferGeometry[]): ArrayBuffer {
  const tris = triangles(solids);
  const buffer = new ArrayBuffer(84 + tris.length * 50);
  const v = new DataView(buffer);
  v.setUint32(80, tris.length, true);
  tris.forEach(([a, b, c], i) => {
    const o = 84 + i * 50;
    const [u, w] = [b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...n) || 1;
    [n.map((x) => x / len), a, b, c].forEach((p, j) => p.forEach((x, k) => v.setFloat32(o + j * 12 + k * 4, x, true)));
  });
  return buffer;
}

const xml = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
const n = (x: number) => String(Math.round(x * 1000) / 1000);

/** o modelo do 3MF: um objeto por peça, lado a lado na mesa */
export function modelXml(items: Printable[]): string {
  let x = 0;
  const objects: string[] = [];
  const build: string[] = [];
  items.forEach((item, i) => {
    const tris = triangles(item.solids);
    const index = new Map<string, number>();
    const vertices: string[] = [];
    const faces: string[] = [];
    let [lo, hi] = [Infinity, -Infinity];
    for (const t of tris) {
      const ids = t.map((p) => {
        [lo, hi] = [Math.min(lo, p[0]), Math.max(hi, p[0])];
        const key = p.map(n).join(" ");
        if (!index.has(key)) {
          index.set(key, vertices.length);
          const [a, b, c] = key.split(" ");
          vertices.push(`<vertex x="${a}" y="${b}" z="${c}"/>`);
        }
        return index.get(key)!;
      });
      if (new Set(ids).size === 3) faces.push(`<triangle v1="${ids[0]}" v2="${ids[1]}" v3="${ids[2]}"/>`);
    }
    objects.push(`<object id="${i + 1}" type="model" name="${xml(item.name)}"><mesh><vertices>${vertices.join("")}</vertices><triangles>${faces.join("")}</triangles></mesh></object>`);
    build.push(`<item objectid="${i + 1}" transform="1 0 0 0 1 0 0 0 1 ${n(x - lo)} 0 0"/>`);
    x += hi - lo + 8;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="pt-BR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>${objects.join("")}</resources><build>${build.join("")}</build></model>`;
}

export async function to3mf(items: Printable[]): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`);
  zip.file("3D/3dmodel.model", modelXml(items));
  return zip.generateAsync({ type: "blob", mimeType: "model/3mf", compression: "DEFLATE" });
}

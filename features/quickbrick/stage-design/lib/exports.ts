import type { StageObject, StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { buildPiece, cutList } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { isZone, MATERIAL_LABEL, OBJECT_KIND_LABEL } from "@/features/quickbrick/shared/lib/stage-core/library";
import { objectSize } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { blobToBase64, getBlob } from "@/features/quickbrick/shared/lib/stage-core/storage";
import type { StageCheck } from "@/features/quickbrick/shared/lib/stage-core/verify";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import { slugify, svgToCanvas } from "@/features/quickbrick/shared/lib/stage-core/raster";

export async function exportStageJson(spec: StageSpec, embedModels: boolean) {
  let out: StageSpec = spec;
  if (embedModels && spec.assets.length) {
    const assets = await Promise.all(
      spec.assets.map(async (a) => {
        const blob = await getBlob(a.blobKey);
        return blob ? { ...a, data: await blobToBase64(blob) } : a;
      }),
    );
    out = { ...spec, assets };
  }
  if (embedModels && spec.screenImage) {
    const blob = await getBlob(spec.screenImage.blobKey);
    if (blob) out = { ...out, screenImage: { ...spec.screenImage, data: await blobToBase64(blob) } };
  }
  download(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }), `${slugify(spec.name, "palco")}.palco.json`);
}

export async function exportPlanPng(svg: SVGSVGElement, spec: StageSpec) {
  const canvas = await svgToCanvas(svg, 3000);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (blob) download(blob, `${slugify(spec.name, "palco")}-planta.png`);
}

/** partes de todas as peças, somadas por peça */
function cutRows(objects: StageObject[]) {
  return objects
    .filter((o) => !isZone(o.kind) && o.kind !== "model")
    .flatMap((o) => cutList(buildPiece(o).parts).map((r) => [o.name, r.name, String(r.qty), ...r.size.map((v) => v.toLocaleString("pt-BR", { useGrouping: false })), MATERIAL_LABEL[r.material]]));
}

const CUT_HEAD = ["Peça", "Parte", "Quantidade", "Comprimento (mm)", "Largura (mm)", "Espessura (mm)", "Material"];

/** ponto e vírgula e BOM: abre certo no Excel em português */
export function exportCutCsv(objects: StageObject[], name: string) {
  // aspas e apóstrofo na frente de =, +, - e @: nome de peça não vira fórmula
  const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const text = [CUT_HEAD, ...cutRows(objects)].map((r) => r.map(cell).join(";")).join("\r\n");
  const label = objects.length === 1 ? `${name}-${objects[0].name}` : name;
  download(new Blob([`\ufeff${text}`], { type: "text/csv;charset=utf-8" }), `${slugify(label, "palco")}-lista-de-corte.csv`);
}

/** a peça em mm, com Z para cima, como os programas de CAD e os fatiadores esperam */
export async function exportPieceStl(o: StageObject) {
  const [{ STLExporter }, { buildObject }] = await Promise.all([import("three/examples/jsm/exporters/STLExporter.js"), import("@/features/quickbrick/shared/lib/stage3d/procedural")]);
  const g = buildObject(o);
  g.scale.setScalar(1000);
  g.rotation.x = Math.PI / 2;
  g.updateMatrixWorld(true);
  const data = new STLExporter().parse(g, { binary: true });
  g.traverse((m) => (m as { geometry?: { dispose(): void } }).geometry?.dispose());
  download(new Blob([data as unknown as BlobPart], { type: "model/stl" }), `${slugify(o.name, "peca")}.stl`);
}

/** planta técnica em PDF: desenho + tabelas de objetos, luzes e verificações */
export async function exportPlanPdf(svg: SVGSVGElement, spec: StageSpec, checks: StageCheck[], view3d: string | null) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(spec.name, 12, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Planta técnica · ${spec.stage.width} × ${spec.stage.depth} mm · revisão ${spec.revision} · ${new Date().toLocaleDateString("pt-BR")} · QuickBrick Studio — StageMap`, 12, 20);
  const canvas = await svgToCanvas(svg, 2400);
  const img = canvas.toDataURL("image/png");
  const maxH = ph - 32;
  const maxW = view3d ? pw * 0.55 : pw - 24;
  const ratio = canvas.width / canvas.height;
  const w = Math.min(maxW, maxH * ratio);
  doc.addImage(img, "PNG", 12, 24, w, w / ratio);
  if (view3d) {
    const x = 12 + w + 6;
    const iw = pw - x - 12;
    doc.addImage(view3d, "PNG", x, 24, iw, iw * 0.62);
    doc.setFontSize(8);
    doc.text("Perspectiva 3D", x, 24 + iw * 0.62 + 4);
  }
  doc.addPage();
  doc.setFontSize(12);
  doc.text("Objetos", 12, 14);
  autoTable(doc, {
    startY: 18,
    head: [["Nome", "Tipo", "L × P × A (mm)", "Posição x, y, z (mm)", "Giro", "Material", "Camada"]],
    body: spec.objects.map((o) => {
      const s = objectSize(o);
      return [
        o.name,
        OBJECT_KIND_LABEL[o.kind],
        `${Math.round(s.w)} × ${Math.round(s.d)} × ${Math.round(s.h)}`,
        `${Math.round(o.x)}, ${Math.round(o.y)}, ${Math.round(o.z)}`,
        `${Math.round(o.rot)}°`,
        MATERIAL_LABEL[o.material],
        spec.layers.find((l) => l.id === o.layerId)?.name ?? "",
      ];
    }),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [30, 41, 59] },
  });
  const afterObjects = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.text("Iluminação", 12, afterObjects);
  autoTable(doc, {
    startY: afterObjects + 4,
    head: [["Luz", "Tipo", "Posição (mm)", "Alvo (mm)", "Cor", "Intensidade", "Abertura"]],
    body: spec.lights.map((l) => [
      l.name,
      l.kind,
      l.kind === "ambient" ? "—" : `${Math.round(l.position.x)}, ${Math.round(l.position.y)}, ${Math.round(l.position.z)}`,
      l.kind === "ambient" || l.kind === "point" ? "—" : `${Math.round(l.target.x)}, ${Math.round(l.target.y)}, ${Math.round(l.target.z)}`,
      l.color,
      String(l.intensity),
      l.kind === "spot" ? `${l.angle}°` : "—",
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [30, 41, 59] },
  });
  if (spec.startPositions.length) {
    const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    doc.text("Posições iniciais", 12, y);
    autoTable(doc, {
      startY: y + 4,
      head: [["Rótulo", "Tipo", "x, y (mm)", "Orientação", "Tamanho"]],
      body: spec.startPositions.map((s) => [s.label, s.kind, `${Math.round(s.x)}, ${Math.round(s.y)}`, `${Math.round(s.angle)}°`, `${s.size} mm`]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [30, 41, 59] },
    });
  }
  if (checks.length) {
    const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    doc.text("Verificações", 12, y);
    autoTable(doc, {
      startY: y + 4,
      head: [["Nível", "Ocorrência", "Detalhe"]],
      body: checks.map((c) => [c.level === "error" ? "Erro" : c.level === "warn" ? "Atenção" : "Info", c.title, c.detail]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [30, 41, 59] },
    });
  }
  const cuts = cutRows(spec.objects);
  if (cuts.length) {
    doc.addPage();
    doc.setFontSize(12);
    doc.text("Lista de corte", 12, 14);
    autoTable(doc, { startY: 18, head: [CUT_HEAD], body: cuts, styles: { fontSize: 8 }, headStyles: { fillColor: [30, 41, 59] } });
  }
  if (spec.notes.trim()) {
    doc.addPage();
    doc.setFontSize(12);
    doc.text("Observações", 12, 14);
    doc.setFontSize(9);
    doc.text(doc.splitTextToSize(spec.notes, pw - 24), 12, 22);
  }
  doc.save(`${slugify(spec.name, "palco")}-planta-tecnica.pdf`);
}

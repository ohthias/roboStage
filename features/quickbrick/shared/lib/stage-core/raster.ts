/** rasterização de SVG (planta 2D) para canvas/PNG — usada em exportações, miniaturas e na textura do piso 3D */

export function serializeSvg(svg: SVGSVGElement, widthPx: number, heightPx: number): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll(".no-export").forEach((n) => n.remove());
  clone.querySelectorAll("rect,circle,path,polygon,text,ellipse").forEach((n) => {
    const el = n as SVGElement;
    if (!el.hasAttribute("fill") && !el.closest("[fill]")) el.setAttribute("fill", "none");
  });
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(widthPx));
  clone.setAttribute("height", String(heightPx));
  clone.setAttribute("font-family", "system-ui, -apple-system, Segoe UI, sans-serif");
  clone.removeAttribute("class");
  clone.removeAttribute("style");
  return new XMLSerializer().serializeToString(clone);
}

/** desenha o SVG num canvas; `maxPx` limita o maior lado */
export async function svgToCanvas(svg: SVGSVGElement, maxPx = 2048, background: string | null = "#ffffff"): Promise<HTMLCanvasElement> {
  const vb = svg.viewBox.baseVal;
  const ratio = vb.width / Math.max(1, vb.height);
  const w = Math.round(ratio >= 1 ? maxPx : maxPx * ratio);
  const h = Math.round(ratio >= 1 ? maxPx / ratio : maxPx);
  const xml = serializeSvg(svg, w, h);
  const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("falha ao renderizar SVG"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function svgToPngDataUrl(svg: SVGSVGElement, maxPx = 1600) {
  return (await svgToCanvas(svg, maxPx)).toDataURL("image/png");
}

export function dataUrlToBlob(url: string): Blob {
  const [head, b64] = url.split(",");
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? "image/png";
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return new Blob([out], { type: mime });
}

export const slugify = (s: string, fallback = "projeto") =>
  s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || fallback;

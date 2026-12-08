/**
 * Exportação de um <svg> da tela como PNG. As cores do tema usam variáveis
 * CSS (`var(--color-…)`), que não existem quando o SVG vira imagem: antes de
 * rasterizar, cada `var()` é trocado pelo valor calculado no documento.
 */
import { svgToCanvas } from "./stage-core/raster";

const VAR_RE = /var\((--[A-Za-z0-9_-]+)\)/g;

function resolveVars(value: string, styles: CSSStyleDeclaration) {
  return value.replace(VAR_RE, (_, name: string) => styles.getPropertyValue(name).trim() || "#000");
}

/** Cópia do SVG com as variáveis CSS resolvidas e, se pedido, outro viewBox. */
export function cloneWithResolvedColors(svg: SVGSVGElement, viewBox?: string): SVGSVGElement {
  const styles = getComputedStyle(svg);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const all = [clone, ...Array.from(clone.querySelectorAll<SVGElement>("*"))];
  for (const el of all) {
    for (const attr of Array.from(el.attributes)) {
      if (attr.value.includes("var(")) el.setAttribute(attr.name, resolveVars(attr.value, styles));
    }
    const style = el.getAttribute("style");
    if (style?.includes("var(")) el.setAttribute("style", resolveVars(style, styles));
    // interações e cursores não interessam na imagem
    el.removeAttribute("data-el");
  }
  if (viewBox) clone.setAttribute("viewBox", viewBox);
  return clone;
}

export async function svgToPngBlob(svg: SVGSVGElement, opts: { viewBox?: string; maxPx?: number; background?: string | null } = {}): Promise<Blob> {
  const clone = cloneWithResolvedColors(svg, opts.viewBox);
  const bg = opts.background === undefined ? getComputedStyle(svg).getPropertyValue("--color-base-100").trim() || "#ffffff" : opts.background;
  const canvas = await svgToCanvas(clone, opts.maxPx ?? 2000, bg);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("falha ao gerar PNG"))), "image/png"));
}

export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Lê um arquivo de texto escolhido pelo usuário, com limite de tamanho. */
export function readTextFile(file: File, maxBytes: number): Promise<string> {
  if (file.size > maxBytes) return Promise.reject(new Error(`Arquivo grande demais (máximo de ${Math.round(maxBytes / 1024)} KB).`));
  return file.text();
}

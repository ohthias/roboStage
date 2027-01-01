/** Texto e número para dentro de um SVG montado como string. */
const MAP: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export const esc = (v: unknown) =>
  String(v ?? "")
    // Caracteres de controle quebram o arquivo .svg.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/[&<>"']/g, (c) => MAP[c]);

export const n = (v: number) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : 0);

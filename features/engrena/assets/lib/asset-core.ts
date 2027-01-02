/**
 * Acervo (navegador e servidor): categorias, limites e reconhecimento do tipo.
 */

export const ASSET_CATEGORIES = ["imagem", "video", "pdf", "codigo", "modelagem", "studio", "dados", "documento", "outro"] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<AssetCategory, string> = {
  imagem: "Imagens",
  video: "Vídeos",
  pdf: "PDFs",
  codigo: "Programação",
  modelagem: "Construção e modelagem",
  studio: "Studio 2.0",
  dados: "Dados (CSV, JSON…)",
  documento: "Documentos",
  outro: "Outros",
};

/** Limite por arquivo enviado ao Acervo. */
export const ASSET_MAX_BYTES = 80 * 1024 * 1024;

const BY_EXT: Record<string, AssetCategory> = {
  png: "imagem", jpg: "imagem", jpeg: "imagem", gif: "imagem", webp: "imagem", svg: "imagem", heic: "imagem",
  mp4: "video", mov: "video", webm: "video", m4v: "video",
  pdf: "pdf",
  py: "codigo", js: "codigo", ts: "codigo", java: "codigo", c: "codigo", cpp: "codigo", h: "codigo", ino: "codigo", llsp3: "codigo", lms: "codigo", ev3: "codigo", kt: "codigo", zip: "codigo",
  stl: "modelagem", step: "modelagem", stp: "modelagem", f3d: "modelagem", obj: "modelagem", ldr: "modelagem", mpd: "modelagem", lxf: "modelagem",
  io: "studio",
  csv: "dados", json: "dados", tsv: "dados", xlsx: "dados", xls: "dados", txt: "dados",
  docx: "documento", doc: "documento", pptx: "documento", odt: "documento", md: "documento",
};

export function extensionOf(fileName: string) {
  const m = /\.([a-z0-9]{1,8})$/i.exec(fileName);
  return m ? m[1].toLowerCase() : "";
}

export function categoryFor(fileName: string, contentType = ""): AssetCategory {
  const byExt = BY_EXT[extensionOf(fileName)];
  if (byExt) return byExt;
  if (contentType.startsWith("image/")) return "imagem";
  if (contentType.startsWith("video/")) return "video";
  if (contentType === "application/pdf") return "pdf";
  return "outro";
}

/** Como pré-visualizar no navegador. */
export function previewKind(contentType: string, fileName: string): "image" | "video" | "pdf" | null {
  const cat = categoryFor(fileName, contentType);
  if (cat === "imagem" && extensionOf(fileName) !== "heic") return "image";
  if (cat === "video") return "video";
  if (cat === "pdf") return "pdf";
  return null;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

/** Origem de um item do Acervo: enviado ao Acervo ou já guardado por outra ferramenta. */
export type AssetSource = "acervo" | "quickbrick-photo" | "studio";

export type AssetItem = {
  source: AssetSource;
  id: string;
  name: string;
  fileName: string;
  contentType: string;
  size: number;
  category: AssetCategory;
  season: string | null;
  description: string | null;
  createdAt: string;
  createdBy: string | null;
  /** Recursos que usam o arquivo (ferramenta de origem, projetos e conexões da Trama). */
  usedIn: Array<{ kind: string; id: string; title: string; href: string }>;
};

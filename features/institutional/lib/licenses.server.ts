import "server-only";
import fs from "fs";
import path from "path";
import {
  DEPENDENCY_DESCRIPTIONS,
  VISUAL_DESCRIPTIONS,
  parseLicensesMarkdown,
  type Dependency,
  type LicenseGroup,
  type LicensesDocument,
  type VisualAsset,
} from "./licenses";

export const LICENSES_FILE = path.join(".github", "LICENSES.md");
export const LICENSES_SOURCE_URL = "https://github.com/ohthias/roboStage/blob/main/.github/LICENSES.md";

export type DependencyCard = Dependency & {
  description: string;
  /** Repositório (do package.json do pacote instalado) ou a página no npm. */
  repository: string;
};

export type LicensesPageData = Omit<LicensesDocument, "groups" | "visualAssets"> & {
  groups: (Omit<LicenseGroup, "dependencies"> & { dependencies: DependencyCard[] })[];
  visualAssets: (VisualAsset & { description: string })[];
  /** Texto integral do LICENSES.md, para a seção "Documento completo". */
  markdown: string;
};

/** "git+https://github.com/a/b.git", "github:a/b", "git@github.com:a/b.git" → https://github.com/a/b */
export function normalizeRepository(repo: unknown): string | null {
  const raw = typeof repo === "string" ? repo : typeof repo === "object" && repo && "url" in repo ? String((repo as { url: unknown }).url) : "";
  if (!raw) return null;
  let url = raw.trim();
  if (/^github:/.test(url)) url = `https://github.com/${url.slice(7)}`;
  else if (/^[\w.-]+\/[\w.-]+$/.test(url)) url = `https://github.com/${url}`;
  url = url
    .replace(/^git\+/, "")
    .replace(/^git@github\.com:/, "https://github.com/")
    .replace(/^git:\/\//, "https://")
    .replace(/^ssh:\/\/git@/, "https://")
    .replace(/\.git(#.*)?$/, "")
    .replace(/#.*$/, "");
  return /^https?:\/\//.test(url) ? url : null;
}

/** package.json do pacote instalado (lido no build; a página é estática). */
function installedPackage(name: string): { description?: string; repository?: unknown } | null {
  try {
    const file = path.join(process.cwd(), "node_modules", ...name.split("/"), "package.json");
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function enrich(dep: Dependency): DependencyCard {
  const pkg = installedPackage(dep.name);
  return {
    ...dep,
    description:
      DEPENDENCY_DESCRIPTIONS[dep.name] ||
      (typeof pkg?.description === "string" ? pkg.description : "") ||
      (dep.dev ? "Ferramenta de desenvolvimento." : "Dependência do RoboStage."),
    repository: normalizeRepository(pkg?.repository) ?? `https://www.npmjs.com/package/${dep.name}`,
  };
}

/**
 * Lê o .github/LICENSES.md (fonte única) e completa cada pacote com uma frase
 * em português e o link do repositório. Sem o arquivo, devolve listas vazias
 * e a página mostra o aviso, em vez de quebrar o build.
 */
export function getLicensesPageData(): LicensesPageData {
  let markdown = "";
  try {
    markdown = fs.readFileSync(path.join(process.cwd(), LICENSES_FILE), "utf8");
  } catch {
    markdown = "";
  }
  const doc = parseLicensesMarkdown(markdown);
  return {
    ...doc,
    markdown,
    groups: doc.groups.map((g) => ({ ...g, dependencies: g.dependencies.map(enrich) })),
    visualAssets: doc.visualAssets.map((a) => ({
      ...a,
      description: VISUAL_DESCRIPTIONS.find((d) => d.match.test(a.title))?.text ?? a.summary,
    })),
  };
}

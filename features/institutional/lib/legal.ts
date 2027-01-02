import fs from "fs/promises";
import path from "path";

const legalPath = path.join(process.cwd(), "content", "legal");

export async function getLegalDocument(slug: string) {
  const file = path.join(legalPath, `${slug}.md`);

  try {
    const content = await fs.readFile(file, "utf-8");

    return {
      slug,
      content,
    };
  } catch {
    return null;
  }
}

export async function getAllLegalDocuments() {
  const files = await fs.readdir(legalPath);

  return files
    .filter((file) => file.endsWith(".md"))
    .map((file) => ({
      slug: file.replace(".md", ""),
    }))
    .sort((a, b) => legalRank(a.slug) - legalRank(b.slug) || a.slug.localeCompare(b.slug));
}

/** Termos, depois Privacidade, depois Cookies; outros documentos no fim, em ordem alfabética. */
const LEGAL_ORDER = ["terms", "privacy", "cookies", "seguranca", "diretrizes", "acessibilidade", "protecao-infantojuvenil"];

function legalRank(slug: string) {
  const i = LEGAL_ORDER.indexOf(slug);
  return i === -1 ? LEGAL_ORDER.length : i;
}
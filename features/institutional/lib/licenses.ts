/* ------------------------------------------------------------------ */
/*  Licenças de terceiros — leitura do .github/LICENSES.md             */
/*                                                                     */
/*  O LICENSES.md é a fonte única: a página /licences mostra o que     */
/*  está nele (licenças, pacotes, autores, recursos visuais, trechos   */
/*  de código e data da revisão). Antes a página tinha uma lista       */
/*  própria em TypeScript, que ficou para trás do arquivo (faltavam    */
/*  13 dependências diretas e a revisão marcava setembro).             */
/*                                                                     */
/*  Este arquivo só interpreta o texto (sem fs): dá para testar e      */
/*  usar em qualquer lugar. A leitura do disco fica em                 */
/*  licenses.server.ts.                                                */
/* ------------------------------------------------------------------ */

export type LicenseId = "MIT" | "ISC" | "Apache-2.0" | "MPL-2.0" | "BSD-2-Clause" | "BSD-3-Clause" | "Outra";

export type Dependency = {
  name: string;
  author: string;
  license: LicenseId;
  /** Dependência de desenvolvimento (não vai, por si só, para o navegador). */
  dev: boolean;
  /** Observação entre parênteses no LICENSES.md, ex.: "used by the test suite". */
  note?: string;
};

export type LicenseGroup = {
  /** Título como está no LICENSES.md ("MIT License", "Apache License, Version 2.0"). */
  title: string;
  license: LicenseId;
  /** Texto oficial da licença. */
  licenseUrl: string;
  dependencies: Dependency[];
};

export type VisualAsset = {
  /** Título da seção no LICENSES.md ("Flaticon UIcons"). */
  title: string;
  /** Atribuição recomendada (linha em negrito), ex.: "Uicons by Flaticon". */
  attribution?: string;
  /** Primeiro parágrafo da seção, em inglês, como no arquivo. */
  summary: string;
  /** Endereços citados na seção, na ordem (site oficial primeiro). */
  links: string[];
};

export type CodeSnippet = { name: string; text: string };

export type LicensesDocument = {
  groups: LicenseGroup[];
  visualAssets: VisualAsset[];
  snippets: CodeSnippet[];
  /** "December 2026" → { month: 12, year: 2026 }. */
  reviewed: { month: number; year: number } | null;
};

/** Seções de licença de software e o texto oficial de cada uma. */
const LICENSE_SECTIONS: { match: RegExp; id: LicenseId; url: string }[] = [
  { match: /^MIT License$/i, id: "MIT", url: "https://opensource.org/license/mit" },
  { match: /^GSAP Standard License$/i, id: "Outra", url: "https://gsap.com/community/standard-license/" },
  { match: /^ISC License$/i, id: "ISC", url: "https://opensource.org/license/isc-license-txt" },
  { match: /^Apache License/i, id: "Apache-2.0", url: "https://www.apache.org/licenses/LICENSE-2.0" },
  { match: /^Mozilla Public License/i, id: "MPL-2.0", url: "https://www.mozilla.org/en-US/MPL/2.0/" },
  { match: /^BSD-2-Clause License$/i, id: "BSD-2-Clause", url: "https://opensource.org/license/bsd-2-clause" },
  { match: /^BSD-3-Clause License$/i, id: "BSD-3-Clause", url: "https://opensource.org/license/bsd-3-clause" },
];

/** Seções que não são licença de pacote nem recurso visual. */
const SKIP_SECTIONS = [/License Text$/i, /^Other Development Tools$/i, /^Third-Party License References$/i, /^Important Notice$/i];

const VISUAL_SECTIONS = [/UIcons/i, /Illustrations/i, /Visual Assets/i];

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

const BULLET = /^- `([^`]+)`\s*[—–-]\s*(.+)$/;
const URL_LINE = /^https?:\/\/\S+$/;

function splitSections(markdown: string) {
  const sections: { title: string; body: string[] }[] = [];
  for (const raw of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const h2 = /^## (.+)$/.exec(line);
    if (h2) sections.push({ title: h2[1].trim(), body: [] });
    else sections.at(-1)?.body.push(line);
  }
  return sections;
}

function parseDependency(line: string, license: LicenseId, devContext: boolean): Dependency | null {
  const m = BULLET.exec(line.trim());
  if (!m) return null;
  let author = m[2].trim();
  let note: string | undefined;
  const paren = /\s*\(([^)]*)\)\s*$/.exec(author);
  if (paren) {
    note = paren[1].trim();
    author = author.slice(0, paren.index).trim();
  }
  const dev = devContext || /development dependency/i.test(note ?? "");
  return { name: m[1], author, license, dev, ...(note ? { note } : {}) };
}

function firstParagraph(lines: string[]) {
  const out: string[] = [];
  for (const line of lines) {
    if (!line.trim()) {
      if (out.length) break;
      continue;
    }
    if (line.startsWith("#") || line.startsWith("- ") || line.startsWith("---")) {
      if (out.length) break;
      continue;
    }
    out.push(line.trim());
  }
  return out.join(" ");
}

/** Interpreta o LICENSES.md. Seções desconhecidas são ignoradas, nunca quebram a página. */
export function parseLicensesMarkdown(markdown: string): LicensesDocument {
  const groups: LicenseGroup[] = [];
  const visualAssets: VisualAsset[] = [];
  const snippets: CodeSnippet[] = [];

  for (const { title, body } of splitSections(markdown)) {
    if (SKIP_SECTIONS.some((re) => re.test(title))) continue;

    const kind = LICENSE_SECTIONS.find((s) => s.match.test(title));
    if (kind) {
      // Sem "### Application/Development dependencies", vale o parágrafo de abertura
      // ("The following development dependency is…").
      let dev = /development dependenc/i.test(firstParagraph(body));
      const dependencies: Dependency[] = [];
      for (const line of body) {
        const h3 = /^### (.+)$/.exec(line);
        if (h3) {
          dev = /development/i.test(h3[1]);
          continue;
        }
        const dep = parseDependency(line, kind.id, dev);
        if (dep) dependencies.push(dep);
      }
      if (dependencies.length) groups.push({ title, license: kind.id, licenseUrl: kind.url, dependencies });
      continue;
    }

    if (/^Code Snippets$/i.test(title)) {
      for (const line of body) {
        const m = /^- \*\*([^*]+)\*\*\s*(.*)$/.exec(line.trim());
        if (m) snippets.push({ name: m[1].trim(), text: m[2].replace(/^[—–-]\s*/, "").trim() });
      }
      continue;
    }

    if (VISUAL_SECTIONS.some((re) => re.test(title))) {
      const attribution = body.map((l) => /^\*\*([^*]+)\*\*$/.exec(l.trim())?.[1]).find(Boolean);
      const links = body.map((l) => l.trim()).filter((l) => URL_LINE.test(l));
      visualAssets.push({ title, summary: firstParagraph(body), links, ...(attribution ? { attribution } : {}) });
    }
  }

  const rev = /Last reviewed:\s*([A-Za-z]+)\s+(\d{4})/i.exec(markdown);
  const month = rev ? MONTHS[rev[1].toLowerCase()] : undefined;
  const reviewed = rev && month ? { month, year: Number(rev[2]) } : null;

  return { groups, visualAssets, snippets, reviewed };
}

/** Todas as dependências citadas nos grupos de licença. */
export function allDependencies(doc: LicensesDocument) {
  return doc.groups.flatMap((g) => g.dependencies);
}

const MONTHS_PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function formatReviewed(reviewed: LicensesDocument["reviewed"]) {
  return reviewed ? `${MONTHS_PT[reviewed.month - 1]} de ${reviewed.year}` : null;
}

/** Nome curto do grupo para a página (o título do arquivo fica em inglês). */
export const LICENSE_LABEL: Record<LicenseId, string> = {
  MIT: "Licença MIT",
  ISC: "Licença ISC",
  "Apache-2.0": "Apache 2.0",
  "MPL-2.0": "Mozilla Public License 2.0",
  "BSD-2-Clause": "BSD 2-Clause",
  "BSD-3-Clause": "BSD 3-Clause",
  Outra: "Outras",
};

/* ------------------------------------------------------------------ */
/*  Textos em português (complemento opcional)                         */
/*  O LICENSES.md diz QUAIS pacotes e licenças; aqui fica só uma       */
/*  frase em português para o card. Pacote novo no arquivo sem frase   */
/*  aqui usa a descrição do próprio package.json.                      */
/* ------------------------------------------------------------------ */

export const DEPENDENCY_DESCRIPTIONS: Record<string, string> = {
  "@clerk/localizations": "Traduções das telas de login, cadastro e conta do Clerk.",
  "@clerk/nextjs": "Autenticação, sessões e organizações (equipes) no Next.js.",
  "@electric-sql/pglite": "Postgres em WebAssembly usado pela suíte de testes.",
  "@flaticon/flaticon-uicons": "Ícones UIcons usados em partes da interface.",
  "@gsap/react": "Liga o GSAP ao ciclo de vida dos componentes React.",
  gsap: "Animação ligada à rolagem nas páginas institucionais (a pista).",
  "@heroicons/react": "Ícones SVG desenvolvidos pela equipe Tailwind Labs.",
  "@lexical/code": "Blocos de código no editor do Engrena.",
  "@lexical/link": "Links no editor do Engrena.",
  "@lexical/list": "Listas no editor do Engrena.",
  "@lexical/markdown": "Atalhos e importação/exportação em Markdown no editor.",
  "@lexical/react": "Integração do editor Lexical com o React.",
  "@lexical/rich-text": "Títulos, citações e texto rico no editor.",
  "@lexical/selection": "Seleção e formatação de texto no editor.",
  "@lexical/table": "Tabelas no editor do Engrena.",
  "@lexical/utils": "Utilitários do editor Lexical.",
  "@lucide/lab": "Coleção experimental de ícones utilizada na interface.",
  "@neondatabase/serverless": "Conexão com o banco Postgres (Neon) pelo servidor.",
  "@react-three/drei": "Câmeras, controles e auxiliares 3D do Simulador de engrenagens.",
  "@react-three/fiber": "three.js em componentes React, no Simulador de engrenagens.",
  "@tailwindcss/postcss": "Integração do Tailwind CSS com o PostCSS no build.",
  "@tailwindcss/typography": "Plugin de tipografia para Tailwind CSS utilizado na renderização de conteúdo.",
  "@types/file-saver": "Tipos TypeScript do file-saver.",
  "@types/node": "Tipos TypeScript do Node.js.",
  "@types/react": "Tipos TypeScript do React.",
  "@types/react-dom": "Tipos TypeScript do React DOM.",
  "@types/three": "Tipos TypeScript do three.js.",
  "@types/uuid": "Tipos TypeScript do uuid.",
  "@vercel/analytics": "Integração de métricas e análises de utilização da aplicação.",
  "@vercel/speed-insights": "Ferramenta de monitoramento de performance da aplicação.",
  "@zip.js/zip.js": "Abre arquivos do BrickLink Studio (.io) no caderno do QuickBrick.",
  animejs: "Biblioteca de animação declarada no projeto (sem uso direto no código atual).",
  aws4fetch: "Assinatura de requisições para o armazenamento de arquivos (R2).",
  daisyui: "Componentes e temas de base sobre o Tailwind CSS.",
  dotenv: "Carrega variáveis de ambiente em scripts e no Drizzle Kit.",
  "drizzle-kit": "Geração e aplicação das migrações do banco.",
  "drizzle-orm": "Consultas tipadas ao banco de dados.",
  "emojibase-data": "Catálogo de emojis do seletor do editor.",
  eslint: "Análise estática do código.",
  "eslint-config-next": "Regras de ESLint recomendadas para o Next.js.",
  "file-saver": "Biblioteca utilizada para salvar arquivos no navegador.",
  "framer-motion": "Biblioteca de animações e interações para interfaces React.",
  "html2canvas-pro": "Biblioteca utilizada para renderização de elementos HTML em canvas.",
  jspdf: "Biblioteca utilizada para geração de documentos PDF no navegador.",
  "jspdf-autotable": "Plugin para criação de tabelas em documentos PDF gerados pelo jsPDF.",
  jszip: "Biblioteca utilizada para criação e manipulação de arquivos ZIP.",
  katex: "Renderização de equações LaTeX no editor.",
  knip: "Encontra arquivos, exports e dependências sem uso.",
  lenis: "Rolagem suave declarada no projeto (sem uso direto no código atual).",
  lexical: "Núcleo do editor de texto do Stagebook.",
  "lucide-react": "Biblioteca de ícones utilizada em componentes da interface.",
  "maplibre-gl": "Mapa interativo do radar de eventos do QuickScout.",
  nanoid: "Gerador de identificadores únicos compactos.",
  next: "Framework React utilizado como base para a aplicação RoboStage.",
  "next-mdx-remote": "Biblioteca utilizada para renderização de conteúdo MDX no Next.js.",
  postcss: "Ferramenta utilizada no processamento e transformação de CSS.",
  react: "Biblioteca principal utilizada para construção da interface do RoboStage.",
  "react-dom": "Integração do React com o DOM do navegador.",
  "react-markdown": "Renderização de conteúdo Markdown como componentes React.",
  recharts: "Biblioteca de visualização de dados e gráficos para React.",
  "remark-gfm": "Suporte à sintaxe GitHub Flavored Markdown.",
  roughjs: "Traço de esboço à mão nos diagramas do ThinkLab.",
  sharp: "Otimização de imagens do next/image no servidor.",
  svix: "Verificação das assinaturas dos webhooks do Clerk.",
  "tailwind-merge": "Junta classes do Tailwind sem conflitos.",
  tailwindcss: "Framework de CSS utilitário usado em toda a interface.",
  three: "Motor 3D do Design de palcos e do Criador de cenas.",
  typescript: "Linguagem e verificação de tipos do projeto.",
  uuid: "Geração de identificadores UUID.",
  vitest: "Executor da suíte de testes.",
  zod: "Validação de dados importados e de entrada.",
};

/** Resumo em português dos recursos visuais (o arquivo está em inglês). */
export const VISUAL_DESCRIPTIONS: { match: RegExp; text: string }[] = [
  {
    match: /UIcons/i,
    text: "Ícones UIcons usados em partes da interface. O pacote não é MIT: o uso segue a licença da Flaticon e os Termos de Uso da Freepik, com a atribuição recomendada.",
  },
  {
    match: /Storyset/i,
    text: "Ilustrações usadas na interface e nos materiais do RoboStage, conforme a licença e os Termos de Uso da Storyset / Freepik. Usar as ilustrações não transfere a propriedade delas ao RoboStage.",
  },
  {
    match: /LDraw/i,
    text: "Formas das peças LEGO no Criador de Robôs, derivadas da biblioteca de peças da LDraw.org (CC BY 2.0), convertidas para milímetros e compactadas pelo RoboStage. LEGO® é marca do LEGO Group, que não patrocina nem apoia este site.",
  },
  {
    match: /Magnific/i,
    text: "Ferramenta de terceiros usada para gerar, aprimorar e processar algumas ilustrações. O uso do Magnific não transfere, por si só, a propriedade de todo resultado: os direitos de cada recurso dependem dos termos do Magnific, do material de origem e de direitos de terceiros.",
  },
];

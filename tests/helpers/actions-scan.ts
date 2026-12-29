// Varredura das Server Actions pela árvore de sintaxe. Toda função exportada de
// um arquivo "use server" é um endereço público: esta varredura diz quais não
// chamam nenhuma conferência de acesso.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

export function* sources(dir: string): Generator<string> {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* sources(p);
    else if (/\.tsx?$/.test(e.name)) yield p;
  }
}

/** Funções que conferem quem está pedindo (e recusam quem não pode). */
const GUARDS = new Set([
  "requireAuthenticatedUser",
  // Só exige login: direitos da pessoa, que valem mesmo com a conta suspensa.
  "requireSignedInUser",
  "resolveStagebookScope",
  "resolveToolScope",
  "requireStagebookAccess",
  "requireTeamAccess",
  "requireModerator",
  "requireAccountCapability",
  "managerScope",
  "requireUser",
]);

type Fn = { calls: Set<string>; exported: boolean };
type Module = { file: string; server: boolean; fns: Map<string, Fn>; imports: Map<string, { file: string; name: string }> };

const isServer = (st: ts.Statement | undefined) =>
  !!st && ts.isExpressionStatement(st) && ts.isStringLiteral(st.expression) && st.expression.text === "use server";

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? spec.slice(2) : spec.startsWith(".") ? path.join(path.dirname(from), spec) : null;
  if (!base) return null;
  return [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")].find((f) => existsSync(f)) ?? null;
}

/** Nomes CHAMADOS no corpo: comentário, texto ou import sem uso não contam. */
function callsIn(node: ts.Node): Set<string> {
  const out = new Set<string>();
  const visit = (n: ts.Node) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) out.add(n.expression.text);
    // runAction(listar): a função vai como argumento, sem parênteses.
    if (ts.isCallExpression(n)) for (const a of n.arguments) if (ts.isIdentifier(a)) out.add(a.text);
    ts.forEachChild(n, visit);
  };
  visit(node);
  return out;
}

export function parseModule(file: string, text = readFileSync(file, "utf8")): Module {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const mod: Module = { file, server: isServer(sf.statements[0]), fns: new Map(), imports: new Map() };
  for (const st of sf.statements) {
    const exported = ts.canHaveModifiers(st) && !!ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (ts.isFunctionDeclaration(st)) mod.fns.set(st.name?.text ?? "default", { calls: callsIn(st), exported });
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) if (d.initializer) mod.fns.set(d.name.getText(), { calls: callsIn(d.initializer), exported });
    }
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && st.importClause?.namedBindings && ts.isNamedImports(st.importClause.namedBindings)) {
      const target = resolveImport(file, st.moduleSpecifier.text);
      if (target) for (const el of st.importClause.namedBindings.elements) mod.imports.set(el.name.text, { file: target, name: (el.propertyName ?? el.name).text });
    }
    // `export { a } from "./b"` também publica a ação.
    if (ts.isExportDeclaration(st) && !st.isTypeOnly && st.exportClause && ts.isNamedExports(st.exportClause)) {
      const target = st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier) ? resolveImport(file, st.moduleSpecifier.text) : null;
      for (const el of st.exportClause.elements) {
        if (el.isTypeOnly) continue;
        const source = (el.propertyName ?? el.name).text;
        if (target) mod.imports.set(source, { file: target, name: source });
        mod.fns.set(el.name.text, { calls: new Set([source]), exported: true });
      }
    }
  }
  return mod;
}

const cache = new Map<string, Module>();
const load = (file: string) => {
  if (!cache.has(file)) cache.set(file, parseModule(file));
  return cache.get(file)!;
};

/** A função chega a uma conferência, direto ou pelas funções que chama (até 4 arquivos adiante)? */
function guarded(mod: Module, name: string, depth = 0, seen = new Set<string>()): boolean {
  const key = `${mod.file}:${name}`;
  if (seen.has(key) || depth > 6) return false;
  seen.add(key);
  for (const c of mod.fns.get(name)?.calls ?? []) {
    if (GUARDS.has(c)) return true;
    if (c !== name && mod.fns.has(c) && guarded(mod, c, depth + 1, seen)) return true;
    const from = mod.imports.get(c);
    if (from && guarded(load(from.file), from.name, depth + 1, seen)) return true;
  }
  return false;
}

/** `arquivo:função` das ações exportadas que não conferem acesso. */
export const unguarded = (mod: Module) =>
  mod.server ? [...mod.fns].filter(([name, fn]) => fn.exported && !guarded(mod, name)).map(([name]) => `${mod.file}:${name}`) : [];

/** Ações escritas dentro de componentes (`"use server"` no corpo da função) escapam da varredura por arquivo. */
export function inlineActions(file: string): string[] {
  const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isBlock(n) && isServer(n.statements[0])) out.push(`${file}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

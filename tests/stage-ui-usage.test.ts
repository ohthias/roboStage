import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/** Componentes do daisyUI que têm equivalente na Stage UI ou em `components/kit`. */
const RAW = /^(btn|input|select|textarea|badge|alert|modal|modal-box|tabs|tab|card|join|checkbox|toggle|radio|range|loading|stats?|fieldset|kbd|link|link-hover|link-primary)$/;
const RAW_VARIANT = /^(btn|input|textarea|badge|alert|tabs|card|checkbox|toggle|loading)-(xs|sm|md|lg|primary|secondary|accent|neutral|info|success|warning|error|ghost|outline|soft|bordered|square|circle|active|box|body|title|spinner)$/;

const files = execSync("git ls-files -co --exclude-standard app features components", { encoding: "utf8" })
  .split("\n")
  .filter((f) => /\.tsx?$/.test(f) && !f.startsWith("components/kit/") && existsSync(f));

/** Textos dentro de `className` (inclusive em `cn(...)` e condições), sem as comparações. */
function classTexts(node: ts.Node, out: string[]) {
  if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) out.push(node.text);
  if (ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse].forEach((n) => classTexts(n, out));
  if (ts.isBinaryExpression(node) && node.operatorToken.kind !== ts.SyntaxKind.PlusToken) return classTexts(node.right, out);
  // toolButton({...}) e parecidos recebem opções, não classes.
  if (ts.isObjectLiteralExpression(node) || ts.isElementAccessExpression(node)) return;
  ts.forEachChild(node, (n) => classTexts(n, out));
}

describe("uso da Stage UI", () => {
  it("não usa classes cruas do daisyUI no lugar dos componentes", () => {
    const found: string[] = [];
    for (const file of files) {
      const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const report = (node: ts.Node, name: string) =>
        found.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${name}`);
      const visit = (node: ts.Node) => {
        if (ts.isJsxAttribute(node) && /className$/i.test(node.name.getText()) && node.initializer) {
          const texts: string[] = [];
          classTexts(node.initializer, texts);
          const raw = texts.flatMap((t) => t.split(/\s+/)).find((c) => RAW.test(c));
          if (raw) report(node, raw);
        } else if (ts.isStringLiteralLike(node)) {
          // Constantes: "badge-info", "btn btn-sm"…
          const raw = node.text.split(/\s+/).find((c) => RAW_VARIANT.test(c));
          if (raw) report(node, raw);
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
    expect(found).toEqual([]);
  });

  it("não volta a ter uma cópia local da biblioteca", () => {
    expect(existsSync("components/stage")).toBe(false);
  });
});

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

function componentFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? componentFiles(join(dir, entry.name)) : entry.name.endsWith(".tsx") ? [join(dir, entry.name)] : []);
}

describe("website textarea sizing", () => {
  it("gives every textarea an initial height of 5–15 rows", () => {
    const failures: string[] = [];
    for (const file of componentFiles("app")) {
      const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const visit = (node: ts.Node) => {
        if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText(source) === "textarea") {
          const rows = node.attributes.properties.find(attribute => ts.isJsxAttribute(attribute) && attribute.name.getText(source) === "rows");
          if (!rows || !ts.isJsxAttribute(rows) || !rows.initializer || !ts.isJsxExpression(rows.initializer) || !rows.initializer.expression || !ts.isNumericLiteral(rows.initializer.expression) || Number(rows.initializer.expression.text) < 5 || Number(rows.initializer.expression.text) > 15) failures.push(file);
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
    expect(failures).toEqual([]);
  });
  it("keeps resizing within the global five-to-fifteen-line bounds", () => {
    const css = readFileSync("app/styles/typography.css", "utf8");
    expect(css).toContain("min-height: calc(5lh + 2em)");
    expect(css).toContain("max-height: calc(15lh + 2em)");
  });
});

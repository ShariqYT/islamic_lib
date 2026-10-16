import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

function components(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? components(join(dir, entry.name)) : entry.name.endsWith(".tsx") ? [join(dir, entry.name)] : []);
}
describe("site-wide Radix control conventions", () => {
  it("does not regress to native special controls or hand-written ARIA widget roles", () => {
    const violations: string[] = [];
    for (const file of components("app")) {
      const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      function visit(node: ts.Node) {
        if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
          const tag = node.tagName.getText(source);
          if (["details", "summary", "select", "dialog"].includes(tag)) violations.push(`${file}: ${tag}`);
          for (const attribute of node.attributes.properties) {
            if (!ts.isJsxAttribute(attribute) || !attribute.initializer || !ts.isStringLiteral(attribute.initializer)) continue;
            const name = attribute.name.getText(source), value = attribute.initializer.text;
            if (tag === "input" && name === "type" && ["checkbox", "radio", "range"].includes(value)) violations.push(`${file}: input ${value}`);
            if (/^[a-z]/.test(tag) && name === "role" && ["switch", "checkbox", "radio", "radiogroup", "tab", "tablist", "dialog"].includes(value)) violations.push(`${file}: role ${value}`);
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
    expect(violations).toEqual([]);
  });
  it("retains native date, file and text inputs rather than inventing Radix equivalents", () => {
    expect(readFileSync("app/ui/file-dropzone.tsx", "utf8")).toContain('type="file"');
    expect(readFileSync("app/[lang]/search/page.tsx", "utf8")).toContain('type="date"');
  });
});

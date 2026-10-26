import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

type AstNode = {
  type?: string;
  name?: string | AstNode;
  object?: AstNode;
  property?: AstNode;
  attributes?: AstNode[];
  value?: AstNode | string | null;
  [key: string]: unknown;
};

const babelParser = createRequire(import.meta.url)("next/dist/compiled/babel/parser") as {
  parse(source: string, options: { sourceType: "module"; plugins: ["typescript", "jsx"] }): AstNode;
};

function jsxName(node: AstNode | undefined): string {
  if (!node) return "";
  if (node.type === "JSXIdentifier") return typeof node.name === "string" ? node.name : "";
  if (node.type === "JSXMemberExpression") return `${jsxName(node.object)}.${jsxName(node.property)}`;
  if (node.type === "JSXNamespacedName") return `${jsxName(node.object)}:${jsxName(node.property)}`;
  return "";
}

function asNode(value: unknown): AstNode | undefined {
  return value !== null && typeof value === "object" ? value as AstNode : undefined;
}

function visit(node: unknown, file: string, violations: string[]): void {
  const current = asNode(node);
  if (!current) return;

  if (current.type === "JSXOpeningElement") {
    const tag = jsxName(asNode(current.name));
    if (["details", "summary", "select", "dialog"].includes(tag)) violations.push(`${file}: ${tag}`);
    for (const attribute of current.attributes ?? []) {
      if (attribute.type !== "JSXAttribute") continue;
      const name = jsxName(asNode(attribute.name));
      const value = asNode(attribute.value);
      if (value?.type !== "StringLiteral" || typeof value.value !== "string") continue;
      if (tag === "input" && name === "type" && ["checkbox", "radio", "range"].includes(value.value)) {
        violations.push(`${file}: input ${value.value}`);
      }
      if (/^[a-z]/.test(tag) && name === "role" && ["switch", "checkbox", "radio", "radiogroup", "tab", "tablist", "dialog"].includes(value.value)) {
        violations.push(`${file}: role ${value.value}`);
      }
    }
  }

  for (const value of Object.values(current)) {
    if (Array.isArray(value)) value.forEach(child => visit(child, file, violations));
    else visit(value, file, violations);
  }
}

function components(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? components(join(dir, entry.name)) : entry.name.endsWith(".tsx") ? [join(dir, entry.name)] : []);
}
describe("site-wide Radix control conventions", () => {
  it("does not regress to native special controls or hand-written ARIA widget roles", () => {
    const violations: string[] = [];
    for (const file of components("app")) {
      const ast = babelParser.parse(readFileSync(file, "utf8"), { sourceType: "module", plugins: ["typescript", "jsx"] });
      visit(ast, file, violations);
    }
    expect(violations).toEqual([]);
  });
  it("retains native date, file and text inputs rather than inventing Radix equivalents", () => {
    expect(readFileSync("app/ui/file-dropzone.tsx", "utf8")).toContain('type="file"');
    expect(readFileSync("app/[lang]/search/page.tsx", "utf8")).toContain('type="date"');
  });
});

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { posix, win32 } from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const source = readFileSync(require.resolve("next/dist/server/lib/router-utils/setup-dev-bundler"), "utf8");
const predicate = source.match(/ignored: \(pathname\)=>\{\s*(return !files\.some\([^\n]+)\s*\}/)?.[1];

describe("Next development route watcher patch", () => {
  it.each([posix, win32])("watches the app route folder without treating its apps sibling as a child", (path) => {
    expect(predicate).toBeDefined();
    const root = path === win32 ? "D:\\project" : "/project";
    const app = path.join(root, "app");
    const files = [path.join(root, "tsconfig.json")];
    const ignored = new Function("pathname", "files", "directories", "_path", predicate!) as (
      pathname: string, files: string[], directories: string[], pathModule: { default: typeof path },
    ) => boolean;
    const check = (name: string) => ignored(path.join(root, ...name.split("/")), files, [app], { default: path });
    expect(check("app")).toBe(false);
    expect(check("app/page.tsx")).toBe(false);
    expect(check("apps")).toBe(true);
    expect(check("apps/desktop")).toBe(true);
    expect(check("apps/mobile-rn")).toBe(true);
    expect(check("tsconfig.json")).toBe(false);
    expect(ignored(root, files, [app], { default: path })).toBe(false);
  });
});

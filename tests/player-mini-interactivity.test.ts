import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lockBackground } from "@/lib/ui/inert-background";

const read = (relPath: string) => readFileSync(path.join(process.cwd(), relPath), "utf8");

type FakeNode = { name: string; inert: boolean };

/**
 * Regression: expanding the now-playing sheet and collapsing it again left the mini player inert —
 * on screen but deaf to every click. The sheet's focus trap read each background node's `inert`
 * value when it opened and wrote those values back when it closed, and React had already applied the
 * mini bar's own `inert={hidden}` prop in that same commit — so `true` was captured and restored
 * after React had removed the attribute.
 */
describe("now-playing sheet background inert lock", () => {
  it("inerts the page chrome while the sheet is open and releases it on collapse", () => {
    const header: FakeNode = { name: "header", inert: false };
    const main: FakeNode = { name: "main", inert: false };
    const footer: FakeNode = { name: "footer", inert: false };

    const release = lockBackground([header, main, footer]);
    expect([header.inert, main.inert, footer.inert]).toEqual([true, true, true]);

    release();
    expect([header.inert, main.inert, footer.inert]).toEqual([false, false, false]);
  });

  it("never writes back a React-owned node that was already inert when the sheet opened", () => {
    // Commit order React actually uses: the mini bar's `inert={hidden}` lands before the sheet's
    // focus-trap effect runs, so the bar is already inert at lock time.
    const mini: FakeNode = { name: "mini", inert: true };
    const release = lockBackground([mini]);
    expect(mini.inert).toBe(true);

    // Collapsing: React removes `inert` first, then the sheet's effect cleanup runs.
    mini.inert = false;
    release();
    expect(mini.inert).toBe(false);
  });

  it("keeps a node inert when something else had already locked it before the sheet opened", () => {
    const dialogScoped: FakeNode = { name: "already-inert", inert: true };
    const release = lockBackground([dialogScoped]);
    release();
    expect(dialogScoped.inert).toBe(true);
  });

  it("releases once, so a second cleanup cannot unlock a surface that has locked since", () => {
    const main: FakeNode = { name: "main", inert: false };
    const release = lockBackground([main]);

    release();
    expect(main.inert).toBe(false);

    // The sheet releases on collapse and again when it unmounts; another surface may lock in between.
    main.inert = true;
    release();
    expect(main.inert).toBe(true);
  });

  it("keeps the mini player's inert state in React's hands and the sheet on the shared lock", () => {
    const sheet = read("app/player/now-playing.tsx");
    expect(sheet).toContain('import { lockBackground } from "@/lib/ui/inert-background"');
    expect(sheet).toContain("const releaseBackground = lockBackground(background);");
    expect(sheet).toContain("releaseBackground();");
    expect(sheet).not.toMatch(/inertBefore/);
    expect(sheet).toContain("body > .np-mini");
    expect(read("app/player/mini-player.tsx")).toContain("inert={hidden}");
    expect(read("app/player/player-shell.tsx")).toContain("<MiniPlayer hidden={sheetOpen} />");
  });
});

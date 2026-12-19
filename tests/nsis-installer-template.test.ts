import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Windows NSIS installer template compatibility", () => {
  it("provides the install-location function required by Tauri's reinstall page", () => {
    const template = readFileSync("apps/desktop/src-tauri/nsis/installer.nsi", "utf8");
    expect(template).toMatch(/Function GetPreviousInstallLocation\s+[\s\S]*?ReadRegStr \$PreviousInstallDir SHCTX "\$\{UNINSTKEY\}" "UninstallString"[\s\S]*?\$\{GetParent\} \$PreviousInstallDir \$PreviousInstallDir\s+FunctionEnd/);
    expect(template).toMatch(/Function RestorePreviousInstallLocation[\s\S]*?Call GetPreviousInstallLocation[\s\S]*?FunctionEnd/);
    expect(template).toContain('Call RestorePreviousInstallLocation');
    expect(template).toContain('${GetParameters} $InstallerArgs');
    expect(template).toContain('${un.GetParameters} $InstallerArgs');
    expect(template).not.toMatch(/\$\{GetOptions\} \$CMDLINE/);
  });
});

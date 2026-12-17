import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (path: string) => readFileSync(path, "utf8");

describe("idle request safeguards", () => {
  it("does not poll session, player state, or account reminders on an idle timer", () => {
    const session = source("app/ui/auth-session-provider.tsx");
    expect(session).toContain("refetchInterval={0}");
    expect(session).toContain("refetchOnWindowFocus={false}");
    expect(source("app/player/player-shell.tsx")).not.toMatch(/setInterval\(refreshWhenVisible/);
    expect(source("app/(site)/reminders/reminder-scheduler.tsx")).not.toMatch(/setInterval\(load/);
  });
  it("does not automatically prefetch global navigation or homepage links", () => {
    for (const path of ["app/ui/site-header.tsx", "app/ui/site-navigation.tsx", "app/ui/site-footer.tsx", "app/ui/footer-account-link.tsx", "app/ui/header-auth-actions.tsx", "app/(site)/page.tsx"]) {
      const links = source(path).match(/<Link\s+[^>]*>/g) ?? [];
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) expect(link).toContain("prefetch={false}");
    }
  });
  it("marks protected admin GET handlers as request-time before their error boundary", () => {
    for (const path of ["app/api/admin/copyright-reports/route.ts", "app/api/admin/feedback/route.ts", "app/api/admin/submissions/route.ts"]) {
      expect(source(path)).toMatch(/export async function GET\(request: Request\)\s*\{[\s\S]*?await connection\(\);\s*try/);
    }
  });
});

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * CSRF regression guard.
 *
 * Every route that can mutate state must verify the request origin before it
 * touches the session or the database. Without this, a third-party page could
 * ride a signed-in listener's NextAuth cookie (which is `SameSite=lax`, so it
 * still rides along on cross-site top-level form posts) and change their data.
 *
 * Token-gated endpoints are exempt: RFC 8058 one-click unsubscribe carries its
 * own HMAC token, and the Vercel cron job authenticates with CRON_SECRET.
 */

const API_ROOT = join(process.cwd(), "app", "api");

const EXEMPT = new Set([
  // NextAuth owns its own CSRF tokens and provider callbacks.
  "auth",
  // Bearer-secret cron endpoints (see lib/cron/authorization.ts).
  "cron",
  // HMAC-signed unsubscribe links posted by mail clients, not browsers.
  join("email", "unsubscribe"),
]);

function routeFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) routeFiles(full, found);
    else if (entry === "route.ts") found.push(full);
  }
  return found;
}

const MUTATION = /export async function (POST|PUT|PATCH|DELETE)\s*\(/;

describe("API mutation routes require a verified origin", () => {
  const files = routeFiles(API_ROOT).filter((file) => {
    const relative = file.slice(API_ROOT.length + 1).split("route.ts")[0].replace(/[\\/]$/, "");
    for (const exempt of EXEMPT) {
      if (relative === exempt || relative.startsWith(`${exempt}/`)) return false;
    }
    return MUTATION.test(readFileSync(file, "utf8"));
  });

  it("has mutation routes to check", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it.each(files.map((file) => [file.slice(process.cwd().length + 1), file]))(
    "%s verifies the request origin",
    (_label, file) => {
      const source = readFileSync(file as string, "utf8");
      expect(source).toMatch(/sameOriginFailureResponse|isSameOriginRequest/);
    },
  );
});

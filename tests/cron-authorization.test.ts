import { describe, expect, it } from "vitest";
import { authorizeCronRequest } from "@/lib/cron/authorization";

const secret = "a-long-random-cron-secret";

describe("scheduled job authorization", () => {
  it("requires a sufficiently long configured secret", () => {
    const request = new Request("https://nasheed.example/api/cron/maintenance");
    expect(authorizeCronRequest(request, "")).toBe("misconfigured");
    expect(authorizeCronRequest(request, "too-short")).toBe("misconfigured");
  });

  it("accepts only the matching bearer authorization header", () => {
    const authorized = new Request("https://nasheed.example/api/cron/maintenance", {
      headers: { Authorization: `Bearer ${secret}` },
    });
    const missing = new Request("https://nasheed.example/api/cron/maintenance");
    const wrong = new Request("https://nasheed.example/api/cron/maintenance", {
      headers: { Authorization: "Bearer another-long-random-secret" },
    });
    expect(authorizeCronRequest(authorized, secret)).toBe("authorized");
    expect(authorizeCronRequest(missing, secret)).toBe("unauthorized");
    expect(authorizeCronRequest(wrong, secret)).toBe("unauthorized");
  });
});

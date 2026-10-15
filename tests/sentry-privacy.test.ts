import { describe, expect, it } from "vitest";
import { scrubSentryEvent } from "@/lib/observability/sentry-privacy";

describe("Sentry privacy scrubbing", () => {
  it("removes request credentials, query strings, payloads, and fetch breadcrumbs", () => {
    const event = {
      request: {
        url: "https://nasheed.example/api/auth/verify?token=private-token",
        method: "POST",
        headers: { cookie: "session=private-cookie" },
        cookies: { session: "private-cookie" },
        data: { email: "listener@example.com", password: "private-password" },
        query_string: "token=private-token",
      },
      breadcrumbs: [
        { category: "fetch", message: "https://nasheed.example/api?token=private-token", data: { authorization: "secret" } },
        { category: "ui.click", message: "Open account page", data: { email: "listener@example.com" } },
      ],
      extra: { userEmail: "listener@example.com" },
    };

    const result = scrubSentryEvent(event);
    expect(result.request?.url).toBe("https://nasheed.example/api/auth/verify");
    expect(result.request?.headers).toBeUndefined();
    expect(result.request?.cookies).toBeUndefined();
    expect(result.request?.data).toBeUndefined();
    expect(result.request?.query_string).toBeUndefined();
    expect(result.breadcrumbs).toEqual([{ category: "ui.click", message: "Open account page", data: undefined }]);
    expect(result.extra).toBeUndefined();
  });

  it("redacts database connection strings and signed URL query parameters in errors", () => {
    const result = scrubSentryEvent({
      message: "Failed for mongodb+srv://user:password@cluster.example/db and https://media.example/object?X-Amz-Signature=secret",
      exception: { values: [{ value: "https://media.example/track?token=secret" }] },
    });

    expect(result.message).toBe("Failed for [database connection redacted] and https://media.example/object");
    expect(result.exception?.values?.[0]?.value).toBe("https://media.example/track");
  });
});

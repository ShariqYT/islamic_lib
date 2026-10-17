import { afterEach, describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { translateBatch } from "@/lib/translation/provider";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("Google Cloud Translation provider", () => {
  it("fails closed without a server-side API key", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "");
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await expect(translateBatch(["hello"], "hi")).rejects.toMatchObject({ status: 503 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sends Arabic lyrics and target language to the fixed Google endpoint and decodes escaped text", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "test-secret");
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { translations: [{ translatedText: "\u0928\u092e\u0938\u094d\u0924\u0947 &amp; friends" }] } })));
    vi.stubGlobal("fetch", fetcher);

    expect(await translateBatch(["مرحبا"], "hi", "ar")).toEqual(["नमस्ते & friends"]);
    const [requestUrl, options] = fetcher.mock.calls[0] as [URL, RequestInit];
    expect(requestUrl.origin + requestUrl.pathname).toBe("https://translation.googleapis.com/language/translate/v2");
    expect(requestUrl.searchParams.has("key")).toBe(false);
    expect(new Headers(options.headers).get("x-goog-api-key")).toBe("test-secret");
    expect(options.method).toBe("POST");
    expect(JSON.parse(String(options.body))).toEqual({ q: ["مرحبا"], target: "hi", source: "ar", format: "text" });

    fetcher.mockResolvedValue(new Response(JSON.stringify({ error: { message: "secret internal details" } }), { status: 403 }));
    await expect(translateBatch(["hello"], "hi")).rejects.toThrow("quota was reached");
    await expect(translateBatch(["hello"], "hi")).rejects.not.toThrow("secret internal details");
  });

  it("maps Simplified Chinese and rejects malformed or placeholder-altered responses", async () => {
    vi.stubEnv("GOOGLE_TRANSLATE_API_KEY", "test-secret");
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { translations: [{ translatedText: "你好" }] } })));
    vi.stubGlobal("fetch", fetcher);
    expect(await translateBatch(["hello"], "zh", "en")).toEqual(["你好"]);
    const [, options] = fetcher.mock.calls[0] as [URL, RequestInit];
    expect(JSON.parse(String(options.body))).toMatchObject({ target: "zh-CN", source: "en" });

    fetcher.mockResolvedValue(new Response(JSON.stringify({ data: { translations: [{ translatedText: "lost placeholder" }] } })));
    await expect(translateBatch(["Play {title}"], "ur", "en")).rejects.toMatchObject({ status: 502 });
    fetcher.mockResolvedValue(new Response("not json"));
    await expect(translateBatch(["hello"], "hi")).rejects.toMatchObject({ status: 502 });
  });
});

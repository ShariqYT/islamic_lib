import { afterEach, describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { translateBatch } from "@/lib/translation/provider";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("optional Grok provider", () => {
  it("fails closed without server configuration", async () => {
    vi.stubEnv("XAI_API_KEY", "");
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await expect(translateBatch(["hello"], "hi")).rejects.toMatchObject({ status: 503 });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("uses the fixed provider and validates output, never exposing provider errors or secrets", async () => {
    vi.stubEnv("XAI_API_KEY", "test-secret"); vi.stubEnv("XAI_TRANSLATION_MODEL", "test-model");
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ translations: ["नमस्ते"] }) } }] })));
    vi.stubGlobal("fetch", fetcher);
    expect(await translateBatch(["hello"], "hi")).toEqual(["नमस्ते"]);
    expect(fetcher.mock.calls[0][0]).toBe("https://api.x.ai/v1/chat/completions");
    fetcher.mockResolvedValue(new Response(JSON.stringify({ error: "secret internal details" }), { status: 401 }));
    await expect(translateBatch(["hello"], "hi")).rejects.toThrow("service rejected");
  });
  it("rejects altered placeholders and malformed JSON", async () => {
    vi.stubEnv("XAI_API_KEY", "test-secret"); vi.stubEnv("XAI_TRANSLATION_MODEL", "test-model");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: '{"translations":["lost placeholder"]}' } }] }))));
    await expect(translateBatch(["Play {title}"], "ur-Latn")).rejects.toMatchObject({ status: 502 });
  });
});

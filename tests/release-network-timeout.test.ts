import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchGithubReleaseState } from "@/lib/releases";

describe("GitHub release request timeout", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("passes a shared timeout signal to both release requests", async () => {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 })).mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchGithubReleaseState()).toEqual({ release: null, error: "private-repo" });
    expect(timeout).toHaveBeenCalledWith(8000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
    expect(fetchMock.mock.calls[1][1].signal).toBe(controller.signal);
  });
  it("returns the offline fallback when a request is aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    vi.stubGlobal("fetch", vi.fn(async (_url, options: { signal: AbortSignal }) => {
      options.signal.throwIfAborted();
      return Response.json({});
    }));
    expect(await fetchGithubReleaseState()).toEqual({ release: null, error: "offline" });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getState: vi.fn(), setState: vi.fn(), api: vi.fn() }));
vi.mock("../apps/desktop/src/services/api", () => ({ apiBase: () => "https://islamiclib.vercel.app", apiJson: mocks.api }));
vi.mock("../apps/desktop/src/stores/player", () => ({ usePlayer: { getState: mocks.getState, setState: mocks.setState, subscribe: vi.fn() } }));
import { prepareDesktopSync, commitDesktopSync } from "../apps/desktop/src/services/desktop-sync";
const userId = "507f1f77bcf86cd799439011";
const initial = () => ({ signedInEmail: "a@example.com", tracks: [], trackSnapshots: {}, playlists: [], favorites: [], recentIds: [], playCounts: {}, listeningSeconds: {}, downloads: {}, theme: "midnight", accent: "#b8a6ff", surfaceMaterial: "soft", appearanceMode: "dark", powerMode: "balanced", volume: 80, speed: 1, shuffle: false, repeatMode: "off", uiLanguage: "en" });
let state: ReturnType<typeof initial>;
const memory = new Map<string, string>();
beforeEach(() => {
  memory.clear(); state = initial(); mocks.api.mockReset(); mocks.setState.mockReset();
  mocks.getState.mockImplementation(() => state);
  vi.stubGlobal("localStorage", { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value) });
});
describe("manual desktop sync safeguards", () => {
  it("uses account-bound revision and applies only after a successful save", async () => {
    mocks.api.mockResolvedValueOnce({ userId, revision: 0, data: null }).mockResolvedValueOnce({ userId, revision: 1 });
    const preview = await prepareDesktopSync();
    expect(mocks.setState).not.toHaveBeenCalled();
    await commitDesktopSync(preview, {});
    expect(mocks.api.mock.calls[1]?.[2]).toMatchObject({ expectedUserId: userId, expectedRevision: 0 });
    expect(mocks.setState).toHaveBeenCalledOnce();
  });
  it("never writes after local data changes during review", async () => {
    mocks.api.mockResolvedValueOnce({ userId, revision: 0, data: null });
    const preview = await prepareDesktopSync();
    state = { ...state, volume: 20 };
    await expect(commitDesktopSync(preview, {})).rejects.toThrow("changed during review");
    expect(mocks.api).toHaveBeenCalledTimes(1);
    expect(mocks.setState).not.toHaveBeenCalled();
  });
  it("does not apply device changes after an account change", async () => {
    mocks.api.mockResolvedValueOnce({ userId, revision: 0, data: null });
    const preview = await prepareDesktopSync();
    state = { ...state, signedInEmail: "other@example.com" };
    await expect(commitDesktopSync(preview, {})).rejects.toThrow("account changed");
    expect(mocks.api).toHaveBeenCalledTimes(1);
  });
  it("does not apply a stale result if data changes while the request is in flight", async () => {
    mocks.api.mockResolvedValueOnce({ userId, revision: 0, data: null }).mockImplementationOnce(async () => {
      state = { ...state, volume: 33 };
      return { userId, revision: 1 };
    });
    const preview = await prepareDesktopSync();
    await expect(commitDesktopSync(preview, {})).rejects.toThrow("this device changed");
    expect(mocks.setState).not.toHaveBeenCalled();
  });
  it("does not apply a stale result if the account changes during the write", async () => {
    mocks.api.mockResolvedValueOnce({ userId, revision: 0, data: null }).mockImplementationOnce(async () => {
      state = { ...state, signedInEmail: "other@example.com" };
      return { userId, revision: 1 };
    });
    const preview = await prepareDesktopSync();
    await expect(commitDesktopSync(preview, {})).rejects.toThrow("account changed");
    expect(mocks.setState).not.toHaveBeenCalled();
  });
  it("does not change the device when the server rejects the revision", async () => {
    mocks.api.mockResolvedValueOnce({ userId, revision: 2, data: null }).mockRejectedValueOnce(new Error("Conflict"));
    const preview = await prepareDesktopSync();
    await expect(commitDesktopSync(preview, {})).rejects.toThrow("Conflict");
    expect(mocks.setState).not.toHaveBeenCalled();
  });
});

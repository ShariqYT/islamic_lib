import { beforeEach, describe, expect, it, vi } from "vitest";
import { hasArabicScript, isRightToLeft, languageTag } from "@/lib/i18n/language";

const authMock = vi.fn();
const getPublishedTrackMediaBySlugMock = vi.fn();
const getOfflineEligibleTrackMediaBySlugMock = vi.fn();
const createPrivateAudioReadUrlMock = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/auth", () => ({ auth: () => authMock() }));
vi.mock("@/lib/catalog/service", () => ({
  getPublishedTrackMediaBySlug: (slug: string) => getPublishedTrackMediaBySlugMock(slug),
  getOfflineEligibleTrackMediaBySlug: (slug: string) => getOfflineEligibleTrackMediaBySlugMock(slug),
}));
vi.mock("@/lib/storage/r2", () => ({
  createPrivateAudioReadUrl: (key: string, expires: number) => createPrivateAudioReadUrlMock(key, expires),
}));

const context = { params: Promise.resolve({ slug: "tala-al-badru" }) };
const media = { mediaObjectKey: "catalog/tracks/tala-al-badru.mp3", durationSeconds: 240 };

describe("listening requires an account", () => {
  beforeEach(() => {
    authMock.mockReset();
    getPublishedTrackMediaBySlugMock.mockReset().mockResolvedValue(media);
    getOfflineEligibleTrackMediaBySlugMock.mockReset().mockResolvedValue(media);
    createPrivateAudioReadUrlMock.mockReset().mockResolvedValue("https://r2.example/signed");
  });

  it("refuses to sign streaming links for visitors", async () => {
    authMock.mockResolvedValue(null);
    const { GET } = await import("@/app/api/catalog/tracks/[slug]/media/route");
    const response = await GET(new Request("https://nasheed.example/api/catalog/tracks/tala-al-badru/media"), context);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "SIGN_IN_REQUIRED" });
    expect(createPrivateAudioReadUrlMock).not.toHaveBeenCalled();
  });

  it("refuses offline downloads for visitors", async () => {
    authMock.mockResolvedValue(null);
    const { GET } = await import("@/app/api/catalog/tracks/[slug]/offline-media/route");
    const response = await GET(new Request("https://nasheed.example/api/catalog/tracks/tala-al-badru/offline-media"), context);
    expect(response.status).toBe(401);
    expect(createPrivateAudioReadUrlMock).not.toHaveBeenCalled();
  });

  it("signs a short-lived private link for signed-in listeners", async () => {
    authMock.mockResolvedValue({ user: { id: "user-1", role: "USER" } });
    const { GET } = await import("@/app/api/catalog/tracks/[slug]/media/route");
    const response = await GET(new Request("https://nasheed.example/api/catalog/tracks/tala-al-badru/media"), context);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(await response.json()).toEqual({ audioUrl: "https://r2.example/signed", expiresInSeconds: 540 });
    expect(createPrivateAudioReadUrlMock).toHaveBeenCalledWith(media.mediaObjectKey, 540);
  });

  it("lets staff accounts listen too", async () => {
    authMock.mockResolvedValue({ user: { id: "mod-1", role: "MODERATOR" } });
    const { GET } = await import("@/app/api/catalog/tracks/[slug]/media/route");
    const response = await GET(new Request("https://nasheed.example/api/catalog/tracks/tala-al-badru/media"), context);
    expect(response.status).toBe(200);
  });
});

describe("script-aware language helpers", () => {
  it("maps catalog languages to BCP 47 tags", () => {
    expect(languageTag("Arabic")).toBe("ar");
    expect(languageTag("Urdu")).toBe("ur");
    expect(languageTag("bengali")).toBe("bn");
    expect(languageTag("Malay")).toBe("ms");
    expect(languageTag("Other")).toBeUndefined();
    expect(languageTag(undefined)).toBeUndefined();
  });

  it("knows which scripts run right to left", () => {
    expect(isRightToLeft("Arabic")).toBe(true);
    expect(isRightToLeft("Urdu")).toBe(true);
    expect(isRightToLeft("English")).toBe(false);
    expect(hasArabicScript("دل کی دعا")).toBe(true);
    expect(hasArabicScript("Dil Ki Dua")).toBe(false);
  });
});

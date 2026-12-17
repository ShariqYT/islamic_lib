import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DatabaseConfigurationError } from "@/lib/config/env";
import type { PlayerTrack } from "@/lib/player/types";

const listPublishedTracksMock = vi.fn<() => Promise<PlayerTrack[]>>();
const listTrendingTracksMock = vi.fn<() => Promise<PlayerTrack[]>>();

vi.mock("@/app/ui/website-stats", () => ({ WebsiteStatsPanel: () => createElement("div", null, "Public website statistics") }));

vi.mock("@/lib/i18n/server", async () => {
  const { en } = await import("@/lib/i18n/dictionaries/en");
  return { getDictionary: async () => en, getLocale: async () => "en" };
});

vi.mock("next/cache", () => ({
  io: () => Promise.resolve(),
}));

vi.mock("@/lib/catalog/public-cache", () => ({
  cachedHomePublishedTracks: () => listPublishedTracksMock(),
  cachedHomeTrendingTracks: () => listTrendingTracksMock(),
  cachedHomeArtistCounts: async () => ({ "layth-al-madani": 5, "maryam-noor": 1 }),
}));

const sampleTrack = (index: number, overrides: Partial<PlayerTrack> = {}): PlayerTrack => ({
  id: `track-${index}`,
  title: `Still Before Fajr ${index}`,
  slug: `still-before-fajr-${index}`,
  language: "Arabic",
  durationSeconds: 185 + index,
  artworkUrl: `/art-${index}.jpg`,
  primaryArtist: {
    name: `Qari Voice ${index}`,
    slug: `qari-voice-${index}`,
  },
  ...overrides,
});

describe("HomeDiscovery when backend is connected", () => {
  beforeEach(() => {
    listPublishedTracksMock.mockReset();
    listTrendingTracksMock.mockReset();
  });

  it("renders featured recording, playable track grid, and newly added shelf when catalog tracks exist", async () => {
    const trending = [sampleTrack(1), sampleTrack(2), sampleTrack(3), sampleTrack(4), sampleTrack(5)];
    const published = [...trending, sampleTrack(6, { title: "Dawn Over Madinah", slug: "dawn-over-madinah" }), sampleTrack(7, { title: "Quiet Remembrance", slug: "quiet-remembrance" })];
    listTrendingTracksMock.mockResolvedValue(trending);
    listPublishedTracksMock.mockResolvedValue(published);

    const { HomeDiscovery } = await import("@/app/(site)/page");
    const html = renderToStaticMarkup(await HomeDiscovery());

    expect(html).toContain("FEATURED RECORDING · ARABIC");
    expect(html).toContain("Still Before Fajr 1");
    expect(html).toContain("Qari Voice 1");
    expect(html).toContain('href="/tracks/still-before-fajr-1"');
    expect(html).toContain('href="/artists/qari-voice-1"');
    expect(html).toContain("Still Before Fajr 5");
    expect(html).toContain("Newly added recordings");
    expect(html).toContain("Dawn Over Madinah");
    expect(html).toContain("Quiet Remembrance");
    expect(html).toContain("IN THE LISTENING SPOTLIGHT");
    expect(html).toContain('id="website-statistics"');
    expect(html).toContain("IslamicLib in numbers");
    expect(html).toContain("Public website statistics");
  });

  it("shows a deduplicated artist shelf linking each featured voice to its artist page", async () => {
    const artist = { name: "Layth al-Madani", slug: "layth-al-madani" };
    listTrendingTracksMock.mockResolvedValue([
      sampleTrack(1, { primaryArtist: artist }),
      sampleTrack(2, { primaryArtist: artist }),
      sampleTrack(3, { primaryArtist: { name: "Maryam Noor", slug: "maryam-noor" } }),
    ]);
    listPublishedTracksMock.mockResolvedValue([]);

    const { HomeDiscovery } = await import("@/app/(site)/page");
    const html = renderToStaticMarkup(await HomeDiscovery());
    const artistShelf = html.split('class="discovery-artist-grid"')[1]?.split("</ul>")[0] ?? "";

    expect(html).toContain("Meet the artists");
    expect(artistShelf).toContain('href="/artists/layth-al-madani"');
    expect(artistShelf.match(/href="\/artists\/layth-al-madani"/g)).toHaveLength(1);
    expect(artistShelf).toContain("Layth al-Madani");
    expect(artistShelf).toContain("5 recordings");
    expect(artistShelf).toContain('href="/artists/maryam-noor"');
  });

  it("renders calm setup message when database is unconfigured", async () => {
    listTrendingTracksMock.mockRejectedValue(new DatabaseConfigurationError());
    listPublishedTracksMock.mockRejectedValue(new DatabaseConfigurationError());

    const { HomeDiscovery } = await import("@/app/(site)/page");
    const html = renderToStaticMarkup(await HomeDiscovery());

    expect(html).toContain("YOUR DAILY RESET");
    expect(html).toContain("A new collection is taking shape.");
    expect(html).toContain("Reviewed recordings will appear here when the catalog is ready.");
  });

  it("renders temporary pause notice when catalog query fails unexpectedly", async () => {
    listTrendingTracksMock.mockRejectedValue(new Error("connection timeout"));
    listPublishedTracksMock.mockRejectedValue(new Error("connection timeout"));

    const { HomeDiscovery } = await import("@/app/(site)/page");
    const html = renderToStaticMarkup(await HomeDiscovery());

    expect(html).toContain("A brief pause in listening.");
    expect(createElement).toBeDefined();
  });
});

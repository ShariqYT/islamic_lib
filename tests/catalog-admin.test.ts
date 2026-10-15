import { describe, expect, it } from "vitest";
import { canChangeCatalogStatus, canDeleteCatalogRecord, catalogSlugBase } from "@/lib/catalog/admin-rules";
import { hasPermission } from "@/lib/auth/permissions";
import { adminAlbumCreateSchema, adminAlbumUpdateSchema, adminArtistCreateSchema, adminArtistUpdateSchema, adminTrackUpdateSchema } from "@/lib/validation/admin-catalog";

describe("admin catalog editing", () => {
  it("validates draft artist and album creation inputs", () => {
    expect(adminArtistCreateSchema.parse({ name: "  Maher Zain  " })).toEqual({ name: "Maher Zain", aliases: [] });
    expect(adminArtistCreateSchema.safeParse({ name: "A", status: "PUBLISHED" }).success).toBe(false);
    expect(adminAlbumCreateSchema.safeParse({ title: "One", primaryArtistId: "not-an-id" }).success).toBe(false);
    expect(adminAlbumCreateSchema.safeParse({ title: "One", primaryArtistId: "507f1f77bcf86cd799439011", artworkObjectKey: "private/key" }).success).toBe(false);
  });

  it("builds stable Unicode slugs for catalog records", () => {
    expect(catalogSlugBase("  Maher Zain — أحبك  ")).toBe("maher-zain-احبك");
  });

  it("grants catalog management to admins but not moderators", () => {
    expect(hasPermission("ADMIN", "catalog:manage")).toBe(true);
    expect(hasPermission("SUPER_ADMIN", "catalog:manage")).toBe(true);
    expect(hasPermission("MODERATOR", "catalog:manage")).toBe(false);
  });

  it("validates artist metadata and rejects empty or unknown changes", () => {
    expect(adminArtistUpdateSchema.parse({ aliases: ["  Alternate Name  "] })).toEqual({ aliases: ["Alternate Name"] });
    expect(adminArtistUpdateSchema.safeParse({}).success).toBe(false);
    expect(adminArtistUpdateSchema.safeParse({ name: "Name", artworkObjectKey: "private/key" }).success).toBe(false);
  });

  it("accepts an optional release date and valid track metadata", () => {
    expect(adminAlbumUpdateSchema.parse({ releaseDate: "2026-10-14" })).toEqual({ releaseDate: "2026-10-14" });
    expect(adminAlbumUpdateSchema.safeParse({ releaseDate: "not-a-date" }).success).toBe(false);
    expect(adminTrackUpdateSchema.parse({ language: "Arabic", status: "HIDDEN" })).toEqual({ language: "Arabic", status: "HIDDEN" });
  });

  it("prevents reversing a copyright takedown from catalog editing", () => {
    expect(canChangeCatalogStatus("tracks", "TAKEN_DOWN", "PUBLISHED")).toBe(false);
    expect(canChangeCatalogStatus("tracks", "TAKEN_DOWN", "HIDDEN")).toBe(false);
    expect(canChangeCatalogStatus("tracks", "HIDDEN", "PUBLISHED")).toBe(true);
    expect(canChangeCatalogStatus("albums", "HIDDEN", "PUBLISHED")).toBe(true);
  });

  it("limits permanent catalog deletion to draft and hidden records", () => {
    expect(canDeleteCatalogRecord("DRAFT")).toBe(true);
    expect(canDeleteCatalogRecord("HIDDEN")).toBe(true);
    expect(canDeleteCatalogRecord("PUBLISHED")).toBe(false);
    expect(canDeleteCatalogRecord("TAKEN_DOWN")).toBe(false);
  });
});

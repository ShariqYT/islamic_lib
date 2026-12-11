import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";

const m = vi.hoisted(() => ({ connect: vi.fn(), find: vi.fn(), update: vi.fn(), audit: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: m.connect }));
vi.mock("@/lib/catalog/service", () => ({ listPublishedTracksByRightsHolder: vi.fn() }));
vi.mock("@/models/creator-profile", () => ({ CreatorProfileModel: { findOne: m.find, findOneAndUpdate: m.update } }));
vi.mock("@/models/audit-log", () => ({ AuditLogModel: { create: m.audit } }));
import { saveOwnCreatorProfile } from "@/lib/creator/service";

function query(value: unknown) {
  const q = { select: () => q, session: () => q, lean: async () => value };
  return q;
}
const userId = new Types.ObjectId().toString();
const profileId = new Types.ObjectId();
const input = { displayName: "New name", biography: "Bio", websiteUrl: "https://example.com", socialLinks: [] };

describe("creator profile save", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
    vi.spyOn(mongoose, "startSession").mockResolvedValue({ withTransaction: async (fn: () => Promise<void>) => fn(), endSession: async () => {} } as mongoose.ClientSession);
    m.update.mockReturnValue(query({ _id: profileId }));
  });
  it("sends an edited verified profile for review without conflicting MongoDB update paths", async () => {
    m.find.mockReturnValue(query({ status: "VERIFIED", displayName: "Old name", biography: "Bio", websiteUrl: "https://example.com", socialLinks: [] }));
    expect(await saveOwnCreatorProfile(userId, input)).toBe(profileId.toString());
    const update = m.update.mock.calls[0][1];
    expect(update.$set).toMatchObject({ status: "PENDING", verifiedAt: null });
    expect(update.$setOnInsert).not.toHaveProperty("status");
    expect(update.$setOnInsert).not.toHaveProperty("verifiedAt");
    expect(m.audit).toHaveBeenCalledWith([expect.objectContaining({ action: "CREATOR_PROFILE_UPDATED", summary: expect.stringContaining("sent for review") })], expect.anything());
  });
  it("preserves verification for unchanged profiles and initializes new profiles as pending", async () => {
    for (const existing of [{ status: "VERIFIED", ...input }, null]) {
      m.find.mockReturnValue(query(existing));
      await saveOwnCreatorProfile(userId, input);
      const update = m.update.mock.lastCall![1];
      expect(update.$set).not.toHaveProperty("status");
      expect(update.$setOnInsert).toMatchObject({ status: "PENDING", verifiedAt: null });
    }
  });
  it("clears optional fields when a creator removes them", async () => {
    m.find.mockReturnValue(query({ status: "PENDING", ...input }));
    await saveOwnCreatorProfile(userId, { displayName: "New name", websiteUrl: undefined, socialLinks: [] });
    const update = m.update.mock.calls[0][1];
    expect(update.$unset).toEqual({ biography: 1, websiteUrl: 1 });
    expect(update.$set).not.toHaveProperty("biography");
    expect(update.$set).not.toHaveProperty("websiteUrl");
  });
  it("does not permit changes to a suspended profile", async () => {
    m.find.mockReturnValue(query({ status: "SUSPENDED" }));
    await expect(saveOwnCreatorProfile(userId, input)).rejects.toThrow("suspended");
    expect(m.update).not.toHaveBeenCalled();
    expect(m.audit).not.toHaveBeenCalled();
  });
});

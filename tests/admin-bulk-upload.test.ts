import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ permission: vi.fn(), origin: vi.fn(), connect: vi.fn(), start: vi.fn(), complete: vi.fn(), review: vi.fn(), refresh: vi.fn(), cancel: vi.fn(), find: vi.fn(), artist: vi.fn(), track: vi.fn() }));
vi.mock("@/lib/auth/require-permission", () => ({ requirePermission: m.permission }));
vi.mock("@/lib/auth/same-origin", () => ({ sameOriginFailureResponse: m.origin }));
vi.mock("@/lib/api/errors", () => ({ apiErrorResponse: (error: Error) => Response.json({ error: error.message }, { status: 403 }) }));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: m.connect }));
vi.mock("@/lib/submissions/service", () => ({ startSubmission: m.start, completeSubmissionUpload: m.complete, reviewSubmission: m.review, refreshSubmissionUploadUrl: m.refresh, cancelOwnSubmission: m.cancel }));
vi.mock("@/models/submission", () => ({ SubmissionModel: { findOne: m.find } }));
vi.mock("@/models/artist", () => ({ ArtistModel: { findOne: m.artist } }));
vi.mock("@/models/track", () => ({ TrackModel: { exists: m.track } }));
import { hasPermission } from "@/lib/auth/permissions";
import { POST as start } from "@/app/api/admin/bulk-upload/route";
import { POST as finish } from "@/app/api/admin/bulk-upload/[submissionId]/route";
const id = "507f1f77bcf86cd799439011";
const ctx = { params: Promise.resolve({ submissionId: id }) };
const request = (body: unknown) => new Request("https://example.com/api/admin/bulk-upload", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
const payload = { title: "Title", artistName: "Artist", language: "English", rightsDeclaration: true, audio: { filename: "song.mp3", contentType: "audio/mpeg", sizeBytes: 10000 } };
const query = (result: unknown) => ({ select: () => ({ lean: async () => result }) });
describe("direct admin bulk upload", () => {
  beforeEach(() => { vi.resetAllMocks(); m.permission.mockResolvedValue({ id, role: "ADMIN" }); m.origin.mockReturnValue(null); m.artist.mockReturnValue(query(null)); m.find.mockReturnValue(query({ status: "UPLOADING" })); m.review.mockResolvedValue({ trackId: id }); });
  it("grants direct catalog management to admins, not users, creators, or moderators", () => {
    expect(hasPermission("ADMIN", "catalog:manage")).toBe(true);
    expect(hasPermission("SUPER_ADMIN", "catalog:manage")).toBe(true);
    for (const role of ["USER", "CREATOR", "MODERATOR"] as const) expect(hasPermission(role, "catalog:manage")).toBe(false);
  });
  it("rejects an unverified origin before authorization or writes", async () => { m.origin.mockReturnValue(new Response(null, { status: 403 })); expect((await start(request(payload))).status).toBe(403); expect(m.permission).not.toHaveBeenCalled(); expect(m.start).not.toHaveBeenCalled(); });
  it("requires catalog management permission and validates rights", async () => { m.permission.mockRejectedValue(new Error("Permission denied")); expect((await start(request(payload))).status).toBe(403); expect(m.start).not.toHaveBeenCalled(); m.permission.mockResolvedValue({ id, role: "ADMIN" }); expect((await start(request({ ...payload, rightsDeclaration: false }))).status).toBe(400); expect(m.start).not.toHaveBeenCalled(); expect(m.permission).toHaveBeenCalledWith("catalog:manage", expect.any(Request)); });
  it("blocks an existing title by the same artist", async () => { m.artist.mockReturnValue(query({ _id: id })); m.track.mockResolvedValue({ _id: id }); expect((await start(request(payload))).status).toBe(409); expect(m.start).not.toHaveBeenCalled(); });
  it("marks only authorized uploads as direct", async () => { m.start.mockResolvedValue({ submissionId: id }); expect((await start(request(payload))).status).toBe(201); expect(m.start).toHaveBeenCalledWith(expect.objectContaining({ userId: id, adminDirect: true })); });
  it("uses a saved identifier to resume an existing upload without starting a second one", async () => {
    m.find.mockReturnValue(query({ uploader: id, adminDirect: true, status: "IN_REVIEW" }));
    const response = await start(request({ ...payload, submissionId: id }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ submissionId: id, status: "IN_REVIEW" });
    expect(m.start).not.toHaveBeenCalled();
  });
  it("returns the published track for an interrupted response", async () => {
    m.find.mockReturnValue(query({ uploader: id, adminDirect: true, status: "APPROVED", publishedTrack: id }));
    expect(await (await start(request({ ...payload, submissionId: id }))).json()).toMatchObject({ status: "APPROVED", trackId: id });
    expect(m.start).not.toHaveBeenCalled();
  });
  it("rejects an identifier belonging to another user or ordinary submission", async () => {
    m.find.mockReturnValue(query({ uploader: "another", adminDirect: true, status: "UPLOADING" }));
    expect((await start(request({ ...payload, submissionId: id }))).status).toBe(409);
    m.find.mockReturnValue(query({ uploader: id, adminDirect: false, status: "UPLOADING" }));
    expect((await start(request({ ...payload, submissionId: id }))).status).toBe(409);
    expect(m.start).not.toHaveBeenCalled();
  });
  it("starts a new upload using the saved identifier", async () => {
    m.find.mockReturnValue(query(null));
    m.start.mockResolvedValue({ submissionId: id });
    expect((await start(request({ ...payload, submissionId: id }))).status).toBe(201);
    expect(m.start).toHaveBeenCalledWith(expect.objectContaining({ submissionId: id }));
  });
  it("rejects invalid saved identifiers", async () => {
    expect((await start(request({ ...payload, submissionId: "bad" }))).status).toBe(400);
    expect(m.start).not.toHaveBeenCalled();
  });
  it("restricts publication to the admin's own direct upload and verifies before approval", async () => { m.complete.mockResolvedValue({ status: "PENDING" }); const response = await finish(request({ action: "publish" }), ctx); expect(response.status).toBe(200); expect(m.find).toHaveBeenCalledWith({ _id: id, uploader: id, adminDirect: true }); expect(m.complete).toHaveBeenCalledOnce(); expect(m.review.mock.calls.map(args => args[0].decision.action)).toEqual(["start", "approve"]); });
  it("does not approve when storage verification fails", async () => {
    m.complete.mockRejectedValue(new Error("Audio verification failed"));
    expect((await finish(request({ action: "publish" }), ctx)).status).toBe(403);
    expect(m.review).not.toHaveBeenCalled();
  });
  it("does not publish a different or ordinary submission", async () => { m.find.mockReturnValue(query(null)); expect((await finish(request({ action: "publish" }), ctx)).status).toBe(404); expect(m.review).not.toHaveBeenCalled(); });
  it("withdraws only the admin's own direct upload", async () => {
    m.cancel.mockResolvedValue({ cancelled: true, cleanupFailures: 0 });
    expect((await finish(request({ action: "cancel" }), ctx)).status).toBe(200);
    expect(m.find).toHaveBeenCalledWith({ _id: id, uploader: id, adminDirect: true });
    expect(m.cancel).toHaveBeenCalledWith(id, id, { directReview: true });
  });
  it("does not withdraw another or ordinary submission", async () => {
    m.find.mockReturnValue(query(null));
    expect((await finish(request({ action: "cancel" }), ctx)).status).toBe(404);
    expect(m.cancel).not.toHaveBeenCalled();
  });
  it("does not unlock when withdrawal fails", async () => {
    m.cancel.mockRejectedValue(new Error("Already in review"));
    expect((await finish(request({ action: "cancel" }), ctx)).status).toBe(403);
    expect(m.review).not.toHaveBeenCalled();
  });
  it("retries an already published upload without creating another track", async () => { m.find.mockReturnValue(query({ status: "APPROVED", publishedTrack: id })); expect((await finish(request({ action: "publish" }), ctx)).status).toBe(200); expect(m.review).not.toHaveBeenCalled(); expect(m.complete).not.toHaveBeenCalled(); });
});

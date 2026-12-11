import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ permission: vi.fn(), origin: vi.fn(), connect: vi.fn(), start: vi.fn(), find: vi.fn() }));
vi.mock("@/lib/auth/require-permission", () => ({ requirePermission: m.permission }));
vi.mock("@/lib/auth/same-origin", () => ({ sameOriginFailureResponse: m.origin }));
vi.mock("@/lib/api/errors", () => ({ apiErrorResponse: (error: Error) => Response.json({ error: error.message }, { status: 403 }) }));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: m.connect }));
vi.mock("@/lib/submissions/service", () => ({ startSubmission: m.start }));
vi.mock("@/models/submission", () => ({ SubmissionModel: { findOne: m.find } }));
import { POST } from "@/app/api/creator/bulk-upload/route";
import { hasPermission } from "@/lib/auth/permissions";

const id = "507f1f77bcf86cd799439011";
const body = { submissionId: id, title: "Title", artistName: "Artist", language: "English", rightsDeclaration: true, audio: { filename: "song.mp3", contentType: "audio/mpeg", sizeBytes: 10000 } };
const request = (value: unknown = body) => new Request("https://example.com/api/creator/bulk-upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) });
const query = (result: unknown) => ({ select: () => ({ lean: async () => result }) });

describe("creator bulk submission", () => {
  beforeEach(() => { vi.resetAllMocks(); m.permission.mockResolvedValue({ id, role: "CREATOR" }); m.origin.mockReturnValue(null); m.find.mockReturnValue(query(null)); m.start.mockResolvedValue({ submissionId: id, uploadUrl: "https://storage.example/upload" }); });
  it("limits the new feature to creator access without granting catalog management", () => {
    expect(hasPermission("CREATOR", "creator:manage-own")).toBe(true);
    expect(hasPermission("CREATOR", "catalog:manage")).toBe(false);
    expect(hasPermission("USER", "creator:manage-own")).toBe(false);
  });
  it("rejects untrusted origins and unauthorized users", async () => {
    m.origin.mockReturnValue(new Response(null, { status: 403 }));
    expect((await POST(request())).status).toBe(403);
    expect(m.permission).not.toHaveBeenCalled();
    m.origin.mockReturnValue(null); m.permission.mockRejectedValue(new Error("Denied"));
    expect((await POST(request())).status).toBe(403);
    expect(m.start).not.toHaveBeenCalled();
  });
  it("creates a regular submission, never an admin direct publication", async () => {
    expect((await POST(request({ ...body, adminDirect: true }))).status).toBe(201);
    expect(m.permission).toHaveBeenCalledWith("creator:manage-own", expect.any(Request));
    expect(m.start).toHaveBeenCalledWith(expect.objectContaining({ userId: id, submissionId: id, creatorBulk: true }));
    expect(m.start.mock.calls[0][0].adminDirect).toBeUndefined();
  });
  it("resumes an existing own submission without duplicating it", async () => {
    m.find.mockReturnValue(query({ uploader: id, adminDirect: false, status: "PENDING" }));
    const response = await POST(request());
    expect(await response.json()).toEqual({ submissionId: id, status: "PENDING" });
    expect(m.start).not.toHaveBeenCalled();
  });
  it("does not reveal or reuse another user's or an admin direct submission", async () => {
    for (const existing of [{ uploader: "other", adminDirect: false, status: "UPLOADING" }, { uploader: id, adminDirect: true, status: "PENDING" }]) {
      m.find.mockReturnValue(query(existing));
      expect((await POST(request())).status).toBe(409);
    }
    expect(m.start).not.toHaveBeenCalled();
  });
  it("requires rights confirmation and a valid stable identifier", async () => {
    expect((await POST(request({ ...body, rightsDeclaration: false }))).status).toBe(400);
    expect((await POST(request({ ...body, submissionId: "bad" }))).status).toBe(400);
    expect(m.start).not.toHaveBeenCalled();
  });
});

import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { AuditLogModel } from "@/models/audit-log";
import { CopyrightEmailOutboxModel } from "@/models/copyright-email-outbox";
import { CopyrightReportModel } from "@/models/copyright-report";
import { TrackModel } from "@/models/track";
import { connectToDatabase } from "@/lib/db/connect";
import { transitionCopyrightReport } from "@/lib/copyright/transitions";
import { copyrightEvidenceSchema, copyrightEvidenceTypes, hasSupportedEvidenceSignature, type CopyrightReviewInput } from "@/lib/validation/copyright";
import type { z } from "zod";
import {
  copyPrivateEvidenceObject,
  createPrivateEvidenceUploadUrl,
  deletePrivateEvidenceObject,
  verifyPrivateEvidenceUpload,
} from "@/lib/storage/r2";

export class CopyrightReportError extends Error {
  constructor(readonly status: 400 | 404 | 409, message: string) {
    super(message);
    this.name = "CopyrightReportError";
  }
}

type CopyrightEvidenceInput = z.infer<typeof copyrightEvidenceSchema>;

function evidenceTokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function tokenMatches(storedHash: string, token: string) {
  const stored = Buffer.from(storedHash, "hex");
  const received = Buffer.from(evidenceTokenHash(token), "hex");
  return stored.length === received.length && timingSafeEqual(stored, received);
}

export async function createCopyrightReport(input: {
  trackId?: string;
  reporterId?: string;
  claimantName: string;
  claimantEmail: string;
  workDescription: string;
  evidence?: Pick<CopyrightEvidenceInput, "contentType" | "sizeBytes">;
}) {
  await connectToDatabase();
  const reportId = new Types.ObjectId();
  const reporterId = input.reporterId ? new Types.ObjectId(input.reporterId) : undefined;
  let evidenceUpload: { url: string; token: string; contentType: string; sizeBytes: number; expiresInSeconds: number } | undefined;
  let pendingEvidence: {
    pendingEvidenceObjectKey: string;
    pendingEvidenceContentType: string;
    pendingEvidenceSizeBytes: number;
    evidenceUploadTokenHash: string;
    evidenceUploadExpiresAt: Date;
  } | undefined;

  if (input.evidence) {
    const token = randomBytes(32).toString("base64url");
    const objectKey = `upload-staging/copyright-evidence/${reportId.toString()}/${randomBytes(24).toString("hex")}`;
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const url = await createPrivateEvidenceUploadUrl({ key: objectKey, contentType: input.evidence.contentType, contentLength: input.evidence.sizeBytes });
    pendingEvidence = {
      pendingEvidenceObjectKey: objectKey,
      pendingEvidenceContentType: input.evidence.contentType,
      pendingEvidenceSizeBytes: input.evidence.sizeBytes,
      evidenceUploadTokenHash: evidenceTokenHash(token),
      evidenceUploadExpiresAt: expiresAt,
    };
    evidenceUpload = { url, token, contentType: input.evidence.contentType, sizeBytes: input.evidence.sizeBytes, expiresInSeconds: 600 };
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await CopyrightReportModel.create([{
        _id: reportId,
        ...(input.trackId ? { track: new Types.ObjectId(input.trackId) } : {}),
        ...(reporterId ? { reporter: reporterId } : {}),
        claimantName: input.claimantName,
        claimantEmail: input.claimantEmail,
        workDescription: input.workDescription,
        claimOfAuthority: true,
        status: "OPEN",
        ...pendingEvidence,
      }], { session });
      await AuditLogModel.create([{
        actor: reporterId ?? null,
        action: "COPYRIGHT_REPORT_CREATED",
        subjectType: "CopyrightReport",
        subjectId: reportId,
        summary: "A copyright report was submitted for review.",
      }], { session });
      await CopyrightEmailOutboxModel.create([{
        report: reportId,
        event: "RECEIVED",
        recipientEmail: input.claimantEmail,
        claimantName: input.claimantName,
      }], { session });
    });
  } finally {
    await session.endSession();
  }
  return { id: reportId.toString(), status: "OPEN", evidenceUpload };
}

export async function completeCopyrightEvidenceUpload(input: { reportId: string; token: string }) {
  await connectToDatabase();
  const reportId = new Types.ObjectId(input.reportId);
  const report = await CopyrightReportModel.findOne({
    _id: reportId,
    status: { $in: ["OPEN", "IN_REVIEW"] },
    evidenceObjectKey: { $exists: false },
    evidenceUploadExpiresAt: { $gt: new Date() },
  }).select("+evidenceObjectKey +pendingEvidenceObjectKey +pendingEvidenceContentType +pendingEvidenceSizeBytes +evidenceUploadTokenHash +evidenceUploadExpiresAt").lean();
  if (!report?.pendingEvidenceObjectKey || !report.pendingEvidenceContentType || !report.pendingEvidenceSizeBytes || !report.evidenceUploadTokenHash || !tokenMatches(report.evidenceUploadTokenHash, input.token)) {
    throw new CopyrightReportError(404, "Evidence upload is no longer available.");
  }
  const contentType = copyrightEvidenceTypes.find((value) => value === report.pendingEvidenceContentType);
  if (!contentType) throw new CopyrightReportError(409, "Evidence file details are invalid.");
  await verifyPrivateEvidenceUpload({
    key: report.pendingEvidenceObjectKey,
    contentType,
    contentLength: report.pendingEvidenceSizeBytes,
    signatureCheck: (bytes) => hasSupportedEvidenceSignature(contentType, bytes),
  });

  const finalKey = `copyright-evidence/${reportId.toString()}/${randomBytes(24).toString("hex")}`;
  await copyPrivateEvidenceObject(report.pendingEvidenceObjectKey, finalKey);
  const session = await mongoose.startSession();
  let committed = false;
  try {
    await session.withTransaction(async () => {
      const changed = await CopyrightReportModel.updateOne({
        _id: reportId,
        status: { $in: ["OPEN", "IN_REVIEW"] },
        evidenceUploadTokenHash: report.evidenceUploadTokenHash,
        evidenceUploadExpiresAt: { $gt: new Date() },
      }, {
        $set: { evidenceObjectKey: finalKey },
        $unset: {
          pendingEvidenceObjectKey: 1,
          pendingEvidenceContentType: 1,
          pendingEvidenceSizeBytes: 1,
          evidenceUploadTokenHash: 1,
          evidenceUploadExpiresAt: 1,
        },
      }, { session });
      if (!changed.modifiedCount) throw new CopyrightReportError(409, "This report changed while the evidence was being attached.");
      await AuditLogModel.create([{
        actor: null,
        action: "COPYRIGHT_REPORT_UPDATED",
        subjectType: "CopyrightReport",
        subjectId: reportId,
        summary: "Evidence was attached to a copyright report.",
      }], { session });
    });
    committed = true;
  } finally {
    await session.endSession();
    if (!committed) await deletePrivateEvidenceObject(finalKey).catch(() => undefined);
  }
  await deletePrivateEvidenceObject(report.pendingEvidenceObjectKey).catch(() => undefined);
  return { attached: true };
}

export async function reviewCopyrightReport(input: {
  reportId: string;
  reviewerId: string;
  decision: CopyrightReviewInput;
}) {
  await connectToDatabase();
  const reportId = new Types.ObjectId(input.reportId);
  const reviewerId = new Types.ObjectId(input.reviewerId);
  const session = await mongoose.startSession();
  let result: { status: string } = { status: "IN_REVIEW" };

  try {
    await session.withTransaction(async () => {
      const report = await CopyrightReportModel.findById(reportId)
        .select("track status reviewer +claimantName +claimantEmail")
        .session(session)
        .lean();
      if (!report) throw new CopyrightReportError(404, "Copyright report not found.");

      if (input.decision.action === "start") {
        if (report.status === "IN_REVIEW" && report.reviewer?.toString() === reviewerId.toString()) {
          result = { status: "IN_REVIEW" };
          return;
        }
        const transition = transitionCopyrightReport({ from: report.status, action: "start", hasTrack: Boolean(report.track) });
        if (!transition.ok) throw new CopyrightReportError(409, "This report is already being reviewed or has been closed.");
        const changed = await CopyrightReportModel.updateOne(
          { _id: reportId, status: "OPEN" },
          { $set: { status: transition.status, reviewer: reviewerId } },
          { session },
        );
        if (!changed.modifiedCount) throw new CopyrightReportError(409, "Another reviewer started this report. Reload the queue.");
        await AuditLogModel.create([{
          actor: reviewerId,
          action: "COPYRIGHT_REPORT_UPDATED",
          subjectType: "CopyrightReport",
          subjectId: reportId,
          summary: "A reviewer started a copyright report review.",
        }], { session });
        result = { status: transition.status };
        return;
      }

      if (report.status !== "IN_REVIEW" || report.reviewer?.toString() !== reviewerId.toString()) {
        throw new CopyrightReportError(409, "Start this report review before recording a decision.");
      }
      const transition = transitionCopyrightReport({
        from: report.status,
        action: input.decision.action,
        resolutionNote: input.decision.resolutionNote,
        hasTrack: Boolean(report.track),
      });
      if (!transition.ok) {
        if (transition.reason === "TRACK_REQUIRED") throw new CopyrightReportError(400, "A report must identify a catalog track before you can take it down.");
        if (transition.reason === "NOTE_REQUIRED") throw new CopyrightReportError(400, "Add a resolution note of at least 10 characters.");
        throw new CopyrightReportError(409, "This report can no longer be updated.");
      }

      if (transition.status === "TAKEDOWN") {
        const changed = await TrackModel.updateOne(
          { _id: report.track, status: { $ne: "TAKEN_DOWN" } },
          { $set: { status: "TAKEN_DOWN" } },
          { session },
        );
        if (!changed.modifiedCount) {
          const track = await TrackModel.findById(report.track).select("status").session(session).lean();
          if (!track) throw new CopyrightReportError(409, "The reported catalog track no longer exists.");
        } else {
          await AuditLogModel.create([{
            actor: reviewerId,
            action: "TRACK_TAKEN_DOWN",
            subjectType: "Track",
            subjectId: report.track,
            summary: "Track taken down following a copyright report review.",
          }], { session });
        }
      }

      const changed = await CopyrightReportModel.updateOne(
        { _id: reportId, status: "IN_REVIEW", reviewer: reviewerId },
        { $set: { status: transition.status, resolutionNote: transition.resolutionNote } },
        { session },
      );
      if (!changed.modifiedCount) throw new CopyrightReportError(409, "This report changed while the decision was being saved.");
      await CopyrightEmailOutboxModel.create([{
        report: reportId,
        event: "DECISION",
        recipientEmail: report.claimantEmail,
        claimantName: report.claimantName,
        decision: transition.status as "TAKEDOWN" | "REJECTED" | "RESOLVED",
        resolutionNote: transition.resolutionNote,
      }], { session });
      await AuditLogModel.create([{
        actor: reviewerId,
        action: "COPYRIGHT_REPORT_UPDATED",
        subjectType: "CopyrightReport",
        subjectId: reportId,
        summary: `Copyright report marked as ${transition.status}.`,
      }], { session });
      result = { status: transition.status };
    });
    return result;
  } finally {
    await session.endSession();
  }
}

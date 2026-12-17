import { apiErrorResponse } from "@/lib/api/errors";
import { authorizeCronRequest } from "@/lib/cron/authorization";
import { cleanupStaleSubmissionUploads } from "@/lib/submissions/stale-upload-cleanup";
import { processNotificationEmailOutbox } from "@/lib/email/outbox";
import { processCopyrightReportEmailOutbox } from "@/lib/email/copyright-outbox";
import { syncReleaseDownloads } from "@/lib/stats/downloads";
import { processStorageCleanup } from "@/lib/storage/cleanup";
import { processWeeklyDigests } from "@/lib/email/digest";

async function runJob<T>(work: () => Promise<T>) {
  try {
    return { ok: true as const, result: await work() };
  } catch {
    return { ok: false as const };
  }
}

export async function GET(request: Request) {
  const authorization = authorizeCronRequest(request);
  if (authorization === "misconfigured") return Response.json({ error: "Scheduled maintenance is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (authorization !== "authorized") return Response.json({ error: "Unauthorized." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const storageCleanup = await runJob(() => processStorageCleanup());
    const staleUploads = await runJob(() => cleanupStaleSubmissionUploads());
    const submissionEmails = await runJob(() => processNotificationEmailOutbox(25));
    const copyrightEmails = await runJob(() => processCopyrightReportEmailOutbox(25));
    // Each listener's digest goes out once per ISO week, on the first daily run of the week.
    const weeklyDigests = await runJob(() => processWeeklyDigests({ limit: 100 }));
    const downloadCounts = await runJob(() => syncReleaseDownloads());
    const failedJobs = [storageCleanup, staleUploads, submissionEmails, copyrightEmails, weeklyDigests, downloadCounts].filter((job) => !job.ok).length + (storageCleanup.ok && storageCleanup.result.failed > 0 ? 1 : 0);
    return Response.json({ storageCleanup, staleUploads, submissionEmails, copyrightEmails, weeklyDigests, downloadCounts, failedJobs }, {
      status: failedJobs ? 500 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return apiErrorResponse(error, "Could not run scheduled maintenance.");
  }
}

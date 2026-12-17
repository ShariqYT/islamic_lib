import { AccessDeniedError } from "@/lib/auth/require-permission";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { LibraryResourceError } from "@/lib/library/service";
import { StorageConfigurationError } from "@/lib/config/r2";
import { SubmissionResourceError } from "@/lib/submissions/service";
import { UploadedAudioIntegrityError, UploadedArtworkIntegrityError, UploadedEvidenceIntegrityError } from "@/lib/storage/r2";
import { CopyrightReportError } from "@/lib/copyright/service";
import { CatalogAdminError } from "@/lib/catalog/admin-service";
import { AccountDeletionError } from "@/lib/account/deletion";
import { AdminUserError } from "@/lib/admin/users/service";
import { CreatorResourceError } from "@/lib/creator/service";
import { PlayerStateError } from "@/lib/player/sync-service";
import { AdminMediaError } from "@/lib/admin/media";
import { LyricsGenerationError } from "@/lib/lyrics/transcription";

export function apiErrorResponse(error: unknown, message: string): Response {
  if (error instanceof AccessDeniedError) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (error instanceof LibraryResourceError) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (error instanceof SubmissionResourceError) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (error instanceof CopyrightReportError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof CatalogAdminError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof AccountDeletionError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof AdminUserError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof CreatorResourceError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof LyricsGenerationError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof AdminMediaError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof PlayerStateError) {
    return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "private, no-store" } });
  }

  if (error instanceof UploadedAudioIntegrityError) {
    return Response.json({ error: error.message }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof UploadedEvidenceIntegrityError) {
    return Response.json({ error: error.message }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof UploadedArtworkIntegrityError) {
    return Response.json({ error: error.message }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  if (error instanceof StorageConfigurationError) {
    return Response.json({ error: "Private file storage is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  // Avoid logging request data, signed URLs or credentials from the error.
  console.error("Unexpected API error:", message);
  return Response.json(
    { error: error instanceof DatabaseConfigurationError ? "Database is not configured." : message },
    { status: error instanceof DatabaseConfigurationError ? 503 : 500, headers: { "Cache-Control": "no-store" } },
  );
}

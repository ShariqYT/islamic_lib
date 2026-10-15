"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { showToast } from "@/app/ui/toast-viewport";

export function CancelSubmissionButton({ submissionId, title }: { submissionId: string; title: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    if (!window.confirm(`Withdraw “${title}” from review and permanently discard its private upload?`)) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/submissions/${submissionId}`, { method: "DELETE" });
      const result: { cancelled?: boolean; cleanupFailures?: number; error?: string } = await response.json();
      if (!response.ok || !result.cancelled) throw new Error(result.error ?? "Could not withdraw this submission.");
      if (result.cleanupFailures) {
        showToast("The submission was withdrawn, but some private upload files could not be removed. They should expire under the upload-staging cleanup rule; contact the site administrator if verified media remains.", "error");
      }
      router.refresh();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Could not withdraw this submission.");
      setPending(false);
    }
  }

  return (
    <div className="submission-cancel-control">
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <button className="button button-outline" type="button" disabled={pending} onClick={() => void cancel()}>{pending ? "Withdrawing…" : "Withdraw submission"}</button>
    </div>
  );
}

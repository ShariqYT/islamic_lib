"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoaderCircle, Undo2 } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";

export function CancelSubmissionButton({ submissionId, title }: { submissionId: string; title: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function cancel() {
    const confirmed = await confirmAction({
      title: `Withdraw “${title}”?`,
      description: "The submission leaves the review queue and its private upload is permanently discarded. You can submit the recording again later.",
      confirmLabel: "Withdraw submission",
      cancelLabel: "Keep it",
      tone: "danger",
    });
    if (!confirmed) return;
    setPending(true);
    try {
      const response = await fetch(`/api/submissions/${submissionId}`, { method: "DELETE" });
      const result: { cancelled?: boolean; cleanupFailures?: number; error?: string } = await response.json();
      if (!response.ok || !result.cancelled) throw new Error(result.error ?? "Could not withdraw this submission.");
      if (result.cleanupFailures) {
        showToast("Submission withdrawn", "warning", { description: "Some private upload files could not be removed. They will expire under the upload-staging cleanup rule; contact the site administrator if verified media remains.", duration: 9000 });
      } else {
        showToast("Submission withdrawn", "success", { description: `“${title}” was removed from the review queue.` });
      }
      router.refresh();
    } catch (cancelError) {
      showToast(cancelError instanceof Error ? cancelError.message : "Could not withdraw this submission.", "error");
      setPending(false);
    }
  }

  return (
    <button className="ui-btn ui-btn-danger-soft ui-btn-sm" type="button" disabled={pending} onClick={() => void cancel()}>
      {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Undo2 size={15} aria-hidden="true" />}
      {pending ? "Withdrawing…" : "Withdraw"}
    </button>
  );
}

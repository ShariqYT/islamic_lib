"use client";

import * as Progress from "@radix-ui/react-progress";
import { Check, CloudUpload, LoaderCircle, ShieldCheck, FileAudio as ContextIcon } from "lucide-react";

export type UploadStage = "idle" | "preparing" | "uploading" | "verifying" | "complete";

const steps: Array<{ stage: Exclude<UploadStage, "idle">; label: string }> = [
  { stage: "preparing", label: "Prepare" },
  { stage: "uploading", label: "Upload" },
  { stage: "verifying", label: "Verify" },
  { stage: "complete", label: "Done" },
];

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatEta(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "a moment";
  if (seconds < 60) return `${Math.ceil(seconds)}s`;
  return `${Math.floor(seconds / 60)}m ${String(Math.ceil(seconds % 60)).padStart(2, "0")}s`;
}

export function UploadProgress({ stage, progress, uploadedBytes, totalBytes, startedAt, now }: {
  stage: Exclude<UploadStage, "idle">;
  progress: number;
  uploadedBytes: number;
  totalBytes: number;
  startedAt: number | null;
  now: number;
}) {
  const percent = stage === "preparing" ? 0 : stage === "uploading" ? Math.min(100, Math.max(0, progress)) : 100;
  const elapsedSeconds = startedAt ? Math.max(0.25, (now - startedAt) / 1000) : 0;
  const speed = stage === "uploading" && elapsedSeconds ? uploadedBytes / elapsedSeconds : 0;
  const eta = speed > 0 ? (totalBytes - uploadedBytes) / speed : Number.NaN;
  const currentIndex = steps.findIndex((step) => step.stage === stage);
  const title = stage === "preparing"
    ? "Preparing a private upload"
    : stage === "uploading"
      ? "Uploading securely"
      : stage === "verifying"
        ? "Verifying your recording"
        : "Upload complete";
  const subtitle = stage === "preparing"
    ? "Creating a private, time-limited upload link…"
    : stage === "uploading"
      ? `${formatBytes(uploadedBytes)} of ${formatBytes(totalBytes)}${speed > 0 ? ` · ${formatBytes(speed)}/s · about ${formatEta(eta)} left` : ""}`
      : stage === "verifying"
        ? "Checking the file format and duration on the server…"
        : "Your nasheed is safely stored and waiting for review.";
  const Icon = stage === "complete" ? Check : stage === "verifying" ? ShieldCheck : stage === "uploading" ? CloudUpload : ContextIcon;

  return (
    <div className="upload-progress" data-stage={stage} role="status" aria-live="polite">
      <div className="upload-progress-head">
        <span className="upload-progress-icon" aria-hidden="true">{stage === "preparing" || stage === "verifying" ? <LoaderCircle className="ui-spinner" size={20} /> : <Icon size={20} />}</span>
        <div className="upload-progress-copy">
          <strong>{title}</strong>
          <span>{subtitle}</span>
        </div>
        <span className="upload-progress-percent" aria-hidden="true">{stage === "preparing" ? "—" : `${percent}%`}</span>
      </div>
      <Progress.Root
        className="ui-progress upload-progress-bar"
        value={stage === "preparing" || stage === "verifying" ? null : percent}
        max={100}
        aria-label="Upload progress"
        getValueLabel={(value, max) => `${Math.round((value / max) * 100)}% uploaded`}
      >
        <Progress.Indicator className="ui-progress-indicator" style={{ transform: stage === "preparing" || stage === "verifying" ? undefined : `translateX(-${100 - percent}%)` }} />
      </Progress.Root>
      <ol className="upload-progress-steps" aria-label="Upload stages">
        {steps.map((step, index) => {
          const state = index < currentIndex || stage === "complete" ? "done" : index === currentIndex ? "current" : "upcoming";
          return (
            <li key={step.stage} data-state={state} aria-current={state === "current" ? "step" : undefined}>
              <span className="upload-progress-step-dot" aria-hidden="true">{state === "done" ? <Check size={12} strokeWidth={3} /> : index + 1}</span>
              {step.label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

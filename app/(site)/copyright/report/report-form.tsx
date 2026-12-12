"use client";

import { ArrowRight as UiArrowRight } from "lucide-react";

import { Checkbox } from "@/app/ui/checkbox";


import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FileDropzone } from "@/app/ui/file-dropzone";

type EvidenceUploadDetails = { url: string; token: string; contentType: string; sizeBytes: number; expiresInSeconds: number };
type EvidenceRetry = { file: File; reportId: string; upload: EvidenceUploadDetails };

export function CopyrightReportForm() {
  const searchParams = useSearchParams();
  const trackId = searchParams.get("track") ?? "";
  const [pending, setPending] = useState(false);
  const [reference, setReference] = useState("");
  const [evidenceAttached, setEvidenceAttached] = useState(false);
  const [evidenceRetry, setEvidenceRetry] = useState<EvidenceRetry | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<File | null>(null);
  const [error, setError] = useState("");

  async function uploadEvidence(file: File, reportId: string, upload: EvidenceUploadDetails) {
    const uploaded = await fetch(upload.url, { method: "PUT", headers: { "Content-Type": upload.contentType }, body: file });
    if (!uploaded.ok) throw new Error("The file could not be uploaded. Retry while the upload link is still valid.");
    const completed = await fetch(`/api/copyright/reports/${reportId}/evidence/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: upload.token }),
    });
    const result: { error?: string } = await completed.json();
    if (!completed.ok) throw new Error(result.error ?? "The evidence file could not be attached.");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true);
    setError("");
    setReference("");
    setEvidenceAttached(false);
    setEvidenceRetry(null);
    const form = new FormData(formElement);
    const evidenceValue = form.get("evidence");
    const evidenceFile = evidenceValue instanceof File && evidenceValue.size > 0 ? evidenceValue : undefined;
    try {
      const response = await fetch("/api/copyright/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(trackId ? { trackId } : {}),
          claimantName: form.get("claimantName"),
          claimantEmail: form.get("claimantEmail"),
          workDescription: form.get("workDescription"),
          claimOfAuthority: form.get("claimOfAuthority") === "on",
          ...(evidenceFile ? { evidence: { filename: evidenceFile.name, contentType: evidenceFile.type, sizeBytes: evidenceFile.size } } : {}),
        }),
      });
      const result: { id?: string; error?: string; evidenceUpload?: EvidenceUploadDetails } = await response.json();
      if (!response.ok || !result.id) throw new Error(result.error ?? "Could not submit your report.");
      setReference(result.id);
      if (evidenceFile) {
        if (!result.evidenceUpload) throw new Error(`Report received (${result.id}), but its evidence upload link was not created.`);
        try {
          await uploadEvidence(evidenceFile, result.id, result.evidenceUpload);
          setEvidenceAttached(true);
        } catch (uploadError) {
          setEvidenceRetry({ file: evidenceFile, reportId: result.id, upload: result.evidenceUpload });
          setError(`Report received (${result.id}), but the evidence is not attached yet. ${uploadError instanceof Error ? uploadError.message : "Retry the evidence upload."}`);
          return;
        }
      }
      formElement.reset();
      setSelectedEvidence(null);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit your report.");
    } finally {
      setPending(false);
    }
  }

  async function retryEvidence() {
    if (!evidenceRetry) return;
    setPending(true);
    setError("");
    try {
      await uploadEvidence(evidenceRetry.file, evidenceRetry.reportId, evidenceRetry.upload);
      setEvidenceAttached(true);
      setEvidenceRetry(null);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not attach the evidence file.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={(event) => void submit(event)}>
      {trackId && <p className="copyright-selected-track">This report will be linked to the selected catalog recording.</p>}
      <label htmlFor="claimant-name">Your name or organization</label>
      <input id="claimant-name" name="claimantName" type="text" autoComplete="name" minLength={2} maxLength={160} required disabled={pending || Boolean(reference)} />
      <label htmlFor="claimant-email">Contact email</label>
      <input id="claimant-email" name="claimantEmail" type="email" autoComplete="email" maxLength={254} required disabled={pending || Boolean(reference)} />
      <label htmlFor="work-description">Identify the work and describe your rights</label>
      <textarea id="work-description" name="workDescription" rows={6} minLength={20} maxLength={4_000} required disabled={pending || Boolean(reference)} aria-describedby="rights-description-help" />
      <p id="rights-description-help">Include the title or URL of the work, the rights you represent, and any relevant context. Do not include passwords or payment details.</p>
      <label htmlFor="copyright-evidence">Supporting evidence <span className="field-hint">optional · PDF, JPEG, or PNG · up to 10 MB</span></label>
      <FileDropzone
        id="copyright-evidence"
        name="evidence"
        kind="evidence"
        file={selectedEvidence}
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        disabled={pending || Boolean(reference)}
        onSelect={setSelectedEvidence}
        onClear={() => setSelectedEvidence(null)}
      />
      <label className="rights-check" htmlFor="claim-authority">
        <Checkbox id="claim-authority" name="claimOfAuthority"  required disabled={pending || Boolean(reference)} />
        <span>I confirm that I am the rights holder or am authorized to act on the rights holder’s behalf, and that the information in this report is accurate to the best of my knowledge.</span>
      </label>
      {reference && <p className="form-message form-success" role="status">Report received. Reference: {reference}. {evidenceAttached ? "Evidence attached. " : evidenceRetry ? "Evidence upload is pending retry. " : ""}The moderation team will review it.</p>}
      {evidenceRetry && <button className="button button-outline auth-submit" type="button" disabled={pending} onClick={() => void retryEvidence()}>{pending ? "Retrying…" : "Retry evidence upload"}</button>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {!reference && <button className="button button-dark auth-submit" type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit report"}<UiArrowRight size={16} aria-hidden="true" /></button>}
    </form>
  );
}
